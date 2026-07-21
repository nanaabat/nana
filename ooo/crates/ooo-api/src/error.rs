use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use ooo_types::OooError;
use serde_json::json;

pub struct ApiError(pub OooError);

impl From<OooError> for ApiError {
    fn from(value: OooError) -> Self {
        Self(value)
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let status = match &self.0 {
            OooError::ProjectNotFound(_)
            | OooError::NodeNotFound(_)
            | OooError::RecordNotFound(_) => StatusCode::NOT_FOUND,
            OooError::PredecessorNotFound(_)
            | OooError::TimelineConflict { .. }
            | OooError::ConcurrentSubmit { .. } => StatusCode::CONFLICT,
            OooError::ProjectIdMismatch
            | OooError::BlobHashMismatch { .. }
            | OooError::ProjectExists(_) => StatusCode::BAD_REQUEST,
            OooError::Forbidden => StatusCode::FORBIDDEN,
            OooError::Serde(_) => StatusCode::BAD_REQUEST,
            OooError::Io(_) => StatusCode::INTERNAL_SERVER_ERROR,
        };
        let body = Json(json!({ "error": self.0.to_string() }));
        (status, body).into_response()
    }
}

pub type ApiResult<T> = Result<T, ApiError>;
