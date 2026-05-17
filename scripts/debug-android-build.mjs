/**
 * Android native build diagnostics → debug-81fa81.log (NDJSON).
 * Hypotheses: H1 clang spawn, H2 path lengths, H3 ninja rule length, H4 cmake env, H5 sdk/ndk paths.
 */
import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const logFile = path.join(root, "debug-81fa81.log");

function log(hypothesisId, message, data = {}) {
  const line = JSON.stringify({
    sessionId: "81fa81",
    hypothesisId,
    location: "scripts/debug-android-build.mjs",
    message,
    data,
    timestamp: Date.now(),
  });
  fs.appendFileSync(logFile, line + "\n", "utf8");
}

function readLocalSdkDir() {
  const lp = path.join(root, "android", "local.properties");
  if (!fs.existsSync(lp)) return null;
  const text = fs.readFileSync(lp, "utf8");
  const m = text.match(/sdk\.dir\s*=\s*(.+)/);
  if (!m) return null;
  return m[1].trim().replace(/\\\\/g, "\\");
}

function maxPathUnder(dir, maxFiles = 8000) {
  let maxLen = 0;
  let maxP = "";
  let n = 0;
  const stack = [dir];
  while (stack.length && n < maxFiles) {
    const d = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (p.length > maxLen) {
        maxLen = p.length;
        maxP = p;
      }
      n++;
      if (n >= maxFiles) break;
      if (e.isDirectory()) stack.push(p);
    }
  }
  return { maxLen, sample: maxP.slice(0, 240) };
}

function main() {
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  fs.appendFileSync(logFile, "", "utf8");

  log("H2", "path_lengths", {
    rootLen: root.length,
    androidLen: path.join(root, "android").length,
    nodeModulesReanimated: path.join(
      root,
      "node_modules",
      "react-native-reanimated",
      "android"
    ).length,
  });

  const sdk = readLocalSdkDir();
  log("H5", "sdk_local_properties", { sdkDir: sdk });

  const clang =
    sdk &&
    path.join(
      sdk,
      "ndk",
      "27.1.12297006",
      "toolchains",
      "llvm",
      "prebuilt",
      "windows-x86_64",
      "bin",
      "clang++.exe"
    );
  const clangPath = clang && fs.existsSync(clang) ? clang : null;
  log("H5", "ndk_clang_probe", { clangPath, exists: !!clangPath });

  const ndkRoot =
    sdk && path.join(sdk, "ndk", "27.1.12297006");

  /** H6: linker (ld.lld.exe) ACCESS_DENIED mirrors Ninja "Couldn't execute ld.lld" */
  const lldPath =
    ndkRoot &&
    path.join(
      ndkRoot,
      "toolchains",
      "llvm",
      "prebuilt",
      "windows-x86_64",
      "bin",
      "ld.lld.exe"
    );
  if (lldPath && fs.existsSync(lldPath)) {
    const rL = spawnSync(lldPath, ["--help"], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 80_000,
    });
    log("H6", "lld_spawn", {
      path: lldPath,
      status: rL.status,
      signal: rL.signal ?? null,
      errno: rL.error?.code ?? null,
      errorMsg: rL.error?.message ?? null,
      stderrHead: (rL.stderr || "").slice(0, 260),
      stdoutHead: (rL.stdout || "").slice(0, 160),
      note:
        "(0x5) Access denied on ld.lld usually = antivirus / Controlled folder access blocking NDK binaries",
    });
  } else {
    log("H6", "lld_spawn_skipped", { reason: "ld.lld.exe not found", lldPath });
  }

  if (clangPath) {
    const r = spawnSync(clangPath, ["--version"], {
      encoding: "utf8",
      windowsHide: true,
    });
    log("H1", "clang_spawn", {
      status: r.status,
      error: r.error?.message ?? null,
      stderrHead: (r.stderr || "").slice(0, 200),
      stdoutHead: (r.stdout || "").slice(0, 120),
    });
  } else {
    log("H1", "clang_spawn_skipped", { reason: "clang not found at expected NDK path" });
  }

  log("H4", "cmake_env", {
    CMAKE_VERSION: process.env.CMAKE_VERSION ?? null,
    NINJAFLAGS: process.env.NINJAFLAGS ?? null,
  });

  const cxxBase = path.join(
    root,
    "node_modules",
    "react-native-reanimated",
    "android",
    ".cxx"
  );
  if (fs.existsSync(cxxBase)) {
    const { maxLen, sample } = maxPathUnder(cxxBase, 5000);
    log("H2", "reanimated_cxx_path_scan", { maxPathLen: maxLen, sample });
    const ninja = path.join(cxxBase, "Debug");
    let buildNinja = null;
    try {
      const walk = (d, depth) => {
        if (depth > 6 || buildNinja) return;
        let es;
        try {
          es = fs.readdirSync(d, { withFileTypes: true });
        } catch {
          return;
        }
        for (const e of es) {
          const p = path.join(d, e.name);
          if (e.isFile() && e.name === "build.ninja") {
            buildNinja = p;
            return;
          }
          if (e.isDirectory()) walk(p, depth + 1);
        }
      };
      walk(ninja, 0);
    } catch {
      /* ignore */
    }
    if (buildNinja && fs.existsSync(buildNinja)) {
      const head = fs.readFileSync(buildNinja, "utf8").slice(0, 12000);
      const rules = head.split("\n").filter((l) => l.startsWith("build "));
      const longest = rules.reduce((a, b) => (b.length > a.length ? b : a), "");
      log("H3", "ninja_build_snippet", {
        buildNinjaLen: buildNinja.length,
        longestBuildLineLen: longest.length,
        longestBuildLineHead: longest.slice(0, 500),
      });
    } else {
      log("H3", "ninja_build_snippet", { note: "build.ninja not found under .cxx" });
    }
  } else {
    log("H2", "reanimated_cxx_missing", { cxxBase });
  }

  console.log("Wrote", logFile);
  log(
    "H7",
    "next_steps_windows_linker",
    {
      npmScript: "npm run ndk:unblock-windows",
      note:
        "If H6 reports spawn errors or Gradle still fails linking libreanimated.so / libworklets.so with ld.lld Access denied — run unblock script then add Defender exclusions for NDK llvm bin + project folder.",
    }
  );
}

main();
