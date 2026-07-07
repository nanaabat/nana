# OOO Core — always-on HTTP API for esi-test (and production later).
# Build: docker build -t ooo-core .
# Run:   docker run -p 8080:8080 -v ooo-data:/data ooo-core

FROM rust:1.85-bookworm AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY crates ./crates
RUN cargo build --release -p ooo-cli

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/target/release/ooo /usr/local/bin/ooo
RUN mkdir -p /data && chown nobody:nogroup /data
USER nobody
ENV OOO_DATA_DIR=/data
EXPOSE 8080
CMD ["ooo", "serve", "--port", "8080", "--data-dir", "/data"]
