import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBackgrounds } from './backgroundsData.mjs';
import { loadSourceInfo } from './sources.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/master/data/backgrounds.json';
const OUTPUT_FILE = path.resolve(__dirname, '../public/data/backgrounds.json');

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.json();
}

async function run() {
  console.log('Fetching backgrounds from 5etools mirror...');
  const data = await fetchJSON(BASE_URL);
  const results = buildBackgrounds(data.background || [], await loadSourceInfo());
  const byEdition = (e) => results.filter((b) => b.edition === e).length;
  console.log(`2024: ${byEdition('2024')}, 2014: ${byEdition('2014')}, books: ${new Set(results.map((b) => b.source)).size}`);

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2), 'utf-8');
  console.log(`Saved ${results.length} backgrounds to ${OUTPUT_FILE}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
