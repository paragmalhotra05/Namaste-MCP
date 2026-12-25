import { spawn } from "node:child_process";

export interface DockerResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
}

export interface DockerRunOptions {
  cwd?: string;
  env?: Record<string, string>;
  timeoutMs?: number;
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export function runDocker(args: string[], options: DockerRunOptions = {}): Promise<DockerResult> {
  const timeoutMs = options.timeoutMs ?? 30_000;

  return new Promise((resolve, reject) => {
    const child = spawn("docker", args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      const normalized = asError(error);
      if ((normalized as NodeJS.ErrnoException).code === "ENOENT") {
        reject(new Error("Docker CLI was not found. Install Docker Desktop and ensure `docker` is on PATH."));
      } else {
        reject(normalized);
      }
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, exitCode, timedOut });
    });
  });
}

export async function inspectContainer(container: string): Promise<Record<string, unknown>> {
  const result = await runDocker(["inspect", "--format={{json .}}", container], { timeoutMs: 10_000 });
  if (result.exitCode !== 0) {
    const message = result.stderr.trim() || `Container ${container} was not found.`;
    throw new Error(message);
  }

  try {
    return JSON.parse(result.stdout.trim()) as Record<string, unknown>;
  } catch {
    throw new Error(`Docker returned invalid inspect output for ${container}.`);
  }
}

export async function execInContainer(
  container: string,
  command: string,
  options: { cwd?: string; env?: Record<string, string>; timeoutMs?: number } = {},
): Promise<DockerResult> {
  const args = ["exec", "-i"];
  if (options.cwd) args.push("-w", options.cwd);
  for (const [key, value] of Object.entries(options.env ?? {})) {
    args.push("--env", `${key}=${value}`);
  }
  args.push(container, "/bin/bash", "-lc", command);
  return runDocker(args, { timeoutMs: options.timeoutMs ?? 120_000 });
}
