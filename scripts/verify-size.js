import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../client/dist');
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB strict limit

function walk(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

if (!fs.existsSync(distDir)) {
  console.error('Error: client/dist does not exist. Run build first.');
  process.exit(1);
}

const files = walk(distDir);
let totalBytes = 0;
let totalGzip = 0;

console.log('\n--- Production Bundle Size Report ---');
for (const file of files) {
  const buf = fs.readFileSync(file);
  const gz = zlib.gzipSync(buf).length;
  totalBytes += buf.length;
  totalGzip += gz;
  const rel = path.relative(distDir, file);
  console.log(
    `${rel.padEnd(42)} ${(buf.length / 1024).toFixed(2).padStart(8)} KB  (gzip: ${(gz / 1024).toFixed(2)} KB)`
  );
}

console.log('-------------------------------------');
console.log(`Total Uncompressed: ${(totalBytes / 1024).toFixed(2)} KB (${(totalBytes / (1024 * 1024)).toFixed(3)} MB)`);
console.log(`Total Gzipped:      ${(totalGzip / 1024).toFixed(2)} KB`);

if (totalBytes >= MAX_BYTES) {
  console.error(`FAIL: Total bundle size ${totalBytes} bytes exceeds 5 MB limit.`);
  process.exit(1);
}

console.log('PASS: Total frontend bundle is strictly under 5 MB.\n');
