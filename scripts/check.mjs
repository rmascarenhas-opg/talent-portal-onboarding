import {readFile, readdir, access} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webRoot = path.join(root, 'portal-design');
async function filesIn(folder) {
  const entries = await readdir(folder, {withFileTypes: true});
  const groups = await Promise.all(entries.map(entry => entry.isDirectory() ? filesIn(path.join(folder, entry.name)) : [path.join(folder, entry.name)]));
  return groups.flat();
}
const sourceFiles = [...await filesIn(webRoot), path.join(root, 'server.mjs')];
let checked = 0;
const failures = [];
for (const file of sourceFiles) {
  const ext = path.extname(file);
  if (['.js', '.mjs'].includes(ext)) {
    const result = spawnSync(process.execPath, ['--check', file], {encoding: 'utf8'});
    if (result.status !== 0) failures.push(`${path.relative(root, file)}: ${result.stderr}`);
  }
  if (!['.html', '.css', '.js', '.mjs', '.svg'].includes(ext)) continue;
  const text = await readFile(file, 'utf8');
  const refs = ext === '.css'
    ? [...text.matchAll(/url\(['"]?([^'"\)]+)['"]?\)/g)].map(match => match[1])
    : ext === '.html' || ext === '.svg'
      ? [...text.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map(match => match[1])
      : [...text.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)].map(match => match[1]);
  for (const ref of refs) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(ref)) continue;
    const clean = ref.split(/[?#]/)[0];
    if (!clean) continue;
    const target = clean.startsWith('/') ? path.join(webRoot, clean) : path.resolve(path.dirname(file), clean);
    try { await access(target); checked++; }
    catch { failures.push(`${path.relative(root, file)}: missing ${ref}`); }
  }
}
JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log(`Source syntax and ${checked} local asset/module references passed.`);
