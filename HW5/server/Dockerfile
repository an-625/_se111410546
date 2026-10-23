# syntax=docker/dockerfile:1

FROM node:22-alpine AS client-build
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM rust:1-slim-bookworm AS server-build
WORKDIR /server
COPY server/ ./
RUN cargo build --release

FROM debian:bookworm-slim AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=server-build /server/target/release/guestbook-server /app/guestbook-server
COPY --from=client-build /client/dist /app/static

ENV PORT=3000 \
    STATIC_DIR=/app/static \
    RUST_LOG=info

EXPOSE 3000

HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=12 \
    CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

CMD ["/app/guestbook-server"]
