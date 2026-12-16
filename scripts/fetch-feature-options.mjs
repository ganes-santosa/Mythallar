import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFeatureOptions } from './featureOptionsData.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/master/data';
const OUTPUT_FILE = path.resolve(__dirname, '../public/data/feature-options.json');

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.statusText}`);
  return res.json();
}

async function run() {
  console.log('Fetching optionalfeatures.json, rewards.json, charcreationoptions.json and cultsboons.json from 5etools mirror...');
  const [optional, rewards, charOptions, cultsBoons] = await Promise.all(
    ['optionalfeatures', 'rewards', 'charcreationoptions', 'cultsboons'].map((f) => fetchJSON(`${BASE_URL}/${f}.json`))
  );

  const { options, skipped } = buildFeatureOptions({
    optionalfeature: optional.optionalfeature,
    reward: rewards.reward,
    charoption: charOptions.charoption,
    boon: cultsBoons.boon,
  });

  const byKind = {};
  for (const o of options) byKind[o.kind] = (byKind[o.kind] || 0) + 1;
  console.log(Object.entries(byKind).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join(', '));
  if (skipped.length > 0) {
    console.warn(`Left out ${skipped.length} (add their kind to scripts/featureOptionsData.mjs to include them):`);
    for (const s of skipped) console.warn(`  ${s}`);
  }

  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(options, null, 2), 'utf8');
  console.log(`Saved ${options.length} feature options to ${OUTPUT_FILE} (${(fs.statSync(OUTPUT_FILE).size / 1024).toFixed(1)} KB).`);
}

run().catch((err) => {
  console.error('Fetch feature options failed:', err);
  process.exit(1);
});
