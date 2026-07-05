/**
 * Ensures a healthy Android device/emulator before `expo run:android`.
 * Fixes stale offline emulator-5554 entries and zombie emulator processes.
 */
import fs from "fs";
import path from "path";
import { spawn, spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const DEFAULT_AVD = process.env.ANDROID_AVD || "Pixel_9_Pro";
const BOOT_TIMEOUT_MS = Number(process.env.ANDROID_BOOT_TIMEOUT_MS || 180_000);

function readSdkDir() {
  const env = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (env) return env.replace(/\\/g, path.sep);

  const lp = path.join(root, "android", "local.properties");
  if (fs.existsSync(lp)) {
    const text = fs.readFileSync(lp, "utf8");
    const m = text.match(/sdk\.dir\s*=\s*(.+)/);
    if (m) {
      return m[1].trim().replace(/\\\\/g, "\\");
    }
  }

  const winDefault = path.join(
    process.env.LOCALAPPDATA || "",
    "Android",
    "sdk"
  );
  if (fs.existsSync(winDefault)) return winDefault;

  throw new Error(
    "Android SDK not found. Set ANDROID_HOME or android/local.properties sdk.dir."
  );
}

function sdkTool(sdkDir, ...parts) {
  return path.join(sdkDir, ...parts);
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    encoding: "utf8",
    windowsHide: true,
    ...opts,
  });
  return r;
}

function listDevices(adb) {
  const r = run(adb, ["devices", "-l"]);
  if (r.status !== 0) return [];
  return r.stdout
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [id, state, ...rest] = line.split(/\s+/);
      return { id, state, raw: line, rest };
    });
}

function hasOnlineDevice(devices) {
  return devices.some((d) => d.state === "device");
}

function hasOnlyOfflineEmulators(devices) {
  return (
    devices.length > 0 &&
    devices.every((d) => d.state === "offline" && d.id.includes("emulator"))
  );
}

function sleep(ms) {
  if (process.platform === "win32") {
    run("powershell", [
      "-NoProfile",
      "-Command",
      `Start-Sleep -Milliseconds ${ms}`,
    ]);
  } else {
    run("sleep", [String(Math.max(1, Math.ceil(ms / 1000)))]);
  }
}

function killZombieEmulators() {
  if (process.platform === "win32") {
    for (const name of [
      "emulator",
      "qemu-system-x86_64",
      "qemu-system-aarch64",
    ]) {
      run("taskkill", ["/F", "/IM", `${name}.exe`], { stdio: "ignore" });
    }
  } else {
    run("pkill", ["-f", "qemu-system"], { stdio: "ignore" });
  }
}

function listAvds(emulatorBin) {
  const r = run(emulatorBin, ["-list-avds"]);
  if (r.status !== 0) return [];
  return r.stdout.split("\n").map((s) => s.trim()).filter(Boolean);
}

function waitForBoot(adb, timeoutMs) {
  const start = Date.now();
  run(adb, ["wait-for-device"]);

  while (Date.now() - start < timeoutMs) {
    const boot = run(adb, ["shell", "getprop", "sys.boot_completed"]);
    if (boot.stdout?.trim() === "1") return true;

    const devs = listDevices(adb);
    const online = devs.find((d) => d.state === "device");
    if (!online) {
      const stillOffline = devs.some((d) => d.state === "offline");
      if (stillOffline) return false;
    }

    sleep(2000);
  }
  return false;
}

function startEmulator(emulatorBin, avdName) {
  console.log(`[run-android] Starting emulator AVD: ${avdName}`);
  const child = spawn(
    emulatorBin,
    ["-avd", avdName, "-no-snapshot-load"],
    {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }
  );
  child.unref();
}

function main() {
  const sdkDir = readSdkDir();
  const adb = sdkTool(sdkDir, "platform-tools", "adb.exe");
  const emulatorBin = sdkTool(sdkDir, "emulator", "emulator.exe");

  if (!fs.existsSync(adb)) {
    console.error(`[run-android] adb not found: ${adb}`);
    process.exit(1);
  }

  let devices = listDevices(adb);

  if (hasOnlyOfflineEmulators(devices) || devices.some((d) => d.state === "offline")) {
    console.log("[run-android] Clearing stale offline emulator(s)...");
    killZombieEmulators();
    run(adb, ["kill-server"]);
    run(adb, ["start-server"]);
    devices = listDevices(adb);
  }

  if (!hasOnlineDevice(devices)) {
    if (!fs.existsSync(emulatorBin)) {
      console.error(`[run-android] emulator not found: ${emulatorBin}`);
      process.exit(1);
    }

    const avds = listAvds(emulatorBin);
    const avdName = avds.includes(DEFAULT_AVD)
      ? DEFAULT_AVD
      : avds[0];

    if (!avdName) {
      console.error(
        "[run-android] No AVDs found. Create one in Android Studio Device Manager."
      );
      process.exit(1);
    }

    startEmulator(emulatorBin, avdName);

    const booted = waitForBoot(adb, BOOT_TIMEOUT_MS);
    if (!booted) {
      console.error(
        "[run-android] Emulator did not come online in time. Try Android Studio → Device Manager → Cold Boot Now."
      );
      process.exit(1);
    }

    devices = listDevices(adb);
  }

  const online = devices.find((d) => d.state === "device");
  const expoArgs = ["run:android"];
  if (online?.id?.startsWith("emulator")) {
    const avdGuess = DEFAULT_AVD;
    const avds = listAvds(emulatorBin);
    if (avds.includes(avdGuess)) {
      expoArgs.push("-d", avdGuess);
    }
  }

  console.log("[run-android] Running:", "npx expo", expoArgs.join(" "));
  const expo = spawnSync("npx", ["expo", ...expoArgs], {
    cwd: root,
    stdio: "inherit",
    shell: true,
  });
  process.exit(expo.status ?? 1);
}

main();
