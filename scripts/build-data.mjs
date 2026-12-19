import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'data/story.json');
const target = resolve(root, 'data/story.js');
const story = JSON.parse(readFileSync(source, 'utf8'));
const banner = '/* AUTO-GENERATED from data/story.json by scripts/build-data.mjs. Do not edit by hand. */\n';
const body = `${banner}window.NG_STORY = ${JSON.stringify(story, null, 2)};\n`;

if (process.argv.includes('--check')) {
  if (!existsSync(target) || readFileSync(target, 'utf8') !== body) {
    console.error('data/story.js is out of sync. Run: npm run build');
    process.exit(1);
  }
  console.log('data/story.js is in sync.');
} else {
  writeFileSync(target, body, 'utf8');
  console.log(`Wrote ${target}`);
}
