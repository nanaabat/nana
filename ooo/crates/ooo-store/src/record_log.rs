use std::collections::HashMap;
use std::fs::{File, OpenOptions};
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;

use ooo_types::{Record, RecordId, Result, TimelineId};

pub struct RecordLog {
    path: PathBuf,
    by_id: HashMap<RecordId, Record>,
    timeline_heads: HashMap<TimelineId, RecordId>,
}

impl RecordLog {
    pub fn open(path: PathBuf) -> Result<Self> {
        let mut log = Self {
            path,
            by_id: HashMap::new(),
            timeline_heads: HashMap::new(),
        };
        log.load()?;
        Ok(log)
    }

    fn load(&mut self) -> Result<()> {
        if !self.path.exists() {
            return Ok(());
        }
        let file = File::open(&self.path)?;
        for line in BufReader::new(file).lines() {
            let line = line?;
            if line.trim().is_empty() {
                continue;
            }
            let record: Record = serde_json::from_str(&line)?;
            self.index_record(record);
        }
        Ok(())
    }

    fn index_record(&mut self, record: Record) {
        let id = record.id.clone();
        let timeline = record.timeline_id.clone();
        self.timeline_heads.insert(timeline, id.clone());
        self.by_id.insert(id, record);
    }

    pub fn contains(&self, id: &RecordId) -> bool {
        self.by_id.contains_key(id)
    }

    pub fn is_empty(&self) -> bool {
        self.by_id.is_empty()
    }

    pub fn append(&mut self, record: Record) -> Result<()> {
        let line = serde_json::to_string(&record)?;
        let mut file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.path)?;
        writeln!(file, "{line}")?;
        self.index_record(record);
        Ok(())
    }

    pub fn get(&self, id: &RecordId) -> Result<Option<Record>> {
        Ok(self.by_id.get(id).cloned())
    }

    /// Records for a timeline in causal (genesis → head) order.
    ///
    /// Ordering follows the predecessor chain, NOT timestamps: record ids/timestamps can collide at
    /// one-second resolution (e.g. several edits in the same second, or scripted/self-test bursts), and
    /// `HashMap` iteration is nondeterministic — sorting by timestamp alone would scramble same-second
    /// records and make replay/land drop or misorder objects. The chain walk is deterministic and exact.
    pub fn list_timeline(&self, timeline_id: &TimelineId) -> Result<Vec<Record>> {
        if let Some(head) = self.timeline_heads.get(timeline_id) {
            // Walk predecessors from this timeline's head to genesis. Crucially this crosses timeline
            // boundaries: a BRANCH is a new timeline whose first record's predecessor points back into
            // its parent, so walking the chain lets the branch inherit ALL shared history up to the fork
            // point. The trunk is unaffected (its ancestors are all on the trunk).
            let mut chain: Vec<Record> = Vec::new();
            let mut seen: std::collections::HashSet<RecordId> = std::collections::HashSet::new();
            let mut cursor = Some(head.clone());

            while let Some(id) = cursor.take() {
                if !seen.insert(id.clone()) {
                    break; // cycle / bootstrap self-reference
                }
                let Some(rec) = self.by_id.get(&id) else { break; };
                chain.push(rec.clone());
                cursor = rec
                    .predecessors
                    .iter()
                    .find(|p| p.as_str() != id.as_str() && self.by_id.contains_key(*p))
                    .cloned();
            }
            chain.reverse();

            // Any off-chain records that belong to THIS timeline (abandoned same-branch forks) are
            // appended deterministically so nothing is silently lost. Records on other branches are not
            // pulled in — they live on their own timeline and inherit ancestry via their own walk.
            let captured: std::collections::HashSet<RecordId> =
                chain.iter().map(|r| r.id.clone()).collect();
            let mut leftovers: Vec<Record> = self
                .by_id
                .values()
                .filter(|r| &r.timeline_id == timeline_id && !captured.contains(&r.id))
                .cloned()
                .collect();
            leftovers.sort_by(|a, b| a.timestamp.cmp(&b.timestamp));
            chain.extend(leftovers);
            return Ok(chain);
        }

        let mut records: Vec<Record> = self
            .by_id
            .values()
            .filter(|r| &r.timeline_id == timeline_id)
            .cloned()
            .collect();
        records.sort_by(|a, b| a.timestamp.cmp(&b.timestamp));
        Ok(records)
    }

    pub fn head(&self, timeline_id: &TimelineId) -> Option<RecordId> {
        self.timeline_heads.get(timeline_id).cloned()
    }

    /// Every known timeline (branch) and its head, so callers can enumerate branches.
    pub fn timelines(&self) -> Vec<(TimelineId, RecordId)> {
        let mut out: Vec<(TimelineId, RecordId)> = self
            .timeline_heads
            .iter()
            .map(|(t, h)| (t.clone(), h.clone()))
            .collect();
        out.sort_by(|a, b| a.0.cmp(&b.0));
        out
    }
}
