mod auth;
mod error;
mod http_meta;
mod mist;
mod rate_limit;
mod routes;
mod trace;

pub use error::ApiError;

use std::net::SocketAddr;
use std::sync::Arc;

use axum::routing::{get, post, put};
use axum::Router;
use ooo_store::DataRoot;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;

use mist::MistState;
use trace::TraceState;

#[derive(Clone)]
pub struct AppState {
    pub data: Arc<DataRoot>,
    pub mist: Arc<MistState>,
    pub trace: Arc<TraceState>,
}

pub fn router(data: DataRoot) -> Router {
    let trace = TraceState::with_root(data.root());
    let state = AppState {
        data: Arc::new(data),
        mist: Arc::new(MistState::new()),
        trace: Arc::new(trace),
    };
    Router::new()
        .route("/health", get(routes::health))
        .route("/v1/projects", post(routes::create_project))
        .route("/v1/projects/{project_id}", get(routes::get_project))
        .route(
            "/v1/projects/{project_id}/records",
            post(routes::submit_record).get(routes::list_records),
        )
        .route(
            "/v1/projects/{project_id}/records/{record_id}",
            get(routes::get_record),
        )
        .route(
            "/v1/projects/{project_id}/configuration",
            get(routes::get_configuration),
        )
        .route(
            "/v1/projects/{project_id}/pull-configuration",
            get(routes::pull_configuration),
        )
        .route(
            "/v1/projects/{project_id}/lineage",
            get(routes::get_lineage),
        )
        .route(
            "/v1/projects/{project_id}/history",
            get(routes::get_history),
        )
        .route(
            "/v1/projects/{project_id}/pool/{*pool_path}",
            get(routes::pool_get).head(routes::pool_head).post(routes::pool_put),
        )
        .route(
            "/v1/projects/{project_id}/nodes/resolve",
            post(routes::resolve_node),
        )
        .route(
            "/v1/projects/{project_id}/zips",
            get(routes::list_zips).post(routes::create_zip),
        )
        .route(
            "/v1/projects/{project_id}/zips/{zip_id}",
            axum::routing::patch(routes::patch_zip),
        )
        // ADR-005: local-first sync push / pull
        .route(
            "/v1/projects/{project_id}/sync/push",
            post(routes::sync_push),
        )
        .route(
            "/v1/projects/{project_id}/sync/pull",
            post(routes::sync_pull),
        )
        .route(
            "/v1/projects/{project_id}/markers",
            get(routes::list_markers).post(routes::create_marker),
        )
        // Mist Phase 2: presence + tip observe
        .route(
            "/v1/projects/{project_id}/presence",
            get(mist::get_presence).post(mist::post_presence),
        )
        // Mist V7: force-eject seats after ACL revoke
        .route(
            "/v1/projects/{project_id}/live/eject",
            post(mist::eject_live_user),
        )
        // Mist ADR-015: composition + vault tip (main fan-out)
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/composition",
            get(mist::get_composition).post(mist::put_composition),
        )
        .route(
            "/v1/projects/{project_id}/vault-tip",
            post(mist::post_vault_tip),
        )
        // Mist Phase 3: live session (2 mutators + observe)
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/live",
            get(mist::get_open_live).post(mist::create_live),
        )
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/live/{session_id}/join",
            post(mist::join_live),
        )
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/live/{session_id}/heartbeat",
            post(mist::heartbeat_live),
        )
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/live/{session_id}/leave",
            post(mist::leave_live),
        )
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/live/{session_id}/checkpoint",
            post(mist::checkpoint_live),
        )
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/live/{session_id}/ops",
            get(mist::get_live_ops).post(mist::post_live_ops),
        )
        .route(
            "/v1/projects/{project_id}/documents/{document_id}/live/{session_id}/ws",
            get(mist::live_ws),
        )
        // Trace ADR-017: pad (push / flip / carry)
        .route(
            "/v1/projects/{project_id}/sheets/{sheet_id}/trace-stack",
            get(trace::get_trace_stack).put(trace::put_trace_stack),
        )
        .route(
            "/v1/projects/{project_id}/sheets/{sheet_id}/trace-stack/push",
            post(trace::post_trace_push),
        )
        .route(
            "/v1/projects/{project_id}/sheets/{sheet_id}/trace-stack/flip",
            post(trace::post_trace_flip),
        )
        .route(
            "/v1/projects/{project_id}/sheets/{sheet_id}/trace-stack/carry-forward",
            post(trace::post_trace_carry),
        )
        .with_state(state)
        .layer(axum::middleware::from_fn(rate_limit::limit_mutates))
        .layer(axum::middleware::from_fn(auth::require_core_token))
        .layer(axum::middleware::from_fn(http_meta::attach_request_meta))
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
}

/// Bind and serve the OOO HTTP API (blocks until shutdown).
pub async fn serve(data: DataRoot, addr: SocketAddr) -> std::io::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "ooo_api=info,tower_http=info".into()),
        )
        .init();

    let app = router(data);
    let listener = tokio::net::TcpListener::bind(addr).await?;
    tracing::info!("OOO API listening on http://{addr}");
    axum::serve(listener, app).await
}

#[cfg(test)]
mod tests;
#[cfg(test)]
mod mist_tests;
#[cfg(test)]
mod trace_tests;
