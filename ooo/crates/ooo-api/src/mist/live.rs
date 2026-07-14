//! Live session HTTP + WebSocket handlers (Mist Phase 3 / ADR-014).

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Extension;
use axum::Json;
use futures_util::{SinkExt, StreamExt};
use ooo_types::OooError;
use serde::{Deserialize, Serialize};
use serde_json::json;
use tokio::sync::broadcast;

use crate::auth::CoreAuth;
use crate::error::ApiError;
use crate::AppState;

use super::state::{LiveSessionSummary, MistError, MistOp, SequencedOp};

#[derive(Debug, Deserialize)]
pub struct LiveCreateBody {
    #[serde(default)]
    pub as_mutator: Option<bool>,
    /// Owner/maintainer may end an existing session on this document.
    #[serde(default)]
    pub force: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct LiveJoinBody {
    /// mutator | observer (default mutator when allowed, else observer)
    #[serde(default)]
    pub seat: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LiveHeartbeatBody {}

#[derive(Debug, Deserialize)]
pub struct LiveLeaveBody {
    #[serde(default)]
    pub end_session: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct LiveCheckpointBody {
    pub record_id: String,
    pub timeline_id: String,
}

#[derive(Debug, Deserialize)]
pub struct LiveEjectBody {
    pub user_id: String,
}

#[derive(Debug, Deserialize)]
pub struct LiveOpsBody {
    pub ops: Vec<MistOp>,
}

#[derive(Debug, Deserialize)]
pub struct LiveOpsQuery {
    #[serde(default)]
    pub since: u64,
}

#[derive(Debug, Deserialize)]
pub struct LiveWsQuery {
    #[serde(default)]
    pub since: u64,
}

#[derive(Debug, Serialize)]
pub struct LiveOpsResponse {
    pub ops: Vec<SequencedOp>,
    pub session: LiveSessionSummary,
}

fn mist_err(err: MistError) -> Response {
    match err {
        MistError::SessionExists { session_id } => (
            StatusCode::CONFLICT,
            Json(json!({
                "error": "SESSION_EXISTS",
                "session_id": session_id
            })),
        )
            .into_response(),
        MistError::SeatFull => (
            StatusCode::CONFLICT,
            Json(json!({
                "error": "SEAT_FULL",
                "hint": "Join as observer or wait for a mutator seat."
            })),
        )
            .into_response(),
        MistError::SessionNotFound => (
            StatusCode::NOT_FOUND,
            Json(json!({ "error": "SESSION_NOT_FOUND" })),
        )
            .into_response(),
        MistError::SessionClosed => (
            StatusCode::GONE,
            Json(json!({ "error": "SESSION_CLOSED" })),
        )
            .into_response(),
        MistError::NotInSession | MistError::NotMutator => (
            StatusCode::FORBIDDEN,
            Json(json!({ "error": "FORBIDDEN" })),
        )
            .into_response(),
    }
}

fn require_user(auth: &CoreAuth) -> Result<String, ApiError> {
    if !auth.user_id.is_empty() {
        return Ok(auth.user_id.clone());
    }
    Ok("local".to_string())
}

pub async fn create_live(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, document_id)): Path<(String, String)>,
    Json(body): Json<LiveCreateBody>,
) -> Result<Json<LiveSessionSummary>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let user_id = require_user(&auth).map_err(|e| e.into_response())?;
    let can_mutate = auth.allow_live_mutate(&project_id);
    let as_mutator = body.as_mutator.unwrap_or(true) && can_mutate;
    let force = body.force.unwrap_or(false) && auth.allow_set_main(&project_id);
    match state
        .mist
        .create_session(&project_id, &document_id, &user_id, as_mutator, force)
    {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(mist_err(e)),
    }
}

/// Return the open live session for this document, if any (Join without sharing session id).
pub async fn get_open_live(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, document_id)): Path<(String, String)>,
) -> Result<Json<LiveSessionSummary>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    match state.mist.get_open_for_document(&project_id, &document_id) {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(mist_err(e)),
    }
}

pub async fn join_live(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, document_id, session_id)): Path<(String, String, String)>,
    Json(body): Json<LiveJoinBody>,
) -> Result<Json<LiveSessionSummary>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let _ = document_id;
    let user_id = require_user(&auth).map_err(|e| e.into_response())?;
    let can_mutate = auth.allow_live_mutate(&project_id);
    let seat = body.seat.as_deref().unwrap_or("mutator");
    let want_mutator = seat.eq_ignore_ascii_case("mutator");
    match state
        .mist
        .join_session(&session_id, &user_id, want_mutator, can_mutate)
    {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(mist_err(e)),
    }
}

pub async fn heartbeat_live(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, _document_id, session_id)): Path<(String, String, String)>,
    Json(_body): Json<LiveHeartbeatBody>,
) -> Result<Json<LiveSessionSummary>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let user_id = require_user(&auth).map_err(|e| e.into_response())?;
    match state.mist.heartbeat_session(&session_id, &user_id) {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(mist_err(e)),
    }
}

pub async fn leave_live(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, _document_id, session_id)): Path<(String, String, String)>,
    Json(body): Json<LiveLeaveBody>,
) -> Result<Json<LiveSessionSummary>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let user_id = require_user(&auth).map_err(|e| e.into_response())?;
    let mut end = body.end_session.unwrap_or(false);
    if end && !auth.allow_set_main(&project_id) {
        // Contributors may leave their seat but not tear down the room.
        end = false;
    }
    match state.mist.leave_session(&session_id, &user_id, end) {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(mist_err(e)),
    }
}

pub async fn checkpoint_live(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, _document_id, session_id)): Path<(String, String, String)>,
    Json(body): Json<LiveCheckpointBody>,
) -> Result<Json<LiveSessionSummary>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    if !auth.allow_live_mutate(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let user_id = require_user(&auth).map_err(|e| e.into_response())?;
    let record_id = body.record_id.trim();
    let timeline_id = body.timeline_id.trim();
    if record_id.is_empty() || timeline_id.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "record_id and timeline_id required" })),
        )
            .into_response());
    }
    match state
        .mist
        .mark_checkpoint(&session_id, &user_id, record_id, timeline_id)
    {
        Ok(summary) => Ok(Json(summary)),
        Err(e) => Err(mist_err(e)),
    }
}

/// Owner/maintainer: force-eject a user from all live seats on this vault (V7 revoke).
pub async fn eject_live_user(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<LiveEjectBody>,
) -> Result<Json<serde_json::Value>, Response> {
    if !auth.allow_set_main(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let user_id = body.user_id.trim();
    if user_id.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "user_id required" })),
        )
            .into_response());
    }
    let ejected = state.mist.eject_user_from_vault(&project_id, user_id);
    Ok(Json(json!({ "ok": true, "ejected_sessions": ejected })))
}

pub async fn post_live_ops(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, _document_id, session_id)): Path<(String, String, String)>,
    Json(body): Json<LiveOpsBody>,
) -> Result<Json<LiveOpsResponse>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let user_id = require_user(&auth).map_err(|e| e.into_response())?;
    if !auth.allow_live_mutate(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let ops = match state.mist.append_ops(&session_id, &user_id, body.ops) {
        Ok(ops) => ops,
        Err(e) => return Err(mist_err(e)),
    };
    let session = state
        .mist
        .get_summary(&session_id)
        .map_err(mist_err)?;
    Ok(Json(LiveOpsResponse { ops, session }))
}

pub async fn get_live_ops(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, _document_id, session_id)): Path<(String, String, String)>,
    Query(query): Query<LiveOpsQuery>,
) -> Result<Json<LiveOpsResponse>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let ops = match state.mist.ops_since(&session_id, query.since) {
        Ok(ops) => ops,
        Err(e) => return Err(mist_err(e)),
    };
    let session = state
        .mist
        .get_summary(&session_id)
        .map_err(mist_err)?;
    Ok(Json(LiveOpsResponse { ops, session }))
}

/// Authenticated WebSocket fan-out for live MistOps (HTTP poll remains as fallback).
pub async fn live_ws(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, _document_id, session_id)): Path<(String, String, String)>,
    Query(query): Query<LiveWsQuery>,
) -> Result<impl IntoResponse, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let _ = auth;
    let since = query.since;
    Ok(ws.on_upgrade(move |socket| handle_live_ws(socket, state, session_id, since)))
}

async fn handle_live_ws(socket: WebSocket, state: AppState, session_id: String, since: u64) {
    let (summary, mut notify_rx) = match state.mist.subscribe(&session_id) {
        Ok(pair) => pair,
        Err(_) => {
            let (mut sink, _) = socket.split();
            let _ = sink.send(Message::Close(None)).await;
            return;
        }
    };
    let _ = summary;

    let (mut sink, mut stream) = socket.split();

    if let Ok(backlog) = state.mist.ops_since(&session_id, since) {
        if !backlog.is_empty() {
            let payload = json!({ "type": "ops", "ops": backlog }).to_string();
            if sink.send(Message::Text(payload.into())).await.is_err() {
                return;
            }
        }
    }

    loop {
        tokio::select! {
            msg = notify_rx.recv() => {
                match msg {
                    Ok(text) => {
                        if sink.send(Message::Text(text.into())).await.is_err() {
                            break;
                        }
                    }
                    Err(broadcast::error::RecvError::Lagged(_)) => continue,
                    Err(broadcast::error::RecvError::Closed) => break,
                }
            }
            inbound = stream.next() => {
                match inbound {
                    Some(Ok(Message::Ping(data))) => {
                        if sink.send(Message::Pong(data)).await.is_err() {
                            break;
                        }
                    }
                    Some(Ok(Message::Pong(_))) | Some(Ok(Message::Text(_)))
                    | Some(Ok(Message::Binary(_))) => {}
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Err(_)) => break,
                }
            }
        }
    }
}
