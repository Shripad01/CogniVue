const fs = require('fs');
const path = require('path');

// List of possible locations/names for the worker file based on different pdfjs-dist versions
const possiblePaths = [
  path.join(__dirname, '../node_modules/pdfjs-dist/build/pdf.worker.mjs'),
  path.join(__dirname, '../node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
  path.join(__dirname, '../node_modules/pdfjs-dist/build/pdf.worker.js'),
];

let sourcePath = null;

// Find the first path that actually exists
for (const p of possiblePaths) {
  if (fs.existsSync(p)) {
    sourcePath = p;
    break;
  }
}

if (!sourcePath) {
  console.error('Error: Could not find pdf.worker file in node_modules/pdfjs-dist/build/');
  console.error('Checked paths:', possiblePaths);
  process.exit(1);
}

const destPath = path.join(__dirname, '../public/pdf.worker.min.js');

// Ensure public directory exists
const publicDir = path.dirname(destPath);
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

console.log(`Found worker at: ${sourcePath}`);
console.log(`Copying to: ${destPath}`);

fs.copyFileSync(sourcePath, destPath);
console.log('Success!');