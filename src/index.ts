import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { execInContainer, inspectContainer, runDocker } from "./docker.js";

const SERVER_NAME = "Namaste";
const SERVER_VERSION = "0.1.0";
const containerName = process.env.NAMASTE_KALI_CONTAINER ?? "namaste-kali";
const guiPort = Number.parseInt(process.env.KALI_GUI_PORT ?? "6080", 10);
const maxOutputChars = Number.parseInt(process.env.NAMASTE_MAX_OUTPUT_CHARS ?? "200000", 10);

function textResult(text: string, isError = false) {
  return { content: [{ type: "text" as const, text }], ...(isError ? { isError: true } : {}) };
}

function trimOutput(value: string): string {
  if (value.length <= maxOutputChars) return value;
  return `${value.slice(0, maxOutputChars)}\n\n[output truncated at ${maxOutputChars} characters]`;
}

function getState(inspect: Record<string, unknown>): Record<string, unknown> {
  const state = (inspect.State ?? {}) as Record<string, unknown>;
  const network = (inspect.NetworkSettings ?? {}) as Record<string, unknown>;
  return {
    name: inspect.Name,
    image: inspect.Config && (inspect.Config as Record<string, unknown>).Image,
    status: state.Status,
    running: state.Running,
    startedAt: state.StartedAt,
    exitCode: state.ExitCode,
    ports: network.Ports,
  };
}

function createServer(): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });

  server.registerTool(
    "kali_container_status",
    {
      title: "Kali container status",
      description: "Inspect the configured Kali Linux Docker container and return its current state.",
      inputSchema: {},
    },
    async () => {
      try {
        const inspect = await inspectContainer(containerName);
        const state = getState(inspect);
        return textResult(JSON.stringify({ ...state, guiUrl: `http://127.0.0.1:${guiPort}/vnc.html` }, null, 2));
      } catch (error) {
        return textResult(
          `Unable to inspect ${containerName}: ${error instanceof Error ? error.message : String(error)}\n` +
            "Start the environment with `docker compose up -d --build`.",
          true,
        );
      }
    },
  );

  server.registerTool(
    "kali_start",
    {
      title: "Start Kali container",
      description: "Start the configured Kali Docker container if it already exists.",
      inputSchema: {},
    },
    async () => {
      try {
        const result = await runDocker(["start", containerName], { timeoutMs: 30_000 });
        if (result.exitCode !== 0) {
          return textResult(
            `${result.stderr.trim() || "Docker could not start the container."}\n` +
              "If it has not been created yet, run `docker compose up -d --build` from the Namaste-MCP directory.",
            true,
          );
        }
        return textResult(`Started ${containerName}. The GUI should be available at http://127.0.0.1:${guiPort}/vnc.html`);
      } catch (error) {
        return textResult(
          error instanceof Error ? error.message : String(error),
          true,
        );
      }
    },
  );

  server.registerTool(
    "kali_exec",
    {
      title: "Execute command in Kali",
      description:
        "Run a shell command inside the configured Kali Linux Docker container. This never executes the command directly on the host. Use only against systems you are authorized to test.",
      inputSchema: {
        command: z.string().min(1).describe("Bash command to run inside the Kali container"),
        cwd: z.string().optional().describe("Working directory inside the container, default /home/kali/workspace"),
        timeout_ms: z.number().int().min(1000).max(600_000).optional().describe("Timeout in milliseconds"),
        env: z.record(z.string(), z.string()).optional().describe("Additional environment variables for this command"),
      },
    },
    async ({ command, cwd, timeout_ms, env }) => {
      try {
        const result = await execInContainer(containerName, command, {
          cwd: cwd ?? "/home/kali/workspace",
          timeoutMs: timeout_ms ?? 120_000,
          env,
        });
        const sections = [
          `exit_code: ${result.exitCode ?? "unknown"}`,
          `timed_out: ${result.timedOut}`,
          result.stdout ? `stdout:\n${trimOutput(result.stdout)}` : "stdout: <empty>",
          result.stderr ? `stderr:\n${trimOutput(result.stderr)}` : "stderr: <empty>",
        ];
        return textResult(sections.join("\n\n"), result.exitCode !== 0 || result.timedOut);
      } catch (error) {
        return textResult(error instanceof Error ? error.message : String(error), true);
      }
    },
  );

  server.registerTool(
    "kali_gui",
    {
      title: "Open Kali web GUI",
      description: "Return the local noVNC URL for viewing the live Kali desktop in a browser.",
      inputSchema: {},
    },
    async () => {
      return textResult(
        [
          `Kali web GUI: http://127.0.0.1:${guiPort}/vnc.html`,
          `Container: ${containerName}`,
          "The URL is loopback-only by default and is intended for the same computer running Docker Desktop.",
        ].join("\n"),
      );
    },
  );

  return server;
}

void serveStdio(createServer);
console.error(`${SERVER_NAME} MCP server running on stdio; Docker container: ${containerName}`);
