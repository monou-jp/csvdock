const test = require('node:test'), assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const C = require('../csvdock.js');

const bin = path.join(__dirname, '..', 'bin', 'csvdock.js');
const run = (args, input) => spawnSync(process.execPath, [bin, ...args], { input: input == null ? undefined : Buffer.from(input) });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'csvdock-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('check: 文字コードと警告を表示する', () => {
  const f = path.join(dir, 'in.csv');
  fs.writeFileSync(f, C.encode('番号,氏名\r\n00123,𠮷田\r\n2\r\n', 'utf-8-bom').bytes);
  const r = run(['check', f, '--to', 'sjis', '--strict']);
  const out = r.stdout.toString();
  assert.equal(r.status, 1);
  assert.match(out, /utf-8-bom/); assert.match(out, /2 件/); assert.match(out, /sjis にない文字 : 𠮷/); assert.match(out, /3行目の列数/);
});

test('convert: Shift_JIS に変えて書き出す', () => {
  const f = path.join(dir, 'in2.csv'), o = path.join(dir, 'out.csv');
  fs.writeFileSync(f, '番号,式\n00123,=1+1\n');
  const r = run(['convert', f, '--to', 'sjis', '-o', o, '--newline', 'lf']);
  assert.equal(r.status, 0, r.stderr.toString());
  assert.match(r.stderr.toString(), /1 件の先頭/);
  assert.equal(new TextDecoder('shift_jis').decode(fs.readFileSync(o)), "番号,式\n00123,'=1+1\n");
});

test('convert: 標準入出力・タブ区切り・strict', () => {
  const r = run(['convert', '-', '--out-delimiter', 'tab', '--to', 'utf-8', '--formula', 'none'], 'a,b\n=1,"x,y"\n');
  assert.equal(r.stdout.toString(), 'a\tb\r\n=1\tx,y\r\n');
  const s = run(['convert', '-', '--to', 'sjis', '--strict'], '😀\n');
  assert.equal(s.status, 2); assert.match(s.stderr.toString(), /😀/);
  assert.equal(run(['--version']).stdout.toString().trim(), C.version);
  assert.equal(run(['nope']).status, 2);
});
