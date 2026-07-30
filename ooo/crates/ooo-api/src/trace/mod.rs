//! Trace pad (ADR-017): pages, focus, dim, carry-forward.

mod stack;
mod state;

pub use stack::{
    get_trace_stack, post_trace_carry, post_trace_flip, post_trace_push, put_trace_stack,
};
pub use state::TraceState;
