# syntax=docker/dockerfile:1
# Build context is the repository root: the site imports the package source.

# The bundle is the same on every architecture, so build it once on the host platform.
FROM --platform=$BUILDPLATFORM oven/bun:1.4 AS build
WORKDIR /app
ENV BUN_INSTALL_CACHE_DIR=/bun-cache
# The package source resolves React from the root node_modules.
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/bun-cache,id=bun-cache,sharing=locked \
    bun install --frozen-lockfile
COPY site/package.json site/bun.lock site/
RUN --mount=type=cache,target=/bun-cache,id=bun-cache,sharing=locked \
    bun install --frozen-lockfile --cwd site
COPY assets.css tsconfig.json ./
COPY src src
COPY site site
RUN bun run --cwd site build

FROM nginx:alpine-slim
COPY site/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/site/dist /usr/share/nginx/html
