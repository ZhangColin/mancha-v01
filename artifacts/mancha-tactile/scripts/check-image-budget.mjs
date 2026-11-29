import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const assetsDir = join(process.cwd(), 'public', 'assets', 'responsive');
const manifestPath = join(process.cwd(), 'public', 'data', 'image-manifest.json');
const budgets = { 320: 110_000, 640: 220_000, 960: 360_000 };
const files = readdirSync(assetsDir).filter((file) => /\.(avif|webp)$/.test(file));
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const failures = [];
const totals = { avif: 0, webp: 0 };

for (const file of files) {
  const match = file.match(/-(320|640|960)\.(avif|webp)$/);
  if (!match) continue;
  const width = Number(match[1]);
  const format = match[2];
  const bytes = statSync(join(assetsDir, file)).size;
  totals[format] += bytes;
  if (bytes > budgets[width]) {
    failures.push(`${file}: ${(bytes / 1024).toFixed(1)}KB > ${(budgets[width] / 1024).toFixed(0)}KB`);
  }
}

const expectedSources = manifest.assets.length * manifest.delivery.widths.length;
if (files.length !== expectedSources * 2) {
  failures.push(`expected ${expectedSources * 2} responsive files, found ${files.length}`);
}

for (const asset of manifest.assets) {
  for (const width of manifest.delivery.widths) {
    for (const format of manifest.delivery.modernFormats) {
      const variant = asset.variants[String(width)]?.[format];
      if (!variant) {
        failures.push(`manifest missing ${asset.file} ${width}px ${format}`);
        continue;
      }
      const file = variant.replace('/assets/responsive/', '');
      if (!files.includes(file)) failures.push(`missing responsive file: ${file}`);
    }
  }
}

console.log(`Responsive image budget: ${files.length} files`);
console.log(`AVIF total: ${(totals.avif / 1024 / 1024).toFixed(2)}MB`);
console.log(`WebP total: ${(totals.webp / 1024 / 1024).toFixed(2)}MB`);

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log('Image budget passed.');