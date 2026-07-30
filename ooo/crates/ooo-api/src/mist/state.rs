//! In-memory Mist presence + live session registry (ADR-014).

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;
use ulid::Ulid;

pub const PRESENCE_TTL: Duration = Duration::from_secs(45);
pub const SEAT_LEASE: Duration = Duration::from_secs(30);
pub const MAX_MUTATORS: usize = 2;
pub const MAX_OPS_BUFFER: usize = 10_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompositionLink {
    pub part_document_id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default = "default_true")]
    pub visible: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TipPatch {
    pub timeline_id: String,
    pub head_record_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct PresencePeer {
    pub user_id: String,
    pub display_name: String,
    pub document_id: String,
    pub timeline_id: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tip: Option<TipPatch>,
    pub updated_at_ms: u64,
}

#[derive(Debug, Clone)]
struct PresenceEntry {
    peer: PresencePeer,
    expires: Instant,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MistOp {
    pub user_id: String,
    pub client_clock: u64,
    pub node_id: String,
    pub channel: String,
    #[serde(default)]
    pub payload: serde_json::Value,
}

#[derive(Debug, Clone, Serialize)]
pub struct SequencedOp {
    pub seq: u64,
    #[serde(flatten)]
    pub op: MistOp,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SeatKind {
    Mutator,
    Observer,
}

#[derive(Debug, Clone, Serialize)]
pub struct SeatInfo {
    pub user_id: String,
    pub seat: SeatKind,
}

#[derive(Debug)]
struct SeatLease {
    kind: SeatKind,
    expires: Instant,
}

#[derive(Debug)]
pub struct LiveSession {
    pub session_id: String,
    pub vault_id: String,
    pub document_id: String,
    pub created_by: String,
    seats: HashMap<String, SeatLease>,
    pub next_seq: u64,
    pub ops: Vec<SequencedOp>,
    pub closed: bool,
    pub last_checkpoint_record_id: Option<String>,
    pub last_checkpoint_timeline_id: Option<String>,
    /// Fan-out JSON text frames to WebSocket subscribers.
    notify: broadcast::Sender<String>,
}

#[derive(Debug, Default)]
pub struct MistState {
    presence: Mutex<HashMap<(String, String), PresenceEntry>>,
    /// (vault_id, document_id) → session
    live_by_doc: Mutex<HashMap<(String, String), String>>,
    live: Mutex<HashMap<String, LiveSession>>,
    /// (vault_id, shell_document_id) → links
    compositions: Mutex<HashMap<(String, String), Vec<CompositionLink>>>,
}

impl MistState {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn upsert_presence(
        &self,
        vault_id: &str,
        user_id: &str,
        display_name: &str,
        document_id: &str,
        timeline_id: &str,
        status: &str,
        tip: Option<TipPatch>,
    ) -> PresencePeer {
        let now = Instant::now();
        let peer = PresencePeer {
            user_id: user_id.to_string(),
            display_name: display_name.to_string(),
            document_id: document_id.to_string(),
            timeline_id: timeline_id.to_string(),
            status: status.to_string(),
            tip,
            updated_at_ms: now_ms(),
        };
        let mut map = self.presence.lock().expect("presence lock");
        map.retain(|_, e| e.expires > now);
        map.insert(
            (vault_id.to_string(), user_id.to_string()),
            PresenceEntry {
                peer: peer.clone(),
                expires: now + PRESENCE_TTL,
            },
        );
        peer
    }

    pub fn list_presence(&self, vault_id: &str) -> Vec<PresencePeer> {
        let now = Instant::now();
        let mut map = self.presence.lock().expect("presence lock");
        map.retain(|_, e| e.expires > now);
        map.iter()
            .filter(|((v, _), _)| v == vault_id)
            .map(|(_, e)| e.peer.clone())
            .collect()
    }

    pub fn get_open_for_document(
        &self,
        vault_id: &str,
        document_id: &str,
    ) -> Result<LiveSessionSummary, MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);
        let key = (vault_id.to_string(), document_id.to_string());
        let session_id = by_doc
            .get(&key)
            .cloned()
            .ok_or(MistError::SessionNotFound)?;
        let session = live.get(&session_id).ok_or(MistError::SessionNotFound)?;
        if session.closed {
            return Err(MistError::SessionClosed);
        }
        Ok(summarize(session))
    }

    pub fn create_session(
        &self,
        vault_id: &str,
        document_id: &str,
        user_id: &str,
        as_mutator: bool,
        force: bool,
    ) -> Result<LiveSessionSummary, MistError> {
        let key = (vault_id.to_string(), document_id.to_string());
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);

        if let Some(existing_id) = by_doc.get(&key).cloned() {
            if let Some(existing) = live.get(&existing_id) {
                if !existing.closed {
                    if force {
                        if let Some(s) = live.get_mut(&existing_id) {
                            s.closed = true;
                        }
                        by_doc.remove(&key);
                    } else {
                        return Err(MistError::SessionExists { session_id: existing_id });
                    }
                }
            }
        }

        let session_id = format!("liv_{}", Ulid::new());
        let mut seats = HashMap::new();
        seats.insert(
            user_id.to_string(),
            SeatLease {
                kind: if as_mutator {
                    SeatKind::Mutator
                } else {
                    SeatKind::Observer
                },
                expires: Instant::now() + SEAT_LEASE,
            },
        );
        let (notify, _) = broadcast::channel(512);
        let session = LiveSession {
            session_id: session_id.clone(),
            vault_id: vault_id.to_string(),
            document_id: document_id.to_string(),
            created_by: user_id.to_string(),
            seats,
            next_seq: 1,
            ops: Vec::new(),
            closed: false,
            last_checkpoint_record_id: None,
            last_checkpoint_timeline_id: None,
            notify,
        };
        let summary = summarize(&session);
        by_doc.insert(key, session_id.clone());
        live.insert(session_id, session);
        Ok(summary)
    }

    pub fn join_session(
        &self,
        session_id: &str,
        user_id: &str,
        want_mutator: bool,
        can_mutate: bool,
    ) -> Result<LiveSessionSummary, MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);

        let session = live
            .get_mut(session_id)
            .ok_or(MistError::SessionNotFound)?;
        if session.closed {
            return Err(MistError::SessionClosed);
        }

        let as_mutator = want_mutator && can_mutate;
        if as_mutator {
            let mutators = session
                .seats
                .iter()
                .filter(|(uid, s)| {
                    s.kind == SeatKind::Mutator
                        && s.expires > Instant::now()
                        && uid.as_str() != user_id
                })
                .count();
            let already = session
                .seats
                .get(user_id)
                .map(|s| s.kind == SeatKind::Mutator && s.expires > Instant::now())
                .unwrap_or(false);
            if !already && mutators >= MAX_MUTATORS {
                return Err(MistError::SeatFull);
            }
        }

        session.seats.insert(
            user_id.to_string(),
            SeatLease {
                kind: if as_mutator {
                    SeatKind::Mutator
                } else {
                    SeatKind::Observer
                },
                expires: Instant::now() + SEAT_LEASE,
            },
        );
        Ok(summarize(session))
    }

    pub fn heartbeat_session(
        &self,
        session_id: &str,
        user_id: &str,
    ) -> Result<LiveSessionSummary, MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);
        let session = live
            .get_mut(session_id)
            .ok_or(MistError::SessionNotFound)?;
        if session.closed {
            return Err(MistError::SessionClosed);
        }
        let seat = session
            .seats
            .get_mut(user_id)
            .ok_or(MistError::NotInSession)?;
        seat.expires = Instant::now() + SEAT_LEASE;
        Ok(summarize(session))
    }

    pub fn leave_session(
        &self,
        session_id: &str,
        user_id: &str,
        end_session: bool,
    ) -> Result<LiveSessionSummary, MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        let session = live
            .get_mut(session_id)
            .ok_or(MistError::SessionNotFound)?;
        session.seats.remove(user_id);
        if end_session {
            session.closed = true;
            by_doc.remove(&(session.vault_id.clone(), session.document_id.clone()));
        }
        Ok(summarize(session))
    }

    /// Force-remove a user's seats across all open live sessions in a vault (V7 revoke).
    pub fn eject_user_from_vault(&self, vault_id: &str, user_id: &str) -> usize {
        let mut live = self.live.lock().expect("live");
        let mut ejected = 0usize;
        for session in live.values_mut() {
            if session.vault_id != vault_id || session.closed {
                continue;
            }
            if session.seats.remove(user_id).is_some() {
                ejected += 1;
                let payload = serde_json::json!({
                    "type": "ejected",
                    "user_id": user_id,
                    "session_id": session.session_id,
                })
                .to_string();
                let _ = session.notify.send(payload);
            }
        }
        ejected
    }

    pub fn get_composition(
        &self,
        vault_id: &str,
        shell_document_id: &str,
    ) -> Vec<CompositionLink> {
        let map = self.compositions.lock().expect("compositions");
        map.get(&(vault_id.to_string(), shell_document_id.to_string()))
            .cloned()
            .unwrap_or_default()
    }

    pub fn put_composition(
        &self,
        vault_id: &str,
        shell_document_id: &str,
        links: Vec<CompositionLink>,
    ) -> Vec<CompositionLink> {
        let mut map = self.compositions.lock().expect("compositions");
        map.insert(
            (vault_id.to_string(), shell_document_id.to_string()),
            links.clone(),
        );
        links
    }

    /// Broadcast vault tip (main advance) to all open canvas sessions in the vault.
    pub fn publish_vault_tip(&self, vault_id: &str, tip: &TipPatch) -> usize {
        let live = self.live.lock().expect("live");
        let payload = serde_json::json!({
            "type": "vault_tip",
            "timeline_id": tip.timeline_id,
            "head_record_id": tip.head_record_id,
            "label": tip.label,
        })
        .to_string();
        let mut n = 0usize;
        for session in live.values() {
            if session.vault_id == vault_id && !session.closed {
                let _ = session.notify.send(payload.clone());
                n += 1;
            }
        }
        n
    }

    pub fn append_ops(
        &self,
        session_id: &str,
        user_id: &str,
        ops: Vec<MistOp>,
    ) -> Result<Vec<SequencedOp>, MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);
        let session = live
            .get_mut(session_id)
            .ok_or(MistError::SessionNotFound)?;
        if session.closed {
            return Err(MistError::SessionClosed);
        }
        let seat = session
            .seats
            .get(user_id)
            .ok_or(MistError::NotInSession)?;
        if seat.kind != SeatKind::Mutator || seat.expires <= Instant::now() {
            return Err(MistError::NotMutator);
        }
        let mut applied = Vec::with_capacity(ops.len());
        for mut op in ops {
            op.user_id = user_id.to_string();
            let seq = session.next_seq;
            session.next_seq += 1;
            let sequenced = SequencedOp { seq, op };
            session.ops.push(sequenced.clone());
            applied.push(sequenced);
        }
        if session.ops.len() > MAX_OPS_BUFFER {
            let drop = session.ops.len() - MAX_OPS_BUFFER;
            session.ops.drain(0..drop);
        }
        let payload = serde_json::json!({
            "type": "ops",
            "ops": applied,
        })
        .to_string();
        let _ = session.notify.send(payload);
        Ok(applied)
    }

    pub fn ops_since(&self, session_id: &str, since: u64) -> Result<Vec<SequencedOp>, MistError> {
        let live = self.live.lock().expect("live");
        let session = live.get(session_id).ok_or(MistError::SessionNotFound)?;
        if session.closed {
            return Err(MistError::SessionClosed);
        }
        Ok(session
            .ops
            .iter()
            .filter(|o| o.seq > since)
            .cloned()
            .collect())
    }

    pub fn subscribe(
        &self,
        session_id: &str,
    ) -> Result<(LiveSessionSummary, broadcast::Receiver<String>), MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);
        let session = live.get(session_id).ok_or(MistError::SessionNotFound)?;
        if session.closed {
            return Err(MistError::SessionClosed);
        }
        let rx = session.notify.subscribe();
        Ok((summarize(session), rx))
    }

    pub fn get_summary(&self, session_id: &str) -> Result<LiveSessionSummary, MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);
        let session = live.get(session_id).ok_or(MistError::SessionNotFound)?;
        Ok(summarize(session))
    }

    pub fn mark_checkpoint(
        &self,
        session_id: &str,
        user_id: &str,
        record_id: &str,
        timeline_id: &str,
    ) -> Result<LiveSessionSummary, MistError> {
        let mut by_doc = self.live_by_doc.lock().expect("live_by_doc");
        let mut live = self.live.lock().expect("live");
        self.gc_seats_locked(&mut live, &mut by_doc);
        let session = live
            .get_mut(session_id)
            .ok_or(MistError::SessionNotFound)?;
        if session.closed {
            return Err(MistError::SessionClosed);
        }
        let seat = session
            .seats
            .get(user_id)
            .ok_or(MistError::NotInSession)?;
        if seat.kind != SeatKind::Mutator || seat.expires <= Instant::now() {
            return Err(MistError::NotMutator);
        }
        session.last_checkpoint_record_id = Some(record_id.to_string());
        session.last_checkpoint_timeline_id = Some(timeline_id.to_string());
        Ok(summarize(session))
    }

    fn gc_seats_locked(
        &self,
        live: &mut HashMap<String, LiveSession>,
        by_doc: &mut HashMap<(String, String), String>,
    ) {
        let now = Instant::now();
        for session in live.values_mut() {
            session.seats.retain(|_, s| s.expires > now);
        }
        let closed_ids: Vec<String> = live
            .iter()
            .filter(|(_, s)| s.closed)
            .map(|(id, _)| id.clone())
            .collect();
        for id in closed_ids {
            if let Some(s) = live.get(&id) {
                by_doc.remove(&(s.vault_id.clone(), s.document_id.clone()));
            }
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct LiveSessionSummary {
    pub session_id: String,
    pub vault_id: String,
    pub document_id: String,
    pub created_by: String,
    pub closed: bool,
    pub next_seq: u64,
    pub seats: Vec<SeatInfo>,
    pub mutator_count: usize,
    pub mutator_max: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_checkpoint_record_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_checkpoint_timeline_id: Option<String>,
}

fn summarize(session: &LiveSession) -> LiveSessionSummary {
    let now = Instant::now();
    let seats: Vec<SeatInfo> = session
        .seats
        .iter()
        .filter(|(_, s)| s.expires > now)
        .map(|(uid, s)| SeatInfo {
            user_id: uid.clone(),
            seat: s.kind,
        })
        .collect();
    let mutator_count = seats.iter().filter(|s| s.seat == SeatKind::Mutator).count();
    LiveSessionSummary {
        session_id: session.session_id.clone(),
        vault_id: session.vault_id.clone(),
        document_id: session.document_id.clone(),
        created_by: session.created_by.clone(),
        closed: session.closed,
        next_seq: session.next_seq,
        seats,
        mutator_count,
        mutator_max: MAX_MUTATORS,
        last_checkpoint_record_id: session.last_checkpoint_record_id.clone(),
        last_checkpoint_timeline_id: session.last_checkpoint_timeline_id.clone(),
    }
}

#[derive(Debug)]
pub enum MistError {
    SessionExists { session_id: String },
    SessionNotFound,
    SessionClosed,
    SeatFull,
    NotInSession,
    NotMutator,
}

fn now_ms() -> u64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}
