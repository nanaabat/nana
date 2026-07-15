//! Trace pad HTTP handlers (ADR-017): stack, push, flip, carry-forward.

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

use super::state::{
    stack_view, LookingSource, TracePage, TraceStack, TraceStackView,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TraceStackBody {
    #[serde(default)]
    pub focus_index: usize,
    #[serde(default)]
    pub pages: Vec<TracePage>,
}

#[derive(Debug, Clone, Serialize)]
pub struct TraceStackResponse {
    pub vault_id: String,
    pub working_sheet_id: String,
    pub focus_index: usize,
    pub pages: Vec<super::state::TracePageView>,
}

impl TraceStackResponse {
    fn from_stack(vault_id: String, stack: TraceStack) -> Self {
        let view: TraceStackView = stack_view(&stack);
        Self {
            vault_id,
            working_sheet_id: view.working_sheet_id,
            focus_index: view.focus_index,
            pages: view.pages,
        }
    }
}

fn require_write(auth: &CoreAuth, project_id: &str) -> Result<(), Response> {
    if !auth.allow_read(project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    if !auth.allow_write(project_id, "tl_branch") && !auth.allow_write(project_id, "tl_main") {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    Ok(())
}

pub async fn get_trace_stack(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, working_sheet_id)): Path<(String, String)>,
) -> Result<Json<TraceStackResponse>, Response> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(OooError::Forbidden).into_response());
    }
    let stack = state.trace.get_stack(&project_id, &working_sheet_id);
    Ok(Json(TraceStackResponse::from_stack(project_id, stack)))
}

pub async fn put_trace_stack(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, working_sheet_id)): Path<(String, String)>,
    Json(body): Json<TraceStackBody>,
) -> Result<Json<TraceStackResponse>, Response> {
    require_write(&auth, &project_id)?;
    let stack = state.trace.put_stack(
        &project_id,
        &working_sheet_id,
        body.focus_index,
        body.pages,
    );
    Ok(Json(TraceStackResponse::from_stack(project_id, stack)))
}

#[derive(Debug, Deserialize)]
pub struct TracePushBody {
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub source: Option<LookingSource>,
    #[serde(default)]
    pub opacity: Option<f32>,
}

pub async fn post_trace_push(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, working_sheet_id)): Path<(String, String)>,
    Json(body): Json<TracePushBody>,
) -> Result<Json<TraceStackResponse>, Response> {
    require_write(&auth, &project_id)?;
    let stack = state.trace.push_page(
        &project_id,
        &working_sheet_id,
        body.label,
        body.source,
        body.opacity,
    );
    Ok(Json(TraceStackResponse::from_stack(project_id, stack)))
}

#[derive(Debug, Deserialize)]
pub struct TraceFlipBody {
    /// -1 = older (below), +1 = newer (above). Ignored if focus_index set.
    #[serde(default)]
    pub delta: i32,
    #[serde(default)]
    pub focus_index: Option<usize>,
}

pub async fn post_trace_flip(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, working_sheet_id)): Path<(String, String)>,
    Json(body): Json<TraceFlipBody>,
) -> Result<Json<TraceStackResponse>, Response> {
    require_write(&auth, &project_id)?;
    let delta = if body.focus_index.is_some() {
        0
    } else if body.delta == 0 {
        -1
    } else {
        body.delta
    };
    let stack = state
        .trace
        .flip(&project_id, &working_sheet_id, delta, body.focus_index);
    Ok(Json(TraceStackResponse::from_stack(project_id, stack)))
}

#[derive(Debug, Deserialize)]
pub struct TraceCarryBody {
    pub from_page_id: String,
}

pub async fn post_trace_carry(
    State(state): State<AppState>,
    Extension(auth): Extension<CoreAuth>,
    Path((project_id, working_sheet_id)): Path<(String, String)>,
    Json(body): Json<TraceCarryBody>,
) -> Result<Json<TraceStackResponse>, Response> {
    require_write(&auth, &project_id)?;
    match state
        .trace
        .carry_forward(&project_id, &working_sheet_id, &body.from_page_id)
    {
        Ok(stack) => Ok(Json(TraceStackResponse::from_stack(project_id, stack))),
        Err(code) => Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": code })),
        )
            .into_response()),
    }
}
