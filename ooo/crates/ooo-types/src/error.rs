use thiserror::Error;

#[derive(Debug, Error)]
pub enum OooError {
    #[error("serde: {0}")]
    Serde(#[from] serde_json::Error),
    #[error("predecessor not found: {0}")]
    PredecessorNotFound(String),
    #[error("timeline conflict at head {head}, attempted {attempted}")]
    TimelineConflict { head: String, attempted: String },
    #[error("concurrent submit on timeline {timeline}: head {head}, attempted predecessor {attempted}")]
    ConcurrentSubmit {
        timeline: String,
        head: String,
        attempted: String,
        auto_fork_timeline: String,
        record_id: String,
    },
    #[error("project id mismatch")]
    ProjectIdMismatch,
    #[error("forbidden")]
    Forbidden,
    #[error("project not found: {0}")]
    ProjectNotFound(String),
    #[error("project already exists: {0}")]
    ProjectExists(String),
    #[error("node not found: {0}")]
    NodeNotFound(String),
    #[error("record not found: {0}")]
    RecordNotFound(String),
    #[error("blob hash mismatch: expected {expected}, got {actual}")]
    BlobHashMismatch { expected: String, actual: String },
    #[error("invalid request: {0}")]
    InvalidRequest(String),
    #[error("rate limited")]
    RateLimited { retry_after_secs: u32 },
    #[error("io: {0}")]
    Io(#[from] std::io::Error),
}

impl OooError {
    /// Stable machine code for HTTP JSON (`code`). Keep names stable for future public clients.
    pub fn code(&self) -> &'static str {
        match self {
            OooError::Serde(_) => "INVALID_JSON",
            OooError::PredecessorNotFound(_) => "PREDECESSOR_NOT_FOUND",
            OooError::TimelineConflict { .. } => "TIMELINE_CONFLICT",
            OooError::ConcurrentSubmit { .. } => "CONCURRENT_SUBMIT",
            OooError::ProjectIdMismatch => "PROJECT_ID_MISMATCH",
            OooError::Forbidden => "FORBIDDEN",
            OooError::ProjectNotFound(_) => "PROJECT_NOT_FOUND",
            OooError::ProjectExists(_) => "PROJECT_EXISTS",
            OooError::NodeNotFound(_) => "NODE_NOT_FOUND",
            OooError::RecordNotFound(_) => "RECORD_NOT_FOUND",
            OooError::BlobHashMismatch { .. } => "BLOB_HASH_MISMATCH",
            OooError::InvalidRequest(_) => "INVALID_REQUEST",
            OooError::RateLimited { .. } => "RATE_LIMITED",
            OooError::Io(_) => "INTERNAL",
        }
    }
}

pub type Result<T> = std::result::Result<T, OooError>;
