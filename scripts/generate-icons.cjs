const sharp = require('sharp');
const path = require('path');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="64" fill="#0f172a"/>
  <path d="M 64 416 L 192 160 L 256 224 L 320 128 L 448 416 Z" fill="#10b981" opacity="0.85"/>
  <path d="M 288 128 L 320 128 L 336 160 L 304 160 Z" fill="#f8fafc"/>
  <circle cx="256" cy="352" r="20" fill="#eab308"/>
</svg>`;

const publicDir = path.join(__dirname, '..', 'public');

async function generate() {
  const buf = Buffer.from(svg);
  await sharp(buf).resize(192, 192).png().toFile(path.join(publicDir, 'pwa-192x192.png'));
  await sharp(buf).resize(512, 512).png().toFile(path.join(publicDir, 'pwa-512x512.png'));
  await sharp(buf).resize(180, 180).png().toFile(path.join(publicDir, 'apple-touch-icon.png'));
  console.log('Icons generated successfully!');
}

generate().catch(console.error);
