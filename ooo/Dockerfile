# OOO Core - always-on HTTP API for esi-test (and production later).
# Build: docker build -t ooo-core .
# Run:   docker run -p 8080:8080 -v ooo-data:/data ooo-core
#
# Render Starter build pipeline is memory-tight for Rust release builds.
# Sparse index + single job keeps peak RSS under the pipeline limit.

FROM rust:1.85-bookworm AS builder
WORKDIR /app
ENV CARGO_REGISTRIES_CRATES_IO_PROTOCOL=sparse
ENV CARGO_BUILD_JOBS=1
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release --locked -p ooo-cli

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/target/release/ooo /usr/local/bin/ooo
RUN mkdir -p /data && chown nobody:nogroup /data
USER nobody
# Bake Phase B defaults into the image so Core stays durable even when
# Render dashboard env / ensure-script API auth drifts (disk is already /data).
ENV OOO_DATA_DIR=/data
ENV OOO_HA_PROFILE=durable_single
ENV OOO_REQUIRE_DISK_WRITABLE=1
EXPOSE 8080
CMD ["ooo", "serve", "--port", "8080", "--data-dir", "/data"]
