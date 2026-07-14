//! Mist presence + live session integration tests.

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
async fn mist_presence_and_live_seats() {
    let dir = tempfile::tempdir().unwrap();
    let data = DataRoot::new(dir.path()).unwrap();
    let app = router(data);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects")
                .header("content-type", "application/json")
                .body(Body::from(r#"{"name":"Mist","project_id":"vault_mist"}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects/vault_mist/presence")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{
                      "display_name":"Alice",
                      "document_id":"house",
                      "timeline_id":"tl_main",
                      "status":"editing",
                      "tip":{"timeline_id":"tl_main","head_record_id":"rec_1","label":"moved wall"}
                    }"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    assert_eq!(json["peers"].as_array().unwrap().len(), 1);
    assert_eq!(json["peers"][0]["tip"]["head_record_id"], "rec_1");

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects/vault_mist/documents/house/live")
                .header("content-type", "application/json")
                .body(Body::from(r#"{"as_mutator":true}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let created = body_json(resp).await;
    let session_id = created["session_id"].as_str().unwrap().to_string();
    assert_eq!(created["mutator_count"], 1);
    assert_eq!(created["mutator_max"], 2);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!(
                    "/v1/projects/vault_mist/documents/house/live/{session_id}/ops"
                ))
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{
                      "ops":[{
                        "user_id":"",
                        "client_clock":1,
                        "node_id":"node_a",
                        "channel":"spatial.set",
                        "payload":{"tx":1}
                      }]
                    }"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let ops = body_json(resp).await;
    assert_eq!(ops["ops"][0]["seq"], 1);
    assert_eq!(ops["ops"][0]["channel"], "spatial.set");

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("GET")
                .uri(format!(
                    "/v1/projects/vault_mist/documents/house/live/{session_id}/ops?since=0"
                ))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let catchup = body_json(resp).await;
    assert_eq!(catchup["ops"].as_array().unwrap().len(), 1);
}
