// Generate simple MeetScribe icons as PNG files
// Run: node generate-icons.js

const fs = require('fs');
const path = require('path');

// Create a simple icon as a buffer using raw pixel data
// Since we can't use canvas in plain Node, we'll create minimal valid PNGs
// with a gradient-like indigo/purple color

function createMinimalPNG(size) {
  // We'll create a very simple approach: generate an SVG and reference it
  // For now, create placeholder icon files that browsers can display
  
  // Simple 1x1 purple pixel PNG as base64, scaled conceptually
  // This creates a valid minimal PNG file
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A  // PNG signature
  ]);
  
  // For simplicity, let's create an SVG icon file instead
  return null;
}

// Create SVG icons that can be converted or used directly
const sizes = [16, 48, 128];

const svgIcon = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#6366f1"/>
      <stop offset="100%" style="stop-color:#a855f7"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#bg)"/>
  <g transform="translate(64, 48)" fill="none" stroke="white" stroke-width="6" stroke-linecap="round">
    <rect x="-14" y="-24" width="28" height="48" rx="14" fill="white" stroke="none"/>
    <path d="M-28 8v8a28 28 0 0056 0v-8"/>
    <line x1="0" y1="44" x2="0" y2="56"/>
    <line x1="-12" y1="56" x2="12" y2="56"/>
  </g>
</svg>`;

const iconsDir = path.join(__dirname, 'extension', 'icons');

sizes.forEach(size => {
  const svg = svgIcon(size);
  fs.writeFileSync(path.join(iconsDir, `icon${size}.svg`), svg);
  console.log(`Created icon${size}.svg`);
});

console.log('Icons created! Note: Chrome extensions need PNG icons.');
console.log('The manifest has been updated to use .png — you may need to convert these SVGs.');
console.log('For now, we will use SVG-based icon references.');
