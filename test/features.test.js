// v1.1.0 で足した機能・直した不具合のテスト
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../csvdock.js');

test('BOM のない UTF-16 を判定する', () => {
  const le = C.parse(Buffer.from('id,name\r\n1,abc\r\n', 'utf16le'));
  assert.equal(le.encoding, 'utf-16le'); assert.deepEqual(le.header, ['id', 'name']);
  assert.equal(le.warnings[0].type, 'guessed-encoding');
  const be = Buffer.from('id,name\r\n1,abc\r\n', 'utf16le').swap16();
  assert.equal(C.parse(be).encoding, 'utf-16be');
});

test('文字コード名の書き方の違いを受け付ける', () => {
  for (const e of ['utf8bom', 'UTF-8 BOM', 'utf_8_sig', 'SJIS', 'CP932', 'Windows-31J', 'utf16']) assert.ok(C.encode('a', e).bytes.length);
  assert.throws(() => C.encode('a', 'latin1'), /未対応/);
});

test('Excel の sep= 行を区切り文字として扱う', () => {
  const r = C.parse('sep=;\r\na;b\r\n1;2,3\r\n4\r\n');
  assert.equal(r.delimiter, ';'); assert.deepEqual(r.header, ['a', 'b']); assert.deepEqual(r.rows[0], ['1', '2,3']);
  assert.equal(r.warnings[0].line, 4);    // sep 行も行番号に数える
});

test('preview で先頭だけ読む', () => {
  const r = C.parse('a,b\n1,2\n\n3,4\n5,6\n', { preview: 2 });
  assert.deepEqual(r.rows, [['1', '2'], ['3', '4']]); assert.equal(r.truncated, true);
  assert.equal(C.parse('a\n1\n', { preview: 5 }).truncated, false);
  assert.deepEqual(C.parse('1\n2\n3', { header: false, preview: 2 }).rows, [['1'], ['2']]);
});

test('警告は既定で100件まで', () => {
  const s = 'a,b\n' + '1\n'.repeat(500), r = C.parse(s);
  assert.equal(r.warnings.length, 101); assert.equal(r.warnings[100].type, 'too-many-warnings'); assert.equal(r.warnings[100].count, 400);
  assert.equal(C.parse(s, { maxWarnings: -1 }).warnings.length, 500);
  assert.match(C.parse('a,b\n1', { header: false }).warnings[0].message, /1行目 2列/);
});

test('同じ見出しが大量にあっても時間がかからない', () => {
  const t = Date.now(), r = C.parse('x,'.repeat(30000) + 'x\n');
  assert.ok(Date.now() - t < 2000, '遅すぎます'); assert.equal(r.header[30000], 'x_30001');
  assert.deepEqual(C.parse('a,a,a_2,a\n').header, ['a', 'a_2', 'a_2_2', 'a_3']);
});

test('columns で列の順番と見出しを決める', () => {
  const d = [{ id: '007', name: '山田', memo: 'x' }];
  assert.equal(C.stringify(d, { columns: [{ key: 'name', label: '氏名' }, { key: 'id', label: '番号' }] }), '氏名,番号\r\n山田,007\r\n');
  assert.equal(C.stringify(d, { columns: [{ key: 'id', label: '番号' }], excelText: ['id'] }), '番号\r\n"=""007"""\r\n');
  assert.equal(C.stringify(d, { columns: ['id', 'none'] }), 'id,none\r\n007,\r\n');
  assert.equal(C.stringify([['1', '2']], { columns: ['a', { key: 'b', label: 'B' }] }), 'a,B\r\n1,2\r\n');
});

test('Excel が変える値の判定を広げた', () => {
  assert.equal(C.stringify([['4月1日', '(123)', '1E+5', '1.5e3', 'abc', '12:30']], { excelText: true }),
    '"=""4月1日""","=""(123)""","=""1E+5""","=""1.5e3""",abc,12:30\r\n');
});

test('引数の誤りをわかりやすく知らせる', () => {
  assert.throws(() => C.stringify(null), /配列/); assert.throws(() => C.stringify([['a']], { delimiter: '"' }), /区切り文字/);
  assert.throws(() => C.parse(123), /文字列/); assert.throws(() => C.download('a.csv', [['a']]), /ブラウザ/);
});

test('toBlob の MIME に文字コードが入る', () => {
  assert.equal(C.toBlob([['a']], { encoding: 'sjis' }).blob.type, 'text/csv;charset=shift_jis');
  assert.equal(C.toBlob([['a']], { delimiter: '\t' }).blob.type, 'text/tab-separated-values;charset=utf-8');
});

test('ES Modules 版も同じものを返す', async () => {
  const m = await import('../csvdock.mjs');
  assert.equal(m.default.version, C.version); assert.equal(m.parse('a\n1').records[0].a, '1');
});
