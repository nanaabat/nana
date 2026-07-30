mod apply;
mod diff;
mod lineage;

use std::collections::HashMap;

use ooo_types::{Configuration, NodeId, Record, Transform};

pub use apply::apply_deltas;
pub use diff::{diff_configurations, ConfigurationDiff, EntityDiff};
pub use lineage::{get_lineage, history_entries, HistoryEntry, LineageDirection};

/// Legacy spatial-only view (used by early Step 0 tests).
#[derive(Debug, Clone, Default, PartialEq)]
pub struct SpatialConfiguration {
    pub transforms: HashMap<NodeId, Transform>,
}

/// Replay a record chain into a full Configuration (all channels).
pub fn replay(records: &[Record]) -> Configuration {
    replay_until(records, None)
}

/// Replay records in order, stopping at `until` (inclusive). `None` = full chain.
pub fn replay_until(records: &[Record], until: Option<&str>) -> Configuration {
    let mut config = Configuration::new();
    for record in records {
        if let Some(deltas) = &record.deltas {
            apply::apply_deltas(&mut config, deltas);
        }
        config.record_id = Some(record.id.clone());
        if until == Some(record.id.as_str()) {
            break;
        }
    }
    config
}

/// Replay spatial transforms only (backward-compatible helper).
pub fn replay_spatial(records: &[Record]) -> SpatialConfiguration {
    let config = replay(records);
    SpatialConfiguration {
        transforms: config
            .entities
            .iter()
            .filter(|e| !e.removed)
            .map(|e| (e.node_id.clone(), e.transform.clone()))
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ooo_types::Record;
    use std::path::PathBuf;

    fn fixture(name: &str) -> Record {
        let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../examples")
            .join(name);
        let raw = std::fs::read_to_string(path).expect("fixture");
        serde_json::from_str(&raw).expect("parse fixture")
    }

    fn chain() -> Vec<Record> {
        vec![
            fixture("bootstrap-record.json"),
            fixture("genesis-record.json"),
            fixture("record-minimal.json"),
        ]
    }

    #[test]
    fn replay_applies_spatial_moves_in_order() {
        let config = replay_spatial(&[fixture("record-minimal.json")]);
        let t = config.transforms.get("node_wall_north_42").unwrap();
        assert_eq!(t.matrix[12], 2.0);
    }

    #[test]
    fn full_replay_matches_golden_config() {
        let config = replay(&chain());
        let golden_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../examples/expected-config-head.json");
        let golden: Configuration =
            serde_json::from_str(&std::fs::read_to_string(golden_path).unwrap()).unwrap();
        assert_eq!(config, golden);
    }

    #[test]
    fn material_channel_applies() {
        let mut records = chain();
        records.push(fixture("record-material.json"));
        let config = replay(&records);
        let entity = config.get_entity("node_wall_north_42").unwrap();
        assert_eq!(
            entity.appearance.properties.get("structural_material").unwrap(),
            &serde_json::json!("CLT")
        );
    }
}
