use std::collections::HashMap;
use std::path::{Path as FsPath, PathBuf};

use axum::extract::{Path, Query, State};
use axum::http::{header, HeaderMap, StatusCode};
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
use crate::http_meta::API_VERSION;
use crate::AppState;

fn deny_read(auth: &CoreAuth, project_id: &str) -> ApiResult<()> {
    if auth.allow_read(project_id) {
        Ok(())
    } else {
        Err(ApiError(ooo_types::OooError::Forbidden))
    }
}

fn deny_any_write(auth: &CoreAuth, project_id: &str) -> ApiResult<()> {
    if auth.allow_write(project_id, "tl_main") || auth.allow_write(project_id, "tl_collab") {
        Ok(())
    } else {
        Err(ApiError(ooo_types::OooError::Forbidden))
    }
}

/// Probe that the Core data dir exists and can create/write/delete a marker file.
fn probe_data_dir_writable(root: &FsPath) -> bool {
    if let Err(err) = std::fs::create_dir_all(root) {
        tracing::warn!(?err, path = %root.display(), "health: cannot create data dir");
        return false;
    }
    let marker = root.join(".ooo-health-write");
    match std::fs::write(&marker, b"ok") {
        Ok(()) => {
            let _ = std::fs::remove_file(&marker);
            true
        }
        Err(err) => {
            tracing::warn!(?err, path = %marker.display(), "health: data dir not writable");
            false
        }
    }
}

pub async fn health(State(state): State<AppState>) -> impl IntoResponse {
    let git_commit = std::env::var("RENDER_GIT_COMMIT")
        .or_else(|_| std::env::var("GIT_COMMIT"))
        .unwrap_or_else(|_| "unknown".into());
    let data_dir: PathBuf = state.data.root().to_path_buf();
    let disk_writable = probe_data_dir_writable(&data_dir);
    let ha_profile = std::env::var("OOO_HA_PROFILE")
        .unwrap_or_else(|_| "ephemeral".into())
        .trim()
        .to_ascii_lowercase();
    let durable = ha_profile == "durable_single";
    let require_disk = std::env::var("OOO_REQUIRE_DISK_WRITABLE")
        .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
        .unwrap_or(false);

    let status = if disk_writable { "ok" } else { "degraded" };
    let code = if !disk_writable && require_disk {
        StatusCode::SERVICE_UNAVAILABLE
    } else {
        StatusCode::OK
    };

    (
        code,
        Json(serde_json::json!({
            "status": status,
            "service": "ooo-api",
            "version": API_VERSION,
            "git_commit": git_commit,
            "data_dir": data_dir.display().to_string(),
            "disk_writable": disk_writable,
            "ha_profile": ha_profile,
            // Presence of these keys proves the Phase A/B Core binary is live.
            "features": {
                "trace_persist": true,
                "ha_durable_single": durable,
            },
        })),
    )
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
    let existed = state.data.project_exists(&project_id);
    if !existed {
        state.data.create_project(project_id.clone())?;
    }
    Ok((
        if existed {
            StatusCode::OK
        } else {
            StatusCode::CREATED
        },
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
) -> ApiResult<Json<GetProjectResponse>> {
    deny_read(&auth, &project_id)?;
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
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub concurrent: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auto_fork_timeline: Option<TimelineId>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forked_from: Option<RecordId>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub original_timeline: Option<TimelineId>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub original_timeline_head: Option<RecordId>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    pub idempotent: bool,
}

pub async fn submit_record(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    headers: HeaderMap,
    Json(record): Json<Record>,
) -> ApiResult<(StatusCode, Json<SubmitRecordResponse>)> {
    if record.project_id != project_id {
        return Err(ApiError(ooo_types::OooError::ProjectIdMismatch));
    }
    if let Some(key) = headers
        .get("idempotency-key")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        if key != record.id {
            return Err(ApiError(ooo_types::OooError::InvalidRequest(
                "Idempotency-Key must equal record.id".into(),
            )));
        }
    }
    let timeline_id = record.timeline_id.clone();
    if !auth.allow_write(&project_id, &timeline_id) {
        return Err(ApiError(ooo_types::OooError::Forbidden));
    }
    // Mist: only owner/maintainer may advance tl_main (set main / merge land).
    if timeline_id == "tl_main" && !auth.allow_set_main(&project_id) {
        return Err(ApiError(ooo_types::OooError::Forbidden));
    }
    let outcome = state.data.with_project(&project_id, |store| store.append(record))?;
    let status = if outcome.idempotent {
        StatusCode::OK
    } else {
        StatusCode::CREATED
    };
    Ok((
        status,
        Json(SubmitRecordResponse {
            record_id: outcome.record_id.clone(),
            timeline_head: outcome.timeline_head,
            assigned_nodes: HashMap::new(),
            concurrent: outcome.concurrent,
            auto_fork_timeline: if outcome.concurrent {
                Some(outcome.timeline_id)
            } else {
                None
            },
            forked_from: outcome.forked_from,
            original_timeline: outcome.original_timeline,
            original_timeline_head: outcome.original_timeline_head,
            code: if outcome.concurrent {
                Some("CONCURRENT_SUBMIT".into())
            } else {
                None
            },
            idempotent: outcome.idempotent,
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Query(query): Query<ListRecordsQuery>,
) -> ApiResult<Json<Vec<Record>>> {
    deny_read(&auth, &project_id)?;
    let records = state.data.with_project_read(&project_id, |store| {
        store.list_timeline(&query.timeline)
    })?;
    Ok(Json(records))
}

pub async fn get_record(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path((project_id, record_id)): Path<(String, String)>,
) -> ApiResult<Json<Record>> {
    deny_read(&auth, &project_id)?;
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Query(query): Query<ConfigurationQuery>,
) -> ApiResult<Json<GetConfigurationResponse>> {
    deny_read(&auth, &project_id)?;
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Query(query): Query<PullConfigurationQuery>,
) -> ApiResult<Json<PullConfigurationResponse>> {
    deny_read(&auth, &project_id)?;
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Query(query): Query<LineageQuery>,
) -> ApiResult<Json<LineageResponse>> {
    deny_read(&auth, &project_id)?;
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Query(query): Query<HistoryQuery>,
) -> ApiResult<Json<HistoryResponse>> {
    deny_read(&auth, &project_id)?;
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path((project_id, pool_path)): Path<(String, String)>,
) -> ApiResult<StatusCode> {
    deny_read(&auth, &project_id)?;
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path((project_id, pool_path)): Path<(String, String)>,
) -> ApiResult<impl IntoResponse> {
    deny_read(&auth, &project_id)?;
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
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<ResolveNodeBody>,
) -> ApiResult<Json<ResolveNodeResponse>> {
    if body.mint {
        deny_any_write(&auth, &project_id)?;
    } else {
        deny_read(&auth, &project_id)?;
    }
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

// ---------- Zip / rejoin (Marriage + cross-vault propose) ----------

#[derive(Debug, Deserialize)]
pub struct CreateZipBody {
    #[serde(default)]
    pub id: Option<String>,
    /// "marriage" (default) or "cross_vault"
    #[serde(default)]
    pub kind: Option<String>,
    #[serde(default)]
    pub source_project_id: Option<ProjectId>,
    pub child_timeline_id: TimelineId,
    pub parent_timeline_id: TimelineId,
    #[serde(default)]
    pub fork_record_id: Option<RecordId>,
    #[serde(default)]
    pub child_head: Option<RecordId>,
    #[serde(default)]
    pub parent_base: Option<RecordId>,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub note: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ListZipsResponse {
    pub zips: Vec<ooo_store::ZipRequest>,
}

#[derive(Debug, Deserialize)]
pub struct PatchZipBody {
    pub status: String,
    #[serde(default)]
    pub result_head: Option<RecordId>,
}

pub async fn list_zips(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
) -> ApiResult<Json<ListZipsResponse>> {
    deny_read(&auth, &project_id)?;
    if !state.data.project_exists(&project_id) {
        return Err(ApiError(ooo_types::OooError::ProjectNotFound(project_id)));
    }
    let dir = state.data.project_dir(&project_id);
    let zips = ooo_store::list_zips(&dir)?;
    Ok(Json(ListZipsResponse { zips }))
}

pub async fn create_zip(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<CreateZipBody>,
) -> ApiResult<(StatusCode, Json<ooo_store::ZipRequest>)> {
    deny_any_write(&auth, &project_id)?;
    if !state.data.project_exists(&project_id) {
        return Err(ApiError(ooo_types::OooError::ProjectNotFound(project_id)));
    }
    let kind = match body.kind.as_deref().unwrap_or("marriage") {
        "cross_vault" => ooo_store::ZipKind::CrossVault,
        _ => ooo_store::ZipKind::Marriage,
    };
    let zip = ooo_store::ZipRequest {
        id: body.id.unwrap_or_default(),
        kind,
        status: ooo_store::ZipStatus::Open,
        host_project_id: project_id.clone(),
        source_project_id: body.source_project_id,
        child_timeline_id: body.child_timeline_id,
        parent_timeline_id: body.parent_timeline_id,
        fork_record_id: body.fork_record_id,
        child_head: body.child_head,
        parent_base: body.parent_base,
        result_head: None,
        title: body.title,
        note: body.note,
        created_at: {
            use std::time::{SystemTime, UNIX_EPOCH};
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs().to_string())
                .unwrap_or_else(|_| "0".into())
        },
        resolved_at: None,
    };
    let dir = state.data.project_dir(&project_id);
    let created = ooo_store::create_zip(&dir, zip)?;
    Ok((StatusCode::CREATED, Json(created)))
}

pub async fn patch_zip(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path((project_id, zip_id)): Path<(String, String)>,
    Json(body): Json<PatchZipBody>,
) -> ApiResult<Json<ooo_store::ZipRequest>> {
    deny_any_write(&auth, &project_id)?;
    if !state.data.project_exists(&project_id) {
        return Err(ApiError(ooo_types::OooError::ProjectNotFound(project_id)));
    }
    let status = match body.status.as_str() {
        "accepted" => ooo_store::ZipStatus::Accepted,
        "declined" => ooo_store::ZipStatus::Declined,
        "conflicted" => ooo_store::ZipStatus::Conflicted,
        "open" => ooo_store::ZipStatus::Open,
        _ => return Err(ApiError(ooo_types::OooError::ProjectIdMismatch)),
    };
    let dir = state.data.project_dir(&project_id);
    let updated = ooo_store::update_zip_status(&dir, &zip_id, status, body.result_head)?;
    Ok(Json(updated))
}

// --- ADR-005 sync push / pull -------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct SyncBlobPart {
    pub content_hash: String,
    /// Raw bytes base64-encoded.
    pub bytes_b64: String,
}

#[derive(Debug, Deserialize)]
pub struct SyncPushRequest {
    pub peer_id: String,
    #[serde(default = "default_timeline")]
    pub timeline_id: TimelineId,
    #[serde(default)]
    pub records: Vec<Record>,
    #[serde(default)]
    pub blobs: Vec<SyncBlobPart>,
}

#[derive(Debug, Serialize)]
pub struct SyncPushResponse {
    pub ack_cursor: Option<RecordId>,
    pub accepted_record_ids: Vec<RecordId>,
    pub remapped_ids: HashMap<String, String>,
    pub assigned_nodes: HashMap<String, String>,
}

pub async fn sync_push(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<SyncPushRequest>,
) -> ApiResult<Json<SyncPushResponse>> {
    if !auth.allow_write(&project_id, &body.timeline_id) {
        return Err(ApiError(ooo_types::OooError::Forbidden));
    }
    if !state.data.project_exists(&project_id) {
        return Err(ApiError(ooo_types::OooError::ProjectNotFound(project_id)));
    }

    let mut remapped = HashMap::new();
    let mut accepted = Vec::new();

    // Store blobs first (dedup via pool_has).
    state.data.with_project(&project_id, |store| {
        for blob in &body.blobs {
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(blob.bytes_b64.as_bytes())
                .map_err(|e| {
                    ooo_types::OooError::Io(std::io::Error::new(
                        std::io::ErrorKind::InvalidData,
                        e.to_string(),
                    ))
                })?;
            let computed = content_hash(&bytes);
            if computed != blob.content_hash {
                return Err(ooo_types::OooError::BlobHashMismatch {
                    expected: blob.content_hash.clone(),
                    actual: computed,
                });
            }
            if !store.pool_has(&blob.content_hash)? {
                store.pool_put(&blob.content_hash, &bytes)?;
            }
        }
        Ok(())
    })?;

    for mut record in body.records {
        if record.project_id != project_id {
            return Err(ApiError(ooo_types::OooError::ProjectIdMismatch));
        }
        let client_id = record.id.clone();
        // Remap temporary local ids when the id already exists on the server.
        if client_id.starts_with("rec_local_") {
            let exists = state
                .data
                .with_project_read(&project_id, |store| Ok(store.get(&client_id)?.is_some()))?;
            if exists {
                let new_id = format!("rec_sync_{}", uuid_lite());
                remapped.insert(client_id.clone(), new_id.clone());
                record.id = new_id;
            }
        }

        let outcome = state
            .data
            .with_project(&project_id, |store| store.append(record))?;
        accepted.push(outcome.record_id.clone());
        if client_id != outcome.record_id {
            remapped.entry(client_id).or_insert(outcome.record_id);
        }
    }

    let ack = accepted.last().cloned().or_else(|| {
        state
            .data
            .with_project_read(&project_id, |store| Ok(store.head(&body.timeline_id)))
            .ok()
            .flatten()
    });

    if let Some(cursor) = ack.clone() {
        state.data.with_project(&project_id, |store| {
            store.sync_cursor_set(&body.peer_id, &body.timeline_id, cursor)
        })?;
    }

    Ok(Json(SyncPushResponse {
        ack_cursor: ack,
        accepted_record_ids: accepted,
        remapped_ids: remapped,
        assigned_nodes: HashMap::new(),
    }))
}

#[derive(Debug, Deserialize)]
pub struct SyncPullRequest {
    pub peer_id: String,
    #[serde(default = "default_timeline")]
    pub timeline_id: TimelineId,
    pub since_cursor: Option<RecordId>,
}

#[derive(Debug, Serialize)]
pub struct SyncPullResponse {
    pub records: Vec<Record>,
    pub cursor: Option<RecordId>,
    pub missing_blob_hashes: Vec<String>,
}

pub async fn sync_pull(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<SyncPullRequest>,
) -> ApiResult<Json<SyncPullResponse>> {
    if !auth.allow_read(&project_id) {
        return Err(ApiError(ooo_types::OooError::Forbidden));
    }
    if !state.data.project_exists(&project_id) {
        return Err(ApiError(ooo_types::OooError::ProjectNotFound(project_id)));
    }

    let since = body.since_cursor.clone().or_else(|| {
        state
            .data
            .with_project_read(&project_id, |store| {
                Ok(store.sync_cursor_get(&body.peer_id, &body.timeline_id))
            })
            .ok()
            .flatten()
    });

    let records = state.data.with_project_read(&project_id, |store| {
        store.records_since(&body.timeline_id, since.as_ref())
    })?;

    let mut missing = Vec::new();
    for rec in &records {
        for hash in &rec.pending_blobs {
            let has = state
                .data
                .with_project_read(&project_id, |store| store.pool_has(hash))?;
            if !has {
                missing.push(hash.clone());
            }
        }
    }

    let cursor = records
        .last()
        .map(|r| r.id.clone())
        .or(since)
        .or_else(|| {
            state
                .data
                .with_project_read(&project_id, |store| Ok(store.head(&body.timeline_id)))
                .ok()
                .flatten()
        });

    if let Some(c) = cursor.clone() {
        let _ = state.data.with_project(&project_id, |store| {
            store.sync_cursor_set(&body.peer_id, &body.timeline_id, c)
        });
    }

    Ok(Json(SyncPullResponse {
        records,
        cursor,
        missing_blob_hashes: missing,
    }))
}

fn uuid_lite() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("{nanos:x}")
}

#[derive(Debug, Serialize)]
pub struct ListMarkersResponse {
    pub markers: Vec<ooo_store::Marker>,
}

#[derive(Debug, Deserialize)]
pub struct CreateMarkerBody {
    pub record_id: RecordId,
    pub name: String,
    #[serde(default)]
    pub timeline_id: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub pin: Option<bool>,
    #[serde(default)]
    pub kind: Option<String>,
}

pub async fn list_markers(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
) -> ApiResult<Json<ListMarkersResponse>> {
    deny_read(&auth, &project_id)?;
    if !state.data.project_exists(&project_id) {
        return Err(ApiError(ooo_types::OooError::ProjectNotFound(project_id)));
    }
    let dir = state.data.project_dir(&project_id);
    let markers = ooo_store::list_markers(&dir)?;
    Ok(Json(ListMarkersResponse { markers }))
}

pub async fn create_marker(
    State(state): State<AppState>,
    axum::Extension(auth): axum::Extension<CoreAuth>,
    Path(project_id): Path<String>,
    Json(body): Json<CreateMarkerBody>,
) -> ApiResult<(StatusCode, Json<ooo_store::Marker>)> {
    deny_any_write(&auth, &project_id)?;
    if !state.data.project_exists(&project_id) {
        return Err(ApiError(ooo_types::OooError::ProjectNotFound(project_id)));
    }
    // Tip must exist so Seal pin is not hollow.
    let record_ok = state.data.with_project_read(&project_id, |store| {
        store.get(&body.record_id).map(|r| r.is_some())
    })?;
    if !record_ok {
        return Err(ApiError(ooo_types::OooError::RecordNotFound(
            body.record_id.clone(),
        )));
    }
    let kind = match body.kind.as_deref().unwrap_or("echo_seal") {
        "other" => ooo_store::MarkerKind::Other,
        _ => ooo_store::MarkerKind::EchoSeal,
    };
    let created_at = {
        use std::time::{SystemTime, UNIX_EPOCH};
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| {
                let secs = d.as_secs();
                format!("{secs}")
            })
            .unwrap_or_else(|_| "0".into())
    };
    let marker = ooo_store::Marker {
        id: String::new(),
        project_id: project_id.clone(),
        record_id: body.record_id,
        name: body.name,
        kind,
        pin: body.pin.unwrap_or(true),
        timeline_id: body.timeline_id,
        description: body.description,
        created_at,
    };
    let dir = state.data.project_dir(&project_id);
    let created = ooo_store::upsert_marker(&dir, marker)?;
    Ok((StatusCode::CREATED, Json(created)))
}
