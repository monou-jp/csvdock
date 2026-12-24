# CsvDock

**Read and write Japanese business CSV files without breaking them.**

[日本語](README.md) ・ [Documentation & demo (Japanese)](https://monou-jp.github.io/csvdock/) ・ [CSV check & convert tool](https://monou-jp.github.io/csvdock/tool.html)

CsvDock is a dependency-free, single-file JavaScript library (≈14 KB minified, ≈6 KB gzip) for the CSV problems that come up in Japanese offices:

- **Encoding detection** — UTF-8 (with/without BOM), Shift_JIS (CP932), EUC-JP, UTF-16 LE/BE (with or without BOM)
- **Shift_JIS output** — built from the browser's own decoder, no bundled tables. Characters that Shift_JIS can't represent (𠮷, emoji, …) are replaced and reported, or can throw
- **No silent value changes** — every value is returned as a string, so `00123` stays `00123`. Optional `="00123"` output for Excel
- **CSV/formula injection protection** — values starting with `=`, `+`, `-`, `@` (including full-width forms), tab or CR are prefixed with `'`. Plain numbers like `-5` and `+1,200` are left alone
- **Diagnostics** — column-count mismatches, duplicate headers and unclosed quotes are reported with line numbers
- **Export an HTML table** with a single attribute on a button, no JavaScript needed
- **Runs locally** — nothing is sent anywhere. Works in browsers, Node.js 18+ and on the command line

## Install

```html
<!-- self-hosted (recommended for internal systems) -->
<script src="/js/csvdock.min.js" defer></script>
<!-- or CDN -->
<script src="https://cdn.jsdelivr.net/gh/monou-jp/csvdock@1.1.0/csvdock.min.js" integrity="sha384-z2cYOtO/wDTsNqHvsugbZXReyc0kG7aMJ6NbaEBeOgZK74bM6ReBZqQpokLNQY3w" crossorigin="anonymous" defer></script>
```

```sh
npm install github:monou-jp/csvdock#v1.1.0
```

## Quick start

```html
<table id="list">…</table>
<button data-csvdock-export="#list" data-filename="list_{date}.csv" data-encoding="sjis">Save as CSV</button>
```

```js
const r = await CsvDock.read(file);          // or CsvDock.parse(stringOrBytes)
r.encoding; r.records; r.warnings;

CsvDock.download('out.csv', r.records, { encoding: 'sjis', excelText: ['ID'] });
```

```sh
# after installing it into your project (CsvDock is not on the npm registry,
# so don't run a bare `npx csvdock` without installing first)
npx csvdock check partner.csv --to sjis
npx csvdock convert in.csv --to sjis -o out.csv
```

See [README.md](README.md) (Japanese) for the full option list, or the type definitions in [csvdock.d.ts](csvdock.d.ts).

## License

[BSD 3-Clause](LICENSE) — made by [monou.jp](https://monou.jp)
