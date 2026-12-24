/*! CsvDock v1.1.0 | (c) 2026 monou-jp (https://monou.jp) | BSD-3-Clause */
// ES Modules 版。scripts/build.mjs が csvdock.js から作ります。直接編集しないでください。
const __csvdock = { exports: {} };
(function (module) {
/*!
 * CsvDock v1.1.0 - 日本の業務CSVを、壊さずに読み書きするライブラリ
 * Copyright (c) 2026 門王 (https://monou.jp)
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 *
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * 3. Neither the name of the copyright holder nor the names of its
 *    contributors may be used to endorse or promote products derived from
 *    this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
(function (root, factory) {
    'use strict';
    var api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.CsvDock = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : typeof window !== 'undefined' ? window : this, function (root) {
    'use strict';

    var document = root && root.document;
    var VERSION = '1.1.0';
    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

    // ---------- 文字コード ----------
    var sjisMap = null;
    // 変換表を同梱せず、ブラウザの復号機能から逆引き表を作る（初回だけ数ミリ秒〜数十ミリ秒）
    function buildSjis() {
        if (sjisMap) return sjisMap;
        var dec = new TextDecoder('shift_jis'), map = new Map(), lead, t, p, ch, buf = new Uint8Array(2), k;
        for (k = 0xA1; k <= 0xDF; k++) map.set(0xFF61 + k - 0xA1, [k]);
        for (lead = 0x81; lead <= 0xFC; lead++) {
            if (lead > 0x9F && lead < 0xE0) continue;
            for (t = 0x40; t <= 0xFC; t++) {
                if (t === 0x7F) continue;
                p = (lead - (lead < 0xA0 ? 0x81 : 0xC1)) * 188 + t - (t < 0x7F ? 0x40 : 0x41);
                if (p >= 8272 && p <= 8835) continue;          // NEC選定IBM拡張文字は IBM拡張文字側に寄せる（Windows と同じ）
                buf[0] = lead; buf[1] = t;
                ch = dec.decode(buf);
                if (ch.length === 1 && ch !== '\uFFFD' && !map.has(ch.charCodeAt(0))) map.set(ch.charCodeAt(0), [lead, t]);
            }
        }
        // 見た目が同じで符号位置だけ違う記号（Mac などで入力されるもの）
        [[0x301C, 0xFF5E], [0x2212, 0xFF0D], [0x2014, 0x2015], [0x2016, 0x2225], [0x00A2, 0xFFE0], [0x00A3, 0xFFE1], [0x00AC, 0xFFE2]].forEach(function (x) {
            if (!map.has(x[0]) && map.has(x[1])) map.set(x[0], map.get(x[1]));
        });
        map.set(0xA5, [0x5C]); map.set(0x203E, [0x7E]);
        return (sjisMap = map);
    }

    function encode(text, encoding, opts) {
        opts = opts || {};
        encoding = normEnc(encoding || 'utf-8-bom');
        text = String(text);
        var lost = [], bytes, i, k;
        if (encoding === 'utf-8' || encoding === 'utf-8-bom') {
            bytes = new TextEncoder().encode((encoding === 'utf-8-bom' ? '\uFEFF' : '') + text);
        } else if (encoding === 'utf-16le') {
            bytes = new Uint8Array(text.length * 2 + 2); bytes[0] = 0xFF; bytes[1] = 0xFE;
            for (i = 0; i < text.length; i++) { k = text.charCodeAt(i); bytes[i * 2 + 2] = k & 255; bytes[i * 2 + 3] = k >> 8; }
        } else if (encoding === 'shift_jis') {
            var map = buildSjis(), buf = new Uint8Array(text.length * 2), n = 0, seen = Object.create(null), cp, b;
            var sub = opts.replacement == null ? '〓' : String(opts.replacement);
            var subBytes = [];
            for (i = 0; i < sub.length; i++) {
                k = sub.charCodeAt(i); b = k < 0x80 ? [k] : map.get(k);
                if (!b) throw new Error('CsvDock: replacement が Shift_JIS で表せません');
                subBytes = subBytes.concat(b);
            }
            var out = subBytes.length > 2 ? [] : null;
            for (i = 0; i < text.length; i++) {
                cp = text.codePointAt(i);
                if (cp > 0xFFFF) i++;
                b = cp < 0x80 ? null : map.get(cp);
                if (cp >= 0x80 && !b) {
                    var c = String.fromCodePoint(cp);
                    if (!seen[c]) { seen[c] = 1; lost.push(c); }
                    b = subBytes;
                }
                if (out) { if (b) out.push.apply(out, b); else out.push(cp); }
                else if (b) { for (k = 0; k < b.length; k++) buf[n++] = b[k]; }
                else buf[n++] = cp;
            }
            bytes = out ? new Uint8Array(out) : buf.slice(0, n);
            if (lost.length && opts.onUnmappable === 'error') {
                throw new Error('CsvDock: Shift_JIS で表せない文字があります: ' + lost.join(' '));
            }
        } else throw new Error('CsvDock: 書き出しに対応していない文字コードです: ' + encoding);
        return { bytes: bytes, unmappable: lost };
    }

    function normEnc(e) {
        var s = String(e).toLowerCase().replace(/[\s_]/g, '-');
        if (/^(shift-?jis|sjis|cp932|ms932|windows-31j|x-sjis|ansi)$/.test(s)) return 'shift_jis';
        if (/^utf-?8$/.test(s)) return 'utf-8';
        if (/^utf-?8-?(bom|sig)$/.test(s)) return 'utf-8-bom';
        if (/^utf-?16(-?le)?$/.test(s)) return 'utf-16le';
        if (/^utf-?16-?be$/.test(s)) return 'utf-16be';
        if (/^euc-?jp$/.test(s)) return 'euc-jp';
        throw new Error('CsvDock: 未対応の文字コードです: ' + e);
    }

    function tryDecode(b, enc) {
        try { return new TextDecoder(enc, { fatal: true }).decode(b); } catch (e) { return null; }
    }
    // 文字化けの読み方ほど半角カナや珍しい漢字が増えるので、かな・英数字の割合で比べる
    function score(s) {
        var good = (s.match(/[\u3040-\u309F\u30A0-\u30FF\u0020-\u007E\r\n\t、。]/g) || []).length;
        var bad = (s.match(/[\uFF61-\uFF9F\uE000-\uF8FF]/g) || []).length;
        return (good - bad * 2) / (s.length || 1);
    }
    // BOM のない UTF-16。英数字が多い CSV では、2バイトおきに 0x00 が並ぶ
    function utf16NoBom(b) {
        var n = Math.min(b.length, 4096) & ~1, ev = 0, od = 0, i;
        if (n < 4) return null;
        for (i = 0; i < n; i += 2) { if (b[i] === 0) ev++; if (b[i + 1] === 0) od++; }
        n /= 2;
        if (od > n * 0.3 && ev < n * 0.05) return 'utf-16le';
        if (ev > n * 0.3 && od < n * 0.05) return 'utf-16be';
        return null;
    }
    function decode(bytes, encoding) {
        var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), e, t, u;
        if (encoding && encoding !== 'auto') {
            e = normEnc(encoding);
            if (e === 'utf-8-bom') e = 'utf-8';
            return { text: new TextDecoder(e).decode(b), encoding: e, sure: true };
        }
        if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return { text: new TextDecoder('utf-8').decode(b), encoding: 'utf-8-bom', sure: true };
        if (b[0] === 0xFF && b[1] === 0xFE) return { text: new TextDecoder('utf-16le').decode(b), encoding: 'utf-16le', sure: true };
        if (b[0] === 0xFE && b[1] === 0xFF) return { text: new TextDecoder('utf-16be').decode(b), encoding: 'utf-16be', sure: true };
        if ((e = utf16NoBom(b)) && (t = tryDecode(b, e)) != null) return { text: t, encoding: e, sure: false };
        if ((t = tryDecode(b, 'utf-8')) != null) return { text: t, encoding: 'utf-8', sure: true };
        t = tryDecode(b, 'shift_jis'); u = tryDecode(b, 'euc-jp');
        if (t != null && (u == null || score(t) >= score(u))) return { text: t, encoding: 'shift_jis', sure: u == null };
        if (u != null) return { text: u, encoding: 'euc-jp', sure: t == null };
        return { text: new TextDecoder('shift_jis').decode(b), encoding: 'shift_jis', sure: false, broken: true };
    }

    // ---------- 読み取り ----------
    function guessDelimiter(text) {
        var c = { ',': 0, '\t': 0, ';': 0 }, q = false, i, ch, n = 0;
        for (i = 0; i < text.length && n < 5; i++) {
            ch = text[i];
            if (ch === '"') q = !q;
            else if (!q) { if (has(c, ch)) c[ch]++; else if (ch === '\n' || ch === '\r') n++; }
        }
        return c['\t'] > c[','] && c['\t'] >= c[';'] ? '\t' : c[';'] > c[','] ? ';' : ',';
    }

    function parseText(text, o) {
        if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
        // Excel が先頭に付ける「sep=;」の行。区切り文字の指定として扱い、データには含めない
        var sep = /^sep=([^\r\n"])(\r\n|\r|\n|$)/i.exec(text), first = 1;
        if (sep) { text = text.slice(sep[0].length); first = 2; }
        var d = o.delimiter && o.delimiter !== 'auto' ? o.delimiter : sep ? sep[1] : guessDelimiter(text);
        if (d.length !== 1 || d === '"' || d === '\r' || d === '\n') throw new Error('CsvDock: 区切り文字は1文字で指定してください');
        var rows = [], row = [], i = 0, n = text.length, warnings = [], nl = '', line = first, field, s, e, rowLine = first, lines = [];
        var limit = o.limit > 0 ? o.limit : 0, counted = 0, truncated = false;
        function endRow() {
            rows.push(row); lines.push(rowLine);
            if (limit && (o.skipEmpty === false || row.some(function (v) { return v !== ''; })) && ++counted >= limit && i < n) { truncated = true; i = n; }
            row = []; rowLine = line;
        }
        while (i < n) {
            field = '';
            if (text[i] === '"') {
                s = ++i;
                var closed = false, at = line;
                for (;;) {
                    e = text.indexOf('"', s);
                    if (e < 0) { field += text.slice(s); i = n; break; }
                    if (text[e + 1] === '"') { field += text.slice(s, e + 1); s = e + 2; continue; }
                    field += text.slice(s, e); i = e + 1; closed = true; break;
                }
                line += (field.match(/\r\n|\r|\n/g) || []).length;
                if (!closed) warnings.push({ type: 'unclosed-quote', line: at, message: at + '行目の「"」が閉じられていません' });
                s = i;                                   // 閉じ引用符のあとに続く余分な文字も捨てずに残す
                while (i < n && text[i] !== d && text[i] !== '\r' && text[i] !== '\n') i++;
                if (i > s) { field += text.slice(s, i); warnings.push({ type: 'text-after-quote', line: line, message: line + '行目の「"」のあとに余分な文字があります' }); }
            } else {
                s = i;
                while (i < n && text[i] !== d && text[i] !== '\r' && text[i] !== '\n') i++;
                field = text.slice(s, i);
            }
            row.push(field);
            if (i >= n) { endRow(); break; }
            if (text[i] === d) { i++; if (i >= n) { row.push(''); endRow(); } continue; }
            e = text[i] === '\r' ? (text[i + 1] === '\n' ? '\r\n' : '\r') : '\n';
            nl = nl || e; i += e.length; line++;
            endRow();
        }
        return { rows: rows, lines: lines, delimiter: d, newline: nl || '\r\n', warnings: warnings, truncated: truncated, sepLine: !!sep };
    }

    function unwrap(v) {
        var m = /^="((?:[^"]|"")*)"$/.exec(v);
        return m ? m[1].replace(/""/g, '"') : v;
    }

    /**
     * @param {string|ArrayBuffer|Uint8Array} src
     * 値はすべて文字列のまま返す（0 始まりの番号や日付を勝手に変えない）
     */
    function parse(src, opts) {
        var o = opts || {}, dec = null, text = src;
        if (typeof src !== 'string') {
            if (!src || !(src instanceof ArrayBuffer || ArrayBuffer.isView(src) || Object.prototype.toString.call(src) === '[object ArrayBuffer]')) {
                throw new TypeError('CsvDock: parse には文字列・ArrayBuffer・Uint8Array を渡してください');
            }
            dec = decode(ArrayBuffer.isView(src) && !(src instanceof Uint8Array) ? new Uint8Array(src.buffer, src.byteOffset, src.byteLength) : src, o.encoding);
            text = dec.text;
        }
        var hasHead = o.header !== false;
        var r = parseText(text, { delimiter: o.delimiter, skipEmpty: o.skipEmpty, limit: o.preview > 0 ? o.preview + (hasHead ? 1 : 0) : 0 });
        var rows = r.rows, k, w = [], lines = r.lines, max = o.maxWarnings == null ? 100 : o.maxWarnings;
        var keep = rows.map(function (x) { return o.skipEmpty === false || x.some(function (v) { return v !== ''; }); });
        rows = rows.filter(function (x, i) { return keep[i]; });
        lines = lines.filter(function (x, i) { return keep[i]; });
        if (o.unwrapExcelText !== false) rows = rows.map(function (x) { return x.map(unwrap); });
        if (o.trim) rows = rows.map(function (x) { return x.map(function (v) { return v.trim(); }); });
        var res = { rows: rows, header: null, records: null, encoding: dec ? dec.encoding : null, delimiter: r.delimiter, newline: r.newline, warnings: w, truncated: r.truncated };
        if (dec && dec.broken) w.push({ type: 'broken-encoding', message: '文字コードを正しく判定できませんでした。文字化けしている可能性があります' });
        else if (dec && !dec.sure) w.push({ type: 'guessed-encoding', message: '文字コードを ' + dec.encoding + ' と推定しました' });
        w.push.apply(w, r.warnings);
        function finish() {
            if (max >= 0 && w.length > max) {
                var rest = w.length - max;
                w.length = max;
                w.push({ type: 'too-many-warnings', message: 'ほかに ' + rest + ' 件の警告があります', count: rest });
            }
            return res;
        }
        if (!rows.length) { if (hasHead) { res.header = []; res.records = []; } return finish(); }
        var width = rows[0].length;
        for (k = 1; k < rows.length; k++) {
            if (rows[k].length !== width) w.push({ type: 'column-count', line: lines[k], message: lines[k] + '行目の列数が違います（' + rows[k].length + '列 / ' + (hasHead ? '見出し' : '1行目 ') + width + '列）' });
        }
        if (o.header !== false) {
            // next[base] で続きの番号を覚え、同じ見出しが大量にあっても O(n) で済ませる
            var used = Object.create(null), next = Object.create(null);
            res.header = rows[0].map(function (h, i) {
                var base = h.trim() || '列' + (i + 1), name = base, n = next[base] || 2;
                while (used[name]) name = base + '_' + n++;
                if (name !== base) next[base] = n;
                if (name !== base) w.push({ type: 'duplicate-header', message: '見出し「' + base + '」が重複しているため「' + name + '」にしました' });
                used[name] = true;
                return name;
            });
            res.rows = rows.slice(1);
            res.records = res.rows.map(function (x) {
                var rec = Object.create(null);
                res.header.forEach(function (h, i) { rec[h] = x[i] == null ? '' : x[i]; });
                return rec;
            });
        }
        return finish();
    }

    function read(file, opts) {
        var p = file.arrayBuffer ? file.arrayBuffer() : new Promise(function (ok, ng) {
            var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = function () { ng(f.error); }; f.readAsArrayBuffer(file);
        });
        return p.then(function (b) { return parse(b, opts); });
    }

    // ---------- 書き出し ----------
    function risky(v) {
        if (!/^[\s　]*[=+\-@＝＋－＠]|^[\t\r\n]/.test(v)) return false;
        return !/^[+\-]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?%?$/.test(v);      // -5 や +1,200 のような数値はそのまま
    }
    // Excel が勝手に変えてしまう値か（先頭ゼロ・12桁以上・日付に見えるもの・指数表記・括弧つきの数・「4月1日」）
    function fragile(v) {
        return /^0\d+$/.test(v) || /^\d{12,}$/.test(v) || /^\d{1,4}[-\/]\d{1,2}([-\/]\d{1,4})?$/.test(v) ||
            /^\d+(\.\d+)?[eE][+\-]?\d+$/.test(v) || /^\(\d+(\.\d+)?\)$/.test(v) || /^\d{1,2}月\d{1,2}日$/.test(v);
    }
    function colKey(c) { return c != null && typeof c === 'object' ? String(c.key) : String(c); }
    function colLabel(c) { return c != null && typeof c === 'object' ? String(c.label == null ? c.key : c.label) : String(c); }

    /**
     * @param {Array<Array>|Array<Object>} data
     * columns  : ['列名', …] または [{ key: 'id', label: '患者番号' }, …]
     * formula  : 'escape'（既定・先頭に ' を付ける） / 'none' / 'error'
     * excelText: false（既定） / true（Excel が変えてしまう値だけ） / ['列名', …]（指定列は必ず文字列扱い）
     */
    function stringify(data, opts) {
        var o = opts || {}, d = o.delimiter || ',', nl = o.newline || '\r\n', cols = o.columns || null, rows, head = null, keys = null;
        var formula = o.formula || 'escape';
        if (!data || typeof data.length !== 'number') throw new TypeError('CsvDock: stringify には配列を渡してください');
        if (['escape', 'none', 'error'].indexOf(formula) < 0) throw new Error('CsvDock: formula は escape / none / error です');
        if (d.length !== 1 || d === '"' || d === '\r' || d === '\n') throw new Error('CsvDock: 区切り文字は1文字で指定してください');
        if (data.length && !Array.isArray(data[0])) {
            if (!cols) {
                cols = []; var seen = Object.create(null);
                Array.prototype.forEach.call(data, function (r) { Object.keys(r || {}).forEach(function (k) { if (!seen[k]) { seen[k] = 1; cols.push(k); } }); });
            }
            keys = cols.map(colKey);
            head = cols.map(colLabel);
            rows = Array.prototype.map.call(data, function (r) { r = r || {}; return keys.map(function (c) { return has(r, c) ? r[c] : undefined; }); });
        } else { rows = data; head = cols ? cols.map(colLabel) : null; keys = cols ? cols.map(colKey) : null; }
        var names = head || (Array.isArray(o.excelText) && rows[0]) || [];
        function textCol(i) { return o.excelText.indexOf(names[i]) >= 0 || !!(keys && o.excelText.indexOf(keys[i]) >= 0); }
        function cell(v, i, isHead) {
            if (v == null) v = '';
            else if (v instanceof Date) v = isNaN(v) ? '' : v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2) + '-' + ('0' + v.getDate()).slice(-2);
            v = String(v);
            var asText = !isHead && v !== '' && v.length <= 255 && !/[\r\n]/.test(v) &&
                (o.excelText === true ? fragile(v) : Array.isArray(o.excelText) && textCol(i));
            if (asText) v = '="' + v.replace(/"/g, '""') + '"';
            else if (formula !== 'none' && risky(v)) {
                if (formula === 'error') throw new Error('CsvDock: 数式として実行されるおそれのある値です: ' + v.slice(0, 40));
                v = "'" + v;
            }
            return o.quote === 'all' || v.indexOf(d) >= 0 || /["\r\n]|^\s|\s$/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        }
        var out = Array.prototype.map.call(rows, function (r, ri) {
            var isHead = !head && ri === 0 && Array.isArray(o.excelText);
            return Array.prototype.map.call(r, function (v, i) { return cell(v, i, isHead); }).join(d);
        });
        if (head && o.header !== false) out.unshift(head.map(function (v, i) { return cell(v, i, true); }).join(d));
        return out.length ? out.join(nl) + nl : '';
    }

    var MIME = { 'shift_jis': 'shift_jis', 'utf-8': 'utf-8', 'utf-8-bom': 'utf-8', 'utf-16le': 'utf-16le' };
    function toBlob(data, opts) {
        var o = opts || {}, enc = normEnc(o.encoding || 'utf-8-bom');
        var r = encode(typeof data === 'string' ? data : stringify(data, o), enc, o);
        var type = (o.delimiter === '\t' ? 'text/tab-separated-values' : 'text/csv') + ';charset=' + MIME[enc];
        return { blob: new Blob([r.bytes], { type: type }), unmappable: r.unmappable };
    }
    function download(filename, data, opts) {
        if (!document) throw new Error('CsvDock: download はブラウザでだけ使えます。Node.js では stringify と encode を使ってください');
        var r = toBlob(data, opts), a = document.createElement('a'), url = URL.createObjectURL(r.blob);
        a.href = url; a.download = filename || 'data.csv'; a.rel = 'noopener'; a.style.display = 'none';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        return { unmappable: r.unmappable };
    }

    // セルの文字。<br> は改行にし、data-csvdock-ignore の付いた要素（アイコンなど）は除く。
    // 全角スペースは値の一部なので残す（\s で潰すと「山田　太郎」が「山田 太郎」に変わってしまう）
    function cellText(c) {
        var out = '';
        (function walk(n) {
            for (var x = n.firstChild; x; x = x.nextSibling) {
                if (x.nodeType === 3) out += x.nodeValue.replace(/[ \t\r\n\f ]+/g, ' ');
                else if (x.nodeType === 1) {
                    if (x.tagName === 'BR') out += '\n';
                    else if (!x.hasAttribute('data-csvdock-ignore') && !/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(x.tagName)) walk(x);
                }
            }
        })(c);
        return out.split('\n').map(function (s) { return s.replace(/ {2,}/g, ' ').replace(/^ | $/g, ''); }).join('\n').replace(/^\n+|\n+$/g, '');
    }
    // パスワードやファイル選択の値は書き出さない
    var NO_VALUE = /^(password|file|button|submit|reset|image)$/;
    function fieldValue(f) {
        if (f.tagName === 'SELECT') return Array.prototype.filter.call(f.options, function (x) { return x.selected; }).map(function (x) { return x.text; }).join(', ');
        if (f.type === 'checkbox' || f.type === 'radio') return f.checked ? '1' : '';
        return f.value;
    }

    // <table> を2次元配列に。colspan / rowspan は左上のセルにだけ値を入れる
    function fromTable(table) {
        if (!table || !table.rows) throw new TypeError('CsvDock: fromTable には <table> 要素を渡してください');
        var rows = [], y = 0;
        Array.prototype.forEach.call(table.rows, function (tr) {
            if (tr.hasAttribute('data-csvdock-ignore')) return;
            var row = rows[y] = rows[y] || [], x = 0;
            Array.prototype.forEach.call(tr.cells, function (c) {
                if (c.hasAttribute('data-csvdock-ignore')) return;
                while (row[x] !== undefined) x++;
                var v = c.getAttribute('data-csvdock-value'), i, j, rs = Math.max(1, c.rowSpan || 1), cs = Math.max(1, c.colSpan || 1);
                if (v == null) {
                    var f = Array.prototype.filter.call(c.querySelectorAll('input,select,textarea'), function (e) {
                        return e.type !== 'hidden' && !NO_VALUE.test(e.type) && !e.closest('[data-csvdock-ignore]');
                    })[0];
                    v = f ? fieldValue(f) : cellText(c);
                }
                for (i = 0; i < rs; i++) for (j = 0; j < cs; j++) { rows[y + i] = rows[y + i] || []; rows[y + i][x + j] = i || j ? '' : v; }
                x += cs;
            });
            y++;
        });
        var w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
        return rows.slice(0, y).map(function (r) { for (var i = 0; i < w; i++) if (r[i] === undefined) r[i] = ''; return r; });
    }

    function pad(n) { return ('0' + n).slice(-2); }
    function fileName(name, now) {
        return name.replace(/\{date\}/g, now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()))
            .replace(/\{time\}/g, pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds()));
    }

    // <button data-csvdock-export="#table" data-filename="一覧.csv" data-encoding="sjis">
    //   csvdock:beforeexport … 取り消せる。detail.rows / filename / options を書き換えられる
    //   csvdock:export       … detail.unmappable / filename / rows
    //   csvdock:error        … detail.error
    function onClick(ev) {
        var b = ev.target && ev.target.closest && ev.target.closest('[data-csvdock-export]');
        if (!b) return;
        ev.preventDefault();
        function fail(err) {
            console.error(err, b);
            b.dispatchEvent(new CustomEvent('csvdock:error', { bubbles: true, detail: { error: err } }));
        }
        var t, sel = b.getAttribute('data-csvdock-export');
        try { t = document.querySelector(sel); } catch (e) { return fail(new Error('CsvDock: セレクタが正しくありません: ' + sel)); }
        if (!t) return fail(new Error('CsvDock: 表が見つかりません: ' + sel));
        try {
            var x = b.getAttribute('data-excel-text'), dl = b.getAttribute('data-delimiter');
            var opts = {
                encoding: b.getAttribute('data-encoding') || 'utf-8-bom',
                excelText: x == null ? false : x === '' || x === 'true' ? true : x.split(',').map(function (s) { return s.trim(); }),
                formula: b.getAttribute('data-formula') || undefined,
                quote: b.getAttribute('data-quote') || undefined,
                delimiter: dl == null ? undefined : /^(tab|\\t|\t)$/i.test(dl) ? '\t' : dl
            };
            var detail = { table: t, rows: fromTable(t), filename: fileName(b.getAttribute('data-filename') || 'data.csv', new Date()), options: opts };
            if (!b.dispatchEvent(new CustomEvent('csvdock:beforeexport', { bubbles: true, cancelable: true, detail: detail }))) return;
            var r = download(detail.filename, detail.rows, detail.options);
            b.dispatchEvent(new CustomEvent('csvdock:export', { bubbles: true, detail: { unmappable: r.unmappable, filename: detail.filename, rows: detail.rows.length } }));
        } catch (e) { fail(e); }
    }
    if (document && document.addEventListener) document.addEventListener('click', onClick);

    return {
        version: VERSION, parse: parse, read: read, decode: decode, stringify: stringify, encode: encode,
        toBlob: toBlob, download: download, fromTable: fromTable
    };
});

}).call(globalThis, __csvdock);
const CsvDock = __csvdock.exports;
export default CsvDock;
export const { version, parse, read, decode, stringify, encode, toBlob, download, fromTable } = CsvDock;
