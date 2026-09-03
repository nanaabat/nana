use std::path::PathBuf;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use base64::Engine;
use http_body_util::BodyExt;
use ooo_store::DataRoot;
use ooo_types::{content_hash, Record};
use tower::ServiceExt;

use crate::router;

fn examples_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../examples")
}

fn load_record(name: &str) -> Record {
    let raw = std::fs::read_to_string(examples_dir().join(name)).unwrap();
    serde_json::from_str(&raw).unwrap()
}

async fn body_json(resp: axum::response::Response) -> serde_json::Value {
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn mvp0_api_flow() {
    let dir = tempfile::tempdir().unwrap();
    let data = DataRoot::new(dir.path()).unwrap();
    let app = router(data);

    // health
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/health")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let health = body_json(resp).await;
    assert_eq!(health["status"], "ok");
    assert_eq!(health["disk_writable"], true);
    assert_eq!(health["features"]["trace_persist"], true);
    assert!(health["data_dir"].as_str().is_some());

    // create project
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"name":"mvp0-test","project_id":"proj_01JYPROJ0001"}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);

    // submit record chain
    for name in [
        "bootstrap-record.json",
        "genesis-record.json",
        "record-minimal.json",
    ] {
        let record = load_record(name);
        let resp = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/v1/projects/proj_01JYPROJ0001/records")
                    .header("content-type", "application/json")
                    .body(Body::from(serde_json::to_string(&record).unwrap()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(
            resp.status(),
            StatusCode::CREATED,
            "submit {name}"
        );
    }

    // get configuration at head
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/v1/projects/proj_01JYPROJ0001/configuration?at=head")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    let entity = &json["configuration"]["entities"][0];
    assert_eq!(entity["node_id"], "node_wall_north_42");
    assert_eq!(entity["transform"]["matrix"][12], 2.0);

    // pool round-trip
    let bytes = b"ooo-mesh-v1-test";
    let hash = content_hash(bytes);
    let path = hash.strip_prefix("sha256:").unwrap();
    let (shard, rest) = path.split_at(2);
    let pool_uri = format!("/v1/projects/proj_01JYPROJ0001/pool/sha256/{shard}/{rest}");
    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(&pool_uri)
                .header("content-type", "application/json")
                .body(Body::from(format!(r#"{{"bytes_base64":"{b64}"}}"#)))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("HEAD")
                .uri(&pool_uri)
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    // resolve node
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects/proj_01JYPROJ0001/nodes/resolve")
                .header("content-type", "application/json")
                .body(Body::from(r#"{"native_ref":"rhino:wall-42"}"#))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    assert!(json["node_id"].as_str().unwrap().starts_with("node_"));

    // MVP 1A: history + lineage
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/v1/projects/proj_01JYPROJ0001/history")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    assert_eq!(json["entries"].as_array().unwrap().len(), 3);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/v1/projects/proj_01JYPROJ0001/lineage?direction=ancestors&record_id=rec_01JYWALLMOVE0001")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    assert_eq!(body_json(resp).await["count"], 3);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/v1/projects/proj_01JYPROJ0001/pull-configuration?at=head&target_tool=rhino")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    assert_eq!(
        body_json(resp).await["configuration"]["entities"][0]["node_id"],
        "node_wall_north_42"
    );

    // MVP 1B: land-at-create has identity translation (x=0)
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/v1/projects/proj_01JYPROJ0001/pull-configuration?at=rec_01JYWALLCREATE01&target_tool=rhino")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let at_create = body_json(resp).await;
    assert_eq!(
        at_create["configuration"]["entities"][0]["transform"]["matrix"][12].as_f64(),
        Some(0.0)
    );

    // head still at x=2
    let resp = app
        .oneshot(
            Request::builder()
                .uri("/v1/projects/proj_01JYPROJ0001/pull-configuration?at=rec_01JYWALLMOVE0001&target_tool=rhino")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    let at_move = body_json(resp).await;
    assert_eq!(
        at_move["configuration"]["entities"][0]["transform"]["matrix"][12].as_f64(),
        Some(2.0)
    );
}

/// Branch timelines must inherit shared history through the fork predecessor so pull-configuration
/// at a fork-point record on a branch timeline succeeds (OooSelfTest depends on this).
#[tokio::test]
async fn branch_pull_configuration_at_fork_inherits_main() {
    let dir = tempfile::tempdir().unwrap();
    let data = DataRoot::new(dir.path()).unwrap();
    let app = router(data);

    let project_id = "proj_branch_pull";
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects")
                .header("content-type", "application/json")
                .body(Body::from(format!(
                    r#"{{"name":"branch-pull","project_id":"{project_id}"}}"#
                )))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);

    fn rec(id: &str, timeline: &str, pred: &str, label: &str) -> Record {
        let json = format!(
            r#"{{
              "id": "{id}",
              "project_id": "proj_branch_pull",
              "timeline_id": "{timeline}",
              "predecessors": ["{pred}"],
              "timestamp": "2026-06-10T14:00:00Z",
              "transaction": {{ "kind": "atomic", "label": "{label}" }},
              "provenance": {{ "actor": "test", "tool": "rhino" }},
              "status": "confirmed"
            }}"#
        );
        serde_json::from_str(&json).unwrap()
    }

    for record in [
        rec("rec_genesis", "tl_main", "rec_genesis", "genesis"),
        rec("rec_a", "tl_main", "rec_genesis", "move a"),
        rec("rec_b", "tl_main", "rec_a", "move b"),
        rec("rec_branch", "tl_branch", "rec_a", "branch alt"),
    ] {
        let resp = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/v1/projects/{project_id}/records"))
                    .header("content-type", "application/json")
                    .body(Body::from(serde_json::to_string(&record).unwrap()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::CREATED, "submit {}", record.id);
    }

    // Pull fork-point record rec_a on the branch timeline — must NOT 404.
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri(format!(
                    "/v1/projects/{project_id}/pull-configuration?at=rec_a&target_tool=rhino&timeline=tl_branch"
                ))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(
        resp.status(),
        StatusCode::OK,
        "branch pull at fork: {}",
        resp.status()
    );

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri(format!(
                    "/v1/projects/{project_id}/history?timeline=tl_branch"
                ))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    assert_eq!(json["entries"].as_array().unwrap().len(), 3);
    assert_eq!(json["timeline_head"], "rec_branch");
}

#[tokio::test]
async fn adr005_sync_push_pull_and_adr006_concurrent() {
    let dir = tempfile::tempdir().unwrap();
    let data = DataRoot::new(dir.path()).unwrap();
    let app = router(data);
    let project_id = "proj_sync_01";

    fn sync_rec(id: &str, timeline: &str, pred: &str, label: &str) -> Record {
        let json = format!(
            r#"{{
              "id": "{id}",
              "project_id": "proj_sync_01",
              "timeline_id": "{timeline}",
              "predecessors": ["{pred}"],
              "timestamp": "2026-06-10T14:00:00Z",
              "transaction": {{ "kind": "atomic", "label": "{label}" }},
              "provenance": {{ "actor": "test", "tool": "rhino" }},
              "status": "confirmed"
            }}"#
        );
        serde_json::from_str(&json).unwrap()
    }

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects")
                .header("content-type", "application/json")
                .body(Body::from(format!(
                    r#"{{"name":"sync","project_id":"{project_id}"}}"#
                )))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);

    for record in [
        sync_rec("rec_genesis", "tl_main", "rec_genesis", "genesis"),
        sync_rec("rec_a", "tl_main", "rec_genesis", "a"),
    ] {
        let resp = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/v1/projects/{project_id}/records"))
                    .header("content-type", "application/json")
                    .body(Body::from(serde_json::to_string(&record).unwrap()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::CREATED);
    }

    // Concurrent tip from stale predecessor rec_genesis while head is rec_a.
    let race = sync_rec("rec_race", "tl_main", "rec_genesis", "race");
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/v1/projects/{project_id}/records"))
                .header("content-type", "application/json")
                .body(Body::from(serde_json::to_string(&race).unwrap()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);
    let json = body_json(resp).await;
    assert_eq!(json["concurrent"], true);
    assert_eq!(json["code"], "CONCURRENT_SUBMIT");
    assert!(json["auto_fork_timeline"]
        .as_str()
        .unwrap()
        .starts_with("tl_concurrent_"));

    // ADR-005 pull from empty cursor returns accepted main chain.
    let pull_body = serde_json::json!({
        "peer_id": "peer_test",
        "timeline_id": "tl_main",
        "since_cursor": null
    });
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/v1/projects/{project_id}/sync/pull"))
                .header("content-type", "application/json")
                .body(Body::from(pull_body.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    assert!(json["records"].as_array().unwrap().len() >= 2);
    assert_eq!(json["cursor"], "rec_a");

    let push_body = serde_json::json!({
        "peer_id": "peer_test",
        "timeline_id": "tl_main",
        "records": [sync_rec("rec_b", "tl_main", "rec_a", "b")],
        "blobs": []
    });
    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/v1/projects/{project_id}/sync/push"))
                .header("content-type", "application/json")
                .body(Body::from(push_body.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    assert_eq!(json["ack_cursor"], "rec_b");
    assert_eq!(json["accepted_record_ids"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn public_api_contract_headers_errors_idempotency() {
    let dir = tempfile::tempdir().unwrap();
    let data = DataRoot::new(dir.path()).unwrap();
    let app = router(data);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/health")
                .header("x-request-id", "req_test_health_1")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    assert_eq!(
        resp.headers()
            .get("x-request-id")
            .and_then(|v| v.to_str().ok()),
        Some("req_test_health_1")
    );
    assert_eq!(
        resp.headers()
            .get("x-ooo-api-version")
            .and_then(|v| v.to_str().ok()),
        Some("0.1.0")
    );

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/v1/projects/proj_missing_xyz")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::NOT_FOUND);
    let json = body_json(resp).await;
    assert_eq!(json["code"], "PROJECT_NOT_FOUND");
    assert!(json["error"].as_str().unwrap().contains("project not found"));

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"name":"idem","project_id":"proj_idem_01"}"#,
                ))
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
                .uri("/v1/projects")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"name":"idem","project_id":"proj_idem_01"}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    let genesis = load_record("bootstrap-record.json");
    let mut genesis = serde_json::to_value(&genesis).unwrap();
    genesis["project_id"] = serde_json::json!("proj_idem_01");
    genesis["id"] = serde_json::json!("rec_idem_genesis");
    genesis["predecessors"] = serde_json::json!(["rec_idem_genesis"]);

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects/proj_idem_01/records")
                .header("content-type", "application/json")
                .header("idempotency-key", "rec_wrong")
                .body(Body::from(genesis.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::BAD_REQUEST);
    assert_eq!(body_json(resp).await["code"], "INVALID_REQUEST");

    let resp = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects/proj_idem_01/records")
                .header("content-type", "application/json")
                .header("idempotency-key", "rec_idem_genesis")
                .body(Body::from(genesis.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::CREATED);
    let json = body_json(resp).await;
    assert_eq!(json["idempotent"], false);

    let resp = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/v1/projects/proj_idem_01/records")
                .header("content-type", "application/json")
                .body(Body::from(genesis.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let json = body_json(resp).await;
    assert_eq!(json["idempotent"], true);
    assert_eq!(json["record_id"], "rec_idem_genesis");
}
