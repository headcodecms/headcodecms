FROM rust:1-bookworm AS build
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release --bin headcode

FROM debian:bookworm-slim
LABEL org.opencontainers.image.source="https://github.com/headcodecms/headcodecms"
LABEL org.opencontainers.image.licenses="MIT"
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --system --uid 10001 --home /app --shell /usr/sbin/nologin headcode \
  && mkdir -p /app /data \
  && chown -R headcode:headcode /app /data
WORKDIR /app
COPY --from=build /app/target/release/headcode /usr/local/bin/headcode
COPY --chown=headcode:headcode skills ./skills
USER headcode
ENV HOST=0.0.0.0 PORT=3080 MSTACK_DATA_DIR=/data MSTACK_SKILLS_DIR=/app/skills
EXPOSE 3080
CMD ["headcode", "serve"]
