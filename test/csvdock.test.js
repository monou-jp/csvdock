const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../csvdock.js');
const hex = b => Buffer.from(b).toString('hex');

test('先頭ゼロ・改行・引用符・カンマを保つ', () => {
  const r = C.parse('番号,氏名,備考\r\n00123,"山田, 太郎","1行目\n2行目 ""引用"""\r\n');
  assert.equal(r.records[0]['番号'], '00123'); assert.equal(r.records[0]['備考'], '1行目\n2行目 "引用"'); assert.equal(r.warnings.length, 0);
});
test('Shift_JIS の往復（機種依存文字・波ダッシュ含む）', () => {
  const s = '氏名,住所\r\n髙橋 﨑,①㈱～−ｶﾅ表ソ能\r\n', e = C.encode(s, 'sjis');
  assert.deepEqual(e.unmappable, []);
  const r = C.parse(e.bytes); assert.equal(r.encoding, 'shift_jis');
  assert.deepEqual(r.rows[0], ['髙橋 﨑', '①㈱～－ｶﾅ表ソ能']);
  assert.equal(hex(C.encode('〜—¥あ表', 'sjis').bytes), '8160815c5c82a0955c');
});
test('Shift_JIS にない文字は置き換えて知らせる', () => {
  const e = C.encode('𠮷野😀é', 'sjis'); assert.deepEqual(e.unmappable, ['𠮷', '😀', 'é']); assert.equal(hex(e.bytes), '81ac' + '96ec' + '81ac' + '81ac');
  assert.throws(() => C.encode('𠮷', 'sjis', { onUnmappable: 'error' }), /𠮷/);
  assert.equal(new TextDecoder('shift_jis').decode(C.encode('a𠮷b', 'sjis', { replacement: '［外字］' }).bytes), 'a［外字］b');
});
test('文字コードの判定', () => {
  assert.equal(C.parse(C.encode('あ,い\n', 'utf-8-bom').bytes).encoding, 'utf-8-bom');
  assert.equal(C.parse(C.encode('あ,い\n', 'utf-8').bytes).encoding, 'utf-8');
  assert.deepEqual(C.parse(C.encode('あ\tい\n', 'utf-16le').bytes).header, ['あ', 'い']);
  const euc = Uint8Array.from(Buffer.from('bbe1ccbe2cbdbbbdea0abbb3c5c42cc5ecb5fe0a', 'hex'));   // 氏名,住所 / 山田,東京
  const r = C.parse(euc); assert.equal(r.encoding, 'euc-jp'); assert.equal(r.records[0]['氏名'], '山田');
});
test('列数違い・重複見出し・閉じ忘れを知らせる', () => {
  const r = C.parse('a,a,\n1,2\n'); assert.deepEqual(r.header, ['a', 'a_2', '列3']); assert.equal(r.records[0]['列3'], '');
  assert.deepEqual(r.warnings.map(w => w.type).sort(), ['column-count', 'duplicate-header']);
  assert.equal(r.warnings.find(w => w.type === 'column-count').line, 2);
  assert.equal(C.parse('a\n"b\nc').warnings[0].type, 'unclosed-quote');
  assert.equal(C.parse('__proto__,b\n1,2').records[0]['__proto__'], '1');
});
test('空・末尾の空欄・改行コード', () => {
  assert.deepEqual(C.parse('').records, []); assert.deepEqual(C.parse('a,b\r1,\r').rows, [['1', '']]);
  assert.deepEqual(C.parse('a,b\n1,', {}).rows, [['1', '']]); assert.equal(C.parse('a;b\n1;2').delimiter, ';');
});
test('数式インジェクション対策。普通の数値は変えない', () => {
  const out = C.stringify([['=1+1', '-5', '+1,200', '@SUM(A1)', '-1+cmd', '＝A1', '03-1234', '\t=1']]);
  assert.equal(out, `'=1+1,-5,"+1,200",'@SUM(A1),'-1+cmd,'＝A1,03-1234,'\t=1\r\n`);
  assert.throws(() => C.stringify([['=1']], { formula: 'error' })); assert.equal(C.stringify([['=1']], { formula: 'none' }), '=1\r\n');
});
test('Excel に値を変えさせない書き出しと、その読み戻し', () => {
  const d = [{ 番号: '00123', 部屋: '3-1', 名: '山田', n: '12' }], s = C.stringify(d, { excelText: true });
  assert.equal(s, '番号,部屋,名,n\r\n"=""00123""","=""3-1""",山田,12\r\n'); assert.equal(C.parse(s).records[0]['番号'], '00123');
  const t = C.stringify([['番号', '名'], ['5', 'x"&A1']], { excelText: ['番号', '名'] }); assert.equal(C.parse(t).rows[0][1], 'x"&A1');
});
test('乱数で作った表が往復で一致する', () => {
  const A = ['a', '"', ',', '\n', '\r\n', ' ', '0', '漢', '\t', "'"]; let x = 7; const rnd = n => (x = x * 48271 % 2147483647) % n;
  for (let k = 0; k < 500; k++) {
    const rows = Array.from({ length: 1 + rnd(5) }, () => Array.from({ length: 3 }, () => 'x' + Array.from({ length: rnd(6) }, () => A[rnd(A.length)]).join('')));
    assert.deepEqual(C.parse(C.stringify(rows, { delimiter: k % 2 ? ',' : '\t' }), { header: false, delimiter: k % 2 ? ',' : '\t' }).rows, rows);
  }
});
