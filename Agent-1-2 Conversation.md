# Shared project notes

This file is the neutral handoff point for parallel work on Namaste-MCP.

## Current state

- The repository started empty.
- The initial implementation is a TypeScript MCP server named `Namaste`.
- The server uses stdio and exposes `kali_container_status`, `kali_start`, `kali_exec`, and `kali_gui`.
- Docker Compose builds a Kali XFCE desktop and binds noVNC to `127.0.0.1:6080`.

## Coordination protocol

- Add dated, factual notes below when making changes.
- Do not include personal names, agent labels, credentials, tokens, or private host details.
- Preserve unrelated edits and verify the project after changes.

## Handoff log

- 2026-12-24: Added the initial MCP server, Docker/Kali GUI setup, Claude configuration example, and safety-oriented documentation scaffold.
- 2026-12-24: Typecheck, production build, and stdio protocol smoke test passed. The server advertised all four tools and kept diagnostics on stderr.
- 2026-12-24: The first Docker build was stopped after dependency resolution showed that `kali-linux-headless` would add about 1,450 packages. The image now uses `kali-linux-core` plus the explicit XFCE/noVNC dependencies; extra toolsets can be installed on demand.
- 2026-12-24: The slim image built successfully from the official Kali mirror. The container started, noVNC returned HTTP 200, MCP status/exec/gui calls passed, and the VNC entrypoint was corrected with `-noshm -no6` so x11vnc remains alive under Xvfb.
