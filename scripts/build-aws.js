const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();

function run(command) {
  console.log(`\n> ${command}`);
  execSync(command, {
    cwd: root,
    stdio: 'inherit',
  });
}

console.log('Building application...');
run('pnpm build');

console.log('\nBuilding AWS SAM artifacts...');
run('sam build');

console.log('\nCopying PDFKit font assets...');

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

console.log(`Copied ${files.length} PDFKit font assets.`);

const requiredAsset = path.join(target, 'Helvetica.afm');

if (!fs.existsSync(requiredAsset)) {
  throw new Error(
    'Helvetica.afm was not copied to the Lambda artifact.',
  );
}

const handler = path.join(
  root,
  '.aws-sam',
  'build',
  'BackendApiFunction',
  'api.js',
);

if (!fs.existsSync(handler)) {
  throw new Error(
    'Lambda artifact api.js was not generated.',
  );
}

console.log('\nAWS build artifact validated successfully.');
console.log(`Handler: ${handler}`);
console.log(`PDFKit assets: ${target}`);