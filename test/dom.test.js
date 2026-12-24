// 画面の表から書き出す機能のテスト。jsdom（Node.js 22 以降）が使えなければ飛ばす
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

let JSDOM = null;
try { ({ JSDOM } = require('jsdom')); } catch (e) { /* 飛ばす */ }
const skip = !JSDOM && 'jsdom が使えません';
const src = fs.readFileSync(path.join(__dirname, '..', 'csvdock.js'), 'utf8');

function page(body) {
  const dom = new JSDOM(`<!DOCTYPE html><body>${body}</body>`, { runScripts: 'outside-only' });
  const w = dom.window, saved = [];
  w.URL.createObjectURL = (blob) => { saved.push(blob); return 'blob:x'; };
  w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () { saved[saved.length - 1].filename = this.download; };
  w.eval(src);
  return { w, d: w.document, C: w.CsvDock, saved };
}

test('fromTable: 全角スペース・<br>・入力欄・結合セル', { skip }, () => {
  const { w, d, C } = page(`<table id="t">
    <tr><th>氏名</th><th>メモ</th><th>種別</th><th>PW</th><th data-csvdock-ignore>操作</th></tr>
    <tr><td>山田　太郎</td><td>1行目<br>  2行目 <span data-csvdock-ignore>★</span></td>
        <td><select multiple><option selected>A</option><option>B</option><option selected>C</option></select></td>
        <td><input type="password" value="secret"></td><td data-csvdock-ignore>x</td></tr>
    <tr data-csvdock-ignore><td>除く</td></tr>
    <tr><td rowspan="0">R</td><td colspan="2" data-csvdock-value="v">表示</td><td>&nbsp;</td></tr>
  </table>`);
  assert.deepEqual(JSON.parse(JSON.stringify(C.fromTable(d.getElementById('t')))), [
    ['氏名', 'メモ', '種別', 'PW'],
    ['山田　太郎', '1行目\n2行目', 'A, C', ''],
    ['R', 'v', '', '']
  ]);
  w.close();
});

test('ボタン: 属性で書き出し、イベントで知らせる', { skip }, async () => {
  const { w, d, saved } = page(`<table id="t"><tr><th>番号</th><th>名</th></tr><tr><td>00123</td><td>𠮷田</td></tr></table>
    <button id="b" data-csvdock-export="#t" data-filename="一覧_{date}_{date}.tsv" data-encoding="sjis" data-delimiter="tab" data-excel-text="番号">保存</button>
    <button id="bad" data-csvdock-export="#(">x</button>
    <button id="none" data-csvdock-export="#missing">x</button>`);
  let done = null;
  const errors = [];
  d.addEventListener('csvdock:export', (e) => { done = e.detail; });
  d.addEventListener('csvdock:error', (e) => { errors.push(e.detail.error.message); });
  const origError = w.console.error; w.console.error = () => {};
  try {
    d.getElementById('b').click();
    d.getElementById('bad').click();
    d.getElementById('none').click();
  } finally { w.console.error = origError; }
  assert.match(done.filename, /^一覧_\d{8}_\d{8}\.tsv$/);
  assert.deepEqual([...done.unmappable], ['𠮷']);
  assert.equal(saved[0].type, 'text/tab-separated-values;charset=shift_jis');
  const text = new TextDecoder('shift_jis').decode(new Uint8Array(await saved[0].arrayBuffer()));
  assert.equal(text, '番号\t名\r\n"=""00123"""\t〓田\r\n');
  assert.equal(errors.length, 2); assert.match(errors[0], /セレクタ/); assert.match(errors[1], /見つかりません/);

  // beforeexport で行やファイル名を書き換えたり、取り消したりできる
  d.addEventListener('csvdock:beforeexport', (e) => { e.detail.rows.push(['合計', '1']); e.detail.filename = 'x.csv'; }, { once: true });
  d.getElementById('b').click();
  assert.equal(done.filename, 'x.csv'); assert.equal(done.rows, 3);
  d.addEventListener('csvdock:beforeexport', (e) => e.preventDefault(), { once: true });
  const n = saved.length;
  d.getElementById('b').click();
  assert.equal(saved.length, n);
  w.close();
});
