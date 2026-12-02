/**
 * THE IMPORT DUPLICATE CHECK, AND THE TWO WAYS ONE NOTE WAS WRITTEN TWICE (02-Dec-2026).
 *
 * Reported on T059 as Integrated notes "recording entry 2 times" - 9,998 @ 500 on 9-Oct and
 * 4,987 @ 514 on 27-Nov, each on True Entry twice, and on the capital-gains tab twice.
 *
 * Cause 1 - THE DATE WAS READ AS DISPLAYED TEXT. The check compares a new trade against the rows
 * already on the sheet, and it read those rows FORMATTED. T059's sheet displays dates US-style,
 * so 9-Oct-2026 came back as "10/9/2026", `toIsoDate` read it day-first as 10-Sep, and no
 * existing row could ever match: every re-upload wrote every trade again. The trade book had
 * the same read and showed 10/09/2026 for a 9-Oct trade, while the register (which reads
 * serials) printed 09.10.2026 - that disagreement is what identified it.
 *
 * Cause 2 - THE SAME NOTE TWICE IN ONE UPLOAD had no guard at all: the check deliberately keeps
 * repeats within a batch (two identical same-day fills are real).
 *
 * Run: node tmp-import-dedup-run.mjs
 */
import { readFileSync } from 'node:fs';
import { sheetDateToIso, isoDateColumns, formatDMY } from './src/lib/dates';
import { toIsoDate } from './src/lib/tradeRowSchema';
import { noteSignature, dropRepeatedNotes } from './src/lib/parsers';

const ROOT = process.env.DEDUP_ROOT || '.';
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, detail = '') => {
  if (cond) pass++; else { fail++; console.log(`FAIL  ${label}${detail ? '  -> ' + detail : ''}`); }
};
const eq = (label: string, got: any, want: any) =>
  ok(label, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

const serialOf = (y: number, m: number, d: number) => (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
const OCT9 = serialOf(2026, 10, 9), NOV27 = serialOf(2026, 11, 27);

// ── A. the failure itself, stated as facts so the reason survives a refactor ──────────────
// What a US-locale sheet DISPLAYS for the two duplicated dates, and what the old read made of it.
eq('A1 a US display of 9-Oct read day-first is 10-Sep (the bug)', toIsoDate('10/9/2026'), '2026-09-10');
ok('A2 ... which can never equal the new trade dated 9-Oct', toIsoDate('10/9/2026') !== toIsoDate('09-10-2026'));
eq('A3 a US display of 27-Nov read day-first is month 27 (matches nothing)', toIsoDate('11/27/2026'), '2026-27-11');
eq('A4 the trade book showed that 9-Oct trade as 10/09/2026', formatDMY('10/9/2026'), '10/09/2026');

// ── B. sheetDateToIso: the serial is the date, whatever the locale ──────────────────────────
eq('B1 serial for 9-Oct-2026', sheetDateToIso(OCT9), '2026-10-09');
eq('B2 serial for 27-Nov-2026', sheetDateToIso(NOV27), '2026-11-27');
eq('B3 the serial now MATCHES the new trade', toIsoDate(sheetDateToIso(OCT9)), toIsoDate('09-10-2026'));
eq('B4 a date-time serial keeps its DATE (18:00 does not round to the next day)', sheetDateToIso(OCT9 + 0.75), '2026-10-09');
eq('B5 a date typed as TEXT is left as typed', sheetDateToIso(' 2026-10-09 '), '2026-10-09');
eq('B6 blank stays blank', sheetDateToIso(''), '');
eq('B7 undefined stays blank', sheetDateToIso(undefined), '');
eq('B8 a number outside the date window is not turned into a date', sheetDateToIso(514), '514');

// ── C. isoDateColumns: only DATE-headed columns, numbers elsewhere untouched ───────────────
{
  const grid = [
    ['Trade Date', 'Stock Name', 'Transaction Type', 'Number of Shares', 'Avg Price', 'Transfer Date', 'Import ID'],
    [OCT9, 'Goodluck India Ltd', 'Sell', 9998, 500, '', 'imp-1'],
    [NOV27, 'Goodluck India Ltd', 'Sell', 4987, 514, NOV27, 46353],
    ['2026-04-28', 'Goodluck India Ltd', 'Sell', 1000, 1252, '', ''],
  ];
  const before = JSON.stringify(grid);
  const out = isoDateColumns(grid);
  eq('C1 header untouched', out[0], grid[0]);
  eq('C2 Trade Date serial -> ISO', out[1][0], '2026-10-09');
  eq('C3 Transfer Date serial -> ISO (every date-headed column)', out[2][5], '2026-11-27');
  eq('C4 quantity stays a NUMBER', out[1][3], 9998);
  eq('C5 price stays a NUMBER', out[2][4], 514);
  eq('C6 a date-sized number in a NON-date column is left alone', out[2][6], 46353);
  eq('C7 a text date is left as typed', out[3][0], '2026-04-28');
  eq('C8 the input grid is not mutated', JSON.stringify(grid), before);
  eq('C9 an empty grid passes through', isoDateColumns([]), []);
}

// ── D. the duplicate key, end to end, as App.tsx builds it ─────────────────────────────────
{
  // Same normalisation the importer uses (numKey + toIsoDate). Reproduced rather than imported
  // because it is a closure inside importToSheets; section F pins the source it mirrors.
  const numKey = (x: any) => { const v = parseFloat((x ?? '').toString().replace(/,/g, '').trim()); return isNaN(v) ? (x ?? '').toString().trim() : String(v); };
  const rowKey = (date: any, type: any, id: string, qty: any, price: any) =>
    [toIsoDate((date ?? '').toString().trim()), (type ?? '').toString().trim().toUpperCase(), id, numKey(qty), numKey(price)].join('|');
  const incoming = rowKey('2026-10-09', 'Sell', 'k', 9998, '500.00');
  // OLD read: displayed text on a US-locale sheet, price currency-formatted.
  const oldExisting = rowKey('10/9/2026', 'Sell', 'k', '9,998', '₹500.00');
  // NEW read: stored values.
  const [, newRow] = isoDateColumns([['Trade Date'], [OCT9]]);
  const newExisting = rowKey(newRow[0], 'Sell', 'k', 9998, 500);
  ok('D1 OLD read: the re-upload did NOT match its own row (why it doubled)', oldExisting !== incoming, oldExisting);
  eq('D2 NEW read: the re-upload matches and is skipped', newExisting, incoming);
  ok('D3 a currency-formatted price never matched either', numKey('₹500.00') !== numKey('500.00'));
}

// ── E. the same note twice in ONE upload ────────────────────────────────────────────────────
{
  const trade = (o: any = {}) => ({
    id: 'x', tradeDate: '09-10-2026', isin: 'INE127I01024', securityName: 'GOODLUCK INDIA LIMITED',
    transactionType: 'Sell', quantity: 9998, avgPrice: 500, turnover: 4999000, totalExpensesInclSTT: 6998.6, ...o,
  });
  const note = (trades: any[], o: any = {}) => ({
    brokerName: 'integrated', ucc: 'T059', tradeDate: '09-10-2026', trades,
    summary: { payinObligation: 0, stt: 4999, netSettlement: 4992001.4 }, ...o,
  }) as any;
  const a = note([trade(), trade({ securityName: 'ANAWIL', isin: '', quantity: 13, avgPrice: 514, turnover: 6682 })]);
  const aCopy = note([...a.trades].reverse().map((t: any) => ({ ...t, id: 'other' })));

  eq('E1 the same note, trades in another order, is the same signature', noteSignature(aCopy), noteSignature(a));
  const r1 = dropRepeatedNotes([{ name: 'note.html', res: a }, { name: 'note (1).html', res: aCopy }]);
  eq('E2 a renamed copy is dropped - one kept', r1.kept.map(k => k.name), ['note.html']);
  eq('E3 ... and NAMED, with what it repeats', r1.repeated, [{ name: 'note (1).html', sameAs: 'note.html' }]);

  const b = note([trade({ quantity: 9997 })]);
  eq('E4 a different quantity is a different note - both kept', dropRepeatedNotes([{ name: 'a', res: a }, { name: 'b', res: b }]).kept.length, 2);
  const c = note(a.trades, { tradeDate: '10-10-2026' });
  eq('E5 a different date is a different note', dropRepeatedNotes([{ name: 'a', res: a }, { name: 'c', res: c }]).kept.length, 2);
  const d = note(a.trades, { ucc: 'S713' });
  eq('E6 a different ACCOUNT is a different note', dropRepeatedNotes([{ name: 'a', res: a }, { name: 'd', res: d }]).kept.length, 2);
  const e = note([trade({ avgPrice: 500.000001 })]), e2 = note([trade()]);
  ok('E7 a price differing in the 6th decimal is a different note', noteSignature(e) !== noteSignature(e2));
  const empty1 = note([]), empty2 = note([]);
  eq('E8 notes with no trades are never treated as repeats', dropRepeatedNotes([{ name: 'x', res: empty1 }, { name: 'y', res: empty2 }]).kept.length, 2);
  const three = dropRepeatedNotes([{ name: 'n1', res: a }, { name: 'n2', res: b }, { name: 'n3', res: aCopy }]);
  eq('E9 a repeat that is not adjacent is still caught', three.kept.map(k => k.name), ['n1', 'n2']);
}

// ── F. wiring, over comment-stripped source (nothing here runs gapi) ─────────────────────────
const strip = (src: string) => src.replace(/(?<![:*])\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const read = (p: string) => strip(readFileSync(`${ROOT}/${p}`, 'utf8'));
{
  const app = read('src/App.tsx');
  const i = app.indexOf('const remaining = new Map<string, number>()');
  const block = i >= 0 ? app.slice(i, i + 1500) : '';
  ok('F0 found the duplicate-check block', block.length > 0);
  ok('F1 dedup read asks for UNFORMATTED values', /True Entry!A:T"[\s\S]{0,120}UNFORMATTED_VALUE/.test(block));
  ok('F2 dedup read asks for date SERIALS', /SERIAL_NUMBER/.test(block));
  ok('F3 dedup rows go through isoDateColumns', /isoDateColumns\(existingRes/.test(block));

  const u = app.indexOf('dropRepeatedNotes(parsedFiles)'), m = app.indexOf('mergeResults(results)');
  ok('F4 repeated notes are dropped BEFORE the merge', u >= 0 && m > u);
  ok('F5 the drop is announced, never silent', /repeated\.length[\s\S]{0,120}toast\.info/.test(app));

  const hold = read('src/components/Holdings.tsx');
  const h = hold.indexOf('const fetchTransactionsForStock');
  const tb = h >= 0 ? hold.slice(h, h + 6000) : '';
  ok('F6 trade book read asks for stored values', /True Entry!A:Z`[\s\S]{0,400}UNFORMATTED_VALUE[\s\S]{0,60}SERIAL_NUMBER/.test(tb));
  ok('F7 trade book rows go through isoDateColumns', /isoDateColumns\(response/.test(tb));

  const rep = read('src/components/Reports.tsx');
  const r = rep.indexOf('const readTab');
  const rt = r >= 0 ? rep.slice(r, r + 600) : '';
  ok('F8 Reports readTab asks for stored values', /UNFORMATTED_VALUE[\s\S]{0,60}SERIAL_NUMBER/.test(rt));
  ok('F9 Reports readTab goes through isoDateColumns', /isoDateColumns\(/.test(rt));
}

console.log(`\nimport-dedup: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
