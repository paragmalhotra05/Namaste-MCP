# Namaste MCP

![Namaste logo](assets/namaste-logo.png)

[![Build MCPB release](https://github.com/paragmalhotra05/Namaste-MCP/actions/workflows/release.yml/badge.svg)](https://github.com/paragmalhotra05/Namaste-MCP/actions/workflows/release.yml)
[![Latest release](https://img.shields.io/github/v/release/paragmalhotra05/Namaste-MCP?display_name=tag)](https://github.com/paragmalhotra05/Namaste-MCP/releases)

**Give Claude a local Kali Linux workspace through Docker Desktop — with a live noVNC desktop you can watch.**

Namaste is a local [Model Context Protocol](https://modelcontextprotocol.io/) server for Claude. It gives Claude tools to inspect and operate a Kali Linux container in Docker Desktop, while keeping command execution inside the container rather than on the host.

The project also includes an optional XFCE desktop streamed through noVNC. When the container is running, open [http://127.0.0.1:6080/vnc.html](http://127.0.0.1:6080/vnc.html) to watch the live desktop and changes made by Claude.

## Requirements

- Docker Desktop with the Linux container engine enabled
- Claude Desktop for Windows or macOS with local MCP Bundle (`.mcpb`) support

The `.mcpb` bundle includes the Node dependencies it needs. Node.js is only needed when developing or rebuilding the project.

## Start Kali

From this directory:

```powershell
docker compose up -d --build
```

The first build downloads Kali and desktop packages and can take several minutes. The image starts with Kali's core system; install only the additional Kali toolsets you need from the container to keep the initial image practical. The local workspace is persisted in `kali-workspace/`.

## Install and test Namaste

```powershell
npm install
npm run build
npm start
```

`npm start` waits for MCP messages on stdin. It is normally launched by Claude, not run in a standalone terminal. All diagnostics go to stderr so stdout remains a clean MCP JSON-RPC channel.

## One-click Claude Desktop installation

Build the desktop extension:

```powershell
npm install
npm run bundle
```

This creates `dist/Namaste.mcpb`. Open that file with Claude Desktop and complete the installation dialog. The installer asks for:

- the Docker container name (defaults to `namaste-kali`),
- the localhost noVNC port (defaults to `6080`), and
- the maximum command output size.

Before using the installed extension, start the Kali container once from this repository:

```powershell
docker compose up -d --build
```

After installation, Claude can use Namaste whenever Docker Desktop is running and the configured container exists. If the container is stopped, `kali_start` can start it. Open `http://127.0.0.1:6080/vnc.html` to watch the live Kali desktop.

### Connector Directory note

Namaste is packaged as a local MCP Bundle because it must call Docker Desktop on the same computer as Claude. The official MCP Bundle format is the one-click desktop-extension path. A remote Connector Directory entry is a different deployment: it requires an internet-reachable HTTPS MCP server, and a cloud-hosted connector cannot directly reach a user's `localhost` or Docker Desktop.

For a directory submission, use the generated `.mcpb` as the desktop-extension artifact and provide the repository, documentation, security model, and privacy details requested by Anthropic's review process. Store acceptance and listing are separate from building the working local bundle.

To publish a downloadable GitHub release, commit a version tag such as `v0.1.0`:

```powershell
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions will build and attach `Namaste.mcpb` to that release.

## Connect Claude Desktop

Copy `claude_desktop_config.example.json` into Claude Desktop's configuration and replace the example path with the absolute path to `dist/index.js`. Then restart Claude Desktop. A typical entry is:

```json
{
  "mcpServers": {
    "Namaste": {
      "command": "node",
      "args": ["C:/Users/you/Namaste-MCP/dist/index.js"]
    }
  }
}
```

Environment variables:

- `NAMASTE_KALI_CONTAINER` — container name; defaults to `namaste-kali`.
- `KALI_GUI_PORT` — host GUI port; defaults to `6080`.
- `KALI_MIRROR` — optional official Kali mirror used while building the image; defaults to `http://mirrors.esto.network/kali` and can be changed if that mirror is unavailable.
- `NAMASTE_MAX_OUTPUT_CHARS` — maximum tool output returned to Claude; defaults to `200000`.

## Tools

- `kali_container_status` — inspect whether the configured container is running.
- `kali_start` — start an existing container.
- `kali_exec` — run a Bash command inside Kali, with a working directory, environment variables, and timeout.
- `kali_gui` — return the local noVNC URL.

`kali_exec` is intentionally powerful because Kali tools often need ordinary shell access. Review commands before allowing them to run, and only use the environment against systems you are authorized to test. The default Docker Compose ports bind to loopback only; change that only when you understand the exposure risk.

## Development

```powershell
npm run typecheck
npm run build
npm run bundle
```

The server follows the current MCP TypeScript stdio pattern. Do not write logs to stdout; stdout is reserved for the protocol.
