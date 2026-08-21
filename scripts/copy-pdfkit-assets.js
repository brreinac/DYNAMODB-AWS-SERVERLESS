const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();

const source = path.join(
  root,
  'backend',
  'node_modules',
  'pdfkit',
  'js',
  'data',
);

const target = path.join(
  root,
  '.aws-sam',
  'build',
  'BackendApiFunction',
  'data',
);

if (!fs.existsSync(source)) {
  throw new Error(`PDFKit data directory not found: ${source}`);
}

fs.mkdirSync(target, { recursive: true });

const files = fs
  .readdirSync(source)
  .filter((file) => file.endsWith('.afm'));

for (const file of files) {
  fs.copyFileSync(
    path.join(source, file),
    path.join(target, file),
  );
}

console.log(`Copied ${files.length} PDFKit font assets to ${target}`);