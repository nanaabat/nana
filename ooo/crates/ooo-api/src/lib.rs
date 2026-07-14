mod auth;
mod error;
mod routes;

pub use error::ApiError;

use std::net::SocketAddr;
use std::sync::Arc;

use axum::routing::{get, post};
use axum::Router;
use ooo_store::DataRoot;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;

#[derive(Clone)]
pub struct AppState {
    pub data: Arc<DataRoot>,
}

pub fn router(data: DataRoot) -> Router {
    let state = AppState {
        data: Arc::new(data),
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
        .with_state(state)
        .layer(axum::middleware::from_fn(auth::require_core_token))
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
