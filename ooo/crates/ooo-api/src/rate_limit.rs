//! Per-user mutate cap for hosted Core (`OOO_CORE_AUTH_SECRET` set).
//! Local / test (no secret) defaults to unlimited so CAD journal flush is never stalled.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

use axum::extract::Request;
use axum::http::Method;
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};

use ooo_types::OooError;

use crate::auth::CoreAuth;
use crate::error::ApiError;

struct Window {
    minute_epoch: u64,
    count: u32,
}

fn windows() -> &'static Mutex<HashMap<String, Window>> {
    static WINDOWS: OnceLock<Mutex<HashMap<String, Window>>> = OnceLock::new();
    WINDOWS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn hosted_secret_set() -> bool {
    std::env::var("OOO_CORE_AUTH_SECRET")
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false)
}

/// 0 = disabled. Hosted default 600/min/user (~10 mutate RPS). Override with env.
pub fn mutate_limit_per_minute() -> u32 {
    if let Ok(raw) = std::env::var("OOO_RATE_LIMIT_MUTATE_PER_MINUTE") {
        return raw.parse().unwrap_or(0);
    }
    if hosted_secret_set() {
        600
    } else {
        0
    }
}

pub fn allow_mutate(key: &str, limit: u32) -> Result<(), u32> {
    if limit == 0 {
        return Ok(());
    }
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let minute = now / 60;
    let mut map = windows().lock().expect("rate limit lock");
    let entry = map.entry(key.to_string()).or_insert(Window {
        minute_epoch: minute,
        count: 0,
    });
    if entry.minute_epoch != minute {
        entry.minute_epoch = minute;
        entry.count = 0;
    }
    if entry.count >= limit {
        let retry = 60u32.saturating_sub((now % 60) as u32).max(1);
        return Err(retry);
    }
    entry.count += 1;
    Ok(())
}

pub async fn limit_mutates(req: Request, next: Next) -> Response {
    let limit = mutate_limit_per_minute();
    if limit == 0 || req.uri().path() == "/health" {
        return next.run(req).await;
    }
    let mutating = matches!(
        *req.method(),
        Method::POST | Method::PUT | Method::PATCH | Method::DELETE
    );
    if !mutating {
        return next.run(req).await;
    }
    let key = req
        .extensions()
        .get::<CoreAuth>()
        .map(|a| {
            if a.user_id.is_empty() {
                "open".to_string()
            } else {
                format!("user:{}", a.user_id)
            }
        })
        .unwrap_or_else(|| "unknown".to_string());
    if let Err(retry_after_secs) = allow_mutate(&key, limit) {
        return ApiError(OooError::RateLimited { retry_after_secs }).into_response();
    }
    next.run(req).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unlimited_when_zero() {
        assert!(allow_mutate("t-zero", 0).is_ok());
    }

    #[test]
    fn rejects_after_limit() {
        let key = format!("t-cap-{}", ulid::Ulid::new());
        assert!(allow_mutate(&key, 2).is_ok());
        assert!(allow_mutate(&key, 2).is_ok());
        assert!(allow_mutate(&key, 2).is_err());
    }
}
