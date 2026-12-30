#!/usr/bin/env node
/**
 * Build and vendor the pinned `@fourjs/*` package tarballs needed by PaperFlow
 * (`@fourjs/core`, `@fourjs/ui`, `@fourjs/ui/editor`, and their 6 transitive
 * workspace dependencies) from a local fourJS checkout without mutating it.
 *
 * Usage:
 *   bun scripts/vendor-fourjs.mjs [--source ../fourJS-ref] [--out vendor/fourjs]
 *   node scripts/vendor-fourjs.mjs [--source ../fourJS-ref] [--out vendor/fourjs]
 */

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "..");
const DEFAULT_SOURCE = resolve(REPO_ROOT, "../fourJS-ref");
const DEFAULT_OUT = resolve(REPO_ROOT, "vendor/fourjs");

/** Topological build order for the 8 workspace packages needed for `@fourjs/core` & `@fourjs/ui`. */
const PACKAGES = [
  "core",
  "math",
  "wasm-kernels",
  "geometry",
  "scene",
  "input",
  "text",
  "ui",
];

function parseArgs(argv) {
  let source = DEFAULT_SOURCE;
  let outDir = DEFAULT_OUT;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--source") {
      const next = argv[++i];
      if (!next) throw new Error("Missing value for --source");
      source = resolve(process.cwd(), next);
    } else if (arg.startsWith("--source=")) {
      source = resolve(process.cwd(), arg.slice("--source=".length));
    } else if (arg === "--out") {
      const next = argv[++i];
      if (!next) throw new Error("Missing value for --out");
      outDir = resolve(process.cwd(), next);
    } else if (arg.startsWith("--out=")) {
      outDir = resolve(process.cwd(), arg.slice("--out=".length));
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: bun scripts/vendor-fourjs.mjs [--source <path-to-fourJS>] [--out <vendor-dir>]",
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { source, outDir };
}

function readGitMetadata(sourceDir) {
  const gitOpts = { cwd: sourceDir, encoding: "utf8" };
  let commit = "unknown";
  let shortCommit = "unknown";
  let sourceRepo = "https://github.com/danielsimonjr/fourJS.git";

  try {
    commit = execFileSync("git", ["rev-parse", "HEAD"], gitOpts).trim();
    shortCommit = execFileSync(
      "git",
      ["rev-parse", "--short=7", "HEAD"],
      gitOpts,
    ).trim();
  } catch {
    // Allow building from a non-git snapshot directory if needed.
  }

  try {
    const remote = execFileSync(
      "git",
      ["remote", "get-url", "origin"],
      gitOpts,
    ).trim();
    if (remote) sourceRepo = remote;
  } catch {
    // Keep default upstream URL.
  }

  return { commit, shortCommit, sourceRepo };
}

function resolveWorkspaceRange(range, version) {
  if (typeof range !== "string" || !range.startsWith("workspace:")) {
    return range;
  }
  const rest = range.slice("workspace:".length);
  if (rest === "*") return version;
  if (rest === "^") return `^${version}`;
  if (rest === "~") return `~${version}`;
  return rest;
}

function createDirLink(target, linkPath) {
  mkdirSync(dirname(linkPath), { recursive: true });
  const type = process.platform === "win32" ? "junction" : "dir";
  symlinkSync(target, linkPath, type);
}

function copyPackageForBuild(srcPkgDir, destPkgDir) {
  mkdirSync(destPkgDir, { recursive: true });
  const skipNames = new Set([
    "node_modules",
    "dist",
    "build",
    "tests",
    "coverage",
    ".turbo",
  ]);

  for (const entry of readdirSync(srcPkgDir, { withFileTypes: true })) {
    if (skipNames.has(entry.name) || entry.name.endsWith(".tsbuildinfo")) {
      continue;
    }
    const from = join(srcPkgDir, entry.name);
    const to = join(destPkgDir, entry.name);
    cpSync(from, to, { recursive: true });
  }
}

function ensureBuildReferences(tempPackagesDir) {
  // `@fourjs/geometry` depends on `@fourjs/wasm-kernels` at runtime; ensure its
  // temporary `tsconfig.build.json` references `wasm-kernels` so `tsc -b` sees
  // the full composite graph in isolated builds.
  const geomTsconfigPath = join(
    tempPackagesDir,
    "geometry",
    "tsconfig.build.json",
  );
  const geomTsconfig = JSON.parse(readFileSync(geomTsconfigPath, "utf8"));
  const refs = Array.isArray(geomTsconfig.references)
    ? [...geomTsconfig.references]
    : [];
  const wasmRef = "../wasm-kernels/tsconfig.build.json";
  if (!refs.some((r) => r && r.path === wasmRef)) {
    refs.push({ path: wasmRef });
    geomTsconfig.references = refs;
    writeFileSync(
      geomTsconfigPath,
      JSON.stringify(geomTsconfig, null, 2) + "\n",
      "utf8",
    );
  }
}

function cleanManifest(manifest, versionByName) {
  const cleaned = {};
  for (const [key, value] of Object.entries(manifest)) {
    if (key === "scripts" || key === "devDependencies") {
      continue;
    }
    if (
      (key === "dependencies" ||
        key === "peerDependencies" ||
        key === "optionalDependencies") &&
      value &&
      typeof value === "object"
    ) {
      const rewrittenDeps = {};
      for (const [depName, range] of Object.entries(value)) {
        const resolvedVersion = versionByName.get(depName);
        if (typeof range === "string" && range.startsWith("workspace:")) {
          if (!resolvedVersion) {
            throw new Error(
              `Package ${manifest.name} depends on unvendored workspace package ${depName}`,
            );
          }
          rewrittenDeps[depName] = resolveWorkspaceRange(
            range,
            resolvedVersion,
          );
        } else {
          rewrittenDeps[depName] = range;
        }
      }
      cleaned[key] = rewrittenDeps;
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

function detectPacker() {
  const bunProbe = spawnSync("bun", ["--version"], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  if (bunProbe.status === 0) return "bun";
  return "npm";
}

function packDirectory(packer, stageDir, outDir, filename) {
  const destPath = join(outDir, filename);
  if (packer === "bun") {
    execFileSync(
      "bun",
      ["pm", "pack", "--filename", destPath, "--ignore-scripts", "--quiet"],
      {
        cwd: stageDir,
        stdio: "inherit",
        shell: process.platform === "win32",
      },
    );
    if (!existsSync(destPath)) {
      throw new Error(`bun pm pack did not produce ${destPath}`);
    }
    return destPath;
  }

  // Fallback to npm pack when bun is unavailable.
  const packedName = execFileSync(
    "npm",
    ["pack", "--pack-destination", outDir, "--silent"],
    {
      cwd: stageDir,
      encoding: "utf8",
      shell: process.platform === "win32",
    },
  )
    .trim()
    .split(/\r?\n/)
    .pop();
  if (!packedName) {
    throw new Error(`npm pack returned no tarball name for ${stageDir}`);
  }
  const npmTarball = join(outDir, packedName);
  if (npmTarball !== destPath) {
    cpSync(npmTarball, destPath);
    rmSync(npmTarball, { force: true });
  }
  return destPath;
}

function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function main() {
  const { source, outDir } = parseArgs(process.argv.slice(2));
  const tscBin = resolve(REPO_ROOT, "node_modules/typescript/bin/tsc");
  const paperflowTypesDir = resolve(REPO_ROOT, "node_modules/@types");

  if (!existsSync(source)) {
    throw new Error(`fourJS source directory does not exist: ${source}`);
  }
  if (!existsSync(join(source, "tsconfig.base.json"))) {
    throw new Error(
      `Expected tsconfig.base.json in fourJS source directory: ${source}`,
    );
  }
  if (!existsSync(tscBin)) {
    throw new Error(
      `PaperFlow local TypeScript compiler not found at ${tscBin}. Run "bun install" first.`,
    );
  }

  const gitMeta = readGitMetadata(source);
  const packer = detectPacker();
  const tempRoot = mkdtempSync(join(tmpdir(), "fourjs-vendor-build-"));

  console.log(`[vendor-fourjs] source: ${source} (${gitMeta.shortCommit})`);
  console.log(`[vendor-fourjs] output: ${outDir}`);
  console.log(`[vendor-fourjs] packer: ${packer}`);

  try {
    const tempPackagesDir = join(tempRoot, "packages");
    const tempStagingRoot = join(tempRoot, "staging");
    mkdirSync(tempPackagesDir, { recursive: true });
    mkdirSync(tempStagingRoot, { recursive: true });

    // 1. Copy base tsconfig and repo-wide ambient types (e.g. WebAssembly/BufferSource).
    cpSync(
      join(source, "tsconfig.base.json"),
      join(tempRoot, "tsconfig.base.json"),
    );
    const sourceTypesDir = join(source, "types");
    if (existsSync(sourceTypesDir)) {
      cpSync(sourceTypesDir, join(tempRoot, "types"), { recursive: true });
    }

    // Link PaperFlow's @types so `"types": ["node", "wasm"]` in tsconfig.base.json resolves.
    if (existsSync(paperflowTypesDir)) {
      createDirLink(paperflowTypesDir, join(tempRoot, "node_modules/@types"));
    }

    // 2. Copy the 8 packages into the temp workspace and wire `@fourjs/*` links.
    const manifests = new Map();
    const versionByName = new Map();

    for (const shortName of PACKAGES) {
      const srcPkgDir = join(source, "packages", shortName);
      if (!existsSync(srcPkgDir)) {
        throw new Error(`Missing fourJS package directory: ${srcPkgDir}`);
      }
      const destPkgDir = join(tempPackagesDir, shortName);
      copyPackageForBuild(srcPkgDir, destPkgDir);

      const manifest = JSON.parse(
        readFileSync(join(destPkgDir, "package.json"), "utf8"),
      );
      manifests.set(shortName, manifest);
      versionByName.set(manifest.name, manifest.version);

      createDirLink(destPkgDir, join(tempRoot, "node_modules", manifest.name));
    }

    ensureBuildReferences(tempPackagesDir);

    // 3. Compile each package in topological order with PaperFlow's local tsc.
    for (const shortName of PACKAGES) {
      const pkgDir = join(tempPackagesDir, shortName);
      const manifest = manifests.get(shortName);
      console.log(
        `[vendor-fourjs] compiling ${manifest.name}@${manifest.version}...`,
      );
      execFileSync(
        process.execPath,
        [tscBin, "-b", "tsconfig.build.json"],
        {
          cwd: pkgDir,
          stdio: "inherit",
        },
      );
    }

    // 4. Prepare output directory and clean stale tarballs for these 8 packages.
    mkdirSync(outDir, { recursive: true });
    for (const existing of readdirSync(outDir)) {
      if (
        PACKAGES.some(
          (shortName) =>
            existing.startsWith(`fourjs-${shortName}-`) &&
            existing.endsWith(".tgz"),
        )
      ) {
        rmSync(join(outDir, existing), { force: true });
      }
    }

    // 5. Stage and pack each compiled package.
    const rootLicensePath = join(source, "LICENSE");
    const manifestEntries = [];

    for (const shortName of PACKAGES) {
      const pkgDir = join(tempPackagesDir, shortName);
      const manifest = manifests.get(shortName);
      const stageDir = join(tempStagingRoot, shortName);
      mkdirSync(stageDir, { recursive: true });

      const distSrc = join(pkgDir, "dist");
      if (!existsSync(distSrc)) {
        throw new Error(`Expected compiled dist/ in ${pkgDir}`);
      }
      cpSync(distSrc, join(stageDir, "dist"), { recursive: true });

      // Copy additional files listed in package.json#files (e.g. LICENSE files).
      const filesList = Array.isArray(manifest.files) ? manifest.files : [];
      for (const relEntry of filesList) {
        if (relEntry === "dist" || relEntry === "./dist") continue;
        const srcEntry = join(pkgDir, relEntry);
        if (existsSync(srcEntry)) {
          const destEntry = join(stageDir, relEntry);
          mkdirSync(dirname(destEntry), { recursive: true });
          cpSync(srcEntry, destEntry, { recursive: true });
        }
      }

      // Include any top-level LICENSE* file from the package or root fourJS repo.
      let hasRootLicense = false;
      for (const entry of readdirSync(pkgDir)) {
        if (/^LICENSE/i.test(entry)) {
          hasRootLicense = true;
          cpSync(join(pkgDir, entry), join(stageDir, entry), {
            recursive: true,
          });
        }
      }
      if (!hasRootLicense && existsSync(rootLicensePath)) {
        cpSync(rootLicensePath, join(stageDir, "LICENSE"));
      }

      const cleaned = cleanManifest(manifest, versionByName);
      writeFileSync(
        join(stageDir, "package.json"),
        JSON.stringify(cleaned, null, 2) + "\n",
        "utf8",
      );

      const filename = `fourjs-${shortName}-${manifest.version}.tgz`;
      const tarballPath = packDirectory(packer, stageDir, outDir, filename);
      const sizeBytes = statSync(tarballPath).size;
      const sha256 = sha256File(tarballPath);

      manifestEntries.push({
        name: manifest.name,
        shortName,
        version: manifest.version,
        filename,
        sizeBytes,
        sha256,
      });

      console.log(
        `[vendor-fourjs] packed ${filename} (${(sizeBytes / 1024).toFixed(1)} KiB)`,
      );
    }

    // 6. Write MANIFEST.json.
    const vendorManifest = {
      sourceRepo: gitMeta.sourceRepo,
      commit: gitMeta.commit,
      shortCommit: gitMeta.shortCommit,
      builtAt: new Date().toISOString(),
      packages: manifestEntries,
    };
    const manifestPath = join(outDir, "MANIFEST.json");
    writeFileSync(
      manifestPath,
      JSON.stringify(vendorManifest, null, 2) + "\n",
      "utf8",
    );
    console.log(`[vendor-fourjs] wrote ${manifestPath}`);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
}

main();
