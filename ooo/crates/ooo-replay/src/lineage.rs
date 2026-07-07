use ooo_types::{Record, RecordId, TimelineId};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LineageDirection {
    Ancestors,
    Descendants,
    Timeline,
}

/// Slice of a timeline for history UI and get_lineage (linear chain; forks in Phase 1).
pub fn get_lineage(
    records: &[Record],
    record_id: Option<&RecordId>,
    direction: LineageDirection,
) -> Vec<Record> {
    if records.is_empty() {
        return Vec::new();
    }
    match direction {
        LineageDirection::Timeline => records.to_vec(),
        LineageDirection::Ancestors | LineageDirection::Descendants => {
            let Some(id) = record_id else {
                return records.to_vec();
            };
            let Some(idx) = records.iter().position(|r| &r.id == id) else {
                return Vec::new();
            };
            match direction {
                LineageDirection::Ancestors => records[..=idx].to_vec(),
                LineageDirection::Descendants => records[idx..].to_vec(),
                LineageDirection::Timeline => unreachable!(),
            }
        }
    }
}

/// Compact row for history panels (MVP 1A).
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct HistoryEntry {
    pub record_id: RecordId,
    pub timeline_id: TimelineId,
    pub timestamp: String,
    pub label: Option<String>,
    pub actor: String,
    pub tool: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub change_summary: Option<Vec<ooo_types::ChangeSummary>>,
}

pub fn history_entries(records: &[Record]) -> Vec<HistoryEntry> {
    records
        .iter()
        .map(|r| HistoryEntry {
            record_id: r.id.clone(),
            timeline_id: r.timeline_id.clone(),
            timestamp: r.timestamp.to_rfc3339(),
            label: r.transaction.label.clone(),
            actor: r.provenance.actor.clone(),
            tool: r.provenance.tool.clone(),
            change_summary: r.change_summary.clone(),
        })
        .collect()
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
        serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
    }

    fn chain() -> Vec<Record> {
        vec![
            fixture("bootstrap-record.json"),
            fixture("genesis-record.json"),
            fixture("record-minimal.json"),
        ]
    }

    #[test]
    fn ancestors_includes_anchor() {
        let records = chain();
        let lineage = get_lineage(
            &records,
            Some(&"rec_01JYWALLMOVE0001".to_string()),
            LineageDirection::Ancestors,
        );
        assert_eq!(lineage.len(), 3);
        assert_eq!(lineage.last().unwrap().id, "rec_01JYWALLMOVE0001");
    }

    #[test]
    fn descendants_starts_at_anchor() {
        let records = chain();
        let lineage = get_lineage(
            &records,
            Some(&"rec_01JYWALLCREATE01".to_string()),
            LineageDirection::Descendants,
        );
        assert_eq!(lineage.len(), 2);
        assert_eq!(lineage[0].id, "rec_01JYWALLCREATE01");
    }
}
