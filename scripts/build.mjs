// csvdock.js から配布用ファイルを作り、docs/ にも同じものを置く
//   node scripts/build.mjs          … 作る
//   node scripts/build.mjs --check  … 作ったものと、置いてあるものが同じか確かめる（CI 用）
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { minify } from 'terser';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(root, ...p);
const check = process.argv.includes('--check');

const src = await readFile(at('csvdock.js'), 'utf8');
const pkg = JSON.parse(await readFile(at('package.json'), 'utf8'));
const m = /var VERSION = '([^']+)'/.exec(src);
if (!m || m[1] !== pkg.version) throw new Error(`csvdock.js の VERSION (${m && m[1]}) と package.json の version (${pkg.version}) が違います`);
if (!src.includes(` * CsvDock v${pkg.version} `)) throw new Error('csvdock.js 冒頭のコメントの版が package.json と違います');

const banner = `/*! CsvDock v${pkg.version} | (c) 2026 monou-jp (https://monou.jp) | BSD-3-Clause */`;
const min = await minify(src, { compress: { passes: 2 }, mangle: true, format: { comments: false, preamble: banner } });

const names = ['version', 'parse', 'read', 'decode', 'stringify', 'encode', 'toBlob', 'download', 'fromTable'];
const esm = `${banner}
// ES Modules 版。scripts/build.mjs が csvdock.js から作ります。直接編集しないでください。
const __csvdock = { exports: {} };
(function (module) {
${src}
}).call(globalThis, __csvdock);
const CsvDock = __csvdock.exports;
export default CsvDock;
export const { ${names.join(', ')} } = CsvDock;
`;

const outputs = {
  'csvdock.min.js': min.code + '\n',
  'csvdock.mjs': esm,
  'docs/csvdock.js': src,
  'docs/csvdock.min.js': min.code + '\n'
};

// README・説明ページの CDN の版と SRI（integrity）を、作った圧縮版に合わせる
const sri = 'sha384-' + createHash('sha384').update(min.code + '\n').digest('base64');
for (const name of ['README.md', 'README.en.md', 'docs/index.html']) {
  const text = await readFile(at(name), 'utf8');
  outputs[name] = text
    .replace(/(csvdock@)\d+\.\d+\.\d+(\/csvdock\.min\.js")(?: integrity="sha384-[A-Za-z0-9+/=]+" crossorigin="anonymous")?/g,
      `$1${pkg.version}$2 integrity="${sri}" crossorigin="anonymous"`)
    .replace(/(monou-jp\/csvdock#v)\d+\.\d+\.\d+/g, `$1${pkg.version}`);
}

let stale = [];
for (const [name, text] of Object.entries(outputs)) {
  const file = at(name);
  if (check) {
    const now = await readFile(file, 'utf8').catch(() => null);
    if (now !== text) stale.push(name);
  } else {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
    console.log(`${name}  ${Buffer.byteLength(text)} bytes`);
  }
}
if (stale.length) {
  console.error('次のファイルが csvdock.js と合っていません。npm run build を実行してください:\n  ' + stale.join('\n  '));
  process.exit(1);
}
if (check) console.log('配布用ファイルは最新です');
