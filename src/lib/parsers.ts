import { ContractNoteResult, ReconciliationStatus, Summary, Trade } from '../types';
import { extractTextFromPDF, calculateReconciliation, dropDerivativeTrades } from './brokers/utils';
import { getBroker, detectBroker } from './brokers/registry';
import { BrokerId } from './brokers/types';

export { calculateReconciliation };

/**
 * Orchestrates file processing (PDF extraction and format detection) and
 * delegates HTML/PDF parsing to the chosen or detected Broker strategy.
 */
// Pull a portfolio code (e.g. T059 / S713) out of a filename like
// "Taparia Holdings_T059_transaction_report.csv" — used when the file content
// itself carries no portfolio id (the CSV transaction report has none).
const uccFromFilename = (name: string): string => {
  const m = name.match(/(?:^|[_\-\s.])([A-Za-z]\d{3,})(?:[_\-\s.]|$)/);
  return m ? m[1].toUpperCase() : "";
};

export const processFile = async (
  file: File,
  password?: string,
  brokerId?: BrokerId
): Promise<ContractNoteResult | null> => {
  try {
    const lower = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
    const isCsv = file.type === 'text/csv' || lower.endsWith('.csv');

    let res: ContractNoteResult | null = null;

    if (isPdf) {
      const text = await extractTextFromPDF(file, password);
      const broker = (!brokerId || brokerId === 'auto') ? detectBroker(text, true) : getBroker(brokerId);
      res = await broker.parsePdfText(text);
      if (res) res.rawText = res.rawText || text;
    } else if (isCsv) {
      const text = await file.text();
      const broker = (!brokerId || brokerId === 'auto') ? detectBroker(text, false) : getBroker(brokerId);
      res = broker.parseCsv ? await broker.parseCsv(text) : null;
      if (res) res.rawText = res.rawText || text;
    } else {
      const html = await file.text();
      const broker = (!brokerId || brokerId === 'auto') ? detectBroker(html, false) : getBroker(brokerId);
      res = await broker.parseHtml(html);
      if (res && res.trades.length > 0) res.rawText = res.rawText || html;
      else res = null;
    }

    // NFO/BFO contracts are never imported, whichever broker produced the note. A note that
    // was NOTHING but contracts says so, rather than reaching the confirm popup empty.
    if (res && res.trades.length > 0) {
      const dropped = dropDerivativeTrades(res.trades);
      if (dropped.length) {
        if (res.trades.length === 0) {
          throw new Error("This contract note only has F&O transactions, which this app does not import.");
        }
        res.reconciliation = calculateReconciliation(res.summary, res.trades);
      }
    }

    // Fall back to the portfolio code in the filename when the content had none.
    if (res && !res.ucc) {
      const fileUcc = uccFromFilename(file.name);
      if (fileUcc) res.ucc = fileUcc;
    }
    return res;
  } catch (e: any) {
    if (e.message === "PDF_PASSWORD_REQUIRED" || (e.message && (e.message.startsWith("Invalid Contract Note") || e.message.includes("FnO") || e.message.includes("F&O")))) {
      throw e;
    }
    console.error("Error processing file:", e);
    return null;
  }
};

/**
 * What makes two parsed files the SAME contract note: broker, account, date, and every trade
 * with its quantity, price, turnover and charges, plus the note's own printed totals. Order
 * of trades does not matter.
 *
 * Used to refuse a note that appears TWICE IN ONE UPLOAD (the same file picked twice, or saved
 * twice as "note.html" and "note (1).html"). The import's duplicate check compares against rows
 * ALREADY on True Entry and deliberately keeps repeated rows within a batch - two identical
 * fills on one day are real - so a doubled file inside one batch had no guard at all and was
 * written twice. Content, not the file name, is the identity: a renamed copy is still a copy.
 * Two genuinely different notes agreeing on every one of these figures is not a real shape.
 */
export const noteSignature = (r: ContractNoteResult): string => {
  const f2 = (n: any) => (Number(n) || 0).toFixed(2);
  const trades = (r.trades || []).map(t => [
    t.tradeDate || "", t.transactionType || "", (t.isin || "").trim().toUpperCase(),
    (t.securityName || "").trim().toUpperCase(), t.quantity, (Number(t.avgPrice) || 0).toFixed(6),
    f2(t.turnover), f2(t.totalExpensesInclSTT),
  ].join("|")).sort();
  const s = r.summary || ({} as Summary);
  return [r.brokerName || "", (r.ucc || "").trim().toUpperCase(), r.tradeDate || "",
    f2(s.payinObligation), f2(s.stt), f2(s.netSettlement), ...trades].join("|~|");
};

/**
 * Keep the first of any notes that share a `noteSignature`; report the rest by name. A result
 * with no trades is never treated as a duplicate - there is nothing in it to double.
 */
export const dropRepeatedNotes = <T extends { name: string; res: ContractNoteResult }>(items: T[]): { kept: T[]; repeated: { name: string; sameAs: string }[] } => {
  const seen = new Map<string, string>();
  const kept: T[] = [];
  const repeated: { name: string; sameAs: string }[] = [];
  for (const it of items) {
    const sig = it.res.trades?.length ? noteSignature(it.res) : "";
    const first = sig ? seen.get(sig) : undefined;
    if (first !== undefined) { repeated.push({ name: it.name, sameAs: first }); continue; }
    if (sig) seen.set(sig, it.name);
    kept.push(it);
  }
  return { kept, repeated };
};

/**
 * Aggregates a multi-file collection score and trades trace into a consolidated result.
 */
export const mergeResults = (results: ContractNoteResult[]): ContractNoteResult => {
  const summary: Summary = { 
    payinObligation: 0, 
    stt: 0, 
    taxableValue: 0, 
    cgst: 0, 
    sgst: 0, 
    igst: 0, 
    gst: 0, 
    etc: 0, 
    sebiFees: 0, 
    clearingCharges: 0, 
    stampDuty: 0, 
    ipf: 0, 
    netSettlement: 0 
  };
  const trades: Trade[] = [];
  let id = 0;
  let mergedBrokerName = "";
  let mergedTradeDate = "";
  let mergedUcc = "";
  
  results.forEach(r => {
    summary.payinObligation += r.summary.payinObligation; 
    summary.stt += r.summary.stt; 
    summary.taxableValue += r.summary.taxableValue;
    summary.cgst += r.summary.cgst; 
    summary.sgst += r.summary.sgst; 
    summary.igst += r.summary.igst; 
    summary.gst += r.summary.gst; 
    summary.etc += r.summary.etc;
    summary.sebiFees += r.summary.sebiFees; 
    summary.clearingCharges += r.summary.clearingCharges; 
    summary.stampDuty += r.summary.stampDuty; 
    summary.ipf += r.summary.ipf;
    summary.netSettlement += r.summary.netSettlement;
    
    r.trades.forEach(t => trades.push({ ...t, id: `tx-merged-${id++}` }));
    if (r.brokerName) mergedBrokerName = r.brokerName;
    if (r.tradeDate) mergedTradeDate = r.tradeDate;
    if (r.ucc) mergedUcc = r.ucc;
  });
  
  const mergedRawText = results.map(r => r.rawText).filter(Boolean).join("\n\n=== NEXT FILE ===\n\n");
  
  trades.sort((a, b) => a.tradeDate.localeCompare(b.tradeDate));

  // Carry the AUDIT through. It used to be dropped here, and because `setData(merged)`
  // is the only path that puts a parse into state, `data.reconciliation` was
  // permanently undefined - the audit banner, the failure trail, the STT-mismatch badge
  // and the "Import Anyway" gate were all dead code. Worse, the summary cards on that
  // screen are recomputed FROM THE TRADES, so they stay self-consistent and look
  // perfect on a misparse. One file passes its own verdict straight through; several
  // fold to "every file must pass", since a single bad note in a batch must not
  // disappear into a total that still adds up.
  const recs = results.map((r) => r.reconciliation).filter(Boolean) as ReconciliationStatus[];
  let reconciliation: ReconciliationStatus | undefined;
  if (recs.length === 1) {
    reconciliation = recs[0];
  } else if (recs.length > 1) {
    const bad = recs.filter((r) => !r.isValid);
    const first = bad[0] || recs[0];
    // EVERY numeric field is summed and every flag is OR-ed across the batch (22-Sep-2026).
    // `...first` used to carry the obligation figures from ONE file while Sells, Buys and
    // Charges were summed across all of them, so the card showed two scopes side by side
    // under labels asserting a relationship between them: a row captioned
    // "(Sells - Buys)" sat directly beneath a Sells and a Buys it was not the difference of.
    // Reported on a 16-file batch reading Rs 78,45,000.00 against a real Sells - Buys of
    // Rs 1,13,491.64.
    //
    // OR-ing the flags matters just as much: taking them from `first` hid a fractional
    // quantity in file 7 behind an STT mismatch in file 1, and the flags are what drive the
    // message the owner actually reads.
    reconciliation = {
      ...first,
      isValid: bad.length === 0,
      totalBuys: recs.reduce((a, r) => a + r.totalBuys, 0),
      totalSells: recs.reduce((a, r) => a + r.totalSells, 0),
      totalCharges: recs.reduce((a, r) => a + r.totalCharges, 0),
      calculatedObligation: recs.reduce((a, r) => a + r.calculatedObligation, 0),
      extractedObligation: recs.reduce((a, r) => a + r.extractedObligation, 0),
      isSuspiciousStt: recs.some((r) => r.isSuspiciousStt),
      isSttMismatch: recs.some((r) => r.isSttMismatch),
      isFractionalQuantity: recs.some((r) => r.isFractionalQuantity),
      isObligationMismatch: recs.some((r) => r.isObligationMismatch),
      statusText: bad.length === 0 ? 'PASSED' : first.statusText,
      notes: bad.length === 0
        ? `${recs.length} file(s) each passed their own audit.`
        : `${bad.length} of ${recs.length} file(s) failed their own audit.`,
    };
  }

  const noteCount = results.reduce((a, r) => a + (r.noteCount || 1), 0);
  const ranges = results.map((r) => r.dateRange).filter(Boolean) as { from: string; to: string }[];
  const iso = (d: string) => d.split('/').reverse().join('-');
  const allDates = ranges.flatMap((r) => [r.from, r.to])
    .concat(results.map((r) => r.tradeDate || '').filter(Boolean))
    .filter(Boolean)
    .sort((a, b) => iso(a).localeCompare(iso(b)));

  return {
    summary, trades, brokerName: mergedBrokerName, tradeDate: mergedTradeDate,
    ucc: mergedUcc, rawText: mergedRawText, reconciliation,
    noteCount,
    dateRange: allDates.length > 1 && allDates[0] !== allDates[allDates.length - 1]
      ? { from: allDates[0], to: allDates[allDates.length - 1] }
      : undefined,
  };
};
