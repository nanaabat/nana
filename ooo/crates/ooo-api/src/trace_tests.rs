//! Trace pad integration tests (ADR-017).

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use ooo_store::DataRoot;
use tower::ServiceExt;

use crate::router;

async fn body_json(resp: axum::response::Response) -> serde_json::Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn trace_pad_push_flip_carry() {
    let dir = tempfile::tempdir().unwrap();
    let data = DataRoot::new(dir.path()).unwrap();
    let app = router(data);

    let sheet = "primary";

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("GET")
                .uri(format!("/v1/projects/vault_trace/sheets/{sheet}/trace-stack"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let empty = body_json(resp).await;
    assert_eq!(empty["pages"].as_array().unwrap().len(), 0);
    assert_eq!(empty["focus_index"], 0);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!(
                    "/v1/projects/vault_trace/sheets/{sheet}/trace-stack/push"
                ))
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"label":"Underlay","source":{"kind":"record","sheet_id":"primary","record_id":"rec_u1"}}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let after_push = body_json(resp).await;
    assert_eq!(after_push["pages"].as_array().unwrap().len(), 1);
    assert_eq!(after_push["focus_index"], 0);
    let page_id = after_push["pages"][0]["page_id"].as_str().unwrap().to_string();

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!(
                    "/v1/projects/vault_trace/sheets/{sheet}/trace-stack/push"
                ))
                .header("content-type", "application/json")
                .body(Body::from(r#"{"label":"Working","source":{"kind":"blank"}}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let two_pages = body_json(resp).await;
    assert_eq!(two_pages["pages"].as_array().unwrap().len(), 2);
    assert_eq!(two_pages["focus_index"], 1);
    let underlay = &two_pages["pages"][0];
    assert_eq!(underlay["dimmed"], true);
    assert_eq!(underlay["is_focus"], false);
    let focus = &two_pages["pages"][1];
    assert_eq!(focus["dimmed"], false);
    assert_eq!(focus["is_focus"], true);
    assert_eq!(focus["display_opacity"], 1.0);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!(
                    "/v1/projects/vault_trace/sheets/{sheet}/trace-stack/flip"
                ))
                .header("content-type", "application/json")
                .body(Body::from(r#"{"delta":-1}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let flipped = body_json(resp).await;
    assert_eq!(flipped["focus_index"], 0);
    assert_eq!(flipped["pages"][0]["is_focus"], true);

    // Carry from the focus page is rejected: flip back up first.
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!(
                    "/v1/projects/vault_trace/sheets/{sheet}/trace-stack/carry-forward"
                ))
                .header("content-type", "application/json")
                .body(Body::from(format!(r#"{{"from_page_id":"{page_id}"}}"#)))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!(
                    "/v1/projects/vault_trace/sheets/{sheet}/trace-stack/flip"
                ))
                .header("content-type", "application/json")
                .body(Body::from(r#"{"delta":1}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!(
                    "/v1/projects/vault_trace/sheets/{sheet}/trace-stack/carry-forward"
                ))
                .header("content-type", "application/json")
                .body(Body::from(format!(r#"{{"from_page_id":"{page_id}"}}"#)))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let carried = body_json(resp).await;
    assert_eq!(carried["pages"][0]["carried_forward"], true);
}

#[tokio::test]
async fn trace_pad_survives_restart() {
    let dir = tempfile::tempdir().unwrap();
    let sheet = "primary";

    {
        let data = DataRoot::new(dir.path()).unwrap();
        let app = router(data);
        let resp = app
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!(
                        "/v1/projects/vault_persist/sheets/{sheet}/trace-stack/push"
                    ))
                    .header("content-type", "application/json")
                    .body(Body::from(
                        r#"{"label":"Survivor","source":{"kind":"seal","sheet_id":"primary","seal_id":"seal_1"}}"#,
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
    }

    // New router over the same data root simulates a Core restart.
    let data = DataRoot::new(dir.path()).unwrap();
    let app = router(data);
    let resp = app
        .oneshot(
            Request::builder()
                .method("GET")
                .uri(format!(
                    "/v1/projects/vault_persist/sheets/{sheet}/trace-stack"
                ))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let reloaded = body_json(resp).await;
    assert_eq!(reloaded["pages"].as_array().unwrap().len(), 1);
    assert_eq!(reloaded["pages"][0]["label"], "Survivor");
}
