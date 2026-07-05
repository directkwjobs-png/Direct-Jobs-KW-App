const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const images = [
  'assets/images/1.png',
  'assets/images/2',
  'assets/images/image/image/WhatsApp Image 2026-02-03 at 6.51.22 PM (1).jpeg',
  'assets/images/image/image/WhatsApp Image 2026-02-03 at 8.03.53 PM.jpeg',
  'assets/images/logo-color.png',
  'assets/images/splash-icon.png',
  'assets/images/icon.png',
];

async function check() {
  for (const img of images) {
    const fullPath = path.join(__dirname, '..', img);
    if (!fs.existsSync(fullPath)) {
      console.log(`${img} does not exist`);
      continue;
    }
    try {
      const meta = await sharp(fullPath).metadata();
      console.log(`${img}: ${meta.width}x${meta.height} (${meta.format})`);
    } catch (e) {
      console.log(`Failed to read ${img}: ${e.message}`);
    }
  }
}

check();
