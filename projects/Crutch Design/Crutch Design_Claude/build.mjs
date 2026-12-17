// Bundles the page with the teardown skill's builder, then gives it a Hebrew head.
//   node build.mjs   ->  <root>/teardown-out/dist/<this folder>.html, and index.html here if there is one
// <root> is the nearest folder above that holds the skill. Once, in the skill's folder: npm install
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const skillIn = (dir) => ['.claude', '.agents'].map((d) => path.join(dir, d, 'skills/teardown')).find((d) => fs.existsSync(d));
let ROOT = HERE;
while (!skillIn(ROOT)) {
  if (ROOT === path.dirname(ROOT)) throw new Error('the teardown skill is not in any folder above this one');
  ROOT = path.dirname(ROOT);
}
const SKILL = skillIn(ROOT);
execFileSync(process.execPath, [path.join(SKILL, 'sims/build.mjs'), HERE], {cwd: ROOT, stdio: 'inherit', env: {...process.env, TEARDOWN_OUT: path.join(ROOT, 'teardown-out')}});
const out = path.join(ROOT, 'teardown-out/dist', `${path.basename(HERE)}.html`);
const about = 'הדמיית תלת־ממד אינטראקטיבית של קב אמה טלסקופי מאלומיניום. משנים גובה, משקל, מקרה עומס ומידות צינור, ורואים מיד את מפת המאמצים, העיוות ומקדמי הביטחון לכניעה, להתעייפות ולקריסה. כולל גרפים וחישוב ידני שלב אחר שלב. An interactive 3D stress simulator of an adjustable forearm crutch.';
// the bundler drops comments, and both MIT licences ask for their text to stay with every copy
const licence = (file) => fs.readFileSync(path.join(SKILL, file), 'utf8').trim();
const notices = `<!--\nthree.js\n${licence('node_modules/three/LICENSE')}\n\nteardown\n${licence('LICENSE')}\n-->`;
const html = fs
  .readFileSync(out, 'utf8')
  .replace('<html lang="en">', () => `<html lang="he" dir="rtl">\n${notices}`)
  .replace(/<title>.*?<\/title>/, () => `<title>קב אמה מתכוונן</title>\n<meta name="claude:search" content="${about}">`);
if (!html.includes('dir="rtl"') || !html.includes('claude:search')) throw new Error('the builder changed its HTML shell');
fs.writeFileSync(out, html);
const page = path.join(HERE, 'index.html');
if (fs.existsSync(page)) fs.writeFileSync(page, html);
