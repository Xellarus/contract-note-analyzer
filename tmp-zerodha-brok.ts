/**
 * ZERODHA: BROKERAGE AND GST BELONG TO THE TRADE THE NOTE CHARGED (02-Dec-2026).
 *
 * Reported on NJW724's 16-Apr-2026 note: the note charges Rs 20.00 brokerage on the LIQUIDCASE
 * buy, Rs 3.41 on the LIQUIDCASE sell and NOTHING on MACPOWER or SWANDEF. The parser split the
 * Rs 23.41 total by TURNOVER instead - MACPOWER got Rs 11.47 it was never charged - and split
 * the Rs 11.99 IGST by turnover too, though GST is 18% of each trade's own brokerage + exchange
 * charges + SEBI fees. Totals tied, so reconciliation never noticed.
 *
 * Annexure A's "Brokerage (Rs)" column is the trade's brokerage in RUPEES on this format; the
 * parser had read it as per-share and then not used it. `brokerageWeights` decides the reading
 * from the note's own printed total; `allocateByWeights` shares the total out.
 *
 * Fixtures are the REAL pdf.js text of two of the owner's notes (tmp-extract.mjs), gitignored:
 *   samples/zerodha_NJW724_16-04-2026.extracted.txt  - brokerage on one scrip only
 *   samples/zerodha_NJW724_08-05-2026.extracted.txt  - every Annexure cell 0.0000, note prints 0.01
 * so this suite FAILS on a fresh clone until they are regenerated.
 *
 * Run: node tmp-zerodha-brok-run.mjs
 */
import { existsSync, readFileSync } from 'node:fs';
import { ZerodhaBrokerStrategy, allocateByWeights, brokerageWeights } from './src/lib/brokers/zerodha';

const ROOT = process.env.ZB_ROOT || '.';
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, detail = '') => {
  if (cond) pass++; else { fail++; console.log(`FAIL  ${label}${detail ? '  -> ' + detail : ''}`); }
};
const eq = (label: string, got: any, want: any) =>
  ok(label, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
const near = (label: string, got: number, want: number, tol = 0.005) =>
  ok(label, Math.abs(got - want) <= tol, `got ${got}, want ${want}`);
const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

// ── A. allocateByWeights ─────────────────────────────────────────────────────────────────────
eq('A1 split by weights, exact parts', allocateByWeights(23.41, [20, 3.4086, 0, 0]), [20, 3.41, 0, 0]);
eq('A2 parts always add to the total', sum(allocateByWeights(10, [1, 1, 1])!), 10);
eq('A3 the residual lands on the HEAVIEST weight, not the last', allocateByWeights(10, [1, 1.5, 1]), [2.86, 4.28, 2.86]);
eq('A4 no positive weight -> null (caller falls back)', allocateByWeights(5, [0, 0]), null);
eq('A5 a negative weight counts as nothing', allocateByWeights(4, [-3, 2, 2]), [0, 2, 2]);

// ── B. brokerageWeights: the reading is decided by the note's own total ─────────────────────
{
  const amount = brokerageWeights([{ brokAmt: 20, brokUnitAmt: 120000 }, { brokAmt: 3.4086, brokUnitAmt: 340.86 }], 23.41);
  eq('B1 cells that add to the total are AMOUNTS', amount.basis, 'amount');
  eq('B2 ... and are the weights', amount.weights, [20, 3.4086]);
  const unit = brokerageWeights([{ brokAmt: 0.0033, brokUnitAmt: 19.8 }, { brokAmt: 0.0341, brokUnitAmt: 3.41 }], 23.21);
  eq('B3 cells whose qty x cell adds to the total are PER-UNIT', unit.basis, 'per-unit');
  const none = brokerageWeights([{ brokAmt: 0, brokUnitAmt: 0 }, { brokAmt: 0, brokUnitAmt: 0 }], 0.01);
  eq('B4 all-zero cells under a printed 0.01 keep the TURNOVER split', none.basis, 'turnover');
  const off = brokerageWeights([{ brokAmt: 5, brokUnitAmt: 500 }], 23.41);
  eq('B5 cells that tie to NEITHER reading are not trusted', off.basis, 'turnover');
}

// ── C. the reported note, end to end through the real parser ────────────────────────────────
const zp = new ZerodhaBrokerStrategy();
const load = (f: string) => {
  const p = `${ROOT}/samples/${f}`;
  if (!existsSync(p)) { ok(`fixture present: ${f} (regenerate with tmp-extract.mjs)`, false); return null; }
  return readFileSync(p, 'utf8');
};
const byKey = (trades: any[]) => {
  const m: Record<string, any> = {};
  for (const t of trades) m[`${t.securityName}|${t.transactionType}`] = t;
  return m;
};

const t16 = load('zerodha_NJW724_16-04-2026.extracted.txt');
if (t16) {
  const r = await zp.parsePdfText(t16);
  ok('C0 the 16-Apr note parses', !!r && r.trades.length === 4, `${r?.trades.length} trades`);
  if (r) {
    const m = byKey(r.trades);
    const L_B = m['LIQUIDCASE|Buy'], L_S = m['LIQUIDCASE|Sell'], MAC = m['MACPOWER|Sell'], SW = m['SWANDEF|Buy'];
    ok('C1 all four trades present', !!(L_B && L_S && MAC && SW), Object.keys(m).join(', '));
    if (L_B && L_S && MAC && SW) {
      // Brokerage: what the note charged each trade.
      eq('C2 LIQUIDCASE buy brokerage = 20.00 (was 11.71)', L_B.brokerage, 20);
      eq('C3 LIQUIDCASE sell brokerage = 3.41 (was 0.20)', L_S.brokerage, 3.41);
      eq('C4 MACPOWER brokerage = 0 (was 11.47)', MAC.brokerage, 0);
      eq('C5 SWANDEF brokerage = 0 (was 0.03)', SW.brokerage, 0);
      eq('C6 brokerage still adds to the note\'s 23.41', sum(r.trades.map(t => t.brokerage)), 23.41);
      // The pairs the note prints, from the OTHER table (Total Value after Brokerage - qty x WAP).
      near('C7 buy brokerage = note\'s value-after-brokerage less turnover', L_B.brokerage, 681800.00 - 6000 * 113.63);
      near('C8 sell brokerage = turnover less note\'s value-after-brokerage', L_S.brokerage, 100 * 113.62 - 11358.59);

      // GST: 18% of each trade's own brokerage + ETC + SEBI, anchored to 11.99.
      eq('C9 IGST still adds to the note\'s 11.99', sum(r.trades.map(t => t.igst)), 11.99);
      eq('C10 LIQUIDCASE buy IGST = 7.49 (was 6.00)', L_B.igst, 7.49);
      eq('C11 LIQUIDCASE sell IGST = 0.68 (was 0.10)', L_S.igst, 0.68);
      eq('C12 MACPOWER IGST = 3.81 (was 5.88)', MAC.igst, 3.81);
      eq('C13 SWANDEF IGST = 0.01', SW.igst, 0.01);
      eq('C14 the GST field moves with IGST', r.trades.map(t => t.gst), r.trades.map(t => t.igst));
      for (const t of r.trades) {
        const base = t.brokerage + t.etc + t.sebiFees + t.clearingCharges;
        near(`C15 ${t.securityName} ${t.transactionType}: GST within a paise of 18% of its own base`, t.igst, base * 0.18, 0.011);
      }

      // What must NOT move: turnover-proportional levies, STT, turnover itself.
      eq('C16 exchange charges unchanged (turnover split)', [L_B.etc, L_S.etc, MAC.etc, SW.etc], [20.93, 0.35, 20.51, 0.06]);
      eq('C17 SEBI fees unchanged', [L_B.sebiFees, L_S.sebiFees, MAC.sebiFees, SW.sebiFees], [0.68, 0.01, 0.67, 0]);
      eq('C18 turnover unchanged', [L_B.turnover, L_S.turnover, MAC.turnover, SW.turnover], [681780, 11362, 668029.7, 1890]);
      eq('C19 MACPOWER is one row of 595 shares (55 fills merged)', MAC.quantity, 595);

      // The per-row totals are rebuilt from the moved figures.
      for (const t of r.trades) {
        const excl = Math.round((t.brokerage + t.etc + t.sebiFees + t.clearingCharges + t.stampDuty + t.ipf + t.gst) * 100) / 100;
        near(`C20 ${t.securityName} ${t.transactionType}: total expenses excl STT re-footed`, t.totalExpensesExclSTT, excl, 0.001);
        near(`C21 ${t.securityName} ${t.transactionType}: total incl STT = excl + STT`, t.totalExpensesInclSTT, excl + t.stt, 0.006);
      }
      ok('C22 reconciliation still passes', !!r.reconciliation?.isValid, JSON.stringify(r.reconciliation));
    }
  }
}

// ── E. two same-price FILLS of one order: the merge must carry both fills' brokerage ────────
// Derived from the real 16-Apr text by splitting its one LIQUIDCASE buy fill into two halves
// (3000 + 3000, Rs 10 each). Without it the merge step is unreachable by any real fixture held,
// and a merge that kept only the first fill's brokerage tested green.
if (t16) {
  const real = '1200000012426546   09:45:02   401403562   09:45:02   LIQUIDCASE-EQ/INF0R8F01034   B   NSE   6000   20.0000   113.63   (681780.00) ';
  ok('E0 the real buy line is in the fixture verbatim', t16.includes(real));
  const half = (n: string) => `1200000012426546   09:45:02   40140356${n}   09:45:02   LIQUIDCASE-EQ/INF0R8F01034   B   NSE   3000   10.0000   113.63   (340890.00) `;
  const split = t16.replace(real, `${half('2')}\n${half('3')}`);
  const r = await zp.parsePdfText(split);
  const b = r && byKey(r.trades)['LIQUIDCASE|Buy'];
  eq('E1 two fills merge into one 6000-share buy', b?.quantity, 6000);
  eq('E2 ... carrying BOTH fills\' brokerage (20.00, not 10 or a turnover share)', b?.brokerage, 20);
}

// ── D. the 08-May note: no per-trade brokerage to follow, so the turnover split stays ───────
const t08 = load('zerodha_NJW724_08-05-2026.extracted.txt');
if (t08) {
  const r = await zp.parsePdfText(t08);
  ok('D0 the 08-May note parses', !!r && r.trades.length > 0);
  if (r) {
    eq('D1 brokerage still adds to the printed 0.01', sum(r.trades.map(t => t.brokerage)), 0.01);
    eq('D2 IGST still adds to the printed 4.42', sum(r.trades.map(t => t.igst)), 4.42);
    eq('D3 brokerage keeps its turnover split (old behaviour)', r.trades.map(t => t.brokerage).sort(), [0, 0.01]);
    ok('D4 reconciliation still passes', !!r.reconciliation?.isValid, JSON.stringify(r.reconciliation));
  }
}

// ── F. the SUMMARY figures, read whole (02-Dec-2026) ──────────────────────────────────────────
// `extractSummaryFromText` matched `\d{1,3}(?:,\d{3,})*`, which needs a comma to go past three
// digits; Zerodha prints none, so `(4278.30)` read as 427 and `59327.40` as 27.4. That is what
// C22 / D4 above failed on, and why EVERY Zerodha note imported behind the mismatch warning.
if (t16) {
  const r = await zp.parsePdfText(t16);
  eq('F1 16-Apr pay-in read whole: 4278.30 (was 427)', r?.summary.payinObligation, 4278.3);
  eq('F2 16-Apr net amount read whole: 5127.91 (was 512)', Math.abs(r?.summary.netSettlement ?? 0), 5127.91);
  eq('F3 16-Apr STT 670.00', r?.summary.stt, 670);
  eq('F4 16-Apr brokerage total 23.41 (under 1,000, read right before too)', r?.summary.taxableValue, 23.41);
  // Derived from the real text: the STT figure alone edited, to reach the 1,000+ shape no real
  // note held. The old regex read this as 123.
  const big = await zp.parsePdfText(t16.replace(/\(670\.00\)/g, '(1234.00)'));
  eq('F5 an STT of 1234.00 is read whole (was 123)', big?.summary.stt, 1234);
  const grouped = await zp.parsePdfText(t16.replace(/\(670\.00\)/g, '(1,23,456.00)'));
  eq('F6 Indian digit grouping is read whole', grouped?.summary.stt, 123456);
  const western = await zp.parsePdfText(t16.replace(/\(670\.00\)/g, '(123,456.00)'));
  eq('F7 Western digit grouping is read whole', western?.summary.stt, 123456);
}
if (t08) {
  const r = await zp.parsePdfText(t08);
  eq('F8 08-May pay-in read whole: 59327.40 (was 27.4)', r?.summary.payinObligation, 59327.4);
  eq('F9 08-May net amount read whole: 58469.42 (was 69.42)', Math.abs(r?.summary.netSettlement ?? 0), 58469.42);
  eq('F10 08-May STT 775.00', r?.summary.stt, 775);
  eq('F11 08-May exchange charges 23.78', r?.summary.etc, 23.78);
}

console.log(`\nzerodha-brok: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
