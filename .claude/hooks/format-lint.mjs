// PostToolUse hook (Write|Edit): formatea con Prettier y lintea con ESLint
// el archivo que Claude acaba de crear o editar. Si ESLint deja errores,
// sale con código 2 para que Claude los vea y los corrija.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const projectDir = path.resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const rawPath = input?.tool_input?.file_path;
if (!rawPath) process.exit(0);

const file = path.resolve(projectDir, rawPath);
const rel = path.relative(projectDir, file);
if (
  !existsSync(file) ||
  rel.startsWith("..") ||
  path.isAbsolute(rel) ||
  /^(node_modules|\.next|\.git)[\\/]/.test(rel)
) {
  process.exit(0);
}

const bin = (name) =>
  path.join(projectDir, "node_modules", ".bin", process.platform === "win32" ? `${name}.cmd` : name);

const run = (name, args) =>
  spawnSync(bin(name), args, {
    cwd: projectDir,
    encoding: "utf8",
    shell: process.platform === "win32",
  });

const quote = (p) => (process.platform === "win32" ? `"${p}"` : p);

const prettier = run("prettier", ["--write", "--ignore-unknown", quote(rel)]);
if (prettier.status !== 0) {
  process.stderr.write(`Prettier falló en ${rel}:\n${prettier.stderr || prettier.stdout}`);
  process.exit(2);
}

if (/\.(c|m)?(j|t)sx?$/.test(rel)) {
  const eslint = run("eslint", ["--fix", "--no-warn-ignored", quote(rel)]);
  if (eslint.status !== 0) {
    process.stderr.write(`ESLint encontró errores en ${rel}:\n${eslint.stdout}${eslint.stderr}`);
    process.exit(2);
  }
}

process.exit(0);
