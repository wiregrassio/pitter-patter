# The build environment for the solver: the official Rust image at a pinned digest, plus the WebAssembly target.
# Nothing here is installed on the host. build.py builds this image and compiles inside it.
FROM rust:1.99.1-alpine@sha256:44819b27be4c97b0e4d7203bd2e02c4820f97700211b6a37fb4c246a2de59383
RUN rustup target add wasm32-unknown-unknown && rustup component add rustfmt clippy
WORKDIR /work
