/**
 * Generates store QR codes with centered, rounded logos (ECC H for logo overlay).
 */
import QRCode from "qrcode";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const PLAY_URL =
  "https://play.google.com/store/apps/details?id=app.tadabeer.amatran";
const APP_STORE_URL =
  "https://apps.apple.com/us/app/direct-jobs/id6759625300";

const PATHS = {
  outDir: path.join(root, "assets", "qr"),
  appLogo: path.join(root, "assets", "images", "logo-color.png"),
  playPlatform: path.join(root, "assets", "store-logos", "google-play.png"),
  applePlatform: path.join(root, "assets", "store-logos", "app-store.png"),
};

function roundedMaskSvg(size, rx) {
  return Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${size}" height="${size}" rx="${rx}" ry="${rx}" fill="white"/></svg>`
  );
}

/** Trim excess background, resize, apply rounded-rect clip (soft “app icon” look). */
async function prepareCenterLogo(logoPath, innerPx, cornerFraction = 0.22) {
  const rx = Math.max(4, Math.round(innerPx * cornerFraction));
  let pipeline = sharp(logoPath).ensureAlpha();

  try {
    pipeline = pipeline.trim({ threshold: 24 });
  } catch {
    // ignore trim failures
  }

  const resized = await pipeline
    .resize(innerPx, innerPx, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  return sharp(resized)
    .composite([{ input: roundedMaskSvg(innerPx, rx), blend: "dest-in" }])
    .png()
    .toBuffer();
}

async function qrPngBuffer(url, size) {
  return QRCode.toBuffer(url, {
    errorCorrectionLevel: "H",
    type: "png",
    width: size,
    margin: 2,
    color: { dark: "#000000ff", light: "#ffffffff" },
  });
}

async function writeQrWithLogo(url, logoPath, outFile) {
  const qrSize = 1080;
  const badge = Math.round(qrSize * 0.28);
  const inner = Math.round(badge * 0.7);
  const badgeRx = Math.round(badge * 0.2);

  const [qrBuf, logoBuf] = await Promise.all([
    qrPngBuffer(url, qrSize),
    prepareCenterLogo(logoPath, inner),
  ]);

  const badgeSvg = Buffer.from(
    `<svg width="${badge}" height="${badge}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${badge}" height="${badge}" rx="${badgeRx}" ry="${badgeRx}" fill="#ffffff"/></svg>`
  );

  const badgeBuf = await sharp(badgeSvg)
    .composite([{ input: logoBuf, gravity: "center" }])
    .png()
    .toBuffer();

  const left = Math.round((qrSize - badge) / 2);
  const top = Math.round((qrSize - badge) / 2);

  await sharp(qrBuf)
    .composite([{ input: badgeBuf, left, top }])
    .png()
    .toFile(outFile);
}

async function main() {
  fs.mkdirSync(PATHS.outDir, { recursive: true });

  const v1Play = path.join(PATHS.outDir, "store-qr-v1-google-play-app-logo.png");
  const v1Apple = path.join(PATHS.outDir, "store-qr-v1-app-store-app-logo.png");
  const v2Play = path.join(
    PATHS.outDir,
    "store-qr-v2-google-play-platform-logo.png"
  );
  const v2Apple = path.join(
    PATHS.outDir,
    "store-qr-v2-app-store-platform-logo.png"
  );

  await writeQrWithLogo(PLAY_URL, PATHS.appLogo, v1Play);
  await writeQrWithLogo(APP_STORE_URL, PATHS.appLogo, v1Apple);
  await writeQrWithLogo(PLAY_URL, PATHS.playPlatform, v2Play);
  await writeQrWithLogo(APP_STORE_URL, PATHS.applePlatform, v2Apple);

  console.log("Wrote:", v1Play, v1Apple, v2Play, v2Apple);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
