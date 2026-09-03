//! Bearer-token gate for the hosted Core.
//!
//! When `OOO_CORE_AUTH_SECRET` is set, every route except `/health` requires
//! `Authorization: Bearer …` (v1 solo or v2 Mist claims). Tokens are minted by
//! the Esi platform. When the secret is unset (local dev), all requests pass
//! with an open [`CoreAuth`].

use std::collections::HashMap;
use std::sync::OnceLock;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::extract::Request;
use axum::http::{header, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use hmac::{Hmac, Mac};
use sha2::Sha256;

type HmacSha256 = Hmac<Sha256>;

fn auth_secret() -> Option<&'static str> {
    static SECRET: OnceLock<Option<String>> = OnceLock::new();
    SECRET
        .get_or_init(|| match std::env::var("OOO_CORE_AUTH_SECRET") {
            Ok(s) if !s.trim().is_empty() => Some(s.trim().to_string()),
            _ => None,
        })
        .as_deref()
}

/// Per-request auth context injected by [`require_core_token`].
#[derive(Debug, Clone)]
pub struct CoreAuth {
    /// When true (no secret / legacy v1), vault ACL checks are skipped.
    open: bool,
    /// User id from v2 claims (or v1 subject). Empty when open.
    pub user_id: String,
    /// Mist vault_id → role (owner | maintainer | contributor | reviewer | viewer).
    vaults: HashMap<String, String>,
}

impl CoreAuth {
    pub fn open() -> Self {
        Self {
            open: true,
            user_id: String::new(),
            vaults: HashMap::new(),
        }
    }

    pub fn from_v1(user_id: &str) -> Self {
        // Legacy solo subscriber token: Core accepts but does not enforce per-vault ACL.
        Self {
            open: true,
            user_id: user_id.to_string(),
            vaults: HashMap::new(),
        }
    }

    pub fn from_vaults(user_id: &str, vaults: HashMap<String, String>) -> Self {
        Self {
            open: false,
            user_id: user_id.to_string(),
            vaults,
        }
    }

    pub fn role_for(&self, project_id: &str) -> Option<&str> {
        self.vaults.get(project_id).map(String::as_str)
    }

    /// Any Mist grant (or open auth) may read presence / live observe.
    pub fn allow_read(&self, project_id: &str) -> bool {
        if self.open {
            return true;
        }
        self.role_for(project_id).is_some()
    }

    /// Matches Esi `canWriteTimeline`.
    pub fn allow_write(&self, project_id: &str, timeline_id: &str) -> bool {
        if self.open {
            return true;
        }
        match self.role_for(project_id) {
            Some("owner") | Some("maintainer") => true,
            Some("contributor") => timeline_id != "tl_main",
            _ => false,
        }
    }

    /// Matches Esi `canSetMain`.
    pub fn allow_set_main(&self, project_id: &str) -> bool {
        if self.open {
            return true;
        }
        matches!(self.role_for(project_id), Some("owner") | Some("maintainer"))
    }

    /// Mutator seat for Mist live (ADR-014).
    pub fn allow_live_mutate(&self, project_id: &str) -> bool {
        if self.open {
            return true;
        }
        matches!(
            self.role_for(project_id),
            Some("owner") | Some("maintainer") | Some("contributor")
        )
    }
}

pub async fn require_core_token(mut req: Request, next: Next) -> Response {
    let Some(secret) = auth_secret() else {
        req.extensions_mut().insert(CoreAuth::open());
        return next.run(req).await;
    };
    if req.uri().path() == "/health" {
        req.extensions_mut().insert(CoreAuth::open());
        return next.run(req).await;
    }

    let bearer = req
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .unwrap_or("");

    let Some(auth) = parse_verified_auth(bearer, secret) else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(json!({
                "error": "unauthorized",
                "code": "UNAUTHORIZED",
            })),
        )
            .into_response();
    };
    req.extensions_mut().insert(auth);
    next.run(req).await
}

fn parse_verified_auth(token: &str, secret: &str) -> Option<CoreAuth> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 4 {
        return None;
    }
    let version = parts[0];
    if version != "v1" && version != "v2" {
        return None;
    }
    let Ok(exp) = parts[1].parse::<u64>() else {
        return None;
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(u64::MAX);
    if exp < now {
        return None;
    }

    let Ok(sig) = URL_SAFE_NO_PAD.decode(parts[3]) else {
        return None;
    };
    let msg = format!("{}.{}.{}", parts[0], parts[1], parts[2]);
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC key");
    mac.update(msg.as_bytes());
    if mac.verify_slice(&sig).is_err() {
        return None;
    }

    if version == "v1" {
        return Some(CoreAuth::from_v1(parts[2]));
    }
    let (user_id, vaults) = parse_vault_claims(parts[2]);
    Some(CoreAuth::from_vaults(&user_id, vaults))
}

fn parse_vault_claims(claims: &str) -> (String, HashMap<String, String>) {
    let mut vaults = HashMap::new();
    let Some(plus) = claims.find('+') else {
        return (claims.to_string(), vaults);
    };
    let user_id = claims[..plus].to_string();
    let rest = &claims[plus + 1..];
    if rest.is_empty() {
        return (user_id, vaults);
    }
    for part in rest.split('&') {
        let Some(eq) = part.find('=') else {
            continue;
        };
        let vault_id = part[..eq].trim();
        let role = part[eq + 1..].trim();
        if vault_id.is_empty() || role.is_empty() {
            continue;
        }
        match role {
            "owner" | "maintainer" | "contributor" | "reviewer" | "viewer" => {
                vaults.insert(vault_id.to_string(), role.to_string());
            }
            _ => {}
        }
    }
    (user_id, vaults)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mint(version: &str, secret: &str, exp: u64, subject: &str) -> String {
        let msg = format!("{version}.{exp}.{subject}");
        let mut mac = HmacSha256::new_from_slice(secret.as_bytes()).unwrap();
        mac.update(msg.as_bytes());
        let sig = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());
        format!("{msg}.{sig}")
    }

    fn future_exp() -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_secs()
            + 3600
    }

    #[test]
    fn accepts_valid_v1_token() {
        let token = mint("v1", "s3cret", future_exp(), "user_1");
        let auth = parse_verified_auth(&token, "s3cret").expect("auth");
        assert_eq!(auth.user_id, "user_1");
        assert!(auth.allow_write("proj_a", "tl_main"));
        assert!(auth.allow_set_main("proj_a"));
    }

    #[test]
    fn mist_v2_enforces_roles() {
        let claims = "user_1+proj_a=contributor&proj_b=owner";
        let token = mint("v2", "s3cret", future_exp(), claims);
        let auth = parse_verified_auth(&token, "s3cret").expect("auth");
        assert_eq!(auth.user_id, "user_1");
        assert!(!auth.allow_write("proj_a", "tl_main"));
        assert!(auth.allow_write("proj_a", "tl_branch"));
        assert!(!auth.allow_set_main("proj_a"));
        assert!(auth.allow_live_mutate("proj_a"));
        assert!(!auth.allow_live_mutate("proj_c"));
        assert!(auth.allow_write("proj_b", "tl_main"));
        assert!(auth.allow_set_main("proj_b"));
        assert!(!auth.allow_write("proj_c", "tl_branch"));
    }

    #[test]
    fn viewer_can_read_not_mutate() {
        let claims = "user_v+proj_a=viewer";
        let token = mint("v2", "s3cret", future_exp(), claims);
        let auth = parse_verified_auth(&token, "s3cret").expect("auth");
        assert!(auth.allow_read("proj_a"));
        assert!(!auth.allow_live_mutate("proj_a"));
    }

    #[test]
    fn rejects_wrong_secret() {
        let token = mint("v1", "other", future_exp(), "user_1");
        assert!(parse_verified_auth(&token, "s3cret").is_none());
    }

    #[test]
    fn rejects_expired_token() {
        let token = mint("v1", "s3cret", 1000, "user_1");
        assert!(parse_verified_auth(&token, "s3cret").is_none());
    }

    #[test]
    fn rejects_tampered_subject() {
        let token = mint("v1", "s3cret", future_exp(), "user_1").replace("user_1", "user_2");
        assert!(parse_verified_auth(&token, "s3cret").is_none());
    }

    #[test]
    fn rejects_garbage() {
        assert!(parse_verified_auth("", "s3cret").is_none());
        assert!(parse_verified_auth("v1.notanumber.sub.sig", "s3cret").is_none());
        assert!(parse_verified_auth("v3.99999999999.sub.sig", "s3cret").is_none());
    }
}
