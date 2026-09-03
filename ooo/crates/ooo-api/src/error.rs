use axum::http::{header, HeaderValue, StatusCode};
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
        let code = self.0.code();
        let status = match &self.0 {
            OooError::ProjectNotFound(_)
            | OooError::NodeNotFound(_)
            | OooError::RecordNotFound(_) => StatusCode::NOT_FOUND,
            OooError::PredecessorNotFound(_)
            | OooError::TimelineConflict { .. }
            | OooError::ConcurrentSubmit { .. }
            | OooError::ProjectExists(_) => StatusCode::CONFLICT,
            OooError::ProjectIdMismatch
            | OooError::BlobHashMismatch { .. }
            | OooError::InvalidRequest(_)
            | OooError::Serde(_) => StatusCode::BAD_REQUEST,
            OooError::Forbidden => StatusCode::FORBIDDEN,
            OooError::RateLimited { .. } => StatusCode::TOO_MANY_REQUESTS,
            OooError::Io(_) => StatusCode::INTERNAL_SERVER_ERROR,
        };
        let mut response = (
            status,
            Json(json!({
                "error": self.0.to_string(),
                "code": code,
            })),
        )
            .into_response();
        if let OooError::RateLimited { retry_after_secs } = self.0 {
            if let Ok(v) = HeaderValue::from_str(&retry_after_secs.to_string()) {
                response.headers_mut().insert(header::RETRY_AFTER, v);
            }
        }
        response
    }
}

pub type ApiResult<T> = Result<T, ApiError>;
