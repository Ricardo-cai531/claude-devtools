#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const CODEAGENT_CAC_BASELINE =
  "7b3046ce6f5db0fd61c9914ca9ab04c1f0a0d0d4";

const CODE_EXTENSIONS_CAC = new Set([
  ".cjs",
  ".css",
  ".js",
  ".json",
  ".jsx",
  ".mjs",
  ".ts",
  ".tsx",
]);

const CAC_MARKER_PATTERN_CAC =
  /(?:#?region\s+CAC\b|#?endregion\s+CAC\b|\b[A-Za-z0-9_]*CAC(?:\b|[A-Z0-9_][A-Za-z0-9_]*)|\b[A-Za-z0-9_]*Cac(?:\b|[A-Z0-9_][A-Za-z0-9_]*)|\b[A-Za-z0-9_]*_cac(?:\b|_[A-Za-z0-9_]+)|\b[A-Za-z0-9_]*-cac(?:\b|[-.][A-Za-z0-9_-]+))/;

const CAC_REGION_START_PATTERN_CAC = /\/\/\s*#?region\s+CAC\b/;
const CAC_REGION_END_PATTERN_CAC = /\/\/\s*#?endregion\s+CAC\b/;

const DEFAULT_EXCEPTION_FILE_CAC = "cac-sync-exceptions-cac.json";

function normalizePathCAC(filePath) {
  return filePath.replaceAll("\\", "/").replace(/^\.\//, "");
}

function globToRegExpCAC(pattern) {
  const normalized = normalizePathCAC(pattern);
  let source = "";

  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];
    const next = normalized[index + 1];

    if (char === "*" && next === "*") {
      source += ".*";
      index += 1;
      continue;
    }

    if (char === "*") {
      source += "[^/]*";
      continue;
    }

    source += char.replace(/[|\\{}()[\]^$+?.]/g, "\\$&");
  }

  return new RegExp(`^${source}$`);
}

function matchesPatternCAC(filePath, pattern) {
  return globToRegExpCAC(pattern).test(normalizePathCAC(filePath));
}

export function loadAuditConfigCAC(cwd = process.cwd()) {
  const configPath = path.join(cwd, DEFAULT_EXCEPTION_FILE_CAC);

  if (!existsSync(configPath)) {
    return {
      baseline: CODEAGENT_CAC_BASELINE,
      fileNameExceptions: [],
      markerExceptions: [],
    };
  }

  const config = JSON.parse(readFileSync(configPath, "utf8"));

  return {
    baseline: config.baseline || CODEAGENT_CAC_BASELINE,
    fileNameExceptions: config.fileNameExceptions || [],
    markerExceptions: config.markerExceptions || [],
  };
}

function isExceptedCAC(filePath, exceptions) {
  return exceptions.some((entry) => matchesPatternCAC(filePath, entry.path));
}

export function hasCACFileSuffixCAC(filePath) {
  const parsed = path.posix.parse(normalizePathCAC(filePath));
  return parsed.name.split(".").some((namePart) => namePart.endsWith("-cac"));
}

export function isAuditableNewFileCAC(filePath) {
  const normalized = normalizePathCAC(filePath);
  const ext = path.posix.extname(normalized);

  if (!CODE_EXTENSIONS_CAC.has(ext)) {
    return false;
  }

  return /(^|\/)(src|test|tests|scripts|fixtures|config|configs|docs)\//.test(
    normalized,
  );
}

export function hasExplicitCACMarkerCAC(text) {
  return CAC_MARKER_PATTERN_CAC.test(text);
}

export function hasCACRegionPairCAC(text) {
  return CAC_REGION_START_PATTERN_CAC.test(text) && CAC_REGION_END_PATTERN_CAC.test(text);
}

export function parseNameStatusCAC(output) {
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\t+/);
      const status = parts[0];
      const filePath = parts.length > 2 ? parts[2] : parts[1];

      return {
        status,
        path: normalizePathCAC(filePath),
      };
    });
}

export function parseAddedLinesByFileCAC(diffOutput) {
  const files = new Map();
  let currentFile = "";

  for (const line of diffOutput.split(/\r?\n/)) {
    if (line.startsWith("+++ b/")) {
      currentFile = normalizePathCAC(line.slice("+++ b/".length));
      if (!files.has(currentFile)) {
        files.set(currentFile, []);
      }
      continue;
    }

    if (
      currentFile &&
      line.startsWith("+") &&
      !line.startsWith("+++") &&
      line.slice(1).trim()
    ) {
      files.get(currentFile).push(line.slice(1));
    }
  }

  return files;
}

export function findFileNameFindingsCAC(entries, config) {
  return entries
    .filter((entry) => entry.status.startsWith("A"))
    .filter((entry) => isAuditableNewFileCAC(entry.path))
    .filter((entry) => !hasCACFileSuffixCAC(entry.path))
    .filter((entry) => !isExceptedCAC(entry.path, config.fileNameExceptions))
    .map((entry) => ({
      type: "filename",
      path: entry.path,
      message: "New CAC-only file should use a -cac suffix or document an exception.",
    }));
}

export function findMarkerFindingsCAC(addedLinesByFile, config) {
  const findings = [];

  for (const [filePath, lines] of addedLinesByFile.entries()) {
    if (hasCACFileSuffixCAC(filePath)) {
      continue;
    }

    if (isExceptedCAC(filePath, config.markerExceptions)) {
      continue;
    }

    const meaningfulLines = lines.filter((line) => {
      const trimmed = line.trim();
      return (
        trimmed &&
        !trimmed.startsWith("//") &&
        !trimmed.startsWith("*") &&
        !trimmed.startsWith("/*")
      );
    });

    if (meaningfulLines.length === 0) {
      continue;
    }

    const joined = lines.join("\n");

    if (!hasCACRegionPairCAC(joined)) {
      findings.push({
        type: "marker",
        path: filePath,
        message: "Added lines should be wrapped in a CAC region or documented exception.",
      });
    }
  }

  return findings;
}

export function auditDiffCAC({ nameStatus, diff, config }) {
  const entries = parseNameStatusCAC(nameStatus);
  const addedLinesByFile = parseAddedLinesByFileCAC(diff);

  return [
    ...findFileNameFindingsCAC(entries, config),
    ...findMarkerFindingsCAC(addedLinesByFile, config),
  ];
}

function runGitCAC(args, cwd) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function runAuditCAC(cwd = process.cwd()) {
  const config = loadAuditConfigCAC(cwd);
  const baseline = process.env.CAC_SYNC_BASELINE || config.baseline;
  const nameStatus = runGitCAC(["diff", "--name-status", "-M", baseline], cwd);
  const diff = runGitCAC(["diff", "--unified=0", baseline], cwd);

  return {
    baseline,
    findings: auditDiffCAC({ nameStatus, diff, config }),
  };
}

function printFindingsCAC(result) {
  if (result.findings.length === 0) {
    console.log(`CAC sync audit passed for baseline ${result.baseline}.`);
    return;
  }

  console.error(`CAC sync audit found ${result.findings.length} issue(s):`);
  for (const finding of result.findings) {
    console.error(`- [${finding.type}] ${finding.path}: ${finding.message}`);
  }
}

const currentFile = fileURLToPath(import.meta.url);

if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  const result = runAuditCAC();
  printFindingsCAC(result);
  process.exitCode = result.findings.length > 0 ? 1 : 0;
}
