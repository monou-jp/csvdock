// Node.js から使う見本: Shift_JIS の CSV を読み、列を絞って BOM つき UTF-8 で書き出す
//   node examples/node-convert.js examples/data/staff-sjis.csv out.csv
const fs = require('node:fs');
const CsvDock = require('../csvdock.js');   // npm で入れた場合は require('csvdock')

const [input = __dirname + '/data/staff-sjis.csv', output = 'out.csv'] = process.argv.slice(2);

const r = CsvDock.parse(fs.readFileSync(input));
console.log(`文字コード: ${r.encoding}、${r.records.length} 件`);
for (const w of r.warnings) console.warn('警告:', w.message);

// 在籍中だけ、列を選び、見出しを付け直す
const rows = r.records.filter((x) => x['在籍'] === '1');
const csv = CsvDock.stringify(rows, {
  columns: [
    { key: '職員番号', label: 'ID' },
    { key: '氏名', label: '名前' },
    { key: '入職日', label: '入職日' }
  ],
  excelText: ['ID']           // Excel で開いても先頭の 0 が消えないように
});

const { bytes, unmappable } = CsvDock.encode(csv, 'utf-8-bom');
if (unmappable.length) console.warn('置き換えた文字:', unmappable.join(' '));
fs.writeFileSync(output, bytes);
console.log(`${output} に ${rows.length} 件を書き出しました`);
