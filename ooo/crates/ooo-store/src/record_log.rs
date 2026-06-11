use std::collections::HashMap;
use std::fs::{File, OpenOptions};
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;

use ooo_types::{Record, RecordId, Result, TimelineId};

pub struct RecordLog {
    path: PathBuf,
    by_id: HashMap<RecordId, Record>,
    timeline_heads: HashMap<TimelineId, RecordId>,
}

impl RecordLog {
    pub fn open(path: PathBuf) -> Result<Self> {
        let mut log = Self {
            path,
            by_id: HashMap::new(),
            timeline_heads: HashMap::new(),
        };
        log.load()?;
        Ok(log)
    }

    fn load(&mut self) -> Result<()> {
        if !self.path.exists() {
            return Ok(());
        }
        let file = File::open(&self.path)?;
        for line in BufReader::new(file).lines() {
            let line = line?;
            if line.trim().is_empty() {
                continue;
            }
            let record: Record = serde_json::from_str(&line)?;
            self.index_record(record);
        }
        Ok(())
    }

    fn index_record(&mut self, record: Record) {
        let id = record.id.clone();
        let timeline = record.timeline_id.clone();
        self.timeline_heads.insert(timeline, id.clone());
        self.by_id.insert(id, record);
    }

    pub fn contains(&self, id: &RecordId) -> bool {
        self.by_id.contains_key(id)
    }

    pub fn is_empty(&self) -> bool {
        self.by_id.is_empty()
    }

    pub fn append(&mut self, record: Record) -> Result<()> {
        let line = serde_json::to_string(&record)?;
        let mut file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.path)?;
        writeln!(file, "{line}")?;
        self.index_record(record);
        Ok(())
    }

    pub fn get(&self, id: &RecordId) -> Result<Option<Record>> {
        Ok(self.by_id.get(id).cloned())
    }

    pub fn list_timeline(&self, timeline_id: &TimelineId) -> Result<Vec<Record>> {
        let mut records: Vec<Record> = self
            .by_id
            .values()
            .filter(|r| &r.timeline_id == timeline_id)
            .cloned()
            .collect();
        records.sort_by(|a, b| a.timestamp.cmp(&b.timestamp));
        Ok(records)
    }

    pub fn head(&self, timeline_id: &TimelineId) -> Option<RecordId> {
        self.timeline_heads.get(timeline_id).cloned()
    }
}
