FROM node:26-bookworm-slim AS admin
WORKDIR /app/web
RUN npm install --global pnpm@11.10.0
COPY web/package.json web/pnpm-lock.yaml web/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY web/ ./
RUN pnpm build

FROM rust:1.100-bookworm AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/app/target \
    cargo build --locked --release --bin headcode && cp target/release/headcode /usr/local/bin/headcode

FROM debian:bookworm-slim
LABEL org.opencontainers.image.source="https://github.com/headcodecms/headcodecms"
LABEL org.opencontainers.image.licenses="MIT"
RUN apt-get update && apt-get upgrade -y --no-install-recommends \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --system --uid 10001 --home /app --shell /usr/sbin/nologin headcode \
  && mkdir -p /app /data \
  && chown -R headcode:headcode /app /data
WORKDIR /app
COPY --from=build /usr/local/bin/headcode /usr/local/bin/headcode
COPY --chown=headcode:headcode skills ./skills
COPY --from=admin /app/web/dist ./web/dist
USER headcode
ENV HOST=0.0.0.0 PORT=3080 MSTACK_DATA_DIR=/data MSTACK_SKILLS_DIR=/app/skills
EXPOSE 3080
CMD ["headcode", "serve"]
