//! Request correlation + API version headers (Google AIP / Stripe style).
//! Does not publish a public API. First-party clients and a future public API share this wire.

use axum::extract::Request;
use axum::http::{HeaderName, HeaderValue};
use axum::middleware::Next;
use axum::response::Response;
use ulid::Ulid;

pub const API_VERSION: &str = "0.1.0";

pub static X_REQUEST_ID: HeaderName = HeaderName::from_static("x-request-id");
pub static X_OOO_API_VERSION: HeaderName = HeaderName::from_static("x-ooo-api-version");

pub async fn attach_request_meta(req: Request, next: Next) -> Response {
    let incoming = req
        .headers()
        .get(&X_REQUEST_ID)
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.chars().take(128).collect::<String>())
        .unwrap_or_else(|| Ulid::new().to_string());

    let mut res = next.run(req).await;
    if let Ok(v) = HeaderValue::from_str(&incoming) {
        res.headers_mut().insert(X_REQUEST_ID.clone(), v);
    }
    if let Ok(v) = HeaderValue::from_str(API_VERSION) {
        res.headers_mut().insert(X_OOO_API_VERSION.clone(), v);
    }
    res
}
