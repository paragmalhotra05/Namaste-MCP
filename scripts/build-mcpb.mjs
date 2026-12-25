import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stagingDir = await mkdtemp(join(tmpdir(), "namaste-mcpb-"));
const outputFile = join(projectRoot, "dist", "Namaste.mcpb");
const isWindows = process.platform === "win32";
const mcpbCli = join(projectRoot, "node_modules", "@anthropic-ai", "mcpb", "dist", "cli", "cli.js");

async function copyRequired(source, target) {
  if (!existsSync(source)) {
    throw new Error(`Required bundle input is missing: ${source}`);
  }
  await mkdir(dirname(target), { recursive: true });
  await cp(source, target, { recursive: true });
}

await mkdir(join(stagingDir, "server"), { recursive: true });
await rm(outputFile, { force: true });

await copyRequired(join(projectRoot, "mcpb", "manifest.json"), join(stagingDir, "manifest.json"));
await copyRequired(join(projectRoot, "mcpb", "assets", "namaste-logo.png"), join(stagingDir, "assets", "namaste-logo.png"));
await copyRequired(join(projectRoot, "dist", "index.js"), join(stagingDir, "server", "index.js"));
await copyRequired(join(projectRoot, "dist", "docker.js"), join(stagingDir, "server", "docker.js"));
await copyRequired(join(projectRoot, "node_modules"), join(stagingDir, "node_modules"));

const packageJson = JSON.parse(await readFile(join(projectRoot, "package.json"), "utf8"));
await writeFile(
  join(stagingDir, "package.json"),
  JSON.stringify({ name: packageJson.name, version: packageJson.version, type: "module" }, null, 2) + "\n",
  "utf8",
);

const result = spawnSync(process.execPath, [mcpbCli, "pack", stagingDir, outputFile], {
  cwd: projectRoot,
  stdio: "inherit",
  shell: false,
});

if (result.status !== 0) {
  await rm(stagingDir, { recursive: true, force: true }).catch(() => {});
  process.exit(result.status ?? 1);
}

console.log(`Created ${outputFile}`);
await rm(stagingDir, { recursive: true, force: true }).catch((error) => {
  console.warn(`Could not remove temporary staging directory ${stagingDir}: ${error.message}`);
});
