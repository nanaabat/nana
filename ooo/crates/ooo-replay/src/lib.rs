use std::collections::HashMap;

use ooo_types::{NodeId, Record, Transform};

/// Materialized spatial state at a point in time (Step 0 subset).
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Configuration {
    pub transforms: HashMap<NodeId, Transform>,
}

/// Replay records in order, applying spatial moves (MVP 0 / 1B foundation).
pub fn replay_spatial(records: &[Record]) -> Configuration {
    let mut config = Configuration::default();
    for record in records {
        if let Some(deltas) = &record.deltas {
            if let Some(spatial) = &deltas.spatial {
                for mv in &spatial.moved {
                    config
                        .transforms
                        .insert(mv.node_id.clone(), mv.new_transform.clone());
                }
            }
        }
    }
    config
}

#[cfg(test)]
mod tests {
    use super::*;
    use ooo_types::Record;

    #[test]
    fn replay_applies_spatial_moves_in_order() {
        let raw = include_str!("../../../examples/record-minimal.json");
        let record: Record = serde_json::from_str(raw).unwrap();
        let config = replay_spatial(&[record]);
        let t = config.transforms.get("node_wall_north_42").unwrap();
        assert_eq!(t.matrix[12], 2.0);
    }
}
