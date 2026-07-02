//! Bearer-token gate for the hosted Core.
//!
//! When `OOO_CORE_AUTH_SECRET` is set, every route except `/health` requires
//! `Authorization: Bearer v1.<exp_unix>.<subject>.<sig>` where
//! `sig = base64url_nopad(HMAC_SHA256(secret, "v1.<exp_unix>.<subject>"))`.
//! Tokens are minted by the Esi platform for active subscribers only, so a
//! cancelled subscription stops working as soon as its token expires.
//! When the secret is unset (local dev), all requests pass.

use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::extract::Request;
use axum::http::{header, StatusCode};
use axum::middleware::Next;
use axum::response::Response;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use hmac::{Hmac, Mac};
use sha2::Sha256;

fn auth_secret() -> Option<&'static str> {
    static SECRET: OnceLock<Option<String>> = OnceLock::new();
    SECRET
        .get_or_init(|| match std::env::var("OOO_CORE_AUTH_SECRET") {
            Ok(s) if !s.trim().is_empty() => Some(s.trim().to_string()),
            _ => None,
        })
        .as_deref()
}

pub async fn require_core_token(req: Request, next: Next) -> Result<Response, StatusCode> {
    let Some(secret) = auth_secret() else {
        return Ok(next.run(req).await);
    };
    if req.uri().path() == "/health" {
        return Ok(next.run(req).await);
    }

    let bearer = req
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .unwrap_or("");

    if verify_token(bearer, secret) {
        Ok(next.run(req).await)
    } else {
        Err(StatusCode::UNAUTHORIZED)
    }
}

fn verify_token(token: &str, secret: &str) -> bool {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 4 || parts[0] != "v1" {
        return false;
    }
    let Ok(exp) = parts[1].parse::<u64>() else {
        return false;
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(u64::MAX);
    if exp < now {
        return false;
    }

    let Ok(sig) = URL_SAFE_NO_PAD.decode(parts[3]) else {
        return false;
    };
    let msg = format!("v1.{}.{}", parts[1], parts[2]);
    let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes())
        .expect("HMAC accepts any key length");
    mac.update(msg.as_bytes());
    // verify_slice is constant-time, preventing signature timing attacks.
    mac.verify_slice(&sig).is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mint(secret: &str, exp: u64, sub: &str) -> String {
        let msg = format!("v1.{exp}.{sub}");
        let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).unwrap();
        mac.update(msg.as_bytes());
        let sig = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());
        format!("{msg}.{sig}")
    }

    fn future_exp() -> u64 {
        SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs() + 3600
    }

    #[test]
    fn accepts_valid_token() {
        let token = mint("s3cret", future_exp(), "user_1");
        assert!(verify_token(&token, "s3cret"));
    }

    #[test]
    fn rejects_wrong_secret() {
        let token = mint("other", future_exp(), "user_1");
        assert!(!verify_token(&token, "s3cret"));
    }

    #[test]
    fn rejects_expired_token() {
        let token = mint("s3cret", 1000, "user_1");
        assert!(!verify_token(&token, "s3cret"));
    }

    #[test]
    fn rejects_tampered_subject() {
        let token = mint("s3cret", future_exp(), "user_1").replace("user_1", "user_2");
        assert!(!verify_token(&token, "s3cret"));
    }

    #[test]
    fn rejects_garbage() {
        assert!(!verify_token("", "s3cret"));
        assert!(!verify_token("v1.notanumber.sub.sig", "s3cret"));
        assert!(!verify_token("v2.99999999999.sub.sig", "s3cret"));
    }
}
