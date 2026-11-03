/**
 * Generates employer QR codes for https://directjobs.app/ar/employer
 * Produces:
 * 1. Clean high-res PNG (1080x1080, ECC 'H')
 * 2. Vector SVG
 * 3. Branded PNG with centered Direct Jobs logo
 * Both in assets/qr/ and in the artifact directory.
 */
import QRCode from "qrcode";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const TARGET_URL = "https://directjobs.app/ar/employer";
const ARTIFACT_DIR = "C:\\Users\\andro\\.gemini\\antigravity-ide\\brain\\e163d451-d2de-46f0-b21a-61cb510a27bd";
const QR_DIR = path.join(root, "assets", "qr");
const LOGO_PATH = path.join(root, "assets", "images", "logo-color.png");

function roundedMaskSvg(size, rx) {
  return Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${size}" height="${size}" rx="${rx}" ry="${rx}" fill="white"/></svg>`
  );
}

async function prepareCenterLogo(logoPath, innerPx, cornerFraction = 0.22) {
  const rx = Math.max(4, Math.round(innerPx * cornerFraction));
  let pipeline = sharp(logoPath).ensureAlpha();

  try {
    pipeline = pipeline.trim({ threshold: 24 });
  } catch {
    // ignore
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

async function main() {
  fs.mkdirSync(QR_DIR, { recursive: true });
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const qrSize = 1080;

  // 1. Generate clean PNG
  const cleanPngBuf = await QRCode.toBuffer(TARGET_URL, {
    errorCorrectionLevel: "H",
    type: "png",
    width: qrSize,
    margin: 2,
    color: { dark: "#000000ff", light: "#ffffffff" },
  });

  // 2. Generate SVG
  const svgStr = await QRCode.toString(TARGET_URL, {
    errorCorrectionLevel: "H",
    type: "svg",
    margin: 2,
    color: { dark: "#000000ff", light: "#ffffffff" },
  });

  // 3. Generate branded PNG with Direct Jobs logo
  let brandedPngBuf = null;
  if (fs.existsSync(LOGO_PATH)) {
    const badge = Math.round(qrSize * 0.28);
    const inner = Math.round(badge * 0.7);
    const badgeRx = Math.round(badge * 0.2);

    const logoBuf = await prepareCenterLogo(LOGO_PATH, inner);
    const badgeSvg = Buffer.from(
      `<svg width="${badge}" height="${badge}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${badge}" height="${badge}" rx="${badgeRx}" ry="${badgeRx}" fill="#ffffff"/></svg>`
    );

    const badgeBuf = await sharp(badgeSvg)
      .composite([{ input: logoBuf, gravity: "center" }])
      .png()
      .toBuffer();

    const left = Math.round((qrSize - badge) / 2);
    const top = Math.round((qrSize - badge) / 2);

    brandedPngBuf = await sharp(cleanPngBuf)
      .composite([{ input: badgeBuf, left, top }])
      .png()
      .toBuffer();
  }

  // Save files to assets/qr/
  const cleanPngPath = path.join(QR_DIR, "employer-qr-clean.png");
  const svgPath = path.join(QR_DIR, "employer-qr.svg");
  fs.writeFileSync(cleanPngPath, cleanPngBuf);
  fs.writeFileSync(svgPath, svgStr, "utf8");

  // Save files to ARTIFACT_DIR
  fs.writeFileSync(path.join(ARTIFACT_DIR, "employer-qr-clean.png"), cleanPngBuf);
  fs.writeFileSync(path.join(ARTIFACT_DIR, "employer-qr.svg"), svgStr, "utf8");

  if (brandedPngBuf) {
    const brandedPngPath = path.join(QR_DIR, "employer-qr-branded.png");
    fs.writeFileSync(brandedPngPath, brandedPngBuf);
    fs.writeFileSync(path.join(ARTIFACT_DIR, "employer-qr-branded.png"), brandedPngBuf);
    console.log("Generated clean PNG, branded PNG, and SVG successfully!");
  } else {
    console.log("Generated clean PNG and SVG successfully!");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
