//! Mist composition graph (ADR-015). In-memory V1; link.bind also travels as MistOps.

use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Extension;
use axum::Json;
use ooo_types::OooError;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::auth::CoreAuth;
use crate::error::ApiError;
use crate::AppState;

use super::state::{CompositionLink, TipPatch};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompositionBody {
    #[serde(default)]
    pub links: Vec<CompositionLink>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CompositionResponse {
    pub vault_id: String,
    pub shell_document_id: String,
    pub links: Vec<CompositionLink>,
}

pub async fn get_composition(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, shell_document_id)): Path<(String, String)>,
) -> Result<Json<CompositionResponse>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let links = state.mist.get_composition(&project_id, &shell_document_id);
    Ok(Json(CompositionResponse {
        vault_id: project_id,
        shell_document_id,
        links,
    }))
}

pub async fn put_composition(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, shell_document_id)): Path<(String, String)>,
    Json(body): Json<CompositionBody>,
) -> Result<Json<CompositionResponse>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    if !auth.allow_live_mutate(&project_id) && !auth.allow_write(&project_id, "tl_branch") {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let links = state
        .mist
        .put_composition(&project_id, &shell_document_id, body.links);
    Ok(Json(CompositionResponse {
        vault_id: project_id,
        shell_document_id,
        links,
    }))
}

/// Lightweight main tip fan-out (no mesh). Callers POST after promote/marriage.
#[derive(Debug, Deserialize)]
pub struct VaultTipBody {
    pub timeline_id: String,
    pub head_record_id: String,
    #[serde(default)]
    pub label: Option<String>,
}

pub async fn post_vault_tip(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<VaultTipBody>,
) -> Result<Json<serde_json::Value>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let timeline = body.timeline_id.trim();
    let head = body.head_record_id.trim();
    if timeline.is_empty() || head.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "timeline_id and head_record_id required" })),
        )
            .into_response());
    }
    let user_id = if auth.user_id.is_empty() {
        "local".to_string()
    } else {
        auth.user_id.clone()
    };
    let tip = TipPatch {
        timeline_id: timeline.to_string(),
        head_record_id: head.to_string(),
        label: body.label.clone(),
    };
    state.mist.upsert_presence(
        &project_id,
        &user_id,
        &user_id,
        "primary",
        timeline,
        "main_tip",
        Some(tip.clone()),
    );
    let n = state.mist.publish_vault_tip(&project_id, &tip);
    Ok(Json(json!({
        "ok": true,
        "notified_sessions": n,
        "timeline_id": timeline,
        "head_record_id": head,
    })))
}
