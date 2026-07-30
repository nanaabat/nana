//! Presence heartbeat + peer list (Mist Phase 2).

use axum::extract::{Path, State};
use axum::Extension;
use axum::Json;
use ooo_types::OooError;
use serde::{Deserialize, Serialize};

use crate::auth::CoreAuth;
use crate::error::{ApiError, ApiResult};
use crate::AppState;

use super::state::TipPatch;

#[derive(Debug, Deserialize)]
pub struct PresenceHeartbeatBody {
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub document_id: Option<String>,
    #[serde(default)]
    pub timeline_id: Option<String>,
    /// editing | viewing | idle
    #[serde(default)]
    pub status: Option<String>,
    /// Phase 2 tip patch for observe-without-live.
    #[serde(default)]
    pub tip: Option<TipPatch>,
}

#[derive(Debug, Serialize)]
pub struct PresenceResponse {
    pub peers: Vec<super::state::PresencePeer>,
    pub self_peer: Option<super::state::PresencePeer>,
}

fn require_user(auth: &CoreAuth) -> Result<String, ApiError> {
    if !auth.user_id.is_empty() {
        return Ok(auth.user_id.clone());
    }
    // Open auth (local Core): synthesize a stable-ish anon id for presence.
    Ok("local".to_string())
}

pub async fn post_presence(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<PresenceHeartbeatBody>,
) -> ApiResult<Json<PresenceResponse>> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden));
    }
    let user_id = require_user(&auth)?;
    let display = body
        .display_name
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| user_id.clone());
    let document_id = body
        .document_id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "default".to_string());
    let timeline_id = body
        .timeline_id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "tl_main".to_string());
    let status = body
        .status
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "editing".to_string());

    let self_peer = state.mist.upsert_presence(
        &project_id,
        &user_id,
        &display,
        &document_id,
        &timeline_id,
        &status,
        body.tip,
    );
    let peers = state.mist.list_presence(&project_id);
    Ok(Json(PresenceResponse {
        peers,
        self_peer: Some(self_peer),
    }))
}

pub async fn get_presence(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path(project_id): Path<String>,
) -> ApiResult<Json<PresenceResponse>> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden));
    }
    let peers = state.mist.list_presence(&project_id);
    Ok(Json(PresenceResponse {
        peers,
        self_peer: None,
    }))
}
