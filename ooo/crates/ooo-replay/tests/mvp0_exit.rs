//! MVP 0 exit scenario tests — run before starting MVP 1.

use std::path::PathBuf;
use std::time::Instant;

use chrono::Utc;
use ooo_replay::{diff_configurations, replay, replay_until};
use ooo_store::ProjectStore;
use ooo_types::{
    ChangeSummary, Provenance, Record, RecordDeltas, RecordStatus, SpatialDelta, SpatialMove,
    Transaction, TransactionKind, Transform,
};
use ooo_types::{content_hash, ChangeClass};

fn examples() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../examples")
}

fn fixture(name: &str) -> Record {
    let raw = std::fs::read_to_string(examples().join(name)).unwrap();
    serde_json::from_str(&raw).unwrap()
}

fn demo_chain() -> Vec<Record> {
    vec![
        fixture("bootstrap-record.json"),
        fixture("genesis-record.json"),
        fixture("record-minimal.json"),
    ]
}

fn identity_transform() -> Transform {
    Transform::identity()
}

fn translate_x(x: f64) -> Transform {
    Transform {
        matrix: vec![
            1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, x, 0.0, 0.0, 1.0,
        ],
    }
}

fn spatial_move_record(id: &str, pred: &str, x: f64, label: &str) -> Record {
    Record {
        id: id.to_string(),
        project_id: "proj_01JYPROJ0001".to_string(),
        timeline_id: "tl_main".to_string(),
        predecessors: vec![pred.to_string()],
        timestamp: Utc::now(),
        transaction: Transaction {
            kind: TransactionKind::Atomic,
            label: Some(label.to_string()),
        },
        deltas: Some(RecordDeltas {
            spatial: Some(SpatialDelta {
                moved: vec![SpatialMove {
                    node_id: "node_wall_north_42".to_string(),
                    old_transform: identity_transform(),
                    new_transform: translate_x(x),
                }],
            }),
            ..Default::default()
        }),
        change_summary: Some(vec![ChangeSummary {
            node_id: "node_wall_north_42".to_string(),
            class: ChangeClass::Moved,
            channels_changed: vec!["spatial".to_string()],
        }]),
        memory: None,
        provenance: Provenance {
            actor: "actor_test".to_string(),
            tool: "ooo-test".to_string(),
            session: Some("sess_test".to_string()),
            import_ref: None,
        },
        status: RecordStatus::Confirmed,
        pending_blobs: vec![],
    }
}

/// 0.3 / 0.4 — replay at head and at intermediate record match golden fixtures.
#[test]
fn scenario_replay_at_head_and_create() {
    let records = demo_chain();
    let head: ooo_types::Configuration =
        serde_json::from_str(&std::fs::read_to_string(examples().join("expected-config-head.json")).unwrap())
            .unwrap();
    let at_create: ooo_types::Configuration = serde_json::from_str(
        &std::fs::read_to_string(examples().join("expected-config-at-create.json")).unwrap(),
    )
    .unwrap();

    assert_eq!(replay(&records), head);
    assert_eq!(
        replay_until(&records, Some("rec_01JYWALLCREATE01")),
        at_create
    );
}

/// 0.5 — ten-record chain; land on record 3 (first move, x=2) vs head (record 10, x=9).
#[test]
fn scenario_ten_records_land_on_third() {
    let mut records = demo_chain();
    let mut pred = records.last().unwrap().id.clone();
    for x in 3..=9 {
        let id = format!("rec_TESTMOVE{x:02}");
        records.push(spatial_move_record(
            &id,
            &pred,
            x as f64,
            &format!("Move to x={x}"),
        ));
        pred = id;
    }
    assert_eq!(records.len(), 10);

    let at_third = replay_until(&records, Some("rec_01JYWALLMOVE0001"));
    let golden: ooo_types::Configuration =
        serde_json::from_str(&std::fs::read_to_string(examples().join("expected-config-head.json")).unwrap())
            .unwrap();
    assert_eq!(at_third, golden, "land on record 3 (first move) must be exact");

    let head = replay(&records);
    assert_eq!(
        head.get_entity("node_wall_north_42")
            .unwrap()
            .transform
            .matrix[12],
        9.0,
        "head after 10 records should be x=9"
    );
}

/// 0.2 — pool stores by hash; mismatch rejected.
#[test]
fn scenario_pool_hash_integrity() {
    let dir = tempfile::tempdir().unwrap();
    let store = ProjectStore::init(dir.path(), "proj_01JYPROJ0001".to_string()).unwrap();
    let bytes = b"canonical-mesh-bytes";
    let hash = content_hash(bytes);
    store.pool_put(&hash, bytes).unwrap();
    assert!(store.pool_has(&hash).unwrap());
    let bad_hash = "sha256:00".to_string();
    let err = store.pool_put(&bad_hash, b"wrong").unwrap_err();
    assert!(matches!(
        err,
        ooo_types::OooError::BlobHashMismatch { .. }
    ));
}

/// 0.1 — predecessor validation.
#[test]
fn scenario_predecessor_rejected() {
    let dir = tempfile::tempdir().unwrap();
    let mut store =
        ProjectStore::init(dir.path(), "proj_01JYPROJ0001".to_string()).unwrap();
    let err = store.append(fixture("record-minimal.json")).unwrap_err();
    assert!(matches!(
        err,
        ooo_types::OooError::PredecessorNotFound(_)
    ));
}

/// Persist across reopen.
#[test]
fn scenario_persist_reopen() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().to_path_buf();
    {
        let mut store = ProjectStore::init(&path, "proj_01JYPROJ0001".to_string()).unwrap();
        for r in demo_chain() {
            store.append(r).unwrap();
        }
    }
    let store = ProjectStore::open(&path, "proj_01JYPROJ0001".to_string()).unwrap();
    assert_eq!(store.list_timeline(&"tl_main".to_string()).unwrap().len(), 3);
}

/// Identity mint is stable.
#[test]
fn scenario_identity_idempotent() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().to_path_buf();
    let id1 = {
        let mut store = ProjectStore::init(&path, "proj_id".to_string()).unwrap();
        store.resolve_node("rhino:test-obj").unwrap()
    };
    let id2 = {
        let mut store = ProjectStore::open(&path, "proj_id".to_string()).unwrap();
        store.resolve_node("rhino:test-obj").unwrap()
    };
    assert_eq!(id1, id2);
}

/// Config diff between create and move.
#[test]
fn scenario_config_diff() {
    let records = demo_chain();
    let from = replay_until(&records, Some("rec_01JYWALLCREATE01"));
    let to = replay(&records);
    let diff = diff_configurations(&from, &to);
    assert_eq!(diff.changed.len(), 1);
    assert!(diff.changed[0].channels.contains(&"spatial".to_string()));
}

/// Pass criteria: replay 100 records < 2s (release builds; generous in debug).
#[test]
fn scenario_replay_100_records_performance() {
    let mut records = vec![fixture("bootstrap-record.json"), fixture("genesis-record.json")];
    let mut pred = "rec_01JYWALLCREATE01".to_string();
    for i in 0..98 {
        let id = format!("rec_PERF{i:03}");
        let x = i as f64 * 0.01;
        records.push(spatial_move_record(&id, &pred, x, "perf"));
        pred = id;
    }
    assert_eq!(records.len(), 100);

    let start = Instant::now();
    let _ = replay(&records);
    let elapsed = start.elapsed();
    let limit_ms = if cfg!(debug_assertions) { 5000 } else { 2000 };
    assert!(
        elapsed.as_millis() < limit_ms,
        "replay 100 records took {}ms (limit {limit_ms}ms)",
        elapsed.as_millis()
    );
}

/// Pass criteria: submit_record < 50ms local (single append).
#[test]
fn scenario_submit_performance() {
    let dir = tempfile::tempdir().unwrap();
    let mut store = ProjectStore::init(dir.path(), "proj_01JYPROJ0001".to_string()).unwrap();
    store.append(fixture("bootstrap-record.json")).unwrap();
    store.append(fixture("genesis-record.json")).unwrap();

    let record = fixture("record-minimal.json");
    let start = Instant::now();
    store.append(record).unwrap();
    let elapsed = start.elapsed();
    let limit_ms = if cfg!(debug_assertions) { 200 } else { 50 };
    assert!(
        elapsed.as_millis() < limit_ms,
        "submit took {}ms (limit {limit_ms}ms)",
        elapsed.as_millis()
    );
}
