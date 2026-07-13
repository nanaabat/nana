use std::collections::HashMap;

use axum::extract::{Path, Query, State};
use axum::http::{header, StatusCode};
use axum::response::IntoResponse;
use axum::Json;
use base64::Engine;
use ooo_replay::{
    get_lineage as slice_lineage, history_entries, replay, replay_until, HistoryEntry,
    LineageDirection,
};
use ooo_types::{content_hash, Configuration, ProjectId, Record, RecordId, TimelineId};
use serde::{Deserialize, Serialize};

use crate::auth::CoreAuth;
use crate::error::{ApiError, ApiResult};
use crate::AppState;

pub async fn health() -> impl IntoResponse {
    Json(serde_json::json!({ "status": "ok", "service": "ooo-api", "version": "0.1.0" }))
}

#[derive(Debug, Deserialize)]
pub struct CreateProjectBody {
    pub name: String,
    #[serde(default)]
    pub project_id: Option<ProjectId>,
}

#[derive(Debug, Serialize)]
pub struct CreateProjectResponse {
    pub project_id: ProjectId,
    pub name: String,
    pub default_timeline_id: TimelineId,
}

pub async fn create_project(
    State(state): State<AppState>,
    Json(body): Json<CreateProjectBody>,
) -> ApiResult<(StatusCode, Json<CreateProjectResponse>)> {
    let project_id = body
        .project_id
        .unwrap_or_else(|| format!("proj_{}", ulid::Ulid::new()));
    state.data.create_project(project_id.clone())?;
    Ok((
        StatusCode::CREATED,
        Json(CreateProjectResponse {
            project_id,
            name: body.name,
            default_timeline_id: "tl_main".to_string(),
        }),
    ))
}

#[derive(Debug, Serialize)]
pub struct GetProjectResponse {
    pub project_id: ProjectId,
    pub timelines: Vec<TimelineSummary>,
}

#[derive(Debug, Serialize)]
pub struct TimelineSummary {
    pub id: TimelineId,
    pub head: Option<RecordId>,
}

pub async fn get_project(
    State(state): State<AppState>,
    Path(project_id): Path<String>,
) -> ApiResult<Json<GetProjectResponse>> {
    let timelines = state.data.with_project_read(&project_id, |store| {
        Ok(store.timelines())
    })?;
    let summaries = if timelines.is_empty() {
        vec![TimelineSummary { id: "tl_main".to_string(), head: None }]
    } else {
        timelines
            .into_iter()
            .map(|(id, head)| TimelineSummary { id, head: Some(head) })
            .collect()
    };
    Ok(Json(GetProjectResponse {
        project_id,
        timelines: summaries,
    }))
}

#[derive(Debug, Serialize)]
pub struct SubmitRecordResponse {
    pub record_id: RecordId,
    pub timeline_head: RecordId,
    pub assigned_nodes: HashMap<String, String>,
}

pub async fn submit_record(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(record): Json<Record>,
) -> ApiResult<(StatusCode, Json<SubmitRecordResponse>)> {
    if record.project_id != project_id {
        return Err(ApiError(ooo_types::OooError::ProjectIdMismatch));
    }
    let timeline_id = record.timeline_id.clone();
    if !auth.allow_write(&project_id, &timeline_id) {
        return Err(ApiError(ooo_types::OooError::Forbidden));
    }
    // Mist: only owner/maintainer may advance tl_main (set main / merge land).
    if timeline_id == "tl_main" && !auth.allow_set_main(&project_id) {
        return Err(ApiError(ooo_types::OooError::Forbidden));
    }
    let record_id = state.data.with_project(&project_id, |store| store.append(record))?;
    let head = state
        .data
        .with_project_read(&project_id, |store| Ok(store.head(&timeline_id)))?
        .unwrap_or(record_id.clone());
    Ok((
        StatusCode::CREATED,
        Json(SubmitRecordResponse {
            record_id,
            timeline_head: head,
            assigned_nodes: HashMap::new(),
        }),
    ))
}

#[derive(Debug, Deserialize)]
pub struct ListRecordsQuery {
    #[serde(default = "default_timeline")]
    pub timeline: TimelineId,
}

fn default_timeline() -> TimelineId {
    "tl_main".to_string()
}

pub async fn list_records(
    State(state): State<AppState>,
    Path(project_id): Path<String>,
    Query(query): Query<ListRecordsQuery>,
) -> ApiResult<Json<Vec<Record>>> {
    let records = state.data.with_project_read(&project_id, |store| {
        store.list_timeline(&query.timeline)
    })?;
    Ok(Json(records))
}

pub async fn get_record(
    State(state): State<AppState>,
    Path((project_id, record_id)): Path<(String, String)>,
) -> ApiResult<Json<Record>> {
    let record = state
        .data
        .with_project_read(&project_id, |store| store.get(&record_id))?
        .ok_or_else(|| ApiError(ooo_types::OooError::RecordNotFound(record_id)))?;
    Ok(Json(record))
}

#[derive(Debug, Deserialize)]
pub struct ConfigurationQuery {
    #[serde(default = "default_timeline")]
    pub timeline: TimelineId,
    /// `head` (default) or a specific record id
    #[serde(default = "default_at")]
    pub at: String,
}

fn default_at() -> String {
    "head".to_string()
}

#[derive(Debug, Serialize)]
pub struct GetConfigurationResponse {
    pub configuration: Configuration,
    pub record_id: RecordId,
    pub records_replayed: usize,
}

fn materialize_configuration(
    records: &[Record],
    at: &str,
) -> Result<(Configuration, RecordId, usize), ApiError> {
    let (config, replayed) = if at == "head" {
        (replay(records), records.len())
    } else {
        if !records.iter().any(|r| r.id == at) {
            return Err(ApiError(ooo_types::OooError::RecordNotFound(at.to_string())));
        }
        let mut count = 0usize;
        for r in records {
            count += 1;
            if r.id == at {
                break;
            }
        }
        (replay_until(records, Some(at)), count)
    };
    let record_id = config
        .record_id
        .clone()
        .unwrap_or_else(|| "rec_unknown".to_string());
    Ok((config, record_id, replayed))
}

pub async fn get_configuration(
    State(state): State<AppState>,
    Path(project_id): Path<String>,
    Query(query): Query<ConfigurationQuery>,
) -> ApiResult<Json<GetConfigurationResponse>> {
    let records = state.data.with_project_read(&project_id, |store| {
        store.list_timeline(&query.timeline)
    })?;
    let (configuration, record_id, records_replayed) =
        materialize_configuration(&records, &query.at)?;
    Ok(Json(GetConfigurationResponse {
        configuration,
        record_id,
        records_replayed,
    }))
}

#[derive(Debug, Deserialize)]
pub struct PullConfigurationQuery {
    #[serde(default = "default_timeline")]
    pub timeline: TimelineId,
    #[serde(default = "default_at")]
    pub at: String,
    pub target_tool: String,
}

#[derive(Debug, Serialize)]
pub struct PullConfigurationResponse {
    pub configuration: Configuration,
    pub node_map: HashMap<String, String>,
    pub geometry_handles: HashMap<String, String>,
    pub record_id: RecordId,
    pub records_replayed: usize,
}

pub async fn pull_configuration(
    State(state): State<AppState>,
    Path(project_id): Path<String>,
    Query(query): Query<PullConfigurationQuery>,
) -> ApiResult<Json<PullConfigurationResponse>> {
    let records = state.data.with_project_read(&project_id, |store| {
        store.list_timeline(&query.timeline)
    })?;
    let (configuration, record_id, records_replayed) =
        materialize_configuration(&records, &query.at)?;
    let prefix = format!("{}:", query.target_tool);
    let node_map = state.data.with_project_read(&project_id, |store| {
        Ok(store.node_map_for_tool(&prefix))
    })?;
    Ok(Json(PullConfigurationResponse {
        configuration,
        node_map,
        geometry_handles: HashMap::new(),
        record_id,
        records_replayed,
    }))
}

#[derive(Debug, Deserialize)]
pub struct LineageQuery {
    #[serde(default = "default_timeline")]
    pub timeline: TimelineId,
    #[serde(default = "default_lineage_direction")]
    pub direction: String,
    pub record_id: Option<RecordId>,
    #[serde(default)]
    pub depth: Option<usize>,
}

fn default_lineage_direction() -> String {
    "timeline".to_string()
}

fn parse_direction(s: &str) -> Result<LineageDirection, ApiError> {
    match s {
        "ancestors" => Ok(LineageDirection::Ancestors),
        "descendants" => Ok(LineageDirection::Descendants),
        "timeline" => Ok(LineageDirection::Timeline),
        _ => Err(ApiError(ooo_types::OooError::BlobHashMismatch {
            expected: "ancestors | descendants | timeline".to_string(),
            actual: s.to_string(),
        })),
    }
}

#[derive(Debug, Serialize)]
pub struct LineageResponse {
    pub records: Vec<Record>,
    pub count: usize,
}

pub async fn get_lineage(
    State(state): State<AppState>,
    Path(project_id): Path<String>,
    Query(query): Query<LineageQuery>,
) -> ApiResult<Json<LineageResponse>> {
    let direction = parse_direction(&query.direction)?;
    let records = state.data.with_project_read(&project_id, |store| {
        store.list_timeline(&query.timeline)
    })?;
    let mut slice = slice_lineage(&records, query.record_id.as_ref(), direction);
    if let Some(depth) = query.depth {
        slice.truncate(depth);
    }
    let count = slice.len();
    Ok(Json(LineageResponse { records: slice, count }))
}

#[derive(Debug, Deserialize)]
pub struct HistoryQuery {
    #[serde(default = "default_timeline")]
    pub timeline: TimelineId,
}

#[derive(Debug, Serialize)]
pub struct HistoryResponse {
    pub entries: Vec<HistoryEntry>,
    pub timeline_head: Option<RecordId>,
}

/// Compact history list for MVP 1A panels (time, label, actor).
pub async fn get_history(
    State(state): State<AppState>,
    Path(project_id): Path<String>,
    Query(query): Query<HistoryQuery>,
) -> ApiResult<Json<HistoryResponse>> {
    let (records, head) = state.data.with_project_read(&project_id, |store| {
        let timeline = query.timeline.clone();
        Ok((
            store.list_timeline(&timeline)?,
            store.head(&timeline),
        ))
    })?;
    Ok(Json(HistoryResponse {
        entries: history_entries(&records),
        timeline_head: head,
    }))
}

/// Pool path: `sha256/ab/cdef...` → content hash `sha256:abcdef...`
pub fn pool_path_to_hash(pool_path: &str) -> Result<String, ApiError> {
    let parts: Vec<&str> = pool_path.trim_matches('/').split('/').collect();
    if parts.len() < 3 || parts[0] != "sha256" {
        return Err(ApiError(ooo_types::OooError::BlobHashMismatch {
            expected: "sha256/<shard>/<hex>".to_string(),
            actual: pool_path.to_string(),
        }));
    }
    let hex: String = parts[1..].concat();
    Ok(format!("sha256:{hex}"))
}

pub fn hash_to_pool_path(content_hash: &str) -> Result<String, ApiError> {
    let hex = content_hash
        .strip_prefix("sha256:")
        .ok_or_else(|| ApiError(ooo_types::OooError::BlobHashMismatch {
            expected: "sha256:<64 hex>".to_string(),
            actual: content_hash.to_string(),
        }))?;
    if hex.len() < 2 {
        return Err(ApiError(ooo_types::OooError::BlobHashMismatch {
            expected: "sha256:<64 hex>".to_string(),
            actual: content_hash.to_string(),
        }));
    }
    let (shard, rest) = hex.split_at(2);
    Ok(format!("sha256/{shard}/{rest}"))
}

pub async fn pool_head(
    State(state): State<AppState>,
    Path((project_id, pool_path)): Path<(String, String)>,
) -> ApiResult<StatusCode> {
    let hash = pool_path_to_hash(&pool_path)?;
    let exists = state
        .data
        .with_project_read(&project_id, |store| store.pool_has(&hash))?;
    if exists {
        Ok(StatusCode::OK)
    } else {
        Ok(StatusCode::NOT_FOUND)
    }
}

pub async fn pool_get(
    State(state): State<AppState>,
    Path((project_id, pool_path)): Path<(String, String)>,
) -> ApiResult<impl IntoResponse> {
    let hash = pool_path_to_hash(&pool_path)?;
    let bytes = state
        .data
        .with_project_read(&project_id, |store| store.pool_get(&hash))?;
    Ok((
        [(header::CONTENT_TYPE, "application/octet-stream")],
        bytes,
    ))
}

#[derive(Debug, Deserialize)]
pub struct PoolPutBody {
    #[serde(default)]
    pub content_hash: Option<String>,
    pub bytes_base64: String,
}

pub async fn pool_put(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path((project_id, pool_path)): Path<(String, String)>,
    Json(body): Json<PoolPutBody>,
) -> ApiResult<(StatusCode, Json<serde_json::Value>)> {
    // Any write-capable Mist role may upload blobs (contributor+ on branch path).
    if !auth.allow_write(&project_id, "tl_collab") {
        return Err(ApiError(ooo_types::OooError::Forbidden));
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(&body.bytes_base64)
        .map_err(|e| {
            ApiError(ooo_types::OooError::BlobHashMismatch {
                expected: "valid base64".to_string(),
                actual: e.to_string(),
            })
        })?;
    let hash = body.content_hash.unwrap_or_else(|| content_hash(&bytes));
    let path_hash = pool_path_to_hash(&pool_path)?;
    if path_hash != hash {
        return Err(ApiError(ooo_types::OooError::BlobHashMismatch {
            expected: path_hash,
            actual: hash,
        }));
    }
    state
        .data
        .with_project(&project_id, |store| store.pool_put(&hash, &bytes))?;
    let uri = format!("/v1/projects/{project_id}/pool/{}", hash_to_pool_path(&hash)?);
    Ok((
        StatusCode::CREATED,
        Json(serde_json::json!({ "uri": uri, "content_hash": hash })),
    ))
}

#[derive(Debug, Deserialize)]
pub struct ResolveNodeBody {
    pub native_ref: String,
    #[serde(default = "default_mint")]
    pub mint: bool,
}

fn default_mint() -> bool {
    true
}

#[derive(Debug, Serialize)]
pub struct ResolveNodeResponse {
    pub native_ref: String,
    pub node_id: String,
    pub minted: bool,
}

pub async fn resolve_node(
    State(state): State<AppState>,
    Path(project_id): Path<String>,
    Json(body): Json<ResolveNodeBody>,
) -> ApiResult<Json<ResolveNodeResponse>> {
    let (node_id, minted) = state.data.with_project(&project_id, |store| {
        if let Some(id) = store.lookup_node(&body.native_ref) {
            return Ok((id.clone(), false));
        }
        if body.mint {
            let id = store.resolve_node(&body.native_ref)?;
            return Ok((id, true));
        }
        Err(ooo_types::OooError::NodeNotFound(body.native_ref.clone()))
    })?;
    Ok(Json(ResolveNodeResponse {
        native_ref: body.native_ref,
        node_id,
        minted,
    }))
}
