use std::collections::{HashMap, HashSet};

use ooo_types::{Configuration, NodeId, SpatialEntity};
use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ConfigurationDiff {
    pub from_record_id: Option<String>,
    pub to_record_id: Option<String>,
    pub added: Vec<NodeId>,
    pub removed: Vec<NodeId>,
    pub changed: Vec<EntityDiff>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct EntityDiff {
    pub node_id: NodeId,
    pub channels: Vec<String>,
}

pub fn diff_configurations(from: &Configuration, to: &Configuration) -> ConfigurationDiff {
    let from_map = entity_index(from);
    let to_map = entity_index(to);
    let from_ids: HashSet<_> = from_map.keys().cloned().collect();
    let to_ids: HashSet<_> = to_map.keys().cloned().collect();

    let added: Vec<_> = to_ids.difference(&from_ids).cloned().collect();
    let removed: Vec<_> = from_ids.difference(&to_ids).cloned().collect();
    let mut changed = Vec::new();

    for id in from_ids.intersection(&to_ids) {
        let a = from_map[id];
        let b = to_map[id];
        let mut channels = Vec::new();
        if a.transform != b.transform {
            channels.push("spatial".to_string());
        }
        if a.descriptor != b.descriptor || a.geometry != b.geometry {
            channels.push("geometry".to_string());
        }
        if a.appearance != b.appearance {
            channels.push("material".to_string());
        }
        if a.kind != b.kind || a.class != b.class {
            channels.push("metadata".to_string());
        }
        if !channels.is_empty() {
            changed.push(EntityDiff {
                node_id: id.clone(),
                channels,
            });
        }
    }

    ConfigurationDiff {
        from_record_id: from.record_id.clone(),
        to_record_id: to.record_id.clone(),
        added,
        removed,
        changed,
    }
}

fn entity_index(config: &Configuration) -> HashMap<NodeId, &SpatialEntity> {
    config
        .entities
        .iter()
        .filter(|e| !e.removed)
        .map(|e| (e.node_id.clone(), e))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{replay, replay_until};
    use ooo_types::Record;
    use std::path::PathBuf;

    fn fixture(name: &str) -> Record {
        let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../examples")
            .join(name);
        serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
    }

    #[test]
    fn diff_detects_spatial_change() {
        let records = vec![
            fixture("bootstrap-record.json"),
            fixture("genesis-record.json"),
            fixture("record-minimal.json"),
        ];
        let from = replay_until(&records, Some("rec_01JYWALLCREATE01"));
        let to = replay(&records);
        let diff = diff_configurations(&from, &to);
        assert!(diff.added.is_empty());
        assert!(diff.removed.is_empty());
        assert_eq!(diff.changed.len(), 1);
        assert!(diff.changed[0].channels.contains(&"spatial".to_string()));
    }
}
