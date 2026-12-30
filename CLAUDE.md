# CLAUDE.md

Indian stock-market **contract-note analyser and portfolio backoffice**. Parses broker contract
notes (PDF/HTML), rebuilds FIFO holdings, computes capital gains, and writes everything to
Google Sheets. React 19 + TypeScript + Vite SPA; Sheets is the database.

## Verify

```bash
npx tsc --noEmit      # also `npm run lint` — same thing
npx vite build
```

**A green build proves very little here.** `tsconfig` has **no `strict`**, no `noUnusedLocals`,
no `strictFunctionTypes`. Temporal-dead-zone faults, unused values and parameter-variance
mismatches all pass both commands. A `useMemo` calling a `const` declared below it typechecks,
builds, and then blanks the page at runtime. Read hook bodies for evaluation order by hand.

There is no CSS test of any kind, and no browser in the loop — anything visual needs `/run`.

## Test suites

35 `tmp-*` files at the repo root are the de-facto test suite (excluding the `-run.mjs` wrappers). No npm script runs them.

| Command | Covers |
|---|---|
| `node tmp-pe-run.mjs` | Private Equities tab reader, incl. the PAN / Face Value / Type Of Company columns and the two header collisions they create (49 assertions) |
| `node tmp-pe-fold-run.mjs` | PE fold-in to the scrip master, stubbed Sheets API — plus the **request count** of a master load, the tab-list-is-not-an-authority rule, the batch-failure fallback, the `PVT.LTD.` name shape, the listed-as-PE/resolves-as-PE invariant, the **ticker-collision record** that stops a dropped class being silent, and SOURCE checks that Add Trade refreshes the page's master on save, FORCES a fresh one on open, names the collision instead of telling the owner to add the company again, and that the unlisted dropdown neither truncates its list nor truncates it silently, and the LISTED/UNLISTED TWIN rules — including that the twin gets its OWN `key`, which is what stops two companies sharing one holding bucket, the `ipo(...)` block built from the owner's REAL Kusumgar / ESDS rows, which pins that a LISTING DATE supersedes the twin, and the `unread:` block — a data-carrying column the reader maps to NOTHING, on both the batched and the per-tab path (179) |
| `node tmp-pe-write-run.mjs` | Non-listed tab WRITES — registering a company on any class tab, and the CMP write-back with its overwrite guard (85). Round-trips the header the writer CREATES back through the reader, so the two can never disagree |
| `node tmp-trx-run.mjs` | Capital Gains register: per-class tabs, transaction statements, demerger restatement, asset-class refusal, the "STT Removed" flag, and that the sheet-WRITING engines force a fresh master read while the read-only hot paths do not, fixture H's REAL no-ISIN ledger header, and fixture J's merger/demerger holding-period carry-over plus `carryLots` head-on, and fixture K's bonus re-derivation with `parseRatio`/`freeSharesFor`, and fixtures L/L2/L3 — the **three-way holding split**, an empty class still writing its tab, the legacy holding tab being RENAMED rather than orphaned, and PAN / Face Value / Type Of Company reaching the PE statement from the scrip master, and fixture M — the ITR schedule end to end: which blocks reach it, an exited company, a same-day round trip, the canonical-name rule and the RAW write, and the SINGLE-PERIOD listed tabs — driven off fixture A, where ALPHA is long-term and BETA short-term so the split is DISJOINT by construction, asserting that each tab carries exactly one of them, that each has ONE P/L column (which is what makes `plCol` throw on a mis-routed sale), that neither prints a CLOSING section while the main tab keeps its own, that each P/L total ties to the figure already filed, that **a period tab shows only the purchases ITS OWN sales consumed, pro-rated** — BETA bought 500 and sold 200 short, so the short-term tab reads 200 where the main tab reads 500 — that an OPENING lot never becomes a purchase row however it was sold, that no in-FY purchase can ever fund a long-term sale in the same FY, that the three expense totals (26.11 / 18.65 / 55.95) are mutually distinct so no wrong answer can coincide with a right one, that the shortfall from the main tab is exactly the UNSOLD shares’ charges (11.19 = 18.65 x 300/500) — a figure the tab itself no longer states, since the narration came off on 03-Nov-2026 and is now asserted ABSENT by exact phrase AND by the geometry (the row under SCRIPT NAME must be a block row, not prose) — and that an empty period is still written with a sentence saying so. **Fixtures P / P2 / P3** carry the matched-purchase mechanism: P1 a split over a fully-sold purchase (shown at the quantity BOUGHT, not the post-split lot size), P2 an in-FY purchase the period’s sales never touched so `restateCols` must follow THIS tab and file the split in the OPENING family — the only shape that catches gating on `L.id` instead of rewriting the clone — and P3 two same-day buys, the only thing that catches the `want` drawdown going missing. **The two ACQUISITION tabs** are driven off the same fixture A, whose two scrips are disjoint in exactly the way that matters: BETA's short-term sale was funded by an IN-YEAR buy so its acquisition tab must match its period tab, while ALPHA's long-term sale came entirely out of OPENING stock so its period tab shows no purchase at all and its acquisition tab must show one — zero against a real quantity, which is the whole fold-in with the right and wrong answers on opposite sides of nothing. It also asserts the geometry (four columns narrower, no OPENING STOCK heading, PURCHASE immediately after SCRIPT NAME), that a B/F row's charge cells are blank ON THE ROW rather than merely absent from the total, that the expense total is unmoved by the extra rows, and that SALES less ACQUISITIONS is the P/L already filed. **Fixtures Q and R** were each built for a probe that came back silent: Q a pre-FY charged buy plus a 2:1 split plus two sales eating one date — which is also what caught `matchedPurchases` capping post-split quantity against a pre-split purchase and double-counting a lot — and R two same-day buys at DIFFERENT prices, the only shape with two distinct lots at one date, where the `room` drawdown moves only the per-row charge and nothing else. Two SOURCE assertions carry what no written tab can show: that the period tabs stay OUT of the charge-conservation sum (counting them doubles every listed sale charge and NO register writes at all) and that the partition check counts the PERIOD tabs rather than restating the main tab's own row count — a guard comparing a number to itself passes forever. The removed **Dmat** column is pinned as the WHOLE charge block in order rather than as "Dmat is absent", because the geometry is derived from `CHARGE_HDR` and a re-insertion anywhere shifts every charge one column right on a filed page; its fixture gives fixture A a DP charge on each of its three in-year trades so the reported `dmatNotShown` (21.75) is disjoint from both 0 and from a register that refuses to write at all (536; 537 with `TRX_BASELINE` set). `STT_DEBUG=1` dumps the cell-by-cell diff fixture G asserts on |
| `node tmp-holding-lastpx-run.mjs` | Valuing an unlisted holding at its last traded price — capture + resolver precedence, plus the listed/unlisted TWIN crossover in BOTH price maps and in both directions, and the first coverage `makeExceptionResolver` has ever had (37) |
| `node tmp-nuvama-run.mjs` | Nuvama parser (159) |
| `node tmp-yahoo-symbols.mjs` | Price-script symbol resolution — runs the REAL `YahooPriceUpdate.gs` functions in a `vm` sandbox with Apps Script stubbed: ISIN / name / alias / **ticker** matching, the truncated-prefix rule and its ambiguity refusal, canonical-beats-alias in either row order, the override table, NSE-primary-BSE-fallback, and that the `?sym=` probe reports the rule that actually fired (34). Several cases run with `SYMBOL_OVERRIDES` **emptied**, so they prove the general path rather than a hand-listed entry |
| `node tmp-holdings-sort.mjs` | Sort order: the holdings grid (default biggest-first, click direction, tiebreaks) **and** the Portfolios page cards, incl. a guard that `PORTFOLIOS` is never sorted in place (19). Reads the comparators OUT of `Holdings.tsx`, so it fails if the source drifts — and needs no `ROOT` edit |
| `node tmp-transfer-run.mjs` | Cross-portfolio transfer: FIFO, cost carryover, no gain realised (83) |
| `node tmp-opening-import-run.mjs` | Per-stock opening-trades import: header detection (incl. the template's own Instructions tab NOT matching, and a bare `Amount` never adopted as turnover), Excel date serials, the foreign-security rejection, the duplicate guard (ONE existing row masks ONE incoming row, not all of them), the FIFO-order warning, the **additive merge**, and the **corp-action credit** — plus fixture H, which BUILDS the shipped .xlsx template and reads it straight back through the shipped reader, and fixture J, the owner's real NSE shape, whose right and wrong answers are DISJOINT (96,000 shares versus 0) and whose same-day variant separates the two COST bases (107) |
| `node tmp-axis-run.mjs` | Axis Securities parser (68) |
| `node tmp-si-nfo-run.mjs` | **NFO/BFO exclusion** — the first Share India suite (77). `isDerivativeContract` lives in `brokers/utils.ts` and `processFile` applies it to EVERY broker's result as a net; a FUTURE is just `<UNDERLYING><DDMMMYYYY>` (`ULTRACEMCO25AUG2026` — no strike, no `FUT`), which the first version missed. Also pins that `processFile` re-throws the `F&O` message, which its `catch` used to swallow. A contract is matched on any WORD of the name (an F&O summary prints `BF APLAPOLLO25AUG2026` / `CF ...`), and **`extractIsin` / `stripIsin` accept only a code whose ISO 6166 check digit validates** — the shape alone took `INANCE25AUG2` out of `BAJFINANCE25AUG2026` as its ISIN and cut the name to `BAJF 026`. Checked against every ISIN in `scripSeed.json`. Real CS1106 mixed CM+FO notes, read from gitignored `samples/*.extracted.txt` (pdftotext) and `samples/*.pdfjs.extracted.txt` (`tmp-extract.mjs`), so it FAILS on a fresh clone until they are regenerated: no contract row imported, the F&O STT taken off Annexure II's `Total STT`, reconciliation passing, and an all-F&O note refused as F&O. Fifteen of sixteen probes fire; the exact-match gate on the STT subtraction is silent |
| `node tmp-recon-run.mjs` | The SHARED reconciler, driven directly — the first FAILING-case coverage it has ever had (40). Every check it still carries was disablable with the whole suite green, because all existing coverage was positive and the one assertion that looked like a negative case was a tautology on an `else` branch. Also source-checks that the removed net-settlement arithmetic stays removed, and that the multi-file merge sums every figure and OR-s every flag |
| `node tmp-import-dedup-run.mjs` | **The import's duplicate check, and the two ways one note was written twice** (43). It read True Entry as DISPLAYED text, so on a sheet whose locale prints dates US-style (T059) 9-Oct-2026 came back as `10/9/2026`, `toIsoDate` read it day-first as 10-Sep, and NO existing row could ever match - every re-upload wrote every trade again. `isoDateColumns` / `sheetDateToIso` (`dates.ts`) turn a grid read with `UNFORMATTED_VALUE` + `SERIAL_NUMBER` into ISO dates and leave numbers as numbers; the duplicate check, the trade book and Reports' `readTab` now read that way (source-asserted). `dropRepeatedNotes` (`parsers.ts`) drops a note that appears TWICE IN ONE UPLOAD - identity is parsed content, not file name - because the sheet check deliberately keeps repeats within a batch. Section A pins the failure as string facts. ROOT is derived from the runner's location, no edit needed. All ten probes fire |
| `node tmp-zerodha-brok-run.mjs` | **Zerodha brokerage and GST belong to the trade the note charged** (61). The parser split the note's total brokerage by TURNOVER, so on NJW724's 16-Apr-2026 note MACPOWER carried Rs 11.47 it was never charged while LIQUIDCASE's Rs 20.00 + Rs 3.41 were spread thin; IGST was turnover-split too, though it is 18% of each trade's OWN brokerage + ETC + SEBI. Annexure A's `Brokerage (Rs)` column is the trade's brokerage in RUPEES on this format - it was read as per-share, into a field nothing used. `brokerageWeights` decides the reading from the note's OWN printed total (amount / per-unit / neither -> turnover split kept, as on a note printing 0.01 over all-zero cells) and `allocateByWeights` shares the total out with the residual on the heaviest weight; GST then follows each trade's own base. Totals, ETC, SEBI, stamp duty and turnover do not move; no capital gain moves. Fixtures are the owner's REAL notes via `tmp-extract.mjs` in gitignored `samples/zerodha_NJW724_*.extracted.txt`, so it fails on a fresh clone; section E derives a two-fill case from the real text, the only way to reach the same-price merge. All eight probes fire. **Section F is the summary reader** (fixed 02-Dec-2026, open since 20-Aug-2026): `extractSummaryFromText` matched `\d{1,3}(?:,\d{3,})*`, which needs a comma to continue past three digits, and Zerodha prints none - so `(4278.30)` read as 427 and `59327.40` as 27.4, and EVERY Zerodha note failed its pay-in check and imported behind the mismatch warning; an STT of 1,000+ read as its first three digits. Now any digit run, comma-grouped Western OR Indian. F5-F7 derive the 1,000+ and grouped shapes from the real text; both probes fire (the old pattern: 8 failures; Western-only groups: F6) |
| `npx tsx tmp-session-clock.ts` | Session clock: the urgency ramp (monotonic, clamped, boundaries), the countdown text, the gradient stops, and that the countdown uses the same 60s safety margin `hasValidGoogleToken` does (36) |
| `npx tsx tmp-shortcuts.ts` | Keyboard shortcuts: registry invariants, the typing/modifier guards driven through the real handler, and source checks that the App `run` switch and the `?` overlay match the registry, plus that `q` calls `goBack()` and never `history.back()` (44) |
| `npx tsx tmp-rownav.ts` | Row/list navigation: the key mapping and its clamping, the keys it must NOT claim (**Tab above all** — claiming it would trap the user in the table), and per-consumer wiring checks incl. the one-hook-one-`containerRef` invariant (51) |
| `npx tsx tmp-itr.ts` | The ITR **unlisted equity shares** schedule builder — layout, the row rule, blank-vs-zero in all four places, the per-row footing identity, acquisition grouping, the TOTAL row's column set, and the diagnostics. Most fixtures are REAL companies and REAL figures out of the owner's own filed FY2024-25 return, so it checks against a filed page rather than against its own idea of the answer (117) |
| `npx tsx tmp-formula-view.ts` | The **formula twin** of each capital-gains tab, driving the pure builder directly - which cells become formulas and which must not, the paint mirrored from the filed tab with every ROW index shifted by the banner and no COLUMN index shifted, and that collect mode returns after the charge-conservation guard but before the first filed write. `ACQUISITION COST` is checked hard, because P/L reads `=SALE AMT - ACQUISITION COST` and a wrong cost moves a tax figure: every candidate acquisition rate is TRIED and only one reproducing the engine’s own `turnover - pnl` may be written, so the fixture is built with a sale whose cost comes from the SECOND opening line - a one-candidate fixture would prove nothing. Blank and textual rate cells are refused (they multiply to 0, stating a NIL cost) while a genuine ZERO-cost line still derives. A sale spanning SEVERAL lots is driven from the owner's real Anawil block, where the right and wrong answers are lakhs apart, and the SUM path is checked for footing to the sale quantity, mapping each lot to the row carrying ITS date, merging same-line terms, normalising float noise out of the quantities, and refusing a rate that is not the lot's own **even when the total agrees** — that last case is the only one where the tolerance is load-bearing, and without it a probe removing the tolerance came back SILENT. The emitter’s half - the per-block reset and the SNAPSHOT of the candidate list, that a SPLIT or corporate-action RESTATEMENT is a candidate while the CONTRA line is not, and that the FIFO match is captured PER BUCKET at `purPrice` - is asserted over comment-stripped SOURCE. Each fallback is BUCKETED (multi-lot / rounding / no rate) so the count is never an undifferentiated number. The EXPENSE pass is driven directly as a write LIST, which is the only way to assert the thing that matters most about it - that **no write targets the breakdown row**, because pointing it at the GRAND TOTAL row turns the cross-foot into a tautology that reads "ties" forever. Its fixture's charge columns are deliberately NON-CONTIGUOUS (the real layout leaves `exchClg` unwritten between SEBI and IPF) and a second case drives a REORDERED `chargeColsUsed`, because STT sits at index 1 in production so a positional read would test green everywhere while being one reorder from subtracting brokerage. The STATUTORY RATE path is driven both through the grid and as a write LIST, over a fixture whose charges really do obey the identities and whose sale deliberately carries the BSE exchange rate so a LATER candidate must be reached. Five of its probes came back SILENT first — side, segment, the GST base order, the plain-decimal rate and the no-turnover guard were all untested, because the ordinary fixture never reached them; each now has a case built on a COINCIDENCE (an intraday BUY whose STT equals the intraday sell rate, a delivery SELL whose STT equals it too) where the right and wrong answers are disjoint, and a GST figure only the WITHDRAWN two-halves shape could produce must NOT derive. WHY a charge kept its value is bucketed too (allocated / no rate / no turnover), because the two have opposite answers: a paise off a known rate is a figure the parser ALLOCATED from the note total and nothing can be done, while a charge near no rate is a gap in `CHARGE_RATES`. Both arms of that threshold have a case where the right and wrong answers are disjoint - 4 paise on a ₹1 SEBI fee is 4% (the relative arm alone calls it a missing rate) and ₹1 on a ₹30.70 exchange charge is 3.3% (the floor alone calls it drift, which is how a wrong RATE hides). One assertion pins `rows.length === values.length + BANNER_ROWS`, which is the only thing tying the banner the grid PUSHES to the constant the paint SHIFTS BY (209). All 70 probes fire, across four sweeps |
| `npx tsx tmp-date-input.ts` | **Native input affordances that alter a figure behind the author's back** — nothing else in the repo can see any of it. Controlled `<input type="date">`: the lifecycle of `dateInputValue` (above all, that a HALF-TYPED date renders empty), the SIX-DIGIT-YEAR guard, and a source sweep over comment-stripped source asserting that no date input falls back to a non-empty `value`, that every one of them carries a `max` and an `isDateInputSane` guard, and that a zero price or amount is saveable but warned about. Section F covers `<input type="number">`: that BOTH halves of the spinner removal are in `index.css` (webkit pseudo-element and Firefox `appearance`), that the rule is UNLAYERED, that no component re-declares it as an arbitrary variant, and the whole wheel guard — passive, blur-not-preventDefault, focused-element-only, and zero `onBlur` on any number input (50) |
| `npx tsx tmp-price-asof.ts` | **Pricing a PAST position** — `priceAsOf` driven directly over a hand-built grid whose 31-March is deliberately a holiday: the session lookup, the bounded carry at exactly its boundary, a date before the grid (unpriced, never the grid's first close) and one after it (clamps, correctly), and `null`-never-0. Plus a source sweep over comment-stripped source for the wiring `tsc` cannot see — that the report prices at its OWN date and never `Date.now()`, that unlisted is tested with `classOfEntryAsOf` rather than a raw `assetClass` read, that no cell takes a zero fallback, that `computeHoldingsAsOf` still does NOT read the price grid, and that every reason a cell is blank is disclosed, that the SCREEN renders the same disclosure the file carries, that the gap-filling backfill MERGES rather than rebuilding, and that the display-only transfer marker reaches no engine (82). All 44 probes fire |
| `node tmp-gs-refcheck.mjs` | **Does every helper the `.gs` calls actually exist in it.** `node --check` validates SYNTAX only, so a patch that deletes a declaration while leaving its callers passes cleanly and throws `ReferenceError` on the live sheet — where the symptom is a probe returning nothing, a paste-deploy-run round trip away. Exactly what happened twice on 24-Sep-2026: a range replacement took `BSE_HEADERS_` out with the function above it, and a second took both editor-runnable wrappers. Scans TOP-LEVEL declarations only, which is the real Apps Script global scope |
| `npx tsx tmp-import-tab.ts` | Import Log rows + SPA back-navigation — reads the portfolio registry, so a label change breaks it |
| `npx tsx tmp-holdings-scope.ts` | **Holdings that belong to something else** — the wrong ACCOUNT, the wrong DATE, the wrong DEMAT, or a sheet the page never re-read (72). Source sweep over comment-stripped source: that `heldFor` is called with a date at every one of its five sites, that it refuses to fall back to today's figure, that the cross-account clear runs BEFORE the first guard returns, and that no consumer reads the ungated `sheetHoldings`. Also pins the `visibilitychange` master refresh and the predates-a-listing note. Caught two undated call sites the author had missed, on its first run |
| `npx tsx tmp-factsheet.ts` | Factsheet model + PDF (writes `verify-factsheet.pdf`) |
| `npx tsx tmp-verify.ts` | Report renderers — writes a real PDF + XLSX and reads them back |
| `node tmp-xverify.mjs` | Cross-broker PDF extraction comparison |

The `.mjs` runners bundle with esbuild and **stub browser-only imports** (`gapi-script`,
`pdfjs-dist`, `?url` worker assets) because they cannot be imported under plain node ESM.
Five of them hardcode `const ROOT = 'c:/Users/Priti/Desktop/remix_-contract-note-analyzer'`;
that path must be edited on any other machine.

## Hard rules

- **Contract notes never leave the machine.** They carry PAN, address, holdings and full trade
  history. No PDF-unlock SaaS, no upload to any external service. `*.extracted.txt` is
  gitignored for the same reason. PDF passwords stay command-line arguments — never written to
  a file or echoed into output.
- **Update the Obsidian vault after shipping any change** — `C:\Users\Priti\Desktop\Backoffice`,
  `Changes/` and `Problems/` must stay accurate. It is internal-only and never goes in this repo.
- **Do not commit unless asked.**
- Explain the diagnosis and approach before writing code.

## Danger zones

**Theme.** `src/index.css` repaints **literal** Tailwind class names in two unlayered blocks
(`.dark` and `html:not(.dark)`). Consequences that have each bitten more than once:
an arbitrary variant like `[&_th]:bg-slate-50` is never repainted; a hover variant needs its own
entry or a control vanishes on hover; an opacity-suffixed light background (`bg-*-50/NN` at ≥40%)
must be remapped in dark or it washes out ivory text; and a shade outside 50/100…900/950 (e.g.
`text-slate-655`) generates **no CSS at all**, so it silently inherits and no remap can reach it.
Keep authoring indigo/slate classes — indigo *is* the brass accent before remapping; never
"modernise" it away. Run the `theme-check` skill after any styling change.

**theme-check's reach, and what it still cannot see.** It scans `className=` attributes AND any
string/template literal whose tokens look like colour utilities — the second pass exists because
classes assembled in a `const` and passed as `className={shell}` were previously **invisible**,
and two unremapped classes shipped that way under a clean "0 findings". Comments are stripped
first (a backticked class name in prose used to be reported as real markup, which is worse than
silence — it manufactures confidence).

**Prove it sees your file before trusting a 0.** Inject a known-unremapped class (`bg-amber-50/80`
has no dark entry) into the exact expression you care about and confirm the checker names that
line. Twice this session a "0" meant "not scanned".

Remaining gap: there is **no category for an unremapped border colour**. `border-amber-300` has
no dark entry and the checker says nothing — borders were the source of an earlier regression
where fills got dark and hairlines became the loudest thing on screen.

**The register's output tabs.** `generateTrxRegister` writes **one capital-gains tab per asset
class** — `Capital Gains for FY..` is **LISTED ONLY**; PE and AIF each get
`<Label> Capital Gains for FY..`; every non-listed class with FY activity also gets
`<Label> Transactions for FY..`. Mutual Fund and Bond get a transaction statement but **no**
gains tab (no holding-period rule). A sale appears on exactly **one** tab — non-listed classes
MOVED off the main tab rather than being copied, because two tabs carrying one gain is a double
count nothing downstream can detect.

**THE LISTED BOOK ALSO GETS TWO SINGLE-PERIOD TABS, AND THEY ARE RESTATEMENTS** (25-Oct-2026,
asked as *"just for our listed securities we need to have 2 different tab — 1 tab will show only
capital gain for short term and other will show capital gain for long term only, excluding intra
day"*). `Short Term Capital Gains for FY..` and `Long Term Capital Gains for FY..`, built from
the same `listedActive` blocks as the main tab with the sales filtered by holding period.

**They are the ONE exception to "a sale appears on exactly one tab", and the whole design turns
on saying so out loud.** Every figure on them is already filed on `Capital Gains for FY..`. So:

- **They must stay OUT of `cgGrand`.** Every sale charge on them is already counted once on the
  main tab, so adding them DOUBLES every listed sale charge, the conservation guard sees drift,
  and **no register writes at all**. Exactly the transaction statements' rule, for exactly the
  same reason. (It used to TREBLE it, because a block's purchase rows appeared on both period
  tabs as well; purchases came off those tabs on 28-Oct-2026, see below.)
- **Out of that guard means unguarded, so they carry their own: the PARTITION CHECK.** THREE
  arms now. Every delivery sale row is short OR long, so the two tabs' sale-row counts must add
  to the main tab's; each period's P/L must equal the figure already filed for it; and — since
  purchases came off these tabs — **their charge totals must add to the main tab's SALE charges,
  to the paise, column by column.** It throws rather than writing. It is what catches a dropped
  block *and* an in-place `sales` filter that empties the second tab.
  **The charge check is TWO arms, and only one of them is an equality — that asymmetry is the
  whole of it.** SALES partition exactly, so the two tabs' sale charges must ADD UP to the main
  tab's, to the paise, per column. PURCHASES do not and must never be forced to: a purchase
  appears on a period tab only to the extent it was sold in that period, so the charges of shares
  still held on 31 March, and of opening stock which is never shown there at all, legitimately
  reach NEITHER tab. The purchase arm is therefore a **CEILING** — what the two tabs claim may
  not exceed what the main tab carries. That is the direction every bug in `matchedPurchases`
  runs (a lot attributed to both tabs, or drawn down twice), while an equality would fire on
  every real book and be switched off within a week.
  Both arms are in RUPEES and per column, and they catch what the row COUNT cannot — a count only
  notices a row that VANISHED, not one that landed on the wrong tab or was paid for twice.
- **A single P/L column each, and that is a safety mechanism rather than a cosmetic one.**
  `PL_OF` gains `SHORT: ["st"]` and `LONG: ["lt"]`, so `makeLayout` builds a tab one column
  narrower — and `plCol` then **THROWS** if the wrong bucket is ever routed there
  (`a LT row reached the SHORT tab, which has no LT column`) instead of writing the figure into
  a column that does not exist and losing it. Intraday is excluded twice over: different block
  set, and no INTRA column to land in.
- **CLOSING is deliberately absent.** A closing POSITION is not a holding-period fact: print the
  real one under a section showing one period's sales and `opening + purchases − sales` no longer
  foots, which on a filed page invites someone to "fix" it. This is THE BLOCK IS THE ATOM seen
  from a new angle — the rule that stops a mid-year listing splitting a block applies here too,
  and the answer is to drop the part that cannot be halved rather than to halve it. The tabs say
  so, and point at the FY-end holding tabs. **One mechanism**: the existing
  `L.id === "DELIVERY"` gate. Emptying `block.closing` on the clone as well was written and then
  removed — a second route to the same outcome is unreachable code that looks like a safeguard,
  which this repo has already paid for once.
- **THE TAB NO LONGER DISCLOSES ANY OF IT — the narration came off on 03-Nov-2026** (*"I have
  notice these narrations in all of our calculating sheet, please remove them from all the sheet
  where's there narration"*). These tabs carried four paragraphs between the column header and
  the first block, stating that the purchases shown are the ones these sales consumed at the
  quantity consumed; that opening stock is never shown as a purchase here; that **the two period
  tabs MAY be added**; and that they come to less than the main tab's expense total by the
  purchase charges of everything not sold in either period. All four are gone, and so is the
  retracted sentence (*"do not add the two expense totals together"*) that preceded them.
  - **The facts did not stop being true, they stopped being WRITTEN DOWN**, and that is the cost
    the owner accepted. The 11.19 shortfall against the main tab is now stated nowhere a reader
    can see; what still enforces it every run is the CEILING arm of the partition check, and
    what records the arithmetic is the suite. If this ever has to be explained again, it is
    explained here and not on the page.
  - **The EMPTY arm stays.** A tab with no sales in its period is still written with
    *"No short term listed transactions in FY.."* — a tab carrying nothing but column headers
    reads as a failed run rather than as an answer, which is the same rule the intraday and
    listed tabs splice a sentence in for. Probed: dropping it too fires.
  - **Asserted BOTH ways, which is the part worth keeping.** The removed sentences are pinned by
    exact phrase AND the geometry is pinned structurally — the row directly under SCRIPT NAME
    must be a block row, not a long string sitting alone in the NAME column. A phrase list alone
    passes the day someone rewords a note; the structure alone passes if a paragraph moves
    further down the page.
- **Note rows are PUSHED before the first block, never spliced in after the emission.** Every
  index the paint reads (`expStart`, `expEnd`) and every index `derive` records is captured as
  the rows go out, so a splice shifts the colour bands a row off the values they describe. (The
  pre-existing empty-tab notes *do* splice, which is why they are only ever added to a tab that
  has no blocks.) Asserted over comment-stripped source, because the grid looks identical either
  way.
- **Written EVERY run, even with no sales in that period** — same rule as the intraday tab, same
  failure if skipped: last year's figures standing under this year's heading.
- **NOT twinned by the formula view.** `collect.push` is explicit, and a period tab is already a
  restatement of a tab the view twins.

**THE SINGLE-PERIOD TABS SHOW ONLY THE PURCHASES THAT FUNDED THEIR OWN SALES** (28-Oct-2026,
arrived at in two steps on one day — the first step is kept because the second only makes sense
against it).

**Step 1 — the report.** Adding the two tabs' expense totals gave **Rs 34,24,216.37** against
**Rs 40,27,801.34** on the main tab: **Rs 6,03,584.97 SHORT**, with nothing on either page able
to explain the direction, let alone the amount.

**It was wrong in two opposite directions at once, and the tab disclosed only one of them.** A
scrip sold in BOTH periods had its in-FY purchase charges printed on BOTH tabs, counted twice; a
scrip with NO sale in a period had its whole block dropped by `.filter(b => b.sales.length > 0)`,
so a scrip bought and not sold that year reached NEITHER tab and its purchase charges vanished
from both. The sum could therefore land OVER or UNDER depending on which shape dominated — while
the note warned only about the duplication, i.e. told the reader to expect it too BIG.

Measured before anything was changed, with the two effects isolated: a never-sold purchase alone
came out **18.65 UNDER**; a scrip sold in both periods alone came out **18.65 OVER**; both
together came out **exactly 0.00**. A gap of zero there is not agreement — it is two errors
cancelling, and it is why a balanced example would never have shown this.

**Step 2 — what is emitted now** (*"i want only those purchase entries with expenses to be shown
(not opening shares) that were bought AND sold in the short term period only"*): the in-FY
purchases that FUNDED this period's sales, each PRO-RATED to the quantity those sales actually
consumed. `matchedPurchases` in `trxRegister.ts`.

- **The FIFO already recorded it.** Every sale carries `matched` — the lots it consumed — and
  they are captured PER BUCKET (`stLots` / `ltLots` partition on the same test that decides the
  row). Nothing is re-derived from the printed rows, which is the mistake the ACQUISITION COST
  column already documents at length.
- **PRO-RATING IS NOT A NEW CONVENTION HERE; IT IS THE ONE THESE TABS ALREADY USE.** A single
  sale spanning both periods is already printed as two rows with its quantity split and its
  charges scaled by `scaleCharges`. Doing the same on the buy side makes the two sides agree
  rather than introducing anything.
- **Keyed on `buyTs` ALONE, never on the rate.** After a SPLIT the surviving lots carry a
  rescaled `purPrice` while keeping their original acquisition date, so a rate match would
  silently drop every post-split purchase — exactly the blocks where a reader most needs to see
  what the shares cost.
- **`Math.min(avail, p.qty)` is the guard that matters.** A `carryLots` parcel keeps its PARENT's
  `buyTs`, which can coincide with an in-FY purchase date, so the matched quantity can exceed
  what that purchase really supplied. Capping means the worst case is showing a purchase in full
  that was only partly consumed — never more than was bought, never a fabricated share. Probed:
  without it fixture P over-draws a 100-share purchase with a 200-share post-split lot and the
  **CEILING arm throws, so no register writes at all.**
- **The matched quantity is DRAWN DOWN as each purchase takes its share.** Two buys on one date
  share one `buyTs` bucket; without the drawdown both claim the whole of it and the page shows
  400 shares bought to fund a 200-share sale. The ceiling cannot catch that (12.43 claimed
  against 37.30 filed is still under it), which is why **fixture P3** asserts the quantity
  instead — and the probe is caught by P3 **alone**, at 364 passed / 1 failed.
- **OPENING STOCK IS NEVER A PURCHASE HERE, and that falls out of the mechanism.** An opening
  lot's `buyTs` is pre-FY, so it matches no entry in `b.purchases` and contributes nothing. An
  opening lot CAN be sold short-term (bought in February, sold in June) and the owner's
  instruction is explicit that it still does not become a purchase row. Fixture A pins it:
  ALPHA's sale came out of opening stock and the long-term tab shows no purchase at all.
- **THE LONG-TERM TAB GETS NONE OF THIS, AND NO CODE SAYS SO.** The longest an in-FY purchase can
  be held inside one FY is 364 days, short of the 365-day listed threshold, so no in-FY purchase
  can ever fund a long-term sale in the same year. The same rule applied to both tabs therefore
  yields purchases on SHORT and nothing on LONG by arithmetic rather than by a special case. The
  suite pins it anyway, because a future `ltDays` change would make it reachable and nobody would
  think to look.
- **The footer is `Short Term Expenses` again** (it was `Short Term Sale Expenses` for the few
  hours the tab carried no purchases). The figure now genuinely IS the period's expenses — both
  legs of the trades it reports — so the plain label is the accurate one. The suite matches it as
  an EXACT CELL, never a substring of the row: the notes quote the label in prose, so `includes`
  would pass on a tab whose footer had gone.
- **THE PURCHASES ARE REWRITTEN ON THE CLONE, NEVER gated inside `emitTab` on `L.id` the way
  CLOSING is — the OPPOSITE resolution to the CLOSING rule above, for a stated reason.**
  `restateCols` reads `blk.purchases.length` to decide which column family a SPLIT or corp-action
  RESTATEMENT is printed in. Gate the emission alone and the block still answers *"I have
  purchases"* with the WHOLE year's list, so a split is filed under the PURCHASE column family on
  a tab whose sales were funded entirely out of opening stock and which shows no purchase row at
  all. Rewriting the array is the ONE point that does every job: the loop emits exactly the
  matched rows, only their scaled charges reach `grand`, `restateCols` follows the rows actually
  on THIS tab, and `buyRows` counts them. Both rules are "one mechanism"; they resolve opposite
  ways because *which* mechanism suffices differs.
- **Fixture P2 is the only shape that can see that**, and it is built for it: an in-FY purchase
  the period's sales never touched, a 2:1 split, and an opening lot that FIFO eats instead.
  Probed — the `L.id` gate files the SPLIT in the PURCHASE family on a tab with no purchase row:
  right charges, **wrong layout, and no arithmetic guard anywhere can see it.**
- **The OPENING columns stayed on these two tabs, and the four PURCHASE columns always had.**
  `LEFT_KEYS` was module-level and shared by every variant, so dropping a family on one tab meant
  a per-variant left block, new geometry, a new paint range and a new formula-view column map.
  That work was done on 28-Oct-2026 for the ACQUISITION tabs — see the section below — and these
  two tabs are deliberately unchanged by it: they keep both families, because the period tab is
  the CONTRACT NOTE's view and the acquisition tab is the LOT view.

All six probes fire: the clone taking the whole year's purchases, the `L.id` gate, dropping the
pro-rate, dropping the cap, dropping the drawdown, and feeding purchases into `saleCharges`.

**AND `matchedPurchases` ALLOCATES IN COST, NOT IN SHARES — a units bug these tabs shipped with**
(found 28-Oct-2026 by fixture Q, while building the acquisition tabs below). It capped with
`Math.min(matchedQty, pu.qty)`, and **those two are in different units whenever a split
intervened**: the matched lots are POST-split (the split branch rewrites `purPrice` and the lot
quantity together) while `b.purchases` records what the contract note said, PRE-split.

A 100-share buy that split 2:1 and was **half** sold afterwards matched 100 post-split shares
against a 100-share purchase, concluded the whole lot was consumed, and **claimed all of its
brokerage against half a position**. Silent on the page: the purchase row looked ordinary and
the charge block looked ordinary. Cost is invariant under a split, so it is the only currency
the two sides can be compared in, and `allocateMatched` now works in rupees throughout.

- **ONE allocator behind both views.** The period tabs render it in NOTE units
  (`qty = pu.qty x f`), the acquisition tabs in LOT units (`qty` = the shares FIFO actually
  consumed). The AMOUNT and the CHARGES are the identical figures on both, because both scale
  `pu` by the same `f` — which is what lets the guard between them be an equality.
- **`r6` on the note quantity**, because `f` is a ratio of two rupee figures:
  `300 x (20000/30000)` is `199.99999999999997`, and a filed tab would print 200 while the
  suite compared against something else.
- **`Math.min(cost, room)` is still the guard that matters**, now in rupees. A `carryLots`
  parcel keeps its PARENT's `buyTs`, so the matched cost at a date really can exceed what that
  purchase paid for; the excess falls through to stock brought forward, which is what it is.
- **It moves filed figures.** A period tab regenerated for an FY containing a split with a
  partial post-split sale will show different purchase charges from one generated before
  28-Oct-2026. The new figure is the right one. **No capital gain moves** — every gain here is
  charge-free turnover.

**AND THE LISTED BOOK ALSO GETS TWO ACQUISITION TABS — THE SAME SPLIT WITH ONE ACQUISITION
COLUMN FAMILY INSTEAD OF TWO** (28-Oct-2026, asked as *"make 2 new tabs of the same bifurcated
ST LT ... in both remove the opening stock columns and keep the purchase column ... the purchase
column should have all the acquisition purchase entry only"*).

`Short Term Capital Gains (Acquisitions) for FY..` and `Long Term Capital Gains (Acquisitions)
for FY..`. Every lot the period's sales consumed is a PURCHASE row: the in-year buys with their
expenses exactly as the period tabs show them, and the stock carried in from earlier years —
which on those tabs sits in a different column family, under a heading that answers a question
nobody reading the page is asking.

**They are a THIRD restatement of sales already filed**, so they stay OUT of `cgGrand` exactly as
the period tabs do: counting all three QUADRUPLES every listed charge, the conservation guard
sees drift, and NO REGISTER WRITES AT ALL. Six listed capital-gains tabs now; the badge names all
six, because a tooltip naming four reads as though two had failed.

- **The opening columns left `ColMap` ENTIRELY — not made optional, made ABSENT.** An optional
  `oDate` is the trap this file already documents for the P/L keys: with no `strictNullChecks`,
  `row[COL.oDate]` on a variant that has none compiles, evaluates to `row[undefined]`, and
  silently drops a figure out of a filed tax tab under a green build. A MISSING key is a type
  error regardless of strictness, so removing them turned every one of ~20 call sites into a
  compile error and `tsc` genuinely proved each had been re-pointed. They come back through
  **`L.openCols()`, which THROWS** — the identical mechanism, and reason, as `plCol`.
- **`LEFT_OF` / `HAS_OPENING` beside `PL_OF`.** The same precedent as `geom(withCompanyCols)` on
  the FY-end holding tabs: the column order and the HEADER row are built in one expression, so a
  column cannot exist with no heading over it or the reverse. Two structural detectors sit beside
  the existing ones — the opening family must be the four columns immediately before PURCHASE,
  and with none, PURCHASE must follow SCRIPT NAME.
- **THE NARRATION CAME OFF THESE TOO** (03-Nov-2026, same instruction). Four paragraphs, gone
  the same way and asserted absent the same way, with the empty-tab sentence kept. The one that
  carried a real fact was the B/F paragraph — that a carried-in lot's blank charge cells are
  deliberate rather than a failed import — and the `B/F` LABEL on the row is what states that
  now. Which is exactly why that label is pinned as an EXACT SCRIPT NAME cell: it went from
  being one of two places the fact appeared to being the only one.
- **A CARRIED-IN ROW IS LABELLED `B/F` AND CARRIES NO CHARGES**, and the second half is the
  load-bearing decision. That brokerage and STT were paid in a year that is already filed, they
  are not this year's expense, and s.48 would not allow them against this year's gain. The label
  is what stops the blank charge cells reading as missing data — a purchase row dated 2019 with
  an empty charge block otherwise looks like a failed import. Same idiom as `SPLIT` and `CLOSING`.
- **So the expense total is IDENTICAL to the period sibling's**, which is what lets the guard be
  an equality on both arms rather than the ceiling the period tabs get against the main tab.
  Sale rows, P/L, sale charges and purchase charges all tie, per column, to the paise. **The
  purchase arm is the one that fires if a B/F row ever arrives with charges on it** — and
  nothing on the tab could show that, because those cells are blank by design.
- **SALES AMOUNT less PURCHASE AMOUNT is the P/L already filed.** The property these tabs have
  and the period tabs cannot, because every lot that paid for these sales is on the page. Stated
  on the tab, and asserted.
- **A SPLIT or corp action is a SENTENCE here, not a figure.** The matched lots already carry the
  post-split `purPrice`, so a restatement row would be counted twice and the purchase quantity
  column would stop being the shares these sales disposed of. The owner's word was *"only"*. The
  clone sets `splits: []` and strips every corp-action line to its text; dropping the event
  outright would hide a split from a filed page, which is the worse failure.
- **`restateCols` is therefore UNREACHABLE on these tabs, and was deliberately NOT given a third
  arm.** A `|| !L.open` fallback was written and removed: with both sources empty it is
  unreachable code that LOOKS like a safeguard, which this repo has already paid for once with
  the discriminating name slot. If a later edit puts a restatement back, `openCols()` throws and
  no register is written — the right failure.
- **`opening: []` on the clone is what makes the absent family SAFE rather than merely unused.**
  With it, `openAgg` is empty on every block and `openCols()` is never reached. `closing` is left
  alone: the existing `L.id === "DELIVERY"` gate already excludes it, and a second route to one
  outcome is the unreachable-safeguard trap again.
- **NOT twinned by the formula view**, same as the period tabs. `derive.paint`'s four opening
  entries are now `number | null` and `trxFormulaGrid` branches on them — a null reaching the
  Sheets API is a range starting at column 0, i.e. the whole left edge formatted as a quantity.
- **The quantity invariant inside `matchedAcquisitions` is a RUNTIME NET, honestly labelled.**
  Probed in PAIRS — break the drawdown and remove it, drop the fold-in and remove it — and the
  fixtures still fail loudly either way, so the suite does not depend on it. It is kept because
  the shapes it covers are the ones no fixture has, and there it turns a wrong acquisition total
  on a filed page into a refusal to write. Tolerance is a ten-thousandth of a SHARE, not a
  paise-scale epsilon: a tighter bound buys nothing and risks refusing a correct register over
  float noise.

**Fixtures Q and R are what make any of this tested**, and each was built for a probe that came
back SILENT:

- **Q** — a pre-FY buy in True Entry (so the opening lot genuinely CARRIES charges; the
  `Opening Holdings` seed sets `ZERO_CHARGES`, which made every earlier fixture satisfy the
  no-charges guard trivially), a 2:1 split, and TWO sales eating one date. It is also what found
  the cost-versus-shares bug above: the acquisition tab printed the in-year lot as a purchase of
  Rs 20,000 **and** a B/F remainder of Rs 10,000, double-counting one lot on a filed page, and
  `SALES less ACQUISITIONS` came to Rs 23,000 against a P/L of Rs 33,000.
- **R** — two same-day buys at DIFFERENT prices, which is the only shape with two distinct lots
  at one date. Fixture P3's two buys are at the same price and merge into one matched lot, so
  only the `h.qty` drawdown was in play; `room` was untested. Without it the first purchase
  absorbs the second lot too, reports `f = 2.0`, and claims DOUBLE its own brokerage while the
  second claims half — total cost and total shares both still tie, so **only the per-row charge
  shows it**, and what catches it is the period tabs' CEILING arm refusing to write.

Ten probes fire: the cost-not-shares allocation, the carried-in fold-in, B/F charges, both
drawdowns, `opening: []`, `cgGrand`, the per-variant left block, the split stripping, and the
width geometry. The quantity invariant is silent alone, which is reported above rather than
papered over.

**THERE IS NO `Dmat` COLUMN ON ANY TAB, AND THE REMOVAL REPORTS ITSELF** (26-Oct-2026, asked as
*"from all capital gain sheet remove dmat charges column i dont think anyone provides us with
that info"*). Gone from every capital-gains tab, both single-period tabs and the transaction
statements. The charge block is now EIGHT columns.

**The premise was nearly right, and the exception is the whole design of the change.**
**INTEGRATED does provide one** — `integrated.ts` reads a demat / DP charge off the obligation
detail and allocates it per trade, and the import adds a `Demat Charges` column to True Entry for
those notes. Every other broker omits it, so on the rest of the book the column was a headed
blank on a filed document.

- **`Charges.dmat` is still READ from the ledger.** Nothing is thrown away, and the ledger keeps
  its column — Integrated imports still write it, Edit Trade still edits it, Reports still shows
  it. Only the register's tabs stopped displaying it.
- **Removing the column FORCED `dmat` out of the charge-conservation guard**, and that is the
  real cost. A charge expected on the tabs but emitted nowhere makes the guard see drift and
  **no register writes at all** — the rule already stated above, hit from the other direction.
  So every other charge still reconciles to what True Entry actually charged and this one now
  does not.
- **Which is why `TrxRegisterResult.dmatNotShown` exists.** The rupees the tabs no longer display,
  summed from exactly the trades whose charges reach a gains tab, on the register badge. `0` —
  the expected answer on a book with no Integrated notes — is the measurement that JUSTIFIES the
  removal; anything else is a number to look at, and the column comes back in one line. A figure
  that is neither shown nor checked is how a real expense disappears without trace, and this is
  the same discipline as `sttSuppressed` and the Combined tab's shortfall note.
- **The geometry renumbered itself.** `makeLayout(id)` derives every index from `LEFT_KEYS`,
  `CHARGE_KEYS` and `PL_OF[id]`, so one entry out of `CHARGE_KEYS` and one out of `CHARGE_HDR`
  moved every charge column left across all four variants. The existing structural detectors
  (`headers.length !== WIDTH`, `COL.ipf !== WIDTH - 1`) stand guard if the two arrays ever drift
  apart — probed, and the suite ABORTS AT MODULE LOAD rather than misfiling a charge.
- **The transaction statements lost it too, by design.** `TXN_HDR` reuses `CHARGE_HDR` verbatim
  with a module-load alignment check, *"so a statement sitting beside a gains tab has the same
  charge block in the same order"*. It costs nothing in practice: those statements are written
  for the NON-LISTED classes and Integrated's DP charges are listed-equity charges that only ever
  appeared on the gains tabs. `TX.net` moved 16 → 15, `TXN_WIDTH` 17 → 16.

**Two probes came back SILENT and BOTH were faults in the probe design, not untested code** —
the second is a trap worth remembering. (1) The harness only looked for `FAIL` lines, so a probe
that made the suite ABORT read as silence and a structural detector doing its job looked
untested; it now treats a missing `N passed, 0 failed` summary as a fire. (2) `expect.dmat` and
the guard's `keys` list were probed SEPARATELY, and either alone is a genuine no-op — an
`expect.dmat` that `keys` never compares, or a `"dmat"` in `keys` comparing 0 against 0. **Only
the PAIR is the bug**, and probed together it fires exactly as predicted: the register refuses to
write. Fixture A with a DP charge on each of its three in-year trades, right and wrong answers
disjoint at **21.75 against 0**.

**A FINANCIAL YEAR'S REPORTS CAN BE WRITTEN TO A DIFFERENT WORKBOOK FROM THE LEDGER**
(29-Oct-2026, asked as *"I want all our fy26-27 data cg and everything to be in our other google
sheet ... This is for Integrated - Saket Agarwal - S713"*).

`REPORT_DESTINATIONS` in `portfolios.ts` is the single registry, and adding an account or a year
is ONE entry. It holds **twelve, all FY26-27** — S713 (29-Oct-2026), then every other account
on 03-Nov-2026, one workbook link supplied per account. Every ledger stays where it is.

**SO THE REDIRECT IS NOW THE NORM FOR FY26-27 RATHER THAN AN EXCEPTION**, and two things follow
that are easy to miss:

- **The suite's "a different account is not redirected" control has run out.** It was T059, then
  OADR97; with all twelve redirected, no real account can play that part for this year. Deleting
  the assertion silently is how a suite stops testing a scope without anyone noticing, so the
  exhaustiveness is ASSERTED instead — and the label carries the count (`12/12`), so a failure
  reads `(11/12)` and names which one is missing on the line below it. The ACCOUNT scope is now
  carried by the unknown-id case; the YEAR scope by the per-account loop, which checks FY25-26
  on all twelve.
- **A portfolio ADDED later with no entry of its own** would quietly write its FY26-27 reports
  into its own ledger while every one of its siblings went elsewhere. That same assertion is
  what catches it, and its message says to decide rather than to copy a number.

**THE MECHANISM IS NOT BROKER-AWARE, and the first five entries being Integrated is a
coincidence of who asked, not a rule.** `reportDestinationFor` keys on the portfolio id and the
FY start year, and both call sites pass `pid` through unexamined — so the Axis, Nuvama and
Zerodha rows needed no code at all. Worth stating because five Integrated entries in a row read
as a pattern.

**EVERY HOLDER WITH MORE THAN ONE ACCOUNT NOW HAS MORE THAN ONE REDIRECT** — Saket Agarwal
THREE (S713 Integrated, OADR97 Share India, 6150725 Axis), Gunjan Agarwal and Aditya Agarwal two
each. On the table that reads as a repeated NAME with nothing beside it saying the workbooks must
differ, which is the easiest wrong paste to make here and the hardest to see.

So the suite checks it **per HOLDER as well as per workbook**. The general distinctness check
below would catch a shared book too; the per-holder one is kept beside it for two reasons. It
names the PERSON in the failure, which is what a reader scanning the table has in front of them.
And it is what catches a registry keyed on the **holder** rather than the account — where every
one of a person's accounts resolves to one book and the per-id loop alone would not say why.
Probed by re-keying `reportDestinationFor` on the label: **seven** assertions fail, three of them
naming a person. It carries its own `pairs >= 3` self-check, because a grouping that stops
grouping anything would otherwise pass forever.

**NO TWO ENTRIES MAY SHARE A WORKBOOK**, and that invariant was added when the table reached five
rather than when it held one — at twelve, across five brokers and with three holders owning more
than one account each, it is the likeliest thing here to go wrong. The tab names carry the FY but not the account, so two accounts
pointing at one book do not collide loudly: the second run OVERWRITES the first's
`Capital Gains for FY26-27` in place, both runs report success, and one client's filed figures
are simply gone. Asserted over the table, probed, and it fires — as does a pair of destinations
SWAPPED between two accounts, which resolves and writes and looks entirely ordinary. Each
account's destination is therefore pinned to its own id individually, not merely checked for
being non-empty.

**ONE IDENTIFIER USED TO DO BOTH JOBS.** `generateTrxRegister(spreadsheetId, ...)` read True
Entry, Opening Holdings and Corporate Actions from it AND wrote every output tab back to it.
It is now `sourceSpreadsheetId` plus an optional `destSpreadsheetId`, resolved inside to `srcId`
(three reads) and `dstId` (twenty-one writes).

- **The parameter was RENAMED rather than added beside**, which is the whole safety argument.
  Splitting one identifier is a change where a single missed site is silent in the worst way: a
  filed tax tab written to the account's own sheet while the rest of the run went elsewhere, or
  a LEDGER read from the report workbook - which holds no True Entry and would report the whole
  year as empty while looking like a finished run. Renaming turns every existing use into a
  COMPILE ERROR, so `tsc` proves each of the 24 was re-pointed deliberately. Same technique as
  the OPENING family leaving `ColMap`, and it is now used twice.
- **ONLY WRITES FOLLOW THE DESTINATION. Nothing can redirect a read**, and that is not a
  convention but a property of the registry: it is consulted by the CALLER, which passes it as
  the destination argument alone.
- **The registry is keyed on portfolio AND FY start year.** A redirect scoped to the account
  would regenerate an ALREADY-FILED year into the new workbook on the next click, leaving the
  filed version standing in the original sheet as an orphan under a heading that still looks
  current. A redirect scoped to the year alone would file one client's gains in another
  client's book. Both are probed, and both fire.
- **A typo FALLS BACK to the account's own sheet**, because `reportSheetIdFor` ends in
  `|| sheetIdForId(portfolioId)`. That is the conservative direction - an override that does
  not match writes to the ordinary place rather than somewhere unexpected - and it is why
  `reportDestinationFor` exists separately: the UI needs to tell *"no override"* from *"the
  override did not match"*, which read identically from the resolved id. The suite also asserts
  over the TABLE that every `portfolioId` is real, that no entry names the account's own sheet
  (a no-op wearing the clothes of a redirect) and that **no entry targets another account's
  ledger**, which is the worst outcome available here.
- **`TrxRegisterResult.reportSheetId` is ALWAYS set**, including when it is the account's own
  sheet. A field present only on a redirect cannot distinguish the two cases, and the badge
  needs to - a run that writes nothing into the sheet the owner is looking at is otherwise
  indistinguishable from a run that did nothing. Same discipline as `sttFlaggedInMaster`
  reporting a zero rather than being absent.
- **THE FORMULA TWIN FOLLOWS THE FILED TAB, and takes the REGISTER'S answer for where that is**
  (`res.reportSheetId`), never re-resolving it. One authority: a twin in the account's own sheet
  is a formula page with nothing to be a formula page OF, and `<tab> (Formula)` sitting there
  alone reads as though the register had failed. SOURCE-asserted in `tmp-formula-view.ts`,
  because `generateFormulaView` is gapi-driven and neither suite executes it - a behavioural
  probe on that path comes back silent.
- **`staleInSource` names what is LEFT BEHIND.** The account's own sheet still carries this FY's
  tabs from any run made before the redirect: last year's figures under this year's heading,
  which is the orphan the legacy-tab rename exists to prevent, arriving from a new direction.
  They are NAMED, never deleted and never renamed - once a redirect is in force this function
  does not write to that sheet at all. It compares against the list of tabs THIS RUN WROTE, not
  against every tab in the source: listing `True Entry` there would read as an instruction to
  delete the account's database. Costs ONE `spreadsheets.get`, only when redirected, wrapped so
  it can never fail a register that is already written - and on failure it pushes a sentence
  saying it could not look, because an empty list would state a conclusion it never reached.
- **The redirect is disclosed BEFORE the click as well as after it**, as a chip beside the FY
  dropdown linking to the destination. A redirect discovered only by hovering a badge afterwards
  is one the owner meets as *"my tabs are missing"*. Its colour classes are lifted verbatim from
  the Rebuild button beside it, so no new shade enters the theme layers.

Fixture S drives all of it: a ledger with an opening lot, a demerger and two sales, written to a
destination whose `__sheetTabs` is a bare `Sheet1`. **S** asserts every write and every paint
landed in the destination and NONE in the source, while all three reads still came off the
source; **S2** that an ordinary run is unchanged; **S3** that the superseded copies are named and
the ledger tabs are not; **S4** drives the registry directly, both scopes and the table
invariants. All eleven probes fire.

**Two of them were SILENT first and the second is the useful one.** The opening-basis read and
the corp-action read were no-ops in fixture S until it was given an opening lot and a demerger -
every fixture that HAS them passes no destination, so `dstId === srcId` there and the mutation
cannot bite. Then the opening-basis assertion was *still* silent, because
`some(r => r[3] === 300)` was satisfied by the DEMERGER parcel, which is also 300 shares. It is
now asserted on the FIGURE - GAMMA's long-term gain of 5,666.67 against the 0 an uncovered sale
books - which is disjoint by construction. **A presence check on a number that appears elsewhere
on the page is not a check.**

**What this does NOT do.** The ledger does not move: True Entry, Opening Holdings, Corporate
Actions, the live `Holding` tab, every import and `rebuildHoldingTab` / `syncCapitalGains` all
still read and write the account's own sheet. So the report workbook is not self-contained and
cannot be regenerated from on its own.

**The FY-end holding statement is THREE tabs per FY** (changed 14-Sep-2026), split the same way
the capital-gains tabs are and for the same reason — PE is off-market, long-term at 730 days and
bears no STT, so a preparer cannot separate it out of a commingled table:

- `Holding Equity+Intraday as on 31st March <y>` — **listed only**. There is no such thing as an
  intraday HOLDING: a same-day round trip is squared off and leaves no closing stock. The tab is
  named for the book both trade kinds live in, not for a second kind of holding.
- `Holding Private Equity Only as on 31st March <y>` — the PE class alone.
- `Holding Combined as on 31st March <y>` — every class. This is what the single tab always was,
  so the old `Holding as on 31st March <y>` is **RENAMED** into it, never left standing: an
  orphaned commingled tab beside the new three is last run's numbers under a heading that still
  looks current. Same legacy-rename mechanism as the Transaction Ledger tab; fixture L3 pins it.

**The PE statement carries three COMPANY columns; the other two carry none** (added
14-Sep-2026): `PAN`, `FACE VALUE` and `TYPE OF COMPANY`. All three come off the
**Private Equities** tab of the shared scrip master — hand-maintained like the rest of it — and
sit immediately after `SCRIPT NAME`, on the company's own identity row, never repeated down its
per-date lot rows. A missing face value prints BLANK, not 0.00: zero is not a fact about a
company, it is the absence of one.

- **Column geometry is a function of the tab, not a constant.** `geom(withCompanyCols)` builds `HC`/`HW`
  and the header row together, and everything downstream — the painting included — is written in
  terms of them, so there is no second set of indices to drift. The three columns shift `AMOUNT`
  from F to I on that tab alone. Anything reading these tabs positionally must read by HEADER;
  the suite's own `holdTotal` had to be changed to do that, and would otherwise have compared
  two different columns and called it a reconciliation.
- **Not on the equity or combined tabs**: blank for every listed scrip is noise in a filed
  document, and they would shift those tabs' columns for nothing.
- **Header-match ORDER is load-bearing, and this one tab has now hit it five times.** `PAN` and
  `Type Of Company` must be tested BEFORE the company test — both contain "company"
  (`Company PAN`, `Type Of Company`) and would otherwise be claimed as the NAME column, making
  every row's identity a PAN or the word "LLP". `Face Value` must be tested BEFORE the valuation
  test: **`Face Value Per Share` contains `value per`**, so the valuation test claims it and
  every unlisted holding is priced at its face value — ₹10 a share, with the column looking
  correctly filled in the whole time. `PAN` is anchored `pan` so `Expansion Plan` cannot
  match. Same shape as `Valuation Date` vs `Valuation` and the scrip master's `Tally Name`,
  which is why each test now carries its reason beside it.
- `PE_HEADER` in `privateEquityWrite.ts` (the header the app writes when it CREATES the tab)
  gained all three too, and `tmp-pe-write-run.mjs` round-trips that row back through
  `detectPeColumns` — a header the reader cannot map fails there rather than on a live sheet.
  Its appended data row is padded to the sheet's own width, so a new column never leaves the
  row short of it.
- PAN is **passed through, not validated** (trimmed and upper-cased only). This is a display
  field on a statement; rejecting an unfamiliar shape would blank a PAN entered correctly.
  `Type Of Company` is trimmed and NOT upper-cased — it is prose and the sheet's capitalisation
  is the owner's. It holds **Domestic / Foreign** (confirmed 14-Sep-2026), not a legal form: it
  IS column C of the ITR schedule below. Nothing validates it, so an unexpected value prints as
  typed rather than being blanked. `Face Value` is a number, 0 ⇒ absent, exactly as `Valuation` already works.

**The ITR unlisted-equity-shares schedule** (added 15-Sep-2026). `Unlisted Equity Shares for
FY<yy-yy>`, written by the same register run, beside the holding tabs. This is **why** PAN,
Face Value and Type Of Company went onto the Private Equities tab: they are columns D, I and C
of the ITR-2/3 schedule *"Details of Unlisted Equity Shares held at any time during the previous
year"*. `src/lib/itrUnlistedSchedule.ts` is a PURE builder (no `gapi`), so the layout is testable
without Sheets; `trxRegister.ts` assembles its inputs and writes the tab.

The layout is copied from the owner's own FILED FY2024-25 return, and several of its conventions
contradict how the rest of this app prints things. **On this tab the filed file wins.**

- **ONE ROW PER ACQUISITION, and CLOSING IS PER ROW.** The filed file proves it: `9M India Ltd`
  occupies two rows carrying closing balances of 18,000 and 12,000, not 30,000 and a blank. The
  company's real position is the SUM of its rows, which is what makes the schedule's own
  `=SUM(N5:N57)` mean anything. Each row foots on its own —
  `closing(row) = opening(row) + acquired(row) - transferred(row)` — with the opening on the
  first row and **the transfer allocated OLDEST-FIRST** (the order FIFO consumes lots in). Pin
  the transfer to row 1 instead and a company that sold more than its opening plus first
  purchase prints a NEGATIVE closing balance on a filed page. The filed file cannot distinguish
  the two schemes: no company in it has both an opening balance and more than one acquisition.
- **Blank versus zero, four ways, and the file is not self-consistent.** BLANK where the fact
  does not exist: E/F for a company first bought during the year (**the commonest case** — an
  empty lot list sums to 0, and a filed 0.00 asserts it was held on 1-Apr at nil cost), G/H with
  no acquisition, L/M with no transfer, N/O at nil — and O alone when the survivors are bonus
  shares. ZERO where the filed file prints zero: I/J/K on a row with no acquisition. That last
  one is the deliberate divergence from the PE holding statement, which blanks a missing face
  value.
- **Source `blocks` DIRECTLY — never `heldAll` / `heldPe`.** Both filter `closing.length > 0`,
  and a company SOLD OUT during the year is exactly what "held at any time" means. Fixture M's
  ORION pins it.
- **Fold in `intraBlocks`, and this one is invisible.** The same-day matcher groups purely on
  `key|ts` with **no asset-class and no intraday-flag test**, then removes the whole day's rows
  for that scrip from the delivery replay. An unlisted company bought and sold on one date — an
  off-market secondary settled same-day — loses its acquisition row AND its transfer row while
  opening and closing stay untouched, so the row still FOOTS with a year's activity missing from
  it. The builder reads both maps; the matcher is left alone because changing it would move
  capital-gains figures. Fixture M's VERTEX pins it.
- **Written RAW, not USER_ENTERED.** Column H is dd/mm/yyyy TEXT, and under USER_ENTERED Sheets
  reparses any such string whose day is 12 or less as US mm-dd and stores a swapped serial —
  `04/10/2024` would file as 10-Apr. Almost every date in the owner's filed copy is one of these.
- **Indian digit grouping**, like every other tab here. The filed .xlsx stores the WESTERN
  built-ins and only RENDERS 25,74,000.00 because that machine's Excel is set to India; copied
  verbatim into Sheets it reads 2,574,000.00.
- **The name is `canonicalName`, never `Block.name`** — that one is the LONGEST ledger/broker
  spelling, which on an unlisted company is whatever the counterparty's paperwork said.
- **TOTAL is written as VALUES, not `=SUM()`.** The register has never written a cell formula,
  and a formula with no cached result reads back as `undefined` through a workbook reader — a
  broken total row would then pass a round-trip test as an empty one.
- **It is a SIBLING of the three holding tabs, not a fourth `variants` entry.** `geom()`
  parameterises columns, but every row index in that paint pass is a shared constant
  (`bold(0,3)`, the fill bands, `numFmt(startRowIndex: 3)`, `frozenRowCount: 3`) and this tab has
  banners on rows 1-2, its header on row 4 and data from row 5. It still shares the single
  `spreadsheets.get` and the single paint `batchUpdate`, which is the part that costs quota.
  `mergeCells` is issued **nowhere else** against the Sheets API in this app — each banner is
  unmerged before it is merged, because the whole paint is ONE request and a rejection would
  strip the formatting off all four tabs at once.

Three things it deliberately does not do, each an owner decision taken with the consequence
stated:

- **Column K is 0 on every row.** Nothing records whether a purchase was a fresh issue or came
  from an existing shareholder — `ledgerSide` collapses RIGHT / IPO / SUBSCRIB / ALLOT into
  "BUY", and a private placement is entered as a plain Buy. The owner's filed return puts every
  acquisition in J and leaves K at 0.00 on all 53 rows, so that is reproduced exactly. Recording
  the distinction needs a ledger column, not a guess.
- **Cost of acquisition is charge-free turnover**, the basis every gain in this app is computed
  on, so the schedule reconciles to the capital-gains tabs. For off-market PE the two bases
  coincide (the owner's filed figures are exact `qty x rate` products), but a PE lot that DOES
  carry a charge is counted and named rather than absorbed.
- **The Private Equities tab is assumed to hold EQUITY SHARES only** (confirmed by the owner,
  14-Sep-2026). An LLP capital contribution, a preference share or an unlisted debenture parked
  there would be filed on this schedule, and nothing in the data model could tell.

Every way this tab can be wrong is silent ON the tab, so `TrxRegisterResult` carries
`itrCompanies`, `itrMissingPan` and `itrUnfooted`, all three on the register badge — same
discipline as the STT pair. `0 companies` against a book that holds unlisted shares means the
Private Equities tab went unread or nothing resolved, NOT that nothing was held.

**AIF / Mutual Fund / Bond holdings are on Combined and NOWHERE ELSE** — the owner's decision
(2026-09-14), taken with the consequence stated. So `Equity + PE` does **not** foot to `Combined`
whenever the book holds one. Combined therefore PRINTS the shortfall under its grand total,
naming the count and the classes; an unexplained difference between two filed statements is the
thing nobody can debug six months later. Fixture L asserts the note fires, names `1 holding(s) in
AIF`, and is absent from the two partial tabs.

Three more rules here, each a way to get it silently wrong:

- **All three are written every run, even empty**, exactly as the intraday tab is. A tab skipped
  because its class is empty keeps LAST year's figures under THIS year's heading. An empty one
  says *"Nothing held under this heading"* rather than showing bare column headers, which reads
  as a failed run. Fixture L2.
- **`gTot` is local to each tab's build.** A shared accumulator would add Combined's total onto
  Equity's — the same trap `emitTab` carries its own `grand` per call to avoid.
- **One metadata read and one formatting `batchUpdate` for all three.** The single-tab version did
  a `spreadsheets.get` per tab; three of those sit inside the app's heaviest operation against a
  60-read-per-minute quota that nothing counts. A `batchUpdate` request carries its own `sheetId`,
  so three paints never need three calls.

These tabs reach **no** charge into `cgGrand`. Like the transaction statements they record what is
HELD, not an expense claim, so splitting them cannot move the conservation guard.

Two rules that follow from that, and both have already broken the whole register once:

- **The charge-conservation guard must span EVERY capital-gains tab** (`cgGrand`). It throws
  rather than writing, so a tab left out of that sum makes its charges look missing and **no
  register writes at all**.
- **The transaction statements must stay OUT of that sum** — they restate the same charges as a
  record of what was transacted, so counting them doubles every figure.
- A no-rule scrip must be kept off the gains tabs **wholly, purchases included**, and excluded
  from `expect` on the **same class test** (`keyHasLtRule`). Keying the exclusion on "did it
  sell" instead meant a fund bought *and* sold inside one FY emitted a purchase row whose
  charges nothing expected — the guard fired and produced no register. Fixture E pins it; a
  fixture that buys pre-FY cannot reach it.

The transaction statement is built from the parsed `trades`, **not** from the capital-gains
blocks: a no-rule sale never reaches `Block.sales`, so a block-derived statement would silently
omit every mutual-fund and bond sale — the rows those tabs exist to surface.

**Google's Sheets quota is 60 READ REQUESTS PER MINUTE PER USER, and nothing counts them.**
Crossing it does not merely error: the backoff sleeps 1.2s, 2.4s, 3.6s… so the app gets slower
exactly when it is already struggling, the user reloads, and the reload spends another 60.

The trap is that **adding a feature can add a request to a hot path invisibly**. `loadScripMaster`
looped `ASSET_CLASS_IDS` and `await`ed one `values.get` per class: one request when only Private
Equities existed, **four** once AIF, Mutual Fund and Bonds were added — serially, from 29 call
sites, 11 of which pass `force: true` and skip the 90s cache. That alone produced
"quota exceeded" plus two-minute AUM loads.

- **`values.batchGet` reads many ranges from ONE spreadsheet in ONE request** and counts as one.
  The class tabs now go in a single batch. `tmp-pe-fold-run.mjs` **counts the requests**, because
  a regression here is invisible to every other kind of test.
- **`batchGet` cannot cross spreadsheets.** The 13 portfolios are 13 separate spreadsheets, so
  the 13-way fan-outs (`Holdings.tsx` `fetchPortfolioTotal`, `crossHoldings`, `navTimeline`)
  cannot be batched away — only coalesced or throttled, which is not done yet.
- **ONE bad range rejects an ENTIRE batchGet**, so a tab that may not exist must never enter
  `ranges`. The tab list from `spreadsheets.get` keeps it out.
- **That tab list is an OPTIMISATION, NEVER AN AUTHORITY.** It may move a tab onto the fast path;
  it may not conclude a tab is empty. Treating "not listed" as "no rows" seeds the class empty
  with no request at all — turning PE holdings into ordinary listed equities, filing their gains
  as LISTED, and setting no `peFailed` for anyone to notice. Asking is self-verifying: the answer
  comes from the same request that would have returned the data. Asserted in the suite.
- **A failed batch falls back to per-class reads**, because one batch means one failure loses all
  four, and an AIF tab that 500s must not stop Private Equities folding in.
- `invalidateScripCache()` clears the tab list too — otherwise a newly created tab stays invisible.
- Only **3 of 58** read sites have any backoff at all, and ~40 swallow their errors.

**The 90s master cache is WRONG for a sheet-writing action, and that is not a quota question.**
The master carries **hand-maintained** classification — the asset-class tabs, `Price Exception`,
`STT Removed`, aliases — and the owner's workflow is literally *edit the sheet, then click the
button*. The read-only hot paths keep the cache warm, so an unforced read inside a write action
returns the master **as it was before the edit**, writes the tab from it, and looks exactly like
the feature being broken. It is how the first "STT Removed" run came out with STT still on the
tab, and it is a second, independent reason a scrip-master fix appears to do nothing after
Rebuild Holding. `generateTrxRegister`, `rebuildHoldingTab` and `syncCapitalGains` therefore pass
`{ force: true }`; `computeAum`, `computeIndustryAllocation` and `computeHoldingsAsOf` must NOT —
they fan out over 13 spreadsheets and forcing them is the doom loop again. Both directions are
asserted in `tmp-trx-run.mjs`, and both were probed by injecting the opposite.

**"STT Removed" (scrip master column).** A truthy cell (`x` / `yes` / `1` / ✓) suppresses STT in
the nine-column charge block on the capital-gains tabs — marked for ETFs.

**It changes no gain, and cannot.** Every capital-gains figure in this app is computed on
TURNOVER, which is charge-free: `gain = sale turnover − purchase turnover` in the register
(`trxRegister.ts`, delivery and intraday alike) and `saleAmt − acqCost` in `holdingsCalc`. No
charge of any kind has ever entered a P/L. The flag exists because the charge block *reads* as
"expenses claimed against this gain", and under **s.48 STT is not a deductible expense** — so
listing it there states a claim nobody is making. Fixture G proves the point by running one
fixture twice and diffing: flipping the flag moves the STT column and the expenses total, by the
same amount, and **nothing else**.

**The suite's True Entry header is NOT the app's.** Every fixture but H feeds a ledger whose
header carries `ISIN`; the real one, written by `manualTrades.ts` `DEFAULT_HEADER` and `App.tsx`,
does **not** — it is read as `ci("ISIN", -1)`. So the suite exercised `lookupScrip`'s ISIN-first
branch while production runs the **name-only** one: the classic shape of a suite that stays green
while the app fails. **Fixture H** pins the flag on the real header with the owner's own master
row and figures, plus a control that clears the flag and asserts STT comes BACK — without that
control the fixture would pass just as happily if nothing were emitted at all.

**The flag fails SILENTLY, so the register reports itself.** A tab that still shows STT looks
identical whether the master was never read, the scrip never matched, or the tab on screen is not
one this run wrote. `TrxRegisterResult` therefore carries `sttFlaggedInMaster` (entries carrying
the flag in the master AS THIS RUN LOADED IT) and `sttSuppressed` (the scrips actually blanked),
both surfaced on the register badge and its tooltip in `Holdings.tsx` (authored in violet, which
the theme repaints BRASS — describing it to the owner as "the violet badge" cost a round trip). `0 flagged` means the column
was never read and the lookup is not even in question; `flagged > 0` with nothing suppressed means
it was read and the scrip did not match; no STT line at all means the browser is on an **older
bundle**. Fixture G asserts both numbers in both directions — a diagnostic that lies is worse than
none, because it sends the next session down the wrong branch.

**Confirmed working on the live sheet, 11-Sep-2026** — the badge read `STT off` and STT left the
capital-gains tab. The cause of the three failed attempts was a **stale browser bundle**: the
suppression had been correct in source since the first attempt, and the only behavioural change
between "still showing STT" and "gone" was a hard reload (the diagnostic itself alters nothing).
The lesson is the ordering: **before debugging a feature that tests green, establish that the
running page is the code you edited.** Nothing above was wasted — the forced master read and the
batched class-tab read are real fixes — but all three diagnoses were of a bug that was not there.

Everything on a gains tab goes through `cgCharges(key, c)`, **including the conservation guard's
`expect`** — same discipline as `keyHasLtRule`. Drop a charge from the tabs without dropping it
from what is expected on them and the guard sees drift and writes **no register at all**. The
transaction and holding statements deliberately do NOT go through it: they are a record of what
was transacted, they are not in the guard's sum, and they must still tie to the contract note.

**A merger / demerger CARRIES the parent's holding period** (changed 12-Sep-2026). s.2(42A)
Explanation 1(i)(g) includes the period the demerged company's shares were held in the resulting
company's shares; 1(i)(b) does the same for an amalgamated Indian company under s.47(vii). Both
engines used to stamp the ACTION date, so a long-term parent's spin-off was filed SHORT term —
slab instead of 12.5%. `corporateActions.ts` documented that as intended; it was wrong.

`carryLots` (`holdingsCalc.ts`) is the ONE shared apportionment, called from all four replay
sites: `replayFifoHoldings` (Holding tab / as-of report), `applyMergerFifo` + `applyDemergerFifo`
(`syncCapitalGains` → LTST), and the register's `ev.kind === "ca"` branch. Rules, each of which
is a way to get it silently wrong:

- **Quantity splits by QUANTITY, cost by BASIS SURRENDERED.** Different weights on purpose: a
  parent holding 100 @ 10 and 100 @ 90 gives up ten times more basis from the expensive lot while
  both earn the same shares, so a uniform per-share rate would migrate basis between the
  long- and short-term parcels — the exact split this change exists to fix.
- **Whole shares.** Every qty column is formatted `INT`, so 166.667 PRINTS as 167 and three of
  them foot to 501 under a subtotal of 500. Integer `sharesIn` is allocated by largest remainder;
  the last parcel takes the residual so the totals are exact by construction, not by float luck.
- **Snapshot the weights BEFORE the branch that destroys them.** A merger zeroes `remaining` and
  a demerger rewrites `purPrice` — read after, every weight is 0 and the apportionment is NaN.
- **`insertLotByTs`, NEVER `push`.** The parcels now carry OLD dates. Every queue is consumed in
  ARRAY order, the only sort runs BEFORE the event loop, and `insertLotByTs`'s binary search
  assumes sorted input — so one surviving `push` mis-places every later buy of that security too.
  Fixture J catches exactly this.
- **An empty parent is reachable** — corporate actions key on NAME only (`keyOf("", ca.from)`),
  and the parent may be sold out or never keyed. `carryLots` falls back to ONE parcel at the
  action date; returning nothing would delete the received shares and their basis.
- **Parcels take `ZERO_CHARGES`.** Built field-by-field, never spread from the parent: inheriting
  its charges double-counts brokerage and the conservation guard writes **no register at all**.

Known, deliberate gaps: the **stock detail page** still dates received lots at the action date —
it replays ONE stock, so the parent's history is not in scope without another Sheets read; the
tax tabs are the authority and the divergence is commented there. And **`openingBasis.ts` knows
only BONUS / SPLIT / RIGHT**, so once an action is old enough to be seeded from Opening Holdings
rather than replayed, the NewCo carries whatever date the broker statement shows.

Fixture J is the ONLY thing that can see any of this — fixture C's inherited dates land on the
same side of the 365-day line and it never sells a received security into a pre-existing lot, so
the suite stayed green either way. J is built so old and new behaviour are DISJOINT
(ST 110,000 / LT 0 versus ST 0 / LT 250,000) and was probed in both directions: disabling the
inheritance yields exactly 110,000/0, and swapping `insertLotByTs` back to `push` yields 50,000/60,000.

**A BONUS / SPLIT stores its RATIO, and the share count is derived** (changed 14-Sep-2026).
Until then only the resulting quantity reached the sheet — `AddTradeModal` computed it from the
ratio and whatever was held at the moment of typing, and said so: *"written to `qty`, which stays
the source of truth on save"*. Delete an earlier buy and that number is silently wrong: a 1:2
bonus entered against 579 shares stays 289.5 forever, even after the 123-share buy behind it is
gone. The ratio is the durable fact; the quantity is a consequence of it and of the position on
the day, so every engine now re-derives it at the action's OWN date.

- `parseRatio` / `freeSharesFor` in `tradeRowSchema.ts` are the single definition. **Bonus N:M**
  adds `held × N/M`; **Split new:old** adds `held × (new/old − 1)`. Both return 0 on a
  non-positive holding — a bonus on nothing is nothing.
- Stored in a **`Ratio` column** on True Entry, auto-appended on first write exactly as `Notes`
  already is, so existing sheets gain it without migration.
- **NOT in the Avg Price column**, tempting as that was: `parseFloat("1:2")` is **1**, not NaN, so
  a ratio parked there reads as one rupee per share to every numeric consumer and prices free
  shares. The sheet keeps a numeric 0; the trade book RENDERS the ratio over it.
- **A row with no ratio keeps its stored quantity, unchanged.** Every sheet written before this
  change has none, and re-deriving those retroactively would move already-filed numbers.
- Five replay sites read it and each must derive at the point the position is known:
  `replayFifoHoldings` (both builders — Holding tab and the as-of report), `syncCapitalGains`'s
  FIFO (`applySplitFifo` and the BUY branch), the register's `split` event and BUY branch, and
  the stock detail page. The register writes the derived quantity back onto the `Trade` BEFORE
  anything reads it, because the lot, the printed purchase row and the transaction statement are
  all built from that one field.
- The BUY-branch guard is `continue`, **never `return`** — those loops are plain `for...of` over
  every dated event, so a `return` abandons the whole replay from the first bonus on an empty
  position. It typechecks perfectly.

Fixture K is the ledger from the owner's own report — 456 held, a bonus row still carrying its
stale 289.5, and a 1:2 ratio — and asserts 228. Its control strips the `Ratio` column and asserts
289.5 survives. Probed by making `parseRatio` always return null: K then reports exactly 745.5,
the stale figure, and the control still passes.

**The per-stock opening-trades import ADDS; it does not replace** (changed 14-Sep-2026). The
detail page's Import button now opens on two choices — upload trades, or download a two-tab
.xlsx template — and the upload is additive. It used to delete the stock's `Opening Holdings`
lots and `Opening Txns` rows and write the file's own reconstruction in their place.

- **Adding is NOT appending lots.** `Opening Holdings` is not a row list, it is the surviving
  FIFO reconstruction. Reconstruct the new file on its own and concatenate, and the first SELL
  in it replays against an EMPTY queue and evaporates — the position silently comes out short.
  Adding means SEEDING the FIFO with the lots already on the sheet and replaying only the new
  rows on top: `accumulateOpeningLots(prevLots, txns)`, the same carried-in contract the
  date-sliced batch importer has always used. Fixture F pins it and is DISJOINT from the wrong
  answer (120 sh / ₹3,600 vs 60 sh / ₹3,000), probed by passing `[]` as the seed.
- **Re-uploading the same file must not double the position.** Rows matching an existing
  `Opening Txns` row on date · type · qty · price are skipped and counted. Duplicates WITHIN one
  upload are kept — two identical fills on one day are real — and that needs COUNTING, not a
  `Set`. One row on the sheet must mask exactly ONE incoming row with that key; a Set of
  existing keys masked every one of them, which is the difference between "one of these three
  is already filed" and "none of your three trades will be added" (fixed 16-Sep-2026).
- **`replayScrip` PUSHES new buys after the seed** (`openingBasis.ts:387`), so a batch that both
  buys at dates older than lots already on the sheet AND sells consumes the wrong lots.
  Buy-only batches are safe — every downstream engine re-sorts opening lots by date, so queue
  position does not survive the write. `batchIsOutOfOrder` warns on exactly that pair; it does
  not block, because the fix is "import oldest-first", not "don't".
- **A "sample CSV" cannot have two tabs.** The template is .xlsx (ExcelJS — SheetJS's community
  build drops styles), and the importer therefore accepts .xlsx as well as .csv, or the sample
  could not be fed back without a manual Save-As. The workbook is scanned sheet by sheet and the
  FIRST with a usable header wins, so the Instructions tab is skipped without knowing its name.
- **Only TURNOVER-named amount headers are adopted.** `replayScrip` prefers `amount` over
  `price`, so treating a bare `Amount` (usually all-in on a broker statement) as turnover moves
  brokerage into the cost basis of every lot, silently. The template's charge columns — STT,
  brokerage, fees, IPF, demat — are read and IGNORED: gains here are computed on turnover and
  s.48 does not allow STT anyway. Divergence between a filled turnover cell and qty × price is
  counted and shown, never absorbed.
- **A row naming another security is rejected and counted, never relabelled** — the identity is
  the page context. A valid ISIN decides alone; otherwise `obKey(name)` does; a BSE code or NSE
  symbol in the ISIN column decides nothing (the reference template's column accepts all three).
- **The data tab ships EMPTY.** A pre-filled example row inside the sheet you are about to upload
  is a phantom trade waiting to be imported; the worked example lives on the Instructions tab.
- Fixture H is the one that catches `openingTemplate.ts` drifting away from `findHeader`'s
  keywords — it builds the real workbook and reads it back through the real reader, so renaming
  a template column ships a sample the app rejects **under a green suite** without it. Probed by
  renaming `Trans Type`.

- **It is not CALLED an opening-basis tool anywhere the owner can see** (15-Sep-2026). The
  button hint, the dialog heading and subtitle, the duplicate-file error, the preview explainer,
  the primary button (`Add trades`, was `Add to opening basis`) and the template's Instructions
  tab all now say *trades*. The reason is not cosmetic: the portfolio-wide tool under the
  **Opening Basis** tab REPLACES, and this one ADDS, so sharing its name made a destructive
  operation and an additive one read as the same thing. What did NOT change is the destination —
  the rows still land on `Opening Holdings` / `Opening Txns`, those tabs keep their names, and
  the 31-Mar-2025 cap is still stated on the hint because True Entry is FY26-only and later rows
  are counted as dropped. Internal names (`stockOpeningImport.ts`, `openingTemplate.ts`,
  `StockOpeningImportModal.tsx`) are unchanged: they describe the sheet tabs, which really are
  called that.

**Bonus and Rights rows are CREDITED FROM THEIR QUANTITY; a Split still is not** (changed
16-Sep-2026, and this was the worst bug in the feature). `replayScrip` derives a corp action's
share count from a stored RATIO — `heldNow() * num/den` — and this importer passes `{}` as the
resolutions map, so `if (res && res.den > 0)` failed and **every Bonus / Split / Rights row was
silently worth nothing**. The row was parsed, counted as "for this stock", written to
`Opening Txns`, and contributed no shares; the position came out short, and re-uploading the
same file could never fix it because the row was by then a duplicate of itself. Reported as
*"it is not adding the trades I asked it to via excel"* against an NSE file whose true closing
position was 96,000 shares and which reconstructed to 0.

- A row on THIS template needs no ratio: it carries a QUANTITY the owner typed. Reading that is
  not a derivation. `creditCorpActionRows` turns a Bonus or Rights row into an ordinary BUY at
  its own quantity.
- **The credits are held BACK from `squareOffDaily` and added after it.** That function
  implements the intraday square-off convention — a same-day buy and sell in a trading account
  cancel — and a corporate action is NOT a trade. The owner's NSE file sells on 11-Nov-2024,
  the very day 96,000 bonus shares were allotted; netting the two leaves the QUANTITY right and
  the COST BASIS wrong, because 2,000 priced shares survive in place of 2,000 free ones. Both
  readings hold 118,000 shares, so only the cost tells them apart — which is what fixture J30/J31
  pins, and why entering a bonus as a plain ₹0 BUY is NOT an equivalent workaround.
- **The template offers BONUS and RIGHTS in its Trans Type dropdown.** Leaving them out was the
  other half of the bug: the reader accepted them and the template forbade typing them
  (`showErrorMessage: true`), so an allotment had nowhere to go. A SPLIT is still absent from
  the list on purpose.
- **A bonus is credited at NIL cost even when the row carries a price.** Bonus shares are free
  by definition; a price there is a mistake or a broker's notional figure, and letting it into
  the basis inflates it and under-reports every later gain. Rights ARE costed at their price.
- **A SPLIT is still not applied**, and that is deliberate: its quantity column is ambiguous —
  shares added, or the resulting total? — and guessing doubles or halves a position.
- **Nothing is dropped in silence.** `OpeningReconstruction.corpActions` carries what was
  credited and what was ignored WITH ITS REASON, and the dialog prints both. A row that adds no
  shares now says so and says what to type instead.
- A statement carrying BOTH a Bonus line and a same-day ₹0 share credit describes ONE event;
  the accompanying credit wins and the corp-action row is dropped, the same rule
  `alreadyCreditedCorpActions` applies inside the replay.

Known gap, unchanged: a SPLIT needs a ratio, and `openingBasis.ts`'s corp-action resolution is
still not wired to this importer.

**A controlled `<input type="date">` must never fall back to a non-empty `value`.** A native
date input reports `value === ""` for every INTERMEDIATE state while it is typed into — it only
yields a date once day, month and year are all filled. So `value={stored || fallback}` recomputes
the fallback on the first keystroke; that differs from the `""` the DOM currently holds, React
writes it back, and the segment just typed is WIPED. To the user the field snaps to the default
date on every keypress (reported 14-Sep-2026 on the Add Trade line date, which was the only date
input in the app carrying a fallback — every other one is `value={state}` and works precisely
because an empty string matches the DOM and React leaves the node alone).

**And its year segment is not four digits.** The HTML date range runs to 275760-09-13, so an
unbounded input accepts a SIX-digit year: one keystroke too many turns `21-11-2025` into
`21-11-20251` (reported 16-Sep-2026, again on the Add Trade line date). What comes out is a
well-formed date string, so nothing downstream rejects it — it reaches the sheet, parses as a
year twenty thousand years away, falls outside every FY the register knows, and the row simply
disappears off the tab it belonged on. Two defences, because the first is a browser behaviour
rather than a guarantee:

- **`min` / `max` on every date input.** Chrome sizes the year segment from `max`, so a
  four-digit bound is what stops the fifth keystroke being accepted at all. `DATE_INPUT_MIN` /
  `DATE_INPUT_MAX` in `dates.ts`; a screen with a tighter bound of its own (Reports caps at
  today) keeps it — what matters is that SOME `max` is present. The three Reports inputs
  already had one, which is why the glitch never appeared there and is the evidence the
  mechanism is right.
- **`isDateInputSane(v)` in `onChange`.** REJECT the change, never rewrite it: the controlled
  input's unchanged `value` prop makes React restore the node on the next render. Rewriting a
  clamped value here instead would re-open the wipe above, because any non-empty write differs
  from the `""` a half-typed field reports. The empty string must therefore PASS.

`dateInputValue(stored, fallback, touched)` in `src/lib/dates.ts` is the one spelling. The caller
owns `touched`: set it in `onChange`, and clear it in `onBlur` **when the field is empty** — that
blur is the ONLY route back to showing the default, and without it an emptied line renders blank
while `buildLines`' own `l.date || tradeDate` still files it under the drawer's date, so the
screen and the sheet disagree. `?? ''` is harmless (the empty string matches the DOM); only a
non-empty fallback bites. `tmp-date-input.ts` pins both the behaviour and a source sweep, because
neither `tsc` nor the build can see any of it and there is no browser in the loop. That sweep
**strips comments first**: `Holdings.tsx` carries a doc comment containing a literal
`<input type="date">` as prose, and scanned raw the sweep reports its own documentation as an
unbounded input — worse than silence, because it sends the reader to a line with no code on it.
Same trap `tmp-shortcuts.ts` already strips for; it fired here the moment the bounds check was
added.

**A zero PRICE or AMOUNT is saveable** (owner directive, 16-Sep-2026); only QUANTITY is still
refused. Shares genuinely change hands for nothing — a gift, a transmission, a written-off
unlisted holding, an allotment against an earlier advance — and blocking them forced a
fictitious rupee into the cost basis, which is worse than the zero it avoided. The arithmetic
downstream is already total: turnover 0 gives `purPrice` 0 on a buy (the path a bonus lot
already takes) and `salePrice` 0 on a sell, and `manualTrades` only ever divides by quantity.
It is not free of consequence, so `lineWarning` SAYS it in amber instead of blocking in rose —
a zero-cost buy leaves the lot with no basis at all, so a later sale is taxed on the whole
proceeds; a zero-consideration sell books the entire cost of the shares as a loss. Neither is
visible anywhere on the row once written. Bonus/Split are not warned about: they are free BY
DEFINITION, and warning on them trains the user to ignore the warning.

**A number input has NO stepper — neither the arrows nor the wheel** (owner directive,
16-Sep-2026: *"remove this add/reduce amount from everywhere we have it"*). 32
`<input type="number">` fields hold quantities, prices, turnovers and nine kinds of charge, and
every one of them shipped with the browser's spinner. An arrow that nudges a figure by ±1 is
wrong in all three ways that matter here: the step is meaningless on money (₹149.35 → ₹150.35
corrects nothing), a mis-click is indistinguishable from a typed figure once written, and the
field it edits goes to a filed tax tab.

- **One CSS rule, not 32 edits**, in `src/index.css`, and **UNLAYERED on purpose**. The focus
  ring above it is inside `@layer base` precisely so a component CAN override it; this is the
  opposite case — nothing may re-grow a spinner. Both halves are load-bearing and they cover
  DIFFERENT engines: `::-webkit-*-spin-button` for Chrome/Edge, `appearance: textfield` for
  Firefox, which draws its spinner with no pseudo-element to target. Drop either and the arrows
  stand on one browser, invisibly to whoever dropped it.
- **The mouse wheel is the spinner you cannot see, and removing the arrows makes it WORSE** —
  they were the only clue the field stepped at all. A browser steps a FOCUSED number input on
  every wheel tick over it, and half these forms are taller than the viewport, so the ordinary
  gesture is "type a price, scroll to the next field". The scroll re-prices the field just left,
  and nothing downstream can tell an edited figure from a typed one. Guarded by ONE
  document-level listener in `App.tsx`; the CSS and the guard ship together.
- **BLUR, not `preventDefault()`.** preventDefault on a wheel event needs a NON-passive
  listener, which makes the browser wait on JS before every scroll frame in the app — paid on
  the 300-row holdings grid, to fix a field nobody is using. Blurring drops the focus that made
  the field steppable and leaves scrolling untouched. The two are coupled: switching to
  preventDefault while leaving `passive: true` stops the guard **silently**, so the suite pins
  both.
- **Safe only while no number input has an `onBlur`**, since that is the one thing the guard can
  fire. It currently has none (the app's two `onBlur`s are on a text and a date field, which it
  never touches); one that wrote to Sheets would turn a stray scroll into a stray WRITE.
- **What is deliberately NOT removed**: `min` / `max` / `step="any"` still validate and the
  field still refuses letters — those are why these stay `type="number"` instead of becoming
  text inputs. The keyboard ↑/↓ still steps a focused field: that takes a deliberate focus AND
  a deliberate key, and it is the only way a keyboard-only user can adjust one.

There is **no CSS test of any kind** in this repo and no browser in the loop, so `tmp-date-input.ts`
section F is the only thing between a tidy-up and 32 fields growing their arrows back. All eight
probes fire, including the two that matter most: moving the rule into `@layer base`, and swapping
`blur()` for `preventDefault()`.

Adding a field to `AddTradeModal`'s `LineDraft` needs one more edit than it looks: `ChargeKey` is
`keyof Omit<LineDraft, …>` over a hand-listed set, so a new field that is not added to that Omit
list silently becomes a CHARGE field.

**"I added it to the tab and it isn't in the dropdown" has THREE causes** (16-Sep-2026,
reported three times over). Two were fixed, it was still missing, and the third turned out to
hide a company whose master entry was perfectly correct — so **check the third first**, it is
the cheapest to rule out.

0. **`ScripCombobox` truncated the list.** It scanned `master.entries` and did
   `if (out.length >= 60) break` — in SHEET ORDER, not alphabetical — then sliced to 30 for
   display with no marker. In PE scope an empty box matches EVERY entry, so the scan stopped at
   the 60th row of the tab and nothing below it could be reached. **A newly added company is at
   the bottom of the sheet**, which makes the newest one the likeliest to vanish. The cap is now
   `!peOnly` (it exists for the 5,000-entry listed universe; the non-listed one is bounded by
   four hand-maintained tabs), PE scope shows its whole list, and any truncation SAYS
   "Showing N of M". A silently cut list is indistinguishable from "that company is not
   registered", which sends the owner off to add a duplicate row for one that already exists.

The other two, whose fixes are opposite to each other: The Add Trade dropdown lists only entries carrying an `assetClass`
(`ScripCombobox`, `peOnly && !e.assetClass`), so a non-listed company goes missing when either:

1. **The master is stale.** `activeMaster` is `recheckedMaster || master || selfMaster`, and it
   preferred the STALEST of the three — the `master` PROP, which `Holdings` loads once on mount
   and keeps for the life of the page, so hours old by the time anyone opens the drawer. The
   drawer's own unforced load is at worst 90s behind and was never even reached while the prop
   was non-null. The drawer now **forces a fresh read every time it opens**: one batched read of
   one spreadsheet on an explicit user action, the same trade `rebuildHolding` and the PE CMP
   write already make. The `master` prop still renders while it loads, so the dropdown is never
   empty, and the result lands in `recheckedMaster` so it wins — and rides back through
   `onSaved`, refreshing the page for free.
2. **`foldAssetClass` dropped the class.** A PE row whose normalised name lands on a LISTED entry
   carrying a ticker hits `else if (entry.nse || entry.bse) continue`. That guard is RIGHT —
   marking a live listed holding unlisted swaps its LTCG period to 24 months and stops the price
   feed ever fetching it — but until now it was **silent**, and no amount of Rechecking changes
   it. `ScripMaster.classSkippedByTicker` records each one (the name as typed, the shared
   normalised key, what it collided with, and the vetoing ticker).

**The PE panel now states what the app actually READ** — the count of unlisted companies, and
any ticker collisions by name — not only when that count is zero. Three reports of this symptom
produced three different causes and every diagnosis was guesswork, because nothing on screen said
what the app had read. Add a company, press Recheck: if the number does not go up, the row is not
reaching the app at all (wrong tab, wrong column, a stray space); if it does, the problem is
downstream of the read.

The drawer's refusal message consults that list BEFORE saying *"isn't on any of the ... tabs,
add it to one"* — which, for a company already on a tab, talks the owner into a **duplicate
row**: the split-identity failure, self-inflicted, and the exact trap the `peFailed` message
already sidesteps. It now names the collision and says *do not add it again*. The fix is to give
the tab row its ISIN (an ISIN match is not a guess and overrides the ticker veto) or to rename
one of the two.

**The page holds its OWN scrip master, and it goes stale** (found 14-Sep-2026). `Holdings.tsx`
loads the master ONCE on mount, unforced, into React state, and keeps it for the life of the
page. The Add Trade drawer loads its own, and force-reloads it when you press
*"Just added a company? Recheck"*. So register an unlisted company on the Private Equities tab,
trade it, and **the drawer's dropdown says PE while the page says EQ** — the series badge, the
Listed/Unlisted segment and every class-derived figure — for the rest of the session, until a
browser reload. A PE holding reading as listed equity is a 365-day holding period on a 730-day
asset.

The save path now calls `refreshScripAfterSave`, which **adopts the drawer's forced master when
it has one** (free — the drawer already paid for it) and otherwise spends ONE forced read. That
is a single-spreadsheet batched read on an explicit user action, not the 13-portfolio fan-out the
read-quota rule is about; `rebuildHolding` and the PE CMP write already do the same.

Worth knowing for the next report of this shape: the SHEET was never wrong. `rebuildHoldingTab`
and `syncCapitalGains` force a fresh master, so the tax tabs classified it correctly the whole
time — only the screen lied. And the two candidate causes are indistinguishable from outside the
app: a stale master and a SPLIT IDENTITY (two entries normalising alike, one carrying the PE
flag and the other winning the name lookup) produce the identical symptom. The resolution path
was probed in four shapes and is sound, so `tmp-pe-fold-run.mjs` now pins the invariant — every
entry the dropdown lists as PE must also RESOLVE as PE by name — to tell the two apart next time.

**CORRECTION (22-Sep-2026): KUSUMGAR WAS AN IPO, NOT A COLLISION — and so is ESDS.** Read the
rule below knowing that. It was written from the 16-Sep report *"kusumgar ltd and pvt ltd
showing transaction in same PE"*, which was taken to mean two companies sharing one normalised
name. It is now confirmed by the owner to be ONE company that listed: `Kusumgar Limited`,
BSE **544821** / `INE0ISX01025`, with the Private Equities row dated **15-Jul-2026**.
`ESDS Software Solution Ltd.` is the same shape — BSE **544898** / `INE0DRI01029`, listed
**04-Sep-2026**. Both BSE codes are in the 2025-26 listing series, which is the tell.

For both of them the twin is the **wrong** answer: it cuts the company's own history in half at
its IPO — pre-listing lots under "… Pvt Ltd", post-listing trades under the ticker entry, two
positions, two cost bases, and the continuous holding period destroyed. `Listed From` is what
supersedes it, and `tmp-pe-fold-run.mjs`'s `ipo(...)` block pins it **with the owner's real
rows** so a future reading of this rule cannot quietly re-split them. Probed: re-enabling the
twin for a listed company puts the key back to `kusumgar pvt` instead of `INE0ISX01025`, which
is two buckets — the reported symptom, exactly.

The twin mechanism itself STAYS. `Cranex` and `Acme Foods` are still real shapes and a genuine
two-company collision is still possible; the owner simply does not currently have one. What was
wrong was the example, not the machinery.

**A LISTED "X Limited" and an UNLISTED "X Pvt Ltd" are two companies, and the book holds both**
(16-Sep-2026). `normName` strips
`limited|ltd|private|pvt|the|co`, so the two collapse to ONE key, there is ONE name slot in
`byAliasNorm`, and `claimAlias` hands it to whichever folded last. The listed company is then
taxed on private-equity rules at 730 days, or the private one at 365. Nothing downstream can see
it, and True Entry has no ISIN column so **every trade is looked up by name** — the slot is the
whole identity.

- `normNamePrivate` is `normName` with the private/pvt token KEPT and spelled one way:
  `Kusumgar Pvt Ltd` → `kusumgar pvt`, where `normName` gives `kusumgar`. It is a **tie-breaker,
  not a new rule**: consulted only when it DIFFERS from the plain key, which is only for a name
  actually carrying the token. Every other lookup takes exactly the path it always did.
- `lookupScrip` AND `resolveScrip` both consult it, ahead of the plain key. Patching only the
  first leaves the drawer showing the right company while the REGISTER files its trades against
  the other — `keyOf` uses `resolveScrip`. The probe that disables `resolveScrip`'s branch alone
  found nothing until a test was written through it.
- **The twin is indexed BY HAND, never through `indexEntry`.** That helper calls `claimAlias` on
  every alias including the plain key, and `claimAlias`'s own rule lets the unlisted row WIN it.
  The twin takes the discriminating slot and nothing else. Probed: indexing it normally makes
  the LISTED company resolve as PE at 730 days.
- **Same trap where the PE row carries its own ISIN** and creates a brand-new entry through the
  `!entry` branch. Its `indexEntry` claims the shared name too, so the slot is handed straight
  back to the ticker-carrying holder and the new entry keyed distinctly. This matters because
  *"give the tab row its ISIN"* was the remedy the app itself printed — advice that would have
  broken the listed company.
- **A name with NOTHING to distinguish it is still refused and reported** — the owner's other
  collision is a PE row named just `Cranex` against a listed `Cranex Ltd.`, where no honest
  discriminator exists. The remedy printed for those is now *rename the tab row*, and adding
  "Pvt" is enough to make the app keep them apart by itself.
- **THE TWIN NEEDS ITS OWN `key`, and resolving to a separate entry is only half the job**
  (16-Sep-2026, reported as *"kusumgar ltd and pvt ltd showing transaction in same PE"*). Every
  engine buckets holdings, FIFO lots and gains by `entry.key` — `byKey.get(key)` in
  `holdingsCalc`'s `resolve`, the same in the register — so two entries sharing a key are ONE
  position on screen and on every filed tab, under whichever name got there first.
  `makeEntry` computes `isin || normName(canonicalName)`, so with **no ISIN on the PE row AND
  none on the listed master row** both fall back to `normName` and both keys are `kusumgar`.
  The twin now takes `isin || dk`.
  **It hid behind a green suite because every listed fixture carried an ISIN**, which made the
  keys differ no matter what the twin did; a hand-maintained master row with just a name and a
  ticker is perfectly ordinary. Fixture `Zenmark` is that row.
- **The plain key is deliberately LEFT in the twin's `aliasNorms`**, which reads backwards. That
  set is also `enrich`'s gate (`!entry.aliasNorms.has(nk)`), and `enrich` calls `claimAlias`,
  whose rule hands the shared slot to the unlisted row. Strip it "for tidiness" and the first
  ISIN-bearing trade resolved against the twin claims `kusumgar` and sends every listed trade to
  the private company at 730 days — the original disaster, through a back entrance. Probed: the
  shared slot flips to `Kusumgar Pvt Ltd`.
- **The price maps cross the same way, and a wrong price here is MONEY.** `makePriceResolver`
  and `makeExceptionResolver` both fall back to `normName`, so the unlisted twin read the listed
  company's Yahoo quote straight off the shared string — a PE badge and a
  "₹549.20 · YAHOO" valuation on one header, which is a combination that should not exist. It
  moves the holding's value, the portfolio's AUM and the NAV timeline while looking entirely
  plausible. `plainNameIsAnotherCompany` guards it, phrased over the MASTER ("does this
  normalised name resolve to a different entry than this holding did?") rather than over
  `normNamePrivate`, so it covers any collision of the same shape and is inert for every
  ordinary scrip.
  - **The guard must run on the BUILD side as well as the READ side**, and the first version had
    only the read. Guarding the read alone stops the unlisted holding taking the listed quote
    and leaves the reverse wide open: the PE price row still CLAIMS `name:kusumgar`, so the
    listed company reads the private one's price out of a slot it should never have held. Both
    directions are pinned.
  - A *discriminating name slot* was tried alongside the guard and **removed**: with a master
    present the `key:` lookup always wins first, so those branches were unreachable, and without
    a master there is no way to know the two names are different companies anyway. Two probes
    came back silent, which is what found it. Unreachable code that looks like a safeguard is
    worse than none.
  - `makeExceptionResolver` had **no coverage of any kind** before this, found the same way — by
    a probe that removed its guard and changed nothing.

**None of this repairs rows already written.** `manualTrades`' `buildRecord` stores
`entry.canonicalName`, resolved at SAVE time, so every trade entered while the two companies
shared one entry went to the sheet under ONE name. The resolver fix is forward-looking; the
ledger has to be corrected by hand.

**AN UNLISTED COMPANY THAT LISTS KEEPS ITS ROW, and gains a `Listed From` date** (21-Sep-2026).
The app's own advice — and this file's — used to be *"a company that has since listed should
come OFF this tab"*. That advice **rewrites years already filed**, because `assetClass` was a
property of the COMPANY and every engine read it as current state. Delete the row and
regenerate FY2024-25 and the company drops off the `Unlisted Equity Shares` schedule that was
filed with the return, its holding moves to the equity tab, its gains move to the listed
capital-gains tab, and — the one that is money — `ltDaysFor` falls from 730 days to 365, so a
filed SHORT-term gain regenerates as LONG term. Nothing on any tab says it happened.

The row now stays on its asset-class tab permanently and carries the date its shares started
trading. `assetClass` records what the company IS; `listedFrom` records when that stopped being
true. **Ask `classAsOf(master, isin, name, ts)` or `classOfEntryAsOf(entry, ts)`, never
`entry.assetClass` raw** — a raw read is the retroactive-reclassification bug, and it is
indistinguishable from correct code at the call site.

**THREE DATED QUESTIONS, and they are meant to disagree.** Each tab is asked the one its own
heading implies, and in the transition year a company can answer differently to all three
without anything being wrong:

| Question | Governing date | Where |
|---|---|---|
| Short or long? | the **sale date** | `ltDaysFor(…, t.ts)` — s.2(42A) tests the asset at the time of TRANSFER |
| Which capital-gains / transaction tab? Is it on the ITR schedule? | **1-April** (⇒ "unlisted at any time this year") | `classOfKeyInFy` |
| Which FY-end holding tab? | **31-March** | `classOfKeyAtFyEnd` |

- **The holding period runs UNBROKEN through the listing.** Listing is not a reacquisition, so
  the lot keeps its original `buyTs`: sell after listing and the whole period counts, unlisted
  years included, against the 365-day threshold. This is the owner's stated requirement —
  *"same buy date with qnt"* — and it falls out of the design rather than being special-cased.
- **`classOfKeyInFy` is just "the class at FY start"**, which is the same thing as "unlisted at
  any time this year" only because the transition runs one way. If a delisting rule is ever
  added, that equivalence breaks and this is the line that breaks.
- **The ITR schedule carries the company in its listing year with its REAL closing balance**
  (owner's decision, 21-Sep-2026). The schedule's own title is the test — *held at any time
  during the previous year* — and a blank or zero closing would read as a disposal. The year
  after, `listedFrom` is at or before FY start and it drops off by itself.
- **The FY-end holding statement is a SNAPSHOT**, so a company that listed in November is
  listed equity on the 31-March page while its gains for that same year sit on the unlisted
  tab. That is not a contradiction; `listedDuringFy` on the register result exists so a reader
  who does not know the company listed cannot mistake it for one and "fix" a tab.

**THE BLOCK IS THE ATOM — a mid-year listing does NOT split one across two tabs.** Each block
prints one self-contained, self-footing section (opening, splits, purchases, notes, sales,
closing). Halve it at the listing date and neither half foots; duplicate the purchases so both
do and their CHARGES are counted twice, at which point the conservation guard throws and **no
register writes at all**. Probed: swapping either the `listedActive` filter or the `classActive`
loop to the 31-March test aborts the whole suite with *"delivery + intra-day charges do not
reconcile"*. So the whole block goes where the YEAR belongs and the boundary is disclosed IN
the section, as a `LISTED FROM dd.mm.yyyy` note carried in on `corpNotes` — the existing
full-width sentence row, which already prints between the purchases and the sales. The tax is
unaffected either way: the short/long split is per sale, from that sale's own date.

**`Listed From` had to switch the Kusumgar twin guard OFF, and that is the subtle part.** That
guard exists to stop a PE row marking a LIVE listed company unlisted, and a company that has
genuinely listed hits it for the opposite reason. Left running, the NAME arm mints a twin under
the discriminating `pvt` key and cuts the company's own history in half at the listing date —
pre-listing lots on the twin, post-listing trades on the ticker entry, two positions, two cost
bases, the continuous holding period destroyed. The ISIN arm is no better: it prints *"remove
it from that tab"*, the advice this column replaces. With no twin, an old ledger row spelled
`… Pvt Ltd` still resolves correctly: `lookupScrip`'s discriminating key misses and falls
through to the plain one, landing on the same entry — one bucket, original buy dates intact.

Three more rules, each a silent way to get it wrong:

- **The date parses at LOCAL midnight.** `Date.parse("2025-11-10")` is UTC midnight, which is
  05:30 IST — 5½ hours LATER than every trade timestamp for that day, so a sale on the listing
  day would compare as still-unlisted and the reclassification would land a day late, on the
  one boundary nobody looks at. Unlisted BEFORE the date, listed ON it and after.
- **An unreadable `Listed From` cell means NEVER LISTED, and says so.** `listedFromTs` returns
  `Infinity`, which is the conservative side: a garbled cell must leave the company on the
  schedule it was filed on. `ScripMaster.listingDateUnparsed` names the row and its raw text,
  because a filled-in cell that does nothing is invisible from every screen in the app.
- **`priceExcept` is only ever SET, never cleared.** A listed company must be fetched by the
  feed, but an entry already flagged in the master's own `Price Exception` column (an ETF, a
  liquid fund) keeps that flag whatever the class tab says.

**A COLUMN THAT IS THERE, IS FILLED IN, AND IS READ BY NOTHING** (22-Sep-2026 — the SIXTH
header mis-fire on this tab, and the most expensive). The owner entered a listing date for both
`Kusumgar Pvt Ltd` and `ESDS SOFTWARE SOLUTION PVT LTD`, the heading did not match
`listed|listing`, and every date was read by **nothing at all**. The column was visibly there
and visibly filled; `peFailed` was false; the company count was right; nothing anywhere said the
column existed. The twin was minted for two companies that had in fact IPO'd.

- **The signature is worth knowing, because it identified the cause from one toast.**
  `findNameCollisions` reported **both** companies at once —
  `"Kusumgar Limited" → Kusumgar Limited / Kusumgar Pvt Ltd` and the same for ESDS. ONE company
  points at a duplicate master row; BOTH point at a single systemic cause, which is the reader.
  A minted twin always trips that check, so its presence is direct evidence the listing date
  never reached `foldAssetClass`.
- **`ipo` is now in the match**, because the owner's sheet used it. No other header on this
  tab contains it as a word — `` keeps it off `Type Of Company` — so it costs nothing and
  covers "IPO Date", "Date of IPO" and "IPO'd On".
- **`unmappedClassHeaders` reports any data-carrying column the reader mapped to nothing**, onto
  `ScripMaster.classColumnsUnread`, surfaced on the PE panel. A column with data and NO heading
  is named by its LETTER, which is the one case with no text to quote back and also the easiest
  mistake to make — including a column sitting past the end of the header row.
- **Only a column that CARRIES something.** An empty spare column is not a misconfiguration, and
  listing it trains the owner to ignore the list, which is how every crying-wolf diagnostic dies.
- **Phrased as a QUESTION, not an error.** An extra column kept for the owner's own reference is
  legitimate; what must never recur is being unable to tell that apart from a column meant to
  drive the app.
- **Noted on BOTH read paths.** A probe removing it from the batch came back **SILENT**: every
  other fixture in `tmp-pe-fold-run.mjs` leaves the PE tab off `__sheetTabs`, so they all take
  the per-tab fallback while **production takes the batch** (the real sheet does list the tab).
  The fixture now loads once each way and asserts the batch really was used. Same class of fault
  as the two paths asking for different ranges.

**Header detection: `Listed From` is tested FIRST, ahead of the valuation date.** Spelled
*"Listed As On"* it contains `as on` and would be claimed as the valuation date — which fails
in the worst way, because the column looks correctly filled while every listing date silently
becomes a valuation date and no company ever reclassifies. Matching the bare words
`listed` / `listing` covers every spelling and collides with nothing else on the tab.

**One definition of the tab's read range, at last.** There were FOUR hand-kept copies of
`A1:J5000` — `privateEquities.ts`, the batched read in `scripMaster.ts`, and both reads in
`privateEquityWrite.ts`, one of which carried a comment promising it was *"the SAME range
string loadAssetClass builds"*. Widening the tab for `Listed From` moved one and left three,
and the failure is silent in the worst way: the batched fast path would return the new column
while the per-class fallback did not, so a listing date would exist or not depending on which
path a load happened to take. `CLASS_TAB_RANGE` in `privateEquities.ts` is now the only copy,
and it is `A1:N5000` — ten recognised columns means J had zero headroom.

Fixture N in `tmp-trx-run.mjs` is the one that proves the point, and it is built so the right
and wrong answers are DISJOINT: NEXUS is held from 1-Jun-2024 and sold 1-Mar-2026 — **638 days,
inside the gap between 365 and 730** — so as an unlisted company it is SHORT term and as a
listed one it is LONG. N2 regenerates the same past year with a listing date set years later
and asserts all five tabs come back **byte-identical**; N3 deletes the row instead and every
one of those assertions flips. N4 is the transition year (8,000 short + 20,000 long from ONE
company in ONE year — a figure no undated rule can produce, since both of those yield 28,000 on
one side). Six register probes and seven fold probes fire. The seventh fold probe was SILENT at first:
`listedFromTs`'s `Infinity` fallback is unreachable through the loader (the reader yields "" or a
valid ISO date), so it is now asserted DIRECTLY as a contract of an exported function rather
than left as defensive code that cannot execute.

**What this does NOT do.** There is no delisting rule and no second date: the transition is
one-way. And asset class is still a property of the company plus a date, not of each LOT — a
company that was listed, delisted and relisted cannot be expressed.

**Holdings on screen must belong to the account on screen** (22-Sep-2026, reported as
*"when the API fetch runs out in OADR97 Account it shows old holding of T059"*). `sheetHoldings`
is ONE un-keyed array, and every guard in `fetchSheetHoldings` — no gapi, **no token**, unknown
portfolio — returned **before** the line that clears it. The portfolio-switch effect cleared
`selectedStock`, `customCmp` and `transactions`, but not the holdings. So with an expired token
the switch fell into a 15-second retry loop while the PREVIOUS account's rows stayed on screen
under the new account's name — permanently, if the token never came back.

One account's positions under another account's heading is the worst failure this screen has:
every figure is plausible and nothing on the page contradicts it.

- **The rows are STAMPED** with the portfolio they were read from (`sheetHoldingsFor`, mirrored
  into a ref because `fetchSheetHoldings` closes over it and must test the CURRENT stamp).
  `ownedHoldings` is the gated array and is what the UI consumes — the grid, the totals, and
  **both Add Trade drawers**, which would otherwise offer one account's positions while saving
  a trade into another's ledger.
- **The cross-account clear runs before the guards**, on the silent path too. It is conditional
  on the portfolio actually differing, because a failed refresh of the account you are ON must
  not wipe the table you are reading.
- **A failed refresh is now visible.** The 2-minute auto-refresh passes `silent = true`, and the
  `catch` did nothing at all in that mode — a quota-exhausted account simply stopped updating
  and still looked current. It now marks the rows *"Not live — as at HH:MM"* with the reason and
  a Retry, and the rows stay (owner's decision: keep the figures, say they are old, rather than
  blanking a table over a passing blip). The full-page error card only takes over when there is
  genuinely nothing to show.

**"Shares held" is the position on the ACTION's date, not today's** (22-Sep-2026, reported as
*"look at goodluck india qnt as on 24/07/2026 it shows 210000 but when i am adding a bonus it
shows auto qnt of 200000"*). `heldFor` read `activeHoldings` — the **Holding tab**, which states
the position NOW — and the field is labelled for the action's date. Wrong by construction for
every back-dated corporate action, which is most of them. On Goodluck the bonus was dated
21-Aug-2026 and the 10,000 difference was a sell on **31-Aug**, after it; the hint offered
*"2:1 adds +4,00,000 → 6,00,000"* instead of *"+4,20,000 → 6,30,000"*. The Holding tab is also
only rewritten by an explicit Rebuild Holding, so it can lag True Entry on top of that.

- **`computeHoldingsAsOf` is the source**, the same shared FIFO replay the as-of report uses, so
  the drawer and that report cannot disagree. Memoised per **portfolio AND date** — it reads
  True Entry + Opening Holdings + the master, so typing in the date field must not spend a read
  per keystroke.
- **The as-of instant is the END of the action's day**, so a trade stamped that same date is
  INCLUDED: an allotment sits on top of whatever that day's trading left.
- **Until the replay lands it returns `null`, and the box stays empty.** Falling back to today's
  figure "for now" is the original bug with a delay in front of it — the user reads the wrong
  number and it corrects itself afterwards. Changing the date on a free-share line clears `held`
  for the same reason. The field says *"· as at dd/mm/yyyy"*, because the figure legitimately
  differs from the holdings grid and without the date on screen that difference reads as a bug.
- **`heldFor` has FIVE call sites** — the auto-fill effect, the identity change, the
  carry-forward when a line is added, the render, and the Type dropdown switching to
  Bonus/Split. The date parameter is optional (no `strict` here), so a missed one typechecks
  perfectly; `tmp-holdings-scope.ts` caught two that had been missed.
- **None of this moves a saved figure.** A stored RATIO is re-derived by every engine at the
  action's own date, so a split/bonus already saved with a wrong `held` is still filed
  correctly — what was wrong is the number on screen, the hint under it, and the `qty` written
  to the sheet, which a human reading that sheet would believe.

**The as-of read must NOT carry a cancellation flag** (22-Sep-2026, reported as *"2 mins in
still couldnt read the ledger"* — a bug introduced by the fix above, on the same day). The first
version's effect depended on a freshly-built ARRAY (`useMemo` returning `[...set]`, so a new
identity on every `lines` change, i.e. every keystroke) **and** on `asOfPos`, and its cleanup set
`cancelled = true`. Typing the ratio — the one interaction guaranteed to happen while the read is
in flight — re-ran the effect, cancelled the run that owned the request, and **discarded the
reply**; the key stayed in the issued set, so it was never asked for again. Stuck for good.

- **A late reply is not stale here.** It is keyed by portfolio and date, both immutable for that
  request, so writing it whenever it lands is simply correct. Closing the drawer resets every
  one of those maps, which is the only cancellation actually needed.
- **The effect dep is a PRIMITIVE** (`neededAsOfKey`, the sorted dates joined), so it fires when
  the SET of dates changes rather than on every keystroke — and `asOfPos` is not a dep, or every
  successful write re-runs it.
- **The catch is never silent.** A swallowed error leaves *"reading the ledger…"* on screen
  indefinitely, which is indistinguishable from a slow read. It records the reason, releases the
  key, and the hint offers **Try again** plus "type the shares held yourself" — the box is
  editable, so this is never a dead end.
- **FOUR states, not one**: loaded · in flight · failed · nothing held on that date. The first
  version showed "reading the ledger…" for all of them, including *never started* (no token),
  which is why a read that had given up looked like one still working.

**A LISTING DATE CHANGED NOTHING ON SCREEN, because the page never re-read the master**
(22-Sep-2026, reported as *"same glitch happening in kusumgar pvt ltd ... when i add trade in
kusumgar ltd it is assuming it for kusumgar pvt ltd"* and *"i added the esds equity trades and
now automatically it vanished from the app"*). Both companies had IPO'd, both rows had a
correct `Listed From` date, and **the engine was right the whole time** — a probe over the
owner's real rows returns ONE entry keyed by the listed ISIN, both spellings in one bucket,
730 days before the listing and 365 after, FY26 still filed unlisted. Nothing needed fixing
downstream of the read. The page had simply never done the read.

`Holdings.tsx` loads its master **once on mount, unforced**, and keeps it for the life of the
page; the only forced reloads were after a trade save, a CMP write or an import. So an edit made
in ANOTHER TAB — which is the owner's actual workflow, *edit the sheet, then look at the app* —
has no event in this app at all, and the company keeps its PE badge, its 730-day period and its
hand-entered valuation until a full browser reload. This is the same staleness already written
up for the Add Trade dropdown, reaching a different screen; the first fix gave the DRAWER a
forced read and left the page on its mount copy.

- **The trigger is `visibilitychange`**, because coming back to the front is the moment the edit
  finished. **Rate-limited to once a minute**, which is what makes it safe: one batched read of
  ONE spreadsheet, not the 13-portfolio fan-out the read-quota rule is about — but flicking
  between tabs must not spend a read per flick. The mount read stamps the same clock, or the
  first switch back spends a read on a master seconds old.
- **Forced**, or the 90s cache serves the master as it was before the edit — the same reason the
  sheet-writing engines pass `{ force: true }`.
- **The prices tab rides along**: a company that has just listed has no fetched price until the
  feed catches up, and until then it shows at its old unlisted valuation.

**And a Holding-tab row that predates a listing must SAY so.** The grid reads the `Holding` tab,
rewritten only by an explicit Rebuild, while the class badge beside each row is computed live
from the master. After a listing the two legitimately disagree: the row still carries the
pre-listing NAME and the position as at that rebuild, and it moves from the Private Equity
segment to Equity showing a figure that looks stale — because it is. Reported as a wrong
quantity ("Kusumgar Pvt Ltd · 1,04,371" on a position since sold). The note names the companies,
the old name, the canonical one and the listing date, and says filed years are unaffected —
which is the owner's stated fear about this whole feature and the doubt the row provokes.

- **The test is `normNamePrivate`**, not `normName`: the ledger row keeps the "pvt" token the
  listed canonical name does not, which is exactly the pair `normName` collapses into one entry
  and therefore exactly the rows that look wrong. A row already spelled like the listed company
  does not look stale and gets no note.
- **Only once the date has PASSED.** `listedFromTs` returns `Infinity` for an unreadable cell,
  which fails the `<= now` test — the conservative side, since a garbled cell must not claim a
  company has listed.
- Keyed by `entry.key`, so a company holding several rows is named once.

All nine source probes fire (`tmp-holdings-scope.ts`, 45), including dropping the listener,
un-forcing the read, dropping the rate limit, and swapping `normNamePrivate` for `normName`.

**A COMPANY THAT HAS LISTED STILL HAS AN EXCHANGE IDENTITY — and the detail page threw it away**
(06-Oct-2026, reported against `NATIONAL STOCK EXCHANGE OF INDIA Limited`: *"all it did was fetch
ISIN and not bse ticker"*). BSE `544937` sat correctly on the scrip-master row, the app read it,
and the page showed only the ISIN — while the class badge two elements away said **EQ** the whole
time. One company, two answers, and the undated one won the part the owner was looking at.

Three lines gated exchange identity on `peInfo`, which is `peEntry` — a **raw `e.assetClass`
read**. The entire design of `Listed From` is that the Private Equities row STAYS FOREVER, so
`assetClass` stays truthy forever and that gate could never re-open. The rule this file already
states (*"never `entry.assetClass` raw"*) existed; this was a site that had been missed, and it is
invisible from outside the app because the ISIN is not gated and keeps appearing.

- **Exchange identity is the DATED question** — `classOfEntryAsOf(scripEntry, Date.now())` now
  gates the NSE pill, the BSE pill and the Screener link, which have always had to agree.
- **`peEntry` is deliberately NOT dated, and that is load-bearing in the other direction.** *"Does
  this company have a hand-maintained row carrying a valuation and a Drive folder?"* is a true
  UNDATED fact. Dating it drops `driveHref` for every company that has since listed — its document
  folder is still its document folder — and relabels a hand-entered valuation as `CMP` whenever the
  feed has nothing: a company that listed since the last pass, a TradingView scan that was refused,
  a scrip `symbolsFor_` cannot resolve. The price fallbacks in `makePriceResolver` / `getRealCmp`
  keep their raw read for the same reason, and are checked LAST so a real quote always wins.
  **A BSE-only scrip is NOT permanently unpriced** — Yahoo drops `.BO`, but the daily pass hands
  `yahooFailed` to `fetchTradingViewBatch_`, and `tvTicker_` turns `544937.BO` into `BSE:544937`.
  That is where Rudra Ecovation's price comes from. Do not reason about `.BO` as though Yahoo were
  the only feed; it is the first of two.
- **The price label describes the NUMBER, not the COMPANY** (`peInfo && !cmpFromFeed`), which is
  the panel's own stated rule and it had drifted off it. With `peEntry` undated, a listed holding
  carrying a real fetched quote would have had that quote labelled `VALUATION` — and that is
  reachable on the very next price pass, not some distant future: TradingView prices `BSE:` codes,
  so even a BSE-only listed-from company gets a real quote. `priceSourceMap` is indexed exactly
  like `priceMap`, so "the feed has a price" and "`getRealCmp` returned it" are one question.
- **The diagnosis took three wrong turns worth remembering.** First guess: the ticker was typed on
  the Private Equities tab, which has no ticker column (`PeColumns` has no `nse`/`bse` — true, but
  not what happened). Second: the master row's ISIN didn't match, so `foldAssetClass` minted a
  ticker-less entry (the `!entry` branch is real; the row was correct). Third: a BSE-only scrip
  rendered no pill — the two pills are independent and a BSE-only scrip gets its own. Only reading
  the gate itself found it. **ESDS not reproducing was the clue, not a refutation**: it has no
  live PE row, which is its own problem.

Five probes fire (`tmp-holdings-scope.ts` section 7, 72 → 77). One of them exposed a suite fault
worth more than the assertion: the slice anchored on a **comment**, which `strip` removes, so
`indexOf` returned -1 and `slice(-1)` handed back the file's last character — every positive
assertion failed loudly and the one NEGATIVE assertion passed silently. Anchor source slices on
CODE, never on a comment.

**THE HISTORICAL HOLDING REPORT PRICES AT ITS OWN DATE** (22-Sep-2026, asked for as *"in
historical valuation report i want to add 2 columns current price and current amount … i take
historical holding as on 31st March 2025, for the stock it will provide the closing MP of that
day"*). `Current Price` and `Current Value` now sit beside `Invested Value` on the Reports page
and in all four export formats, which come free because they all render one `ReportDoc`.

The source is the **`Price History`** tab of the shared scrip master — daily un-adjusted closes,
one column per scrip, read by `loadPriceGrid`. This is the same grid the NAV chart values past
positions from, deliberately, so the report and the chart cannot disagree about what a stock was
worth on a given day.

`priceAsOf(grid, key, ts, maxCarry)` in `priceGrid.ts` is the single-date counterpart of
`fillColumn` — pure, no `gapi`, so the part that decides a number on a filed page is testable
without a browser. Two rules, each because the alternative is silently wrong rather than visibly
missing:

- **The session is found with `sessionIndexAsOf`, never by matching the date.** 31-March is a
  non-trading day most years — it was Ramzan Id in 2025 — and these reports are run for exactly
  that date. An equality match would report the whole book unpriced on the one day it is asked
  about, which reads as "these securities had no price".
- **A blank cell walks BACK at most 7 sessions and then gives up.** `null`, never 0 and never a
  fall back to cost: a 0 reads as a worthless holding and foots into the total as though it had
  been valued, and cost would make Current Value equal Invested Value and hide the gap instead
  of showing it. `MAX_CARRY_SESSIONS` is shared with `fillColumn` — divergence between the
  report and the chart is the disease here.

**Every reason a cell is blank is NAMED and COUNTED**, because a blank column and a zero column
are indistinguishable on a printed page and this file gets filed. Five footnotes, each fired only
when it applies: unlisted holdings, listed holdings with no close, a report date preceding the
history held, no price history at all, and — the one that matters most — **the totals no longer
tie**. `Total Current Value` covers only the priced rows, so the note states the rupee cost
sitting in unpriced positions and says the two totals are not comparable. Same discipline as the
Combined holding tab's shortfall note: an unexplained difference between two figures on one filed
statement is the thing nobody can debug six months later.

**Unlisted holdings are never priced** (owner's decision, 22-Sep-2026: *"unlisted shares let them
be"*). The scrip master carries ONE hand-entered valuation per unlisted company, which is a
statement about today; printing it against a 31-Mar-2025 position would date this year's number
to last year's statement. The test is `classOfEntryAsOf(entry, asOfTs)` at the REPORT's date, not
a raw `assetClass` read — so a company that has since listed is priced for the sessions it was
actually listed for, and its pre-listing years stay blank.

**A BLANK CELL MUST SAY WHICH KIND OF BLANK IT IS** (23-Sep-2026, reported against a real S713
run: *"a few stocks dont have a current value registered … there are stocks who's ipo didnt happen
so it's fine just mention in current value ipo didnt happen; you can see that a few stocks despite
the exceptions their current value was blank so look at it"*). 15 of 103 rows came back empty and
nothing on the page said which of them were EXPECTED. An ETF deliberately excluded from the price
feed, a pre-IPO allotment that has never traded, and a listed company the price script has never
managed to fetch all print an identical empty cell — and they have completely different remedies,
one of which is *nothing*.

The reason is now printed **in the Current Value cell**, not only in a footnote — `formatCell`
renders a non-numeric value in a money column verbatim, so this needs no new column type. Six
reasons, in `BLANK` in `Reports.tsx`, each with its label and the sentence the footnote prints:

| Cell reads | Means | Remedy |
|---|---|---|
| `Unlisted` | unlisted on that date | none — by design |
| `Price exception` | `Price Exception` set in the master | none — ETFs/liquid funds are marked this way |
| `Not listed` | **no NSE and no BSE code in the master** | none if the IPO has not happened; otherwise add the code and re-run the backfill |
| `No price history` | has a ticker, but no COLUMN in the grid | a real configuration gap — check `Price Status` |
| `No recent close` | has a column, no close within 7 sessions | suspended, delisted, or untraded |

- **The scrip-master reasons are decided BEFORE the grid is consulted**, and the order is
  load-bearing: a scrip with no exchange code is ALSO absent from the grid, so asking the grid
  first tells the owner to go debug the price script for a company that has not IPO'd. The
  specific fact wins over the general one.
- **`Not listed` is exactly the condition the price script skips on.** `priceHistoryLocked_` does
  `var syms = symbolsFor_(master, u.isin, u.name); if (!syms.primary) { noSymbol++; continue; }`
   — a scrip it cannot resolve to a symbol **never gets a column at all**. So "no ticker in the
  master" and "no column in the grid" are the same fact seen from two sides, and naming the
  former is what makes it actionable.
- `PriceAsOf.miss` (`no-column` / `no-close` / `before-history`) carries the grid's half of this.
  Collapsing those into one value is probed; so is asking the grid before the master.

**THE REPORT STATES ITS OWN PRICING SESSION, and that is what keeps the straggler note quiet**
(same report). The as-on date can resolve to a grid row that is nearly EMPTY — a holiday row, or
a top-up that ran before the close — in which case every scrip carries back by one session and
the per-scrip "priced from an earlier session" note fires on **86 of 103 positions**. A
disclosure that fires on 83% of the rows is one nobody reads, which is how every crying-wolf
diagnostic dies.

So `pricedOn` is the session the MOST positions came from — the report's real pricing date — and
it is stated once in the leading footnote (*"the close of 30-Mar-2026, the last session on or
before 31-Mar-2026 carrying market data"*). Only positions older **than that** are named
individually. Ties go to the LATER session, so a thin trading day cannot outvote the real one on
count alone. Both halves are probed.

**FILLING A PRICE-HISTORY GAP: `?hist=missing`, NEVER `?hist=full`** (23-Sep-2026, asked as
*"we need to figure out a way to add the price history of those stocks which were trading and
present on that day"*). `backfillPriceHistory()` was already there and is the wrong tool three
ways: it writes with `full = true`, which **rebuilds** the tab and discards anything older than
the two-year fetch window (the tab is the only copy); it refetches the whole ~330-scrip universe,
which does not finish inside Apps Script's 6-minute limit; and it **skips the very scrips that are
missing**, because `if (!syms.primary) continue` drops anything it cannot resolve to a symbol.

`backfillMissingHistory(deep, cap)` fetches the full range for the gaps only and **merges**
(`writePriceHistory_(cols, byDate, false)`). That false is the whole safety argument — `true`
there would rebuild the tab from the handful of scrips in the run and destroy every other column,
and it would look like a successful run. Pinned.

- **Bounded and re-runnable.** `HISTORY_GAP_CAP` (60) per call, `remaining` in the response, and
  the gap set is re-derived FROM THE TAB each time — so a second call continues rather than
  repeats. An unbounded run dies mid-write against the 6-minute limit.
- **`noSymbolNames`, not a count.** A scrip with no NSE/BSE code never gets a column, so no number
  of re-runs helps it; the master row needs the code, or the company has not listed. That list was
  being thrown away (`noSymbol++`) and is the only actionable half of the answer. The full pass
  now names them too.
- **`deep` is opt-in.** It also refetches columns that START later than the grid — the shape a
  scrip gets when it first appeared in a daily top-up (those fetch `1mo`). Not the default,
  because a company that genuinely listed recently also starts late and would be refetched every
  run for nothing.
- Surfaced as a button on the Reports holding result, offered **only** where a blank is
  `No price history` or `No recent close` — the kinds a fetch can fix. Beside a `Not listed` row
  it would be a button that cannot help. The price cache is dropped afterwards, and the summary
  says to generate the report again.
- **Editing the repo copy changes nothing until it is saved in the Apps Script editor.** The
  response carries `version` (`RESOLVER_VERSION_`) for exactly that reason — and it must be BUMPED
  when the file changes, or it proves nothing. It sat at `2026-09-08` through three later edits.
- **`parseHistory_` returned `null` for a rate-limit, a missing symbol and an empty series alike**
  (23-Sep-2026, on a real run that fetched **0 of 60** scrips and could not say why).
  `historyFailReason_` now reads the response code and the chart error, and `groupFailReasons_`
  returns them counted with an example symbol. *"40× rate limited (HTTP 429)"* and *"40× symbol
  not found"* are the same empty column with opposite answers: retry more slowly, versus fix the
  master row. A batch that is throttled sleeps 2s before the next one, or the whole run inherits
  the block and reads as "no data for any of these scrips".
- **A run that fetched nothing writes NOTHING.** Rewriting ~330 columns × ~500 rows to add zero
  cells is a large pointless write against the only copy of this history, and a partial failure
  inside it is unrecoverable.
- **A FULL rebuild that lost most of its fetches is DOWNGRADED to a merge**, and says so. `full`
  means every column not in this run's results disappears; the 0-of-60 failure through that path
  would have emptied the entire history. The caller asked to reset the tab, not to lose it.
- **"Nothing was missing" and "nothing could be fetched" are opposite outcomes**, and the first
  version of the summary printed the former for both — telling the owner there was no gap while
  79 scrips were queued and none had come back. `filled === 0` means nothing was FETCHED.
- **`/exec?probe=hist[&sym=…]` tells the three 404s apart.** The gap-fill reported
  `60× symbol not found (HTTP 404)` for WELL-FORMED symbols (`514010.BO`, and `firstToken_` means
  a `|`-joined BSE cell cannot produce that shape). Three unrelated faults give exactly that
  answer, so the probe always fetches **two known-good CONTROLS** — `RELIANCE.NS` and
  `500325.BO`, the same company on both exchanges — beside whatever is asked for:

  | Controls | Means | Answer |
  |---|---|---|
  | both fail | the candle endpoint is not serving this script at all | not about the scrips |
  | NSE passes, BSE fails | Yahoo will not serve `.BO` from here | BSE-only scrips need another source |
  | both pass, symbol fails | Yahoo has no candles for that company | per-scrip |

  A probe that tested only the failing symbol could separate none of them — which is precisely
  why the original 404 was useless. It reports the response code, the candle count and a 200-char
  body snippet, and carries `version` like every other probe.
- **Each failed scrip is reported WITH the symbol that was tried** (`Name  [514010.BO]`). A
  malformed symbol is invisible in a list of company names and is the first thing to rule out.
**YAHOO NO LONGER SERVES `.BO` HISTORY, AND THE CONTROLS ARE THE PROOF** (23-Sep-2026).
`/exec?probe=hist` returned:

```
RELIANCE.NS  200  23 candles   last 2026-09-23
500325.BO    404  0 candles    "No data found, symbol may be delisted"
514010.BO    404  0 candles    "No data found, symbol may be delisted"
```

`500325.BO` is **Reliance on BSE**, which is plainly not delisted — so this is the feed dropping
an exchange, not a data problem, and it explains all 79 failures at once (312 `.NS` scrips fetched
normally in the same run). **No amount of re-running the backfill will ever price a BSE-only
scrip from Yahoo.** This is exactly what the two known-good controls exist for: the same 404, with
no control beside it, was read for two days as "those companies are uncovered".

- **`bseOnly` is its own blank reason**, told apart from `noHistory` by `entry.bse && !entry.nse`.
  The old label sent the owner to the `Price Status` tab about a scrip nothing can ever fetch,
  which is worse than saying nothing. The Fetch button is not offered for it either.
- **The remedy where the company is ALSO on NSE is a scrip-master edit**: put the NSE symbol on
  the row and it goes out as `.NS`, which demonstrably works. Where it is genuinely BSE-only the
  price must come from elsewhere — `api.bseindia.com` is already reachable from this script (the
  corp-action scan uses it), which makes it the obvious candidate. NOT built.

- **A FULL rebuild PRESERVES the columns it could not refetch.** A real run fetched 312 of 391
  scrips (80%, so the downgrade guard correctly did not fire) and took the other **79 columns**
  with it — including history the tab already held. A feed 404 today is not evidence that
  yesterday's closes are wrong, and the tab is the only copy. `writePriceHistory_` now takes
  `keepKeys` — the keys this run targeted and failed — and carries those columns over.
- **The row read was misaligned, and it was a money bug.** It walked the DEDUPED column list
  while indexing the RAW header position (`vals[r][c2 + 1]`), so one duplicate or blank heading
  shifted every column after it and loaded one scrip's closes into another scrip's column. Found
  while adding `keepKeys`; now mapped per header column through `slotOf`.
- **Failures and successes are counted by EXCHANGE SUFFIX** (`failBySuffix` / `okBySuffix`). Two
  runs reported 79 identical `symbol not found (HTTP 404)` and neither could say whether the feed
  was refusing an exchange or those 79 companies were individually uncovered. All-`.BO` failures
  beside all-`.NS` successes settles it from the run itself. BOTH sides are reported, because
  one alone proves nothing.
- **The unknown-probe guard is the FIRST branch of `doGet`, and that position is load-bearing.**
  Placed last it was still SHADOWED: `?probe=hist&sym=514010.BO` against a deployment predating
  that probe skipped the (absent) hist branch, fell to `if (e.parameter.sym)` and answered with
  the SYMBOL RESOLVER — a well-formed reply to a question nobody asked, mistaken for the probe's
  own answer twice in a row. Refusing early is the only placement that cannot be shadowed.
- **`/exec?probe=bse[&code=…]` comes BEFORE any BSE parser is written.** Several historical
  routes are plausible (`StockPriceCSVDownload` in two date formats, `StockReachGraph`, plus a
  `HighLow` sanity call) and only the live service can say which exist and in what shape. The
  probe fetches each with the header recipe the corp-action scan already proved past BSE's WAF
  (`User-Agent` + `Origin` + `Referer`), reports the status code and the first 300 bytes, and
  **parses nothing**. A parser written against a guessed shape is the hand-typed fixture this
  repo keeps being bitten by. It probes a known-good control (500325 = Reliance) alongside the
  code asked for, for the same reason `probe=hist` does, and its verdict separates *403, the WAF*
  from *404, the route is gone*.
- **Every diagnostic has an EDITOR-RUNNABLE wrapper** — `runBseProbe()` / `runHistoryProbe()`,
  no trailing underscore. A trailing underscore makes a function PRIVATE in Apps Script and it
  then never appears in the editor's Run dropdown, so every probe here was reachable only through
  a DEPLOYMENT — and deploying (not saving) is the step that had not happened on three consecutive
  attempts, each of which answered about the old code. They `Logger.log` their result, because the
  editor shows no return value.
**`PROBE_URL_` + `runUrlProbe()` answers "is this reachable FROM APPS SCRIPT" for any candidate
source.** Paste a URL into the constant, press Run. It tries a plain and a browser-shaped request
and always captures the body: **both failing identically is an IP rule and no header will fix it;
one succeeding is a header rule.** That distinction is the entire lesson below, and every new
source has to be asked from Google's IPs rather than from a browser. Deliberately EDITOR-ONLY and
never a `doGet` route — the web app is deployed "Anyone", and a fetch-any-URL endpoint on it would
be an open proxy.

**SAMCO REPUBLISHES THE BHAVCOPY AT A DETERMINISTIC URL** (24-Sep-2026), which is what makes a
backfill expressible at all:

```
https://www.samco.in/bse_nse_mcx/datacopy/<base64, padding stripped, of>
/var/www/html/samco/public_html/Downloads/bhavcopy_data/YYYY-MM-DD/YYYYMMDD_BSE.csv
```

`samcoBhavUrl_(date, segment)` builds it, and `tmp-yahoo-symbols.mjs` pins it against a link the
owner really downloaded — the same fixtures-from-real-output rule the parsers follow. The date
appears TWICE in two formats, so padding one and not the other produces a URL that looks entirely
plausible and 404s on every date, which is indistinguishable from the source being blocked. Five
probes fire, including leaving the base64 padding on.

**CONFIRMED REACHABLE, 24-Sep-2026.** All three probe dates returned 200 `application/csv`:
30-Mar-2026 (462 KB / 5,104 rows), 23-Sep-2026 (457 KB / 5,061), and 01-Apr-2016 (224 KB / 2,792)
— so the 2016 claim is real and a deep backfill is possible. The header is BSE's canonical
bhavcopy:

```
SC_CODE,SC_NAME,SC_GROUP,SC_TYPE,OPEN,HIGH,LOW,CLOSE,LAST,PREVCLOSE,NO_TRADES,NO_OF_SHRS,NET_TURNOV,TDCLOINDI
```

**`SC_CODE` IS the BSE scrip code**, which is exactly what the scrip master's BSE column holds and
what `symbolsFor_` builds `514010.BO` from — so the join is an exact numeric match. No name
matching, no prefix rule, and no THIRD resolver to drift out of step with the two that already
disagree. That was the largest risk in the idea and it is absent.

`CLOSE` is the day's actual traded close, un-adjusted — the same basis the grid already holds
(the .gs deliberately un-adjusts Yahoo's splits), so no adjustment is needed on the way in.

**`backfillFromBhavcopy(from, to, cap)` is the backfill, and ONE rule shapes it: the write that
would hang the sheet.** `writePriceHistory_` reads the whole tab, rebuilds it in memory and writes
it all back — ~196,000 cells once these columns exist. Calling it per day-file, five hundred
times, is the failure mode. So a run fetches MANY days (`BHAV_DAYS_PER_RUN`, 40), accumulates them
in memory, and writes **once**. `remaining` says whether to run it again; `runBhavBackfill()` is
the editor wrapper and walks back two years.

- **Fill-only** (`writePriceHistory_`'s fifth argument). A cell already carrying a close is left
  alone, so the bhavcopy backfill and the Yahoo top-up can never contend for one — and a re-run
  changes nothing, which is what makes the backfill resumable with **no stored state**: the work
  left is whatever is still blank. The flag must stay optional, or the top-up could never correct
  a value it had previously written. Both directions probed.
- **A date with no file is a holiday**, not an error. No trading calendar to keep.
- **Resume is a recorded high-water mark, not a test on the tab**, and the first real run is why.
  350 targets, 13,161 closes over 38 sessions — about 346 a day, because roughly four scrips
  simply do not trade. So "all targets filled" almost never holds and every completed day would
  have been refetched; "any target filled" is useless too, since 350 of the targets are ALSO
  Yahoo-fed and carry values whether or not the bhavcopy ever ran for that date. Neither can be
  read off the tab. The mark is written AFTER the single write, so a run that dies mid-fetch is
  repeated rather than skipped, and it is a HINT only — fill-only means a wrong or cleared mark
  costs fetches and nothing else. `resetBhavBackfillMark()` starts it over.
- **Fetching stops on a CLOCK, not a day count** (`BHAV_FETCH_BUDGET_MS`, 3.5 minutes), and the
  day cap is the secondary limit. A cap tuned to one measurement is a guess about the network:
  40 days took 104s on the first run (~2.6s a fetch), and 90 days had not finished in EIGHT
  MINUTES on the second, because the source slows as a run goes on. The clock is what makes a run
  LAND — exceed Apps Script's limit and every fetch already paid for dies in memory with the
  process. The response says which limit stopped it (`stoppedOn`). A timeout still costs only
  that run's fetches, because the single write is at the end and the resume mark advances only
  after it.
- **Header-driven, never positional.** `CLOSE` is column 8 of 14 and its neighbours are `LOW`,
  `LAST` and `PREVCLOSE` — every one of which would read as a plausible price. The suite's first
  fixture used a REAL row where `CLOSE` and `LAST` happen to be equal, so a probe swapping them
  came back **silent**; there is now a row whose columns are all distinct.
- **`SC_TYPE` is `STK` in 2026 and `Q` in 2016.** An equity filter that knew only `STK` would
  silently drop every row of the older half of the backfill. Pinned with a real 2016 row.
- **The CSV split is quote-aware.** `SC_NAME` is quoted and can contain a comma, which on a naive
  split shifts every later column left — so `CLOSE` would silently come back as `PREVCLOSE` for
  exactly those rows.
- **Leading zeros are normalised on both sides**, because the master stores the code as typed and
  the file pads it.
- **`bhavTargets_` computes the key exactly as `priceHistoryLocked_` does**, or the backfill would
  open a SECOND column for a scrip that already has one.

**THE DAILY TOP-UP IS A FALLBACK, AND THE ORDER IS THE WHOLE DESIGN.** `dailyBhavTopUp()` runs
at **20:30 IST — AFTER the Yahoo pass at 19:30** — and `writePriceHistory_` is fill-only. So for
any scrip Yahoo can price, Yahoo's close is already in the cell and the bhavcopy finds it occupied
and leaves it: nothing changes while Yahoo is healthy. If Yahoo drops `.NS` as it dropped `.BO`,
the blanks simply start being filled from here. A fallback that needs **no precedence rules**,
because "first writer wins" already is one. Reversing the two hours would silently make the
bhavcopy primary for all 350 scrips.

- **Three sessions, not one.** A missed run, a holiday, or a bhavcopy published late must
  self-heal without anyone noticing — the same reason the Yahoo pass re-fetches a whole month.
  Re-covering a filled day costs a fetch and writes nothing; three files a day is the deliberate
  price of a gap that would otherwise need a human to spot it.
- **It must NOT share the backfill's resume mark.** That mark points at the oldest date reached
  walking backwards; the top-up walks the newest few. Sharing it would make each undo the other's
  progress, so the top-up saves, clears and restores it around its own call.
- **A REFUSAL IS NOT A HOLIDAY, and they arrive looking nearly identical.** An hour after the
  backfill's ~500 fetches, dates that had returned 460 KB of `application/csv` began answering
  **200 with `text/html` and zero bytes** — the source throttling us. Counted as a market holiday
  that is invisible, and in a DAILY job invisible means it stops working until a report comes back
  blank. `refused` is counted separately, the note says so outright when refusals dominate, and
  **the resume mark does not advance on such a run** — otherwise it would step past days that were
  never read and fill-only would never revisit them, which is the one way this design could lose
  data rather than just time.
- **NSE has its own parser, `parseBhavcopyNse_`**, because the file is a different shape:
  `SYMBOL,SERIES,OPEN,HIGH,LOW,CLOSE,…,ISIN`. It carries **ISIN**, which is a stronger join than
  anything the BSE file offers — the grid keys on `isin || …`, so an ISIN match IS the identity
  rather than a lookup through a ticker two series can share. SYMBOL is the fallback for a holding
  whose master row has no ISIN, and on **that path** `SERIES` is a hard filter
  (`EQ`/`BE`/`BZ`/`SM`/`ST`), because one ticker spans several series in one file.
- **NSE was never wired blind.** The NSE bhavcopy keys on a `SYMBOL`
  string, not the numeric `SC_CODE` the BSE join uses, so `runSamcoProbe()` reports the NSE
  file's header too — the parser gets written against the real columns, like everything else here.

**YAHOO DOES NOT CARRY THE NSE SME BOARD, AND THAT IS WHAT THE NSE SIDE EXISTS FOR** (wired
24-Sep-2026). After the BSE backfill the 31-Mar-2026 report's unpriced cost fell from
₹57,02,14,244 to ₹10,04,59,370.88 and every *"BSE only — no feed"* row priced. What remained was
15 scrips whose master rows carry a perfectly good **NSE** symbol and which Yahoo still 404s —
`OBSCP`, `SSEGL`, `PARTH`, `HAPPY`, `ANAWIL`, `CURIS`. The real file settles it: every one is
series **`SM`** (SME board) or **`ST`**, beside 312 mainboard `.NS` scrips that fetched normally
in the same run. The master was never wrong; Yahoo's SME coverage is.

- **`bhavTargets_` used to `continue` on a row with no BSE code**, which dropped every NSE-only
  scrip before anything else could run. It now returns `byIsin` / `bySymbol` beside `byCode`.
- **Each segment walks its OWN resume mark** (`bhavMarkKey_`), and BSE deliberately keeps the
  original unsuffixed key. They are at different depths — BSE has reached the bottom of the
  two-year range, NSE starts from today — so one shared cursor would have each undo the other's
  progress, and switching BSE to a new key would re-pay ~500 completed fetches to write nothing.
  The BSE pass now terminates immediately and NSE inherits the whole clock budget.
- **`byDate` is MERGED, never assigned.** Both segments accumulate into one map for one write, so
  `byDate[ymd] = pr.closes` drops every close the other segment already put there — silently, and
  only for the dates both covered.
- **The daily top-up clears EVERY segment's mark**, not just BSE's. Leaving NSE's in place makes
  it resume from the bottom of the NSE backfill and cover dates two years old instead of
  yesterday's.

**A BLOCK DEAL CARRIES THE EQUITY'S OWN ISIN, AND IT IS A MONEY BUG** (found 24-Sep-2026 in the
real file, before shipping). The ISIN path deliberately carries **no** series filter, reasoned
from gold bonds: `SGBJUN28` has its own ISIN, and refusing its `GB` row would leave a genuinely
held security unpriced. That reasoning does not extend to every non-equity series, because series
**`BL`** — the block-deal window — is not a security at all and shares the equity's ISIN outright:

```
SANOFI,BL,3052,…,3052,…,3500000,…,INE058A01010      ← block deal window
SANOFI,EQ,3075,3220.9,3075,3132.7,…,INE058A01010    ← the actual close
SEDEMAC,BL,3010,…,3010,…,4879838,…,INE00XB01019
SEDEMAC,EQ,2998,3350,2998,3313.6,…,INE00XB01019
```

`BL` precedes `EQ` in the file, so plain first-writer-wins stored **3052 against Sanofi and 3010
against Sedemac** — 9% low, on the only copy of this history, and entirely plausible on the page.

The fix is **precedence, not a filter**: an equity-series row always beats a non-equity one, and
among equals the first still wins. Filtering the ISIN path instead costs the gold bond; leaving
it costs 9% on two live holdings. Both directions are probed, as is a `BL` row arriving *after*
the `EQ` one. **This is the whole argument for "fixtures from real output, never hand-typed"** —
the hand-built fixture had no block-deal row in it and the suite was green.

**Whether Apps Script can REACH it is a separate question** and `runSamcoProbe()` asks it, over
three dates: the session the owner's own report priced at (30-Mar-2026), a recent weekday, and
2016 (their page claims that far back, and a backfill depends on it). It reports the first two
lines of whatever comes back, because the CSV header is what the parser gets written against.

**BSE HAS NO FREE DAILY-CLOSE ROUTE FROM APPS SCRIPT. CLOSED 24-SEP-2026 — DO NOT RE-TRY IT
BLIND.** Three probe rounds, and the conclusion is evidenced rather than assumed:

| Route | Result |
|---|---|
| `StockReachGraph` | 200 with real data, but **intraday only** — flags 0/2/3/4/5 return byte-identical payloads (13,387 RUDRAECO / 31,172 RELIANCE), all one session 09:15→16:01, 390 rows being one trading day minute by minute. There is no period parameter |
| `StockPriceCSVDownload` | 200 with a **zero-byte** body on six parameter shapes — exists, rejects silently |
| Bhavcopy (`www.bseindia.com/download/`) | **403 `<TITLE>Access Denied</TITLE>`**, byte-identical (484 / 431) across three header profiles and both filename conventions |

The bhavcopy 403 is the one that ends it: an identical block page whatever headers are sent is an
edge WAF refusing by **IP**, and Google's datacentre ranges are what Apps Script fetches from.
`api.bseindia.com` answers this script perfectly — the corp-action scan has used it for months —
so this is one host's rule, not BSE blocking us.

**The owner's own browser is NOT blocked**, which is the useful asymmetry: a bhavcopy downloaded
by hand imports fine, and an as-of report needs a handful of specific dates rather than 500.

What is NOT worth re-trying: more header permutations, more parameter shapes, more filename
conventions. What WOULD change the answer: a fetch from an IP that is not Google's.

- **Superseded by the above; kept for what each round proved** (24-Sep-2026, three rounds):
  `api.bseindia.com` answers this script on every route, so its WAF is not the obstacle;
  `StockReachGraph` has **no period parameter** — flags 0/2/3/4/5 return byte-identical payloads
  (13,387 for RUDRAECO, 31,172 for RELIANCE) all stamped the same session 09:15→16:01, 390 rows
  being one trading day minute by minute, so it is an intraday chart and nothing else;
  `StockPriceCSVDownload` answers 200 with a **zero-byte** body, existing but rejecting its
  parameters silently; and the **bhavcopy is 403** on every date and both filename conventions —
  from `www.bseindia.com`, a DIFFERENT host from the `api.` one that works. Round two could not
  say why, because it captured the response body **only on a 200** and so discarded the one piece
  of evidence a 403 carries. Round three varies the HEADERS against the download host and always
  captures the body. If it also fails, BSE has no free daily-close route reachable from Apps
  Script, and the answer is to record closes FORWARD from the quote feed rather than backfill.
- **A COMMENT STRIPPER CAN EAT REAL CODE, and that is worse than not stripping.** The suite's
  `strip` matched `/*` anywhere, so the Accept header `'application/json, text/plain, */*'`
  opened a phantom comment at the `/` of `*/*` and the strip deleted every line to the next real
  `*/` — removing a whole function and failing three assertions that had nothing to do with the
  change. The opener must not be preceded by `*`. This is the mirror of the trap already written
  up for scanning RAW source: one makes documentation look like code, the other makes code
  disappear, and both make a source assertion pass or fail for reasons that are not in the code.
- **`RESOLVER_VERSION_` must be bumped on EVERY change to the file**, not once per session. It was
  bumped early, then three further edits shipped under the same string — so the marker said the
  deploy had taken while the deployed code was missing the probe being tested.
- **An UNRECOGNISED `probe=` is refused, not ignored.** Every probe branch is an exact match, so
  `?probe=hist` against a deployment predating that probe fell through and ran `updatePrices()`,
  answering `{ok:true, updated:…}` — which reads as a probe that worked. It now names the probes
  that deployment actually has, which is how "the editor has newer code than the deployment"
  becomes visible instead of guessed at. Every response carries `version`, the default one included.

**A TAXABLE CROSS-PORTFOLIO TRANSFER IS AN ORDINARY BUY, AND THE LEDGER IS RIGHT TO SAY SO**
(23-Sep-2026, asked as *"in the app you have mentioned it in buy its good but for the ui purpose
only also add a transfered small logo"*). `transferHolding.ts` has two modes and they date and
label their rows differently — deliberately, and the difference matters:

| | OUT leg | IN leg | Types |
|---|---|---|---|
| `buildTransferRecords` (cost-carrying) | `transferDMY` | **`l.acquiredDMY`** — the ORIGINAL acquisition date, so the holding period survives | `Transfer Out` / `Transfer In` |
| `buildSaleRecords` (taxable) | `transferDMY` | `transferDMY` — the period genuinely restarts on a purchase | `Sell` / `Buy` |

So a taxable transfer's receiving row is indistinguishable from any other buy, because it IS one.
`isTransferLeg(type, notes)` marks it for DISPLAY off the four note phrasings the tool writes
(`Transferred to/from`, `Bought from`, `Sold to`), and the trade book shows a `Transferred` badge
beside the type badge — suppressed where the type already says `Transfer In`, which would read as
a duplicate.

- **Nothing but the badge may consult it.** `isTransferType` stays exactly as it was — the two
  real transfer types and nothing else — and no engine imports `isTransferLeg`. Keying valuation,
  tax or the replay off a NOTE would let a hand-typed note move filed figures. Probed by making
  `holdingsCalc.ts` import it.
**A TRANSFER HAS TWO DATES, AND ONLY THE HOLDING SNAPSHOT MAY READ THE SECOND** (23-Sep-2026,
reported as *"manbro was bought as a LT so if wanna do the calculation we have to put the
aquisition date so CG can apply correctly but it was a transfer so it wont be a part of historical
holding on the aquisition date but rather a part of transfer to demat date"*).

A transfer leg is dated at the ORIGINAL acquisition so the holding period survives — which put the
shares in the receiving book months before they arrived. Two questions, two dates:

| Date | Answers |
|---|---|
| the row's own **Trade Date** | short/long, cost basis, which FY the gain falls in |
| the new **`Transfer Date`** column | which account held the shares on a given date |

`ReplayTrade.effTs` is `max(ts, Transfer Date)` and **only `computeHoldingsAsOf`'s window test
reads it**. The lot is still stamped `ts`, and the FIFO sort still runs on `ts`, so no holding
period, no cost basis and no capital-gains figure moves. Scope is the Historical Holding Report
ONLY — the owner's decision, 23-Sep-2026; the FY-end holding tabs and the register are untouched
and will disagree with it for a transferred holding until that is revisited.

- **It must be stamped on BOTH legs.** Gating only the incoming side turns a double-count into a
  HOLE: the source book has already dropped the shares at its own row date, which on a back-dated
  transfer is the acquisition date, so neither account would show them.
- **It must never be headed `Demat Date`.** `headerKey`'s `/demat|dmat|dp charge/` rule claims
  that for the DP-CHARGE column, so the date would be read as a rupee amount and join the cost
  basis. Tested immediately after the trade-date rule; `Transfer Date` / `Transferred On` /
  `Received On` all map, in any case.
- **It is the one column resolved through `headerKey` rather than `col()`'s exact `indexOf`.**
  Every other column is written by the app; this one gets typed in by hand on an existing sheet,
  because the transfer tool cannot retro-fit a leg already on the ledger. An exact match would
  drop `Transfer date` in silence, and silence here reads as "the feature did nothing".
- **`rebuildHoldingTab` CREATES the column and NAMES the rows that still need a date** (owner's
  request, 23-Sep-2026: *"can't you do it when i rebuild holding you can add columns"*). Finding
  the first free cell of row 1 and typing the header exactly is the fiddly half of the job; the
  date itself cannot be inferred, so the cells stay blank and `transfersNeedingDate` goes on the
  rebuild badge with both portfolios named. Only when the ledger HAS a transfer leg — a column on
  a portfolio that never transfers anything is clutter, and clutter is how a real one stops being
  noticed. Wrapped so it can never fail the rebuild, like the CMP write. The rebuild's read
  widened to `A:Z` for the same reason the as-of one did: `Notes` is what identifies a transfer
  leg written as a plain `Buy`.
- **`colA1` has ONE definition**, in `tradeRowSchema.ts`. Two writers now append a header (the
  trade writer and the rebuild) and `holdingsCalc` cannot import `manualTrades` — that module
  imports IT. A second copy that disagreed would put the header one column off and orphan the
  data under it.
- **`isTransferLeg` reaches the rebuild, and only as a LIST.** It is called exactly once, to
  collect the rows needing a date; `xfer` — which decides whether the same-day square-off leaves
  a row alone — stays on the TYPE. Both directions probed: classifying the row from the note, and
  letting the register import it at all.
- **A row without one is unchanged**, exactly as a row without a `Ratio` keeps its stored
  quantity. Every row written before 23-Sep-2026 has none.
- **The read range had to widen.** `computeHoldingsAsOf` read `True Entry!A:T`, which could not
  see `Notes` at U either — a column the reader cannot reach is the same failure as a column with
  the wrong heading.
- **What it holds back is NAMED**, in both directions: shares not here yet, and shares not gone
  yet. A position that quietly disappears off a holding statement is the failure this column
  exists to prevent, and it must not create a second one. Narrowed the same way the rows are, so
  a scoped report never names a holding it did not list.
- Two probes here came back SILENT at first: `rebuildHoldingTab` carries a byte-identical FIFO
  sort and BUY push, so a file-wide regex was satisfied by the wrong function while the as-of
  replay was genuinely broken. The assertions are sliced to `computeHoldingsAsOf`. All 11 fire.

**KNOWN LIMIT, disclosed rather than defended against.** The grid holds TRUE un-adjusted closes,
so a carry crossing a split or bonus ex-date states a pre-adjustment price beside a
post-adjustment quantity — a 10:1 split overstates the value tenfold. `fillColumn` takes a
`boundaries` set for exactly this, but building one needs the scrip's event replay
(`navTimeline.ts`), which a report priced at a single date does not have. So `carried` comes back
per scrip and the footnote **names each carried position with the session it was priced from**.
Wiring a half-populated boundary set would look like protection and provide none — the same trap
as the discriminating name slot that was tried and removed.

Three more things, each a way to get it wrong that costs nothing to get right:

- **The pricing is NOT inside `computeHoldingsAsOf`.** That function is also what the Add Trade
  drawer calls for "shares held as at this date", memoised per portfolio and date; a ~165k-cell
  grid read in there would be paid on every back-dated corporate action, and the quota fault
  would be attributed to anything but this. The report reads the grid itself, once, on an
  explicit Generate.
- **`makeColumnResolver` moved to `priceHistory.ts`** and `navTimeline.ts` imports it. Both have
  to map a holding to a grid column and they must agree; a second copy is how this repo ended up
  with four hand-kept spellings of one read range.
- **The holding document is landscape, and the master is loaded for every holding run** — seven
  columns no longer fit upright, and the price columns need the master whatever the scope. A
  failed master read still only REFUSES a scoped run: an unpriced consolidated report beats no
  report, and a failed grid read degrades to unpriced rather than throwing.

**Keyboard shortcuts.** `SHORTCUTS` in `src/lib/shortcuts.ts` is the single registry: it drives
the key handler **and** the `?` help overlay, so a working-but-undocumented key is not
expressible. Three rules:

- **No Sheets-writing action may ever be bound.** Rebuild Holding, Sync Capital Gains, the
  Capital Gains register and Transfer stay click-only — a stray keypress must not start a sheet
  write. `tmp-shortcuts.ts` asserts it.
- **Escape is NOT in the global handler.** Four components already own an Escape each and listen
  on `document`; a fifth would close two things on one press. Overlays get Escape, the focus trap
  and focus restore from `ModalShell` instead.
- The handler ignores any event whose target is an `input` / `textarea` / `select` /
  contenteditable, and anything held with Ctrl / Cmd / Alt (those belong to the browser). Single
  letters were chosen *because* the browser owns Ctrl+T/W/N/P/F/D/L — every one a view here.

Actions whose state lives in `Holdings` (Add Trade) are forwarded as a DOM event rather than
hoisting that state into `App`; `/` focuses the filter by `HOLDINGS_SEARCH_ID`, and because that
input only exists **inside** a portfolio it navigates there first.

**Lists and tables: `src/lib/rowNav.ts`.** Every control in the app is a real `<button>`, so Tab
already reaches it and the global `:focus-visible` ring in `index.css` shows where it is. What Tab
cannot do is a 300-row grid — one tab stop per row means 300 presses to get past the table — so a
row list gets the **roving-tabindex** treatment: exactly one tab stop (the active row), ↑↓ inside,
Home/End/PageUp/PageDown, Enter to activate. `l` jumps focus to the first row or card on screen.

Rules that have each already cost something:

- **One `useRowNav` call, one `containerRef` attached.** `focusIndex` finds its rows by querying
  *inside* the container, so a list whose rows carry `rowProps` but whose container never got the
  ref is focusable, reachable by Tab, and **silently dead to every arrow key**. Shipped exactly
  that way once during this change (the portfolio cards). `tmp-rownav.ts` asserts the counts match
  per file, and that assertion was probed by deleting a ref and confirming it fails.
- **`rowNavIntent` must never claim Tab.** The handler `preventDefault()`s anything that is not
  `none`, so claiming Tab would trap the user inside the table with no keyboard way out — the
  exact opposite of the feature.
- **Ends clamp, they do not wrap.** One ArrowDown teleporting from the last row to the first is
  indistinguishable from a mis-tracked index.
- **Enter activates everywhere; Space only on the portfolio cards** (card-shaped things read as
  buttons) **and on a trade row while selecting** (Space *is* the checkbox key). Everywhere else
  Space stays page-down, which is what a reader expects of a table.
- **A clickable card must not take `role="button"`** — it contains buttons, and a button role with
  interactive descendants is invalid ARIA, which is worse than no role. `tabIndex` + `aria-label`.
- **A sortable `<th>` must not take `role="button"` either** — that would replace its
  `columnheader` role, and `aria-sort` is only valid on a columnheader. `tabIndex` alone.
- The active index is re-synced from `onFocus`, not only from our own key handling, or Shift+Tab
  from below (and `l`) leaves the tab stop pointing at a row that is not the focused one — after
  which the next ArrowDown jumps.

**The trade book's row gestures.** Outside edit mode the expense/note breakdown opens on
**double-click**, not click — it used to fire while simply reading down the ledger. Edit mode
keeps its SINGLE click (selecting rows and opening the row editor are the point of that mode;
double-clicking a checkbox would be absurd). **Enter still opens the breakdown from the keyboard**
and must stay: there is no keyboard double-click, so binding it to `onDoubleClick` alone makes the
breakdown mouse-only and quietly undoes the keyboard-navigation work above.

**Edit Entry, opening lots: Amount ↔ Cost/Share.** They update each other through Quantity.
`Amount ÷ Qty → cost/share at r6`; `Qty × cost/share → amount at r2` — the asymmetry is the
convention, not an oversight: rounding a RATE to paise drifts the whole FIFO basis and the drift
only surfaces later as a wrong gain. A quantity edit recomputes whichever money field was NOT
typed last, so correcting a qty typo keeps the figure just entered. Two things it must not do:
divide by a blank/zero quantity (that puts `Infinity`/`NaN` in the form and then the sheet), and
re-derive cost/share on open — Amount is seeded for display only, because a 2-dp money figure
divided back does not generally return the r6 rate it came from. The save path is unchanged: only
`qty` and `costPerShare` are written.

The **trade book** deliberately uses plain tab stops instead of the hook: `sortedTxs` is computed
inside `renderStockDetailView`, *below* the `if (selectedStock)` early return, so a hook keyed on
its length cannot be declared without hoisting state out of the largest component in the app. It
is also a bounded per-stock list. Residual, on purpose: Tab walks every trade row.

`q` is Back, and it calls `goBack()` — `runDeepestStep()` — **not `history.back()`**. `appBack.ts`
only arms its trap history entry once a view has registered a step, so a `history.back()` fired
before that walks **out of the SPA**, which is the bug that module exists to prevent. Running the
step directly consumes no history entry, cannot navigate away, and is a no-op at the Dashboard
exactly as a Back press is. It reads like pointless indirection — which is why a tidy-up would
collapse it — so `tmp-shortcuts.ts` asserts it, over comment-stripped source (the rule is stated
in a comment beside the code it guards, and a naive scan reports its own documentation as the
violation).

**Sheets writes.** Writers are header-aware — locate columns by header name, never by position.
Read dates as **serial numbers**, not display strings (mixed/US formats misparse). True Entry has
no ISIN column, so an unlisted holding's identity is its name. When a classification cannot be
made (e.g. the Private Equities tab failed to load), **refuse to write rather than guess** — an
unlisted sale held 12–24 months would otherwise land in the tax ledger as long-term, and nothing
downstream can detect it. Roughly 40 Sheets read sites still swallow their errors.

**Asset classes.** Four hand-maintained tabs of the shared scrip master name the non-listed
holdings — `Private Equities`, `AIF`, `Mutual Fund`, `Bonds` — and `ASSET_CLASSES` in
`src/lib/privateEquities.ts` is the single registry of what each one means. Adding a class is
**one entry**: the segment toggle, report scopes, badges, the register-a-company buttons, the
fold-in loop and the writer all derive from `ASSET_CLASS_IDS`. PE and AIF are off-market and
long-term at 730 days; **Mutual Fund and Bond both have `ltDays: null` on purpose** — for MF
because equity-oriented is 12 months with STT, post-Apr-2023 debt is always short-term at slab
and other/specified is 24; for Bond because a listed bond is 12 months but an unlisted bond or
debenture transferred on/after 23-Jul-2024 is **always** short-term at slab under s.50AA, so no
single day count is right. The bond rule is a **deliberately open decision**, not an oversight.
`ltDaysFor` therefore returns `number | null` and **with no `strictNullChecks` a `days >= null`
comparison compiles and coerces to `>= 0`, filing every such sale as LONG TERM under a green
build** — every caller needs an explicit null branch. The capital-gains engines refuse those
sales and report them in `unclassified`; the register's charge-conservation guard must exclude
their charges too, or it fires and no register writes at all.

When an unlisted holding LISTS, do not move it off its tab — give the row a `Listed From`
date instead; see the listing section above.

`offMarket` is **false** for MF and Bond: it only ever *offers* the charge boxes, and forcing it
true would zero real exchange charges out of a cost basis with nothing downstream able to detect
it. Note `updatePrivateEquityCmp` still reads and writes **only** the Private Equities tab, so an
AIF / MF / Bond CMP cannot be saved from inside the app — it fails safe (never the wrong tab) and
Holdings now says which tab to type it into, but the price must go in the sheet by hand.

**Two scrip resolvers, and they do NOT agree.** The app's `lookupScrip` and
`apps-script/YahooPriceUpdate.gs`'s `symbolsFor_` both map a held scrip to a scrip-master row,
by different rules — so a broker's truncated name (`ANAWIL WIRE& ENGINEERI`) resolved in the app,
which showed the right NSE symbol on the detail page, while the price fetch reported "No exchange
symbol" and the CMP silently went stale. **The trap is that the app is the thing you look at**:
the sheet looks correctly configured because, for the app, it is.

**The Holding tab LAGS the scrip master, and that is the trap.** It *does* have an ISIN column
(`holdingsCalc.ts:772`), but the cell is filled only for a scrip that **resolved at the last
Rebuild Holding** (`holdingsCalc.ts:648`; the ledger carries no ISIN of its own, `col("ISIN", -1)`),
and the tab is rewritten **only** by an explicit rebuild. So fixing a scrip in the master makes the
app resolve it *instantly* — the detail page reads the master live, and `displayIsin` falls back to
`scripEntry.isin` — while the price script still sees the pre-fix Holding row: **no ISIN, and the
broker's raw truncated name.** Name matching is all that is left, precisely for the scrips somebody
just fixed and is watching for a price on.

**A stale Holding tab is diagnosable without the sheet**: if a `Price Status` miss is reported
under the *broker's* name rather than the master's canonical name, that row predates the master
entry — a rebuild would have written `r.entry.canonicalName`. Three gaps in the name path have been
closed, and the order they were found in is the lesson — each looked like the whole bug:

1. the script **skipped the alias column** — so adding an alias fixed the app and nothing else;
2. it never indexed the **NSE/BSE symbol as a lookup key**, though the app does
   (`scripMaster.ts` builds its alias list as `[...bseParts, bsecode, nse, ...aliasCol]`);
3. it had no **truncated-prefix** rule. `PREFIX_MIN` is 6 on **both** sides deliberately —
   divergence is the disease here, so a "better" threshold on one side re-opens it.

For `ANAWIL WIRE& ENGINEERI` (2) and (3) are **both** load-bearing: exact-matching the ticker key
fails, and prefix-matching the canonical name fails too (`wire&` vs `wire &`). Pinned as string
facts in the suite so the reason survives a refactor of either rule.

An ambiguous prefix **refuses** rather than guessing: the app can guess because it raises the
review popup, but a wrong ticker here writes a wrong *price* — money, silently wrong, with
nothing downstream able to detect it. Still app-only: the **token-subset** fallback, which needs
the generic-token veto to avoid over-matching. `SYMBOL_OVERRIDES` remains the escape hatch.

**Diagnosing it needs the live sheet, so there is a route for that**: `/exec?sym=<held name>`
reports the rule that fired, **which row** it locked onto and the ticker returned — none of which
the suite can prove, because the suite uses a *guessed* master row. Its `version` field is a
deploy marker, so "not fixed" and "not deployed" stop being the same observation. **Editing the
repo copy changes nothing until it is saved in the Apps Script editor** — see
[[Portfolio Registry Triplication]] in the vault.

**Scrip resolution.** `extractIsin` (`src/lib/brokers/utils.ts`) is shared by every parser and its
regex **must** keep the trailing check digit (`IN[A-Z0-9]{9}[0-9]`) — without it, "INfrastructu"
inside a company name matches first. `normName` strips `limited|ltd|private|pvt|the|co`, so two
different companies can normalise identically. `lookupScrip` is read-only; `resolveScrip` mutates
the shared 90-second-cached master.

**Share India: "This contract note only has FnO Transactions" was the answer to EVERY failure**
(17-Sep-2026, reported as *"SHARE INDIA CONTRACT NOTE HAS A BIG PROBLEM THIS IS CONSIDERING A
FEW CONTRACT NOTES AS FNO TRANSACTIONS"*). It was never a classification. Two throw sites said
it and neither had evidence:

- `parsePdfText` / `parseHtml`, on zero raw trades, guarded by a substring scan for
  `derivative` / `future` / `option` / `fno`. **That test can never be false on a Share India
  note**: the clearing-corporation header prints `NCL CAPITAL   NCL DERIVATIVES   NCL CURRENCY`
  whether or not those segments traded, the annexure has a
  *"Closing Rate per Unit (Only for Derivatives)"* column, and page 2's SEBI boilerplate says
  *"shares at any future date"*. `looksLikeDerivativesNote` now asks for an INSTRUMENT instead
  — `FUTIDX`/`OPTIDX`/`FUTSTK`/`OPTSTK`, an `NCL FO`-style segment marker, or a literal
  "Derivatives Segment" heading. Boilerplate carries none of those.
- `finalizeContractNote`, on zero VALIDATED trades, which did not even look at the note. This
  was the one that actually fired.

**The real defect: the description cell wraps FORWARD and only BACKWARD was handled.** pdf.js's
Y-then-X grouping puts the overflow on a neighbouring line, and it can be either side:

```
 ... 11:38:07   Manbro Industries SELL   -1   800   0   800   0   800   D
Limited-(INE348N01034)
```

The row parses perfectly — qty 1, price 800, the negative `-1` handled by `Math.abs` — and
carries NO ISIN, because the recovery only read `lines[i - 1]` (here, `NCL CM`). The two
directions are **not symmetric**: a backward line holds the WHOLE description and replaces the
name; a forward line holds only its TAIL and must be APPENDED, or `Manbro Industries` silently
becomes `Limited`. Both branches require the neighbour to carry an ISIN and no BUY/SELL, so a
following trade cannot donate its identity.

**A trade with no ISIN is now IMPORTED, not discarded** (owner directive). The old
`if (!t.isin || t.isin.length < 12) return false` is how a correctly read sale vanished. True
Entry has no ISIN column at all — the app already identifies holdings BY NAME and the
confirm-company popup is the backstop — so an ISIN is an optimisation here, never the identity.
Dropping a real trade is the worse failure.

**`Taxable Value of Supply` is NOT brokerage on a Share India note — it is the GST BASE**, which
is brokerage PLUS exchange transaction charges, SEBI turnover fees and clearing charges (STT and
stamp duty sit outside it; they are not a supply of services). Everything downstream assumes that
field means BROKERAGE, so leaving the GST base in it counted the exchange charge **twice**. On the
reported note brokerage was genuinely 0, the taxable value 0.80 and the ETC 0.80 — the same 80
paise — and the trade showed ₹2.54 of expenses against the note's ₹1.74.

- **Normalised ONCE, in the parser**, not at each consumer: `finalizeContractNote` reduces
  `summary.taxableValue` to `max(0, taxable − etc − sebi − clearing)`. **It must run AFTER the GST
  fallback**, which derives 18% from the real GST base — that ordering is the whole correctness
  argument.
- **Fixing it in `buildReconciliation` instead would be wrong.** That function is SHARED by every
  broker and its charge total starts `summary.taxableValue + // brokerage` — which is correct
  there: Axis reads the field from a column its note literally labels
  *"Taxable Value of Supply (Brokerage...)"*, and Integrated overwrites it with its own summed
  brokerage. Share India is the odd one out, so Share India is where it gets normalised.
- Patching only the per-trade allocation is what the first attempt did, and it left the
  RECONCILIATION still computing ₹2.54 — the trades were right and the Mismatch Warning stayed
  up. Two definitions of one field, one of them wrong.
- It also gets a zero-brokerage plan right: brokerage 0 with ETC > 0 used to trip the
  "no per-share brokerage printed" fallback on every single note.

**No capital gain moves** — every gain here is computed on charge-free turnover — but the expense
columns of anything imported before this are overstated by the exchange charge, and re-importing
is what corrects them.

**A residual 20 paise is NOT a parser fault: the broker settles STT to the nearest rupee.** The
note prints STT twice and the two disagree on purpose — Annexure II (the STT statement) computes
`0.80`, the Obligation Details table settles `1`. `800 − 1 − 0.80 − 0.14 = 798.06` is the note's
cash figure; `800 − 0.80 − 0.80 − 0.14 = 798.26` is what the app derives from the STT statement,
which is the anchor `allocateStt` already uses. `buildReconciliation` still counts that
difference and raises the Mismatch Warning, so a sub-rupee STT will flag on most Share India
notes until the reconciler learns to name `round(stt) − stt` instead of flagging it. **Open
decision, not an oversight.**

**Share India has NO test suite**, which is why all of this shipped (Nuvama 159, Axis 68, Share
India 0). `tmp-si-probe.ts` + `tmp-si-probe-run.mjs` run the real parser over real
`tmp-extract.mjs` output, print each trade with its charge block, and reconcile those charges
against the note's own printed totals. Its notes are **password-protected** — 115 of the owner's
116 need one — so a sweep needs the password as a command-line argument, never in a file.

**Parsers.** Fixtures must come from `tmp-extract.mjs`, never hand-typed — reconciliation cannot
catch a self-consistent misparse. STT allocation goes through the shared `allocateStt`
(`src/lib/brokers/stt.ts`); the note's printed total is the anchor.

**The net-settlement audit is GONE** (22-Sep-2026, owner's instruction: *"remove it this
reconciler it isnt accurate at all"*). `calculateReconciliation` no longer computes
`calculatedNet`, `extractedNet` or `difference`, those three fields are off
`ReconciliationStatus`, the `difference <= 0.10` term is out of `isValid`, and the A/B/C/D
"audit trail" panel that displayed them is deleted from `App.tsx` (68 lines).

It was not measuring what it claimed, for two independent reasons:

- **It DEGENERATES when a note prints no net settlement.** `difference` is
  `|calculatedNet − extractedNet|`, so with `extractedNet` at 0 it collapses to
  `|calculatedNet|` — the note's own net settlement, compared against a number that was never
  extracted. Not a disagreement between two independently derived figures, which is the only
  thing that would make it evidence. Reported on a 16-note batch reading a "discrepancy" of
  ₹78,24,133.96 while that same note's A and B obligation lines were **₹14,400 apart** —
  brokerage-sized, i.e. fine.
- **It RECOMPUTES FROM THE CELLS IT IS AUDITING**, so a self-consistent misparse passes. The
  Nuvama V3 buy of 10,000 @ 292.6125 read as a sell of 292.9051 @ 1.00 agreed with itself to
  the paise and PASSED. `isObligationMismatch` is what caught it, by reading a different part
  of the page.

**What survives is exactly the checks that compare against an INDEPENDENT source**:
`isObligationMismatch` (the note's own printed Pay In / Pay Out against qty × rate),
`isFractionalQuantity` (a fraction of a share is impossible, not merely odd), and the two STT
tests. They still gate the import — the confirmation dialog stayed, and now names which one
fired instead of quoting a rupee figure. `calculatedObligation` / `extractedObligation` stay on
the type: they are that check's INPUTS, not a verdict.

**The multi-file merge was showing two scopes on one card.** `parsers.ts` spread `...first` —
one file's obligation figures — while summing Sells, Buys and Charges across all of them, so a
row captioned *"(Sells − Buys)"* sat directly beneath a Sells and a Buys it was not the
difference of (₹78,45,000.00 against a real ₹1,13,491.64). Every numeric field is now summed
and every flag OR-ed; taking the flags from `first` also hid a fractional quantity in file 7
behind an STT mismatch in file 1.

**`summary.netSettlement` is now read by NOTHING but that merge.** The on-screen Net Settlement
cards are recomputed from the TRADES (`App.tsx`), so the field survives only as the note's own
statement of direction — and Nuvama's sign negation, which the removed audit used to verify by
tying to the paise, **is no longer checked by anything**. A flipped sign would be silent. No
capital gain moves either way: every gain here is computed on charge-free turnover.

**The surviving checks had NO failing-case coverage, and that is how this was found.** Probes
disabling `isObligationMismatch`, `isFractionalQuantity` and `isSttMismatch` outright all came
back SILENT. Every assertion on them was positive — real notes that pass — and the one that
looked like a negative case,

```ts
const wapOnV1 = await v3.parsePdfText(V1);
if (wapOnV1 && wapOnV1.trades.length > 0) { /* ...does not falsely pass... */ }
else { eq('V3 parser on a V1 note yields no trades', true, true); }
```

takes the `else` branch (`wapOnV1` is `null`), so `eq(true, true)` is a tautology and the
misparse assertion **had never executed**. `tmp-recon-run.mjs` drives the function directly —
it is pure, so a synthetic fixture is sharper than a PDF: each case isolates one defect and
asserts the specific flag rather than `isValid`. All eight probes now fire, including
compared-signed-instead-of-magnitude (which would flag every buy note) and
tolerance-dropped-to-zero (which would flag every broker that prints the obligation net of
brokerage).

**THE FORMULA VIEW IS A SEPARATE TAB, AND IT NEVER TOUCHES THE FILED ONE** (15-Oct-2026, asked
as *"dont integrate this in our main capital gain sheet rather for now add an option where we
click on the button and then it makes another tab where the sheet is formula derived where
possible"*). The **Formula-based calc** option of the portfolio card's Capital Gains menu (a Google Sheets
mark beside the FY dropdown; its other option, **App-based calc**, runs the register itself -
one button since 30-Dec-2026, was two) writes `<tab> (Formula)` for every capital-gains tab.
The menu is portalled to `<body>` at viewport coordinates because the card is `overflow-hidden`. `src/lib/trxFormulaGrid.ts` is a PURE builder (no `gapi`, imports nothing);
`trxFormulaView.ts` is the writer.

**The per-sale P/L cannot be a formula on the filed layout, and that is the whole design.** A sale
is matched FIFO against lots spread over the purchase rows above it — often several, sometimes the
opening stock — so the purchase row BESIDE a sale is not the lot it consumed. `=saleAmt -
purchaseAmt` across adjacent rows looks like a derivation and is wrong. So the twin adds the one
column the filed tab cannot carry, **`ACQUISITION COST`**, which is exactly `turnover - pnl` (the
engine's own identity, `gain = sale turnover - purchase turnover`), and the P/L cell then has both
inputs on its own row.

- **`ACQUISITION COST` is APPENDED at the original width, never inserted.** Every index in `derive`
  was recorded against the filed layout and those indices are the only thing tying a formula to
  the right cell; inserting mid-grid shifts them all and re-points every formula one column over —
  a grid that still looks right and reads the wrong cell. Probed.
- **`emitTab` records which row is which**, rather than the view inferring it from the finished
  grid. "This looks like a sale row" is how you write a formula over a figure that was never
  derived that way.
- **Collect mode returns AFTER the charge-conservation guard and BEFORE the first write.** Earlier
  and the view could render a grid the register itself would have refused to write; later and the
  first filed tab is already gone. The early return carries **`collectedOnly: true`** because every
  tab-name field it cannot fill is empty, which is otherwise indistinguishable from a register that
  died halfway. `generateFormulaView` THROWS if the register ran in write mode — a future edit that
  drops the early return would otherwise rewrite every filed tab from a button whose whole contract
  is that it does not.
- **Twinning IN PLACE was rejected for a second reason**: `tmp-trx-run.mjs` round-trips those tabs,
  and a formula with no cached result reads back as `undefined` through a workbook reader — a
  broken total row would pass as an empty one. A separate tab nothing reads back costs the suite
  nothing.
- **`USER_ENTERED` is safe here ONLY because `fmtDate` writes `dd.mm.yyyy` with DOTS.** Slashed
  `dd/mm/yyyy` is reparsed as US `mm-dd` for every day <= 12, which is why the ITR schedule is
  written RAW and is deliberately **not** twinned by this view.
- **Left as VALUES, each for its own reason**: the nine per-row charge cells (PARSED from contract
  notes — no arithmetic to reveal; **relaxed 23-Oct-2026**, see the statutory-identities section:
  a charge cell becomes a formula where a known rate reproduces the broker's own figure EXACTLY,
  and keeps its value everywhere else, which is still most of them); and `AMOUNT`
  on consolidated rows (the true sum of lot amounts, deliberately not `qty x rate`, so `=C*D` would
  re-introduce the drift consolidation prevents). `COL.exchClg` is excluded from the totals: the
  layout has a ninth charge column with no field behind it, so a `=SUM()` would print a confident 0
  under a headed column where today there is an honest blank. (`ACQUISITION COST` was on this list
  until 19-Oct-2026 — see the section below.)
- **NOTHING nets expenses against a gain.** Gains here are charge-free turnover and under s.48 STT
  is not deductible; a charge block beside a P/L column already invites that misreading and a
  formula would make it an assertion. The suite asserts it over WHERE the formula sits and WHAT it
  reads — the first version asked whether a P/L reference appeared beside a charge reference, which
  `=E8-J8-H8` passes trivially (it sits IN the P/L column and never names one), so the probe was
  caught only by an exact-string assertion, i.e. by luck.
- **Closing subtotals are deliberately NOT formula-ised.** `closingRanges` is a PAINT range and
  does not say which row carries the subtotal or which column it sits in; a `=SUM()` over a guessed
  range is worse than the correct value already there.

**THE TWIN IS PAINTED, AND THE RATES ARE DERIVED TOO** (16-Oct-2026, asked as *"it doesnt have
the same format as of the capital gains, so add the colour formatting ... also make the prices
formula based too in the sheet purchase sale columns"*).

`RATE = AMOUNT / QTY`, which is the codebase's own direction — AMOUNT is authoritative and RATE
derived from it. On a consolidated row `aggSubtotal` literally computes `r6(amt / q)`, so the
formula reproduces the code rather than approximating it; going the other way (`=QTY*RATE`) would
re-introduce exactly the drift consolidation exists to prevent.

- **POSITION CANNOT TELL THESE ROWS APART, so the emitter records each triple.** `aggRow` /
  `aggSubtotal` print **CLOSING in the OPENING column family** (C–F), and `restateCols` puts a
  split or corp-action restatement there too whenever the block has no in-year purchase — four
  unrelated row kinds in one column family. Two of them must never take a formula: the
  corp-action **CONTRA line** carries a signed amount with **no qty and no rate** (zeros there
  would read as *"0 shares at 0.00"*), and the **`CLOSING NIL`** row writes the **text** `"NIL"`
  into the amount column. By column those are `#DIV/0!` and `#VALUE!`.
- **Two independent defences, and the suite must see each alone.** The emitter excludes those
  rows from `rateCells`; the builder *also* refuses any cell whose qty is not a positive number
  or whose amount is not a number. With a faithful fixture the second is unreachable — a probe
  deleting it came back **SILENT**. The suite now hands the builder `rateCells` entries pointing
  AT the contra and NIL rows, which is what a future regression would do, and asserts the guard
  still refuses. A second block source-asserts the emitter's own exclusions.
- **The paint is lifted verbatim** — GREEN `rgb(.298,.686,.314)`, ORANGE `rgb(.93,.60,.25)`,
  SALMON `rgb(.96,.60,.51)`, LIME `rgb(.61,.80,.40)`. A twin in different colours is not a twin.
- **Every ROW index shifts by `BANNER_ROWS`; no COLUMN index does**, because `ACQUISITION COST` is
  appended past the end. `BANNER_ROWS` has ONE definition, shared by the grid and the paint — two
  copies would drift and the bands would sit a row off the values they describe, which reads as a
  rendering quirk rather than a bug. `frozenRowCount` moves too, or the header scrolls away.
- **The unbounded RESET stays first.** `values.clear()` wipes values but not formatting, so
  without it a previous run's bands sit over this run's rows — and on a twin whose row count
  changed, offset from the values beneath them.
- **The rate number format keeps 2–6 dp** (`#,##,##0.00####`). On this tab the rate cells are
  FORMULAS, so the displayed precision is the only thing between the reader and a figure that
  looks rounded.
- **One `spreadsheets.get` for every twin, one `batchUpdate` for every twin** — a `batchUpdate`
  request carries its own `sheetId`, and this runs against a 60-read-per-minute quota nothing
  counts. The paint is cosmetic and never fails the run; `FormulaViewResult.painted` says whether
  the bands landed.

**ACQUISITION COST SHOWS ITS OWN WORKING — `=ROUND(G10*D7, 2)`, AND THE RATE CELL IS NEVER
GUESSED AT** (19-Oct-2026, asked as *"change it to sell qnt * opening qnt = matched cost, also it
wont be matched cost it will be acquisition cost"*). The column is **`ACQUISITION COST`**, and the
cell is the quantity sold times the rate it was acquired at — both of them cells on this tab.

**WHICH rate cell is not knowable by position, so every candidate is TRIED.** `emitTab` hands over
the acquisition rate cells of that sale's **own block** — each opening date-line, then each in-year
purchase, in the order FIFO consumes them — and the builder keeps the first that reproduces the
engine's `turnover - pnl`. The first candidate is never taken on faith: a sale drawing on the
*second* opening line is an ordinary shape, and a fixture with one candidate proves nothing.

- **`qty x rate` is NOT generally the acquisition cost, which is why the check is the feature.**
  It holds only where the whole sale came from ONE acquisition line. It does not when the sale
  spans two opening dates at different rates, when it reaches past the opening into an in-year
  purchase, or when the opening line is itself a weighted average of same-day lots
  (`consolidateByDate` keys on `l.ts`). Those rows take the **SUM** instead (see below, 20-Oct-2026)
  — one `qty x rate` term per lot FIFO consumed, counted as `acqSummed`. Only a lot whose rate is
  on no cell at all keeps the engine's exact VALUE, and `FormulaViewResult.acqAsValue` counts those
  — on the badge, reported rather than inferred from a difference, because a partly-derived
  worksheet that reads as fully derived is the whole risk.
- **A RESTATEMENT IS AN ACQUISITION RATE** (added 19-Oct-2026 after *"a few cells in the column
  still dont show the formula"*). A SPLIT line and a corporate-action line are candidates too.
  After a split the lots carry the rescaled `purPrice`, so a later sale costs `qty x the RESTATED
  rate` and **no original opening rate can ever reproduce it** — leaving them out made every
  post-split sale fall back for no good reason. Both corp-action kinds qualify: a `"purchase"`
  line IS the acquisition (shares received in a merger/demerger), a `"holding"` line restates the
  surviving position's cost. The CONTRA line stays out, excluded by the same
  `qty !== undefined && rate !== undefined && qty > 0` guard that keeps it off `rateCells` — it
  carries a signed amount and has no rate to point at.
- **The candidates are SCOPED TO THE BLOCK**, and the list is reset per scrip and **snapshotted**
  into each sale (`[...blockAcq]`). A rate borrowed from the scrip above multiplies out to an
  entirely plausible figure belonging to a different company; a live reference hands every sale on
  the tab the LAST block's rates once the loop finishes. Both probed.
- **A blank or textual rate cell is never pointed at.** It multiplies to 0 in Sheets, which
  states a NIL cost and books the whole proceeds as gain — and the row would look derived. The
  guard is the **`typeof` test, not the sign**: `blankRow()` fills with `""`, so an empty cell is
  a STRING. A rate of exactly **0 is a real fact** — a gift, a transmission, a written-off
  holding, an allotment against an earlier advance, all saveable by owner directive — and
  refusing it kept those sales from ever deriving, for a danger the type check already covered.
- **THE FALLBACK SAYS WHICH KIND IT IS** (added 19-Oct-2026 after a third report of the count not
  moving). `acqAsValue` alone is an undifferentiated number and the three reasons behind it have
  opposite answers, so the badge now breaks it down: **`acqSpanned`** — the closest single rate
  was more than a paise out AND the lot-by-lot sum could not be formed either, so the rates it
  needs are not on this page; **`acqRounding`** — within a paise, arithmetic rather than
  structure; **`acqNoRate`** — the block offered no usable rate cell at all. `acquisitionMiss`
  measures the CLOSEST candidate, not the first: a block whose first line happens to be far off
  would otherwise report "multi-lot" for a sale that is really a paise of rounding, and send the
  next reader down the wrong branch. Two rounds were spent guessing between these. **The wording
  of this bucket was itself wrong until 20-Oct-2026** — it said a multi-lot sale could *never* take
  a formula, which closed the question for a whole round. It can: it takes a SUM.
- **`ROUND(..., 2)` is what makes a passing check EXACT** rather than display-identical — the cell
  then holds the same number the filed tab holds, not one that merely prints the same.
- **THE VERIFIER MUST MULTIPLY BY WHAT THE RATE CELL *EVALUATES* TO, NOT BY WHAT IT PRINTS**
  (fixed 19-Oct-2026, reported as *"131 costs left as it is, why?"*). Every opening and purchase
  RATE cell on the twin becomes `=AMOUNT/QTY` further down the SAME builder, so Sheets multiplies
  by the full-precision quotient — while the first version checked the **r6 figure the filed tab
  prints**. Two faults at once: it validated a number the sheet never computes, and it failed in
  the expensive direction, because an r6 rate is up to 5e-7 off per share, so **a position of
  10,000 shares is already more than half a paise out** and an exact check rejects rows that are
  in fact exact. On a book holding lakhs of shares of low-priced scrips that was the common case,
  not the rare one. `liveRate` is now the ONE definition — it decides which cells take the
  `=AMOUNT/QTY` formula AND what the verifier multiplies by, because two copies of that rule
  drifting apart is precisely what the bug was.

**A SALE SPANNING LOTS IS STILL A FORMULA — IT IS A SUM** (20-Oct-2026, reported as *"still a few
don't have this"* against cell Z75 of the owner's own twin). Anawil Wire, FY26-27: two purchases
(40,000 @ 380.578 on 12-Aug, 20,000 @ 462.345 on 11-Sep) and no opening stock. The sales before
30-Sep eat 36,400 of the first lot, so the 8,000 sold that day draws **3,600 at 380.578 and 4,400
at 462.345** — ₹34,04,398.80, which neither rate can produce alone (8,000 × 380.578 = ₹30,44,624;
8,000 × 462.345 = ₹36,98,760, both lakhs out). Calling that "multi-lot, nothing can be done" was
wrong: it is `=ROUND(3600*E69+4400*E70,2)`, one term per lot.

- **The split comes from the CONSUMPTION LOOP, never from the page.** `MatchedLot` is captured in
  the SELL branch's own FIFO walk — its `m` and `l.purPrice` — and carried out on `matched`. The
  per-lot quantities are stated on NO row, which is exactly why they cannot be recovered from one.
- **QUANTITIES are literals, RATES are references**, and the asymmetry is forced rather than
  chosen: 3,600 and 4,400 exist nowhere on the tab, while every rate IS a cell. So the formula
  points at what exists and spells out what does not.
- **Captured PER BUCKET, not per sale.** One sale splits into a short-term row and a long-term row,
  and each needs the lots that actually paid for *it*; `stLots` / `ltLots` partition on the same
  test `pushSale` does. An UNCOVERED quantity (sold more than held) takes an **empty** list — the
  honest statement, and what makes the quantity check below refuse to invent a cost for it.
- **`purPrice`, never `inclPrice`.** The figure to reproduce is `turnover - pnl`, and every gain
  here is computed on charge-free turnover.
- **Three independent guards, because this writes into the column P/L subtracts.** Each lot resolves
  to a candidate on **its own date** first, rate alone only where the block prints no row for that
  date; the quantities must **add back up to the sale**, so a partial match can never understate;
  and the total is checked against the engine to the paise, exactly as the single-rate form is. A
  mis-mapping fails the third and the value stands — it cannot write a wrong number.
- **The tolerance is load-bearing ONLY when the arithmetic agrees by coincidence**, and that is the
  case the suite needed. Two lots at 100 and 300 mapped onto one 200 cell foot to the same total,
  so the engine check passes and the cell would state 2,000 shares acquired at 200 — which never
  happened. Without that fixture, a probe removing the tolerance came back **SILENT**: every other
  case was already caught by the total, so the guard tested green while doing nothing.
- **Two shapes are tried, neither assumed.** The engine rounds PER LOT (`r2(m * purPrice)` inside
  the gain) while reporting a bucket total rounded once, so `ROUND(a+b,2)` and
  `ROUND(ROUND(a,2)+ROUND(b,2),2)` do not always agree. Whichever reproduces the filed figure wins.
- **The SUM is the second attempt, never the first.** Where one line paid for the whole sale,
  `=ROUND(G75*E69,2)` references the sale-quantity CELL and states the same fact better.
- **Same live-rate rule as the single form**: the terms multiply by what the rate cell will
  *evaluate* to (`=AMOUNT/QTY`), not by the r6 figure it prints. One definition, `liveRate`.
- What still keeps a VALUE is a lot whose rate is on **no cell of this page** — a post-split lot
  carrying a rescaled `purPrice`, an opening line averaging two same-day fills at different prices,
  an intra-day round trip with no match recorded. `acqSummed` and `acqAsValue` are separate on the
  badge so the count that moved is visible.

**A re-derivation of FIFO down the printed rows was considered and rejected** — cumulative purchase
qty against cumulative sale qty. It is wrong three ways and every one is silent: a printed sale row
is a tax **bucket** per date and `catOrder` prints ST above LT while FIFO consumes the older LT
lots first, so each bucket gets the other's lots; the opening is already a per-date weighted
average; and a SPLIT row restates rather than adds, so a running total double-counts it. **The sum
above is not that**: it takes the match from the consumption loop rather than reinventing it.

**THE EXPENSE SIDE SHOWS ITS OWN WORKING TOO, AND IT COMPUTES NO CHARGE** (23-Oct-2026, asked as
*"we need to do something to show expense calculation as well … we need to calculate in our
google sheet and show the formula in cells"*, with the owner's constraint: *"dont make the change
in parser … This should be seprate function for our formula specific capital gain calculation"*).

`expenseFormulas` in `trxFormulaGrid.ts` is that separate function. **Nothing in it computes a
charge.** Charges are PARSED from contract notes, and every cell it writes is a `=SUM()` or a
difference of figures the filed tab already carries — exact by construction, and unable to state
a number the tab does not. No parser file is touched; `allocateStt`, `finalizeContractNote`,
`cgCharges` and `chargeSum` are all untouched.

What the tab left the reader to do by eye:

- **A per-row EXPENSES total.** Eight charge columns, on every purchase and every sale row, added
  up nowhere. Appended as `EXPENSES`, after `ACQUISITION COST` and never between it and the filed
  layout — the same reason that one is appended.
- **A per-row EXPENSES EX-STT.** Under s.48 STT is **not** a deductible expense, so the total the
  tab foots to is not the total a tax reader needs. Both are printed rather than leaving the
  subtraction to be done in someone's head against the wrong column. It is the total MINUS the
  STT cell beside it, never a re-sum of seven columns: the two must differ by EXACTLY that cell,
  and a second derivation is free to drift from the first.
- **The footer `Total`**, today `chargeSum(grand)` — a bare number with no stated relationship to
  the eight figures directly above it — becomes `=SUM()` of exactly those.

**THE BREAKDOWN ROW IS DELIBERATELY LEFT AS VALUES, and that is the whole reason the cross-foot
means anything.** Those figures come from `grand`, which `chargeCells` accumulates as it walks the
rows — a second, independent pass over the same charges. Point the breakdown at the GRAND TOTAL
row "to tie them together" and both sides of the check reduce to one set of cells, `Σcols Σrows`
against `Σrows Σcols`, equal by arithmetic — a **decorative assertion** that would read "ties"
forever, including on the day it should not. This repo has shipped that twice already. Left as the
engine's own statement, a row written outside `chargeCells`, or accumulated but never printed,
shows up as a figure. The cross-foot NAMES the difference rather than just failing, because "these
two disagree" is useless without knowing by how much.

Three more, each a silent way to get it wrong:

- **The charge columns are NOT contiguous.** `COL.exchClg` sits between SEBI and IPF and is never
  written, so `=SUM(first:last)` would total a headed column carrying nothing and would quietly
  widen if the layout changed. `a1Runs` collapses only genuinely contiguous runs: `=SUM(H8:N8,P8)`.
- **The STT column comes from a NAMED map, not a position in `chargeColsUsed`.** That list is a
  set to be summed and its order means nothing — but STT happens to sit at index 1 in production,
  so a positional read tests green in every fixture AND in the real register while being one
  reorder away from making EX-STT subtract BROKERAGE. The suite drives a reordered list where the
  right and wrong answers are disjoint.
- **A row with no charge block is left alone.** `=SUM()` over blanks prints a confident `0.00`
  under a heading, which reads as "this row cost nothing" rather than "this row has no charges".

**NOTHING NETS EXPENSES AGAINST A GAIN, and these columns make that rule louder rather than
quieter.** They sit beside a P/L column that already invites the misreading; a reference would
make it an assertion. Asserted over every P/L cell on the grid, and probed by appending an
expenses term to the gain formula.

`purchaseRows`, `chargeCols`, `expenseRows` and `isIntraday` are recorded by `emitTab` on its
`derive` channel — the formula view's own, the same one `saleRows` and `rateCells` use. They are
notes ABOUT the grid: no arithmetic changes and no filed cell moves. Recorded rather than
inferred, because `rateCells` cannot tell a purchase from an opening date-line (`restateCols` puts
splits and corp-action restatements in that same column family) and the footer's two rows are an
implementation detail of `emitTab`, not a fact about the grid.

**A STATUTORY RATE IS A CANDIDATE, NEVER AN ASSERTION** (23-Oct-2026, the second half of the same
request — *"every identity we can try"*). `chargeIdentityFormulas` asks whether a known rate
reproduces the charge the broker actually printed, to the paise, and writes `=ROUND(rate x
turnover, dp)` **only where it does**. Everywhere else the parsed value stands.

**That check is the whole safety argument.** A rate that is wrong, stale, or simply not the one
that applied costs a FALLBACK and never a wrong number — which is the only reason it is safe to
offer six exchange-charge rates against a row that does not record its exchange, or to list rates
that changed inside the window. `CHARGE_RATES` is a table in `trxFormulaGrid.ts`: read once,
correctable in one place, trusted nowhere.

What the rates are (researched 23-Oct-2026 against exchange circulars, then adversarially
re-checked — the verifiers corrected the *caveats*, not a single rate or date):

| Charge | Rate | Notes |
|---|---|---|
| STT delivery | 0.1% **both sides** | unchanged across FY2024-25…26-27; the 2024 and 2026 Finance Act revisions moved only F&O |
| STT intraday | 0.025% **sell only** | a non-delivery BUY carries none — there is no such row in the statute |
| STT, ETF unit | 0.001% sell | a hundredth of the share rate; listed so an ETF is not missed by 100× |
| Stamp duty | 0.015% delivery / 0.003% intraday, **BUY only** | collected from the buyer, s.9A(1)(a); a sale row never derives one |
| SEBI turnover fee | ₹10/crore each side | unchanged since 2019 |
| Exchange charges | NSE **₹297/cr** (Oct-24, IPFT billed separately) or ₹307/cr (the two merged), ₹306.99 (Mar-26), ₹325 (before); BSE ₹375/cr A-B, ₹275/cr M | **the row does not say which exchange** |
| NSE IPFT | ₹10/crore, then ₹0.01/crore from Mar-2026 | BSE levies none as a note line |
| GST | 18% of a **charge base**, never of turnover | base = brokerage + ETC + SEBI (+ clearing); STT and stamp duty sit OUTSIDE it. **ONE shape** — a second was tried and withdrawn, see below |

**THE INCONSISTENCY DOWN A COLUMN IS THE DATA, NOT THE BUILDER** (26-Oct-2026, reported as *"when
it came to ET charges, formula filled cells were inconsistent — a few had formulas and a few
didn't. GST also has same issue. And even in some entries gst, et, ipf and sebi charges weren't
formulated as well"*). Three separate causes, and the third is the one worth internalising.

1. **A GENUINELY MISSING RATE — the only one that was a bug.** From 01-Oct-2024 NSE bills
   **₹2.97 per lakh = ₹297/crore** with IPFT as its OWN line; the table carried only the ₹307
   COMBINED figure, which is right only where a broker merges the two. So no NSE row could derive
   between Oct-2024 and Feb-2026 — half of FY2024-25 and the whole of FY2025-26 — while BSE rows
   at ₹375 derived normally. Inconsistency split by **exchange**. ₹297 is now the FIRST candidate
   and ₹307 stays after it; this ADDS a candidate rather than replacing one, and the suite pins
   both.
2. **GST — A SECOND SHAPE WAS TRIED AND WITHDRAWN THE NEXT DAY, and the withdrawal is the lesson.**
   The reasoning was sound: an intra-state note levies CGST and SGST at **9% each**, every parser
   allocates those two totals SEPARATELY with each rounded to paise, and the ledger's single
   `IGST` column receives their sum — so the broker's figure is `round(9%) + round(9%)` where a
   single `round(18%)` rounds once. `=2*ROUND(0.09*(base),2)` was added beside
   `=ROUND(0.18*(base),2)`.

   **It is gone, on one measured fact: those two shapes NEVER differ by more than a single paise**
   (400,000 bases checked; the worst case is exactly 0.01). So the second could only ever rescue a
   row EXACTLY ONE PAISE off the first — which is the signature of an ALLOCATED charge, cause (3)
   below and the dominant cause of every miss on the tab. It was **the one-paise tolerance this
   design refuses, wearing a formula's clothes**, and nothing on the tab can tell the two readings
   apart.

   It showed itself the way these things do — the owner saw `=2*ROUND(0.09*(Q75+T75+W75),2)`
   sitting directly beneath `=ROUND(0.18*(Q74+T74+W74),2)` and called it *"an odd ball"*. Two
   adjacent rows of one block, almost certainly one broker, described as billing two different
   ways. **Intra-state billing is a property of the BROKER**, constant across a note and across
   the book; it cannot be true of row 75 and false of row 74, so deciding it per row off a
   one-paise difference is a coin flip dressed as a determination. This is the ACQUISITION COST
   rule from another side: a formula that reaches the right total by the wrong route teaches the
   reader something untrue, and is refused **even when the total agrees**. If a note is ever
   confirmed to bill CGST+SGST the shape goes back as a per-TAB decision, never a per-cell one.
3. **NO PARSER COMPUTES A PER-TRADE CHARGE — every one of them ALLOCATES**, and this is why most
   cells cannot derive and never will. `allocate(summary.etc, ratios)` and its siblings take the
   note's one PRINTED TOTAL, pro-rate it across that note's trades, round each share to paise, and
   push the whole residual onto **one row — the same row for every charge**, since they share an
   index. So a note's last row commonly has GST, ET, IPF **and** SEBI all missing together, which
   is exactly the third symptom reported. The rest are a paise-level coin flip. Two more layers
   sit on top, both register-side: `addCharges` SUMS a date's fills into one printed row, and
   `scaleCharges` SPLITS one sale's charges across its short- and long-term rows by quantity
   fraction, unrounded. **The SUM ties at every level and the individual cells cannot.**

**A TOLERANCE WAS REFUSED TWICE — once head-on, once in disguise — and that is the whole safety
argument.** An allocated figure genuinely
is not `rate × this row's turnover`; writing that formula would put a number on the page the
filed tab does not hold, in the column the EXPENSES total foots to. The parsers were not touched
either — the owner's standing constraint from 23-Oct-2026 (*"dont make the change in parser"*)
still holds, and allocation is anchored on the note's printed total, which is correct.

**So the answer is to SAY which kind of miss each cell was**, the same treatment `acqSpanned` /
`acqRounding` / `acqNoRate` already gets, and for the same reason — this file already records
that guessing between those buckets cost two rounds:

- **`chargeNearMiss`** — a known rate is clearly the right one and the figure is a paise or two
  off it. ALLOCATED, expected, nothing to fix. Normally the large bucket.
- **`chargeNoRate`** — no known rate is anywhere near. **The only actionable bucket**, and fixable
  in one place: `CHARGE_RATES`. This is what the ₹297 gap would have looked like on the badge.
- **`chargeNoTurnover`** — the row carries a charge but no positive turnover, so nothing was even
  attempted. Counted ONLY where the row really carries a charge; a blank row is an ordinary blank
  and listing those trains the owner to ignore the number.
- **`chargeMissBy`** names the charge each miss came from, so *"ET is inconsistent"* is a fact on
  the badge rather than something to be noticed by eye on a tab.

**AND THE DATA NAMES THE RATES IT IS MISSING** (26-Oct-2026). A real run came back
**1496/2208 derived, 257 allocated, 455 no rate** — which **overturned the prediction above**:
allocation drift was expected to dominate and it does not. Nearly two thirds of the misses are a
rate the table does not carry, so the fixable half is the bigger half.

`455` on its own names nothing, which is the same undifferentiated number `acqAsValue` was before
it was bucketed. But a charge that reproduces no candidate **still knows what rate it was** —
divide it back out. `NoRateHint` carries that, grouped and counted, commonest first:

- **Quoted per CRORE** for a turnover levy, because that is the unit every exchange circular uses
  and the unit the owner will type into a sheet. 2dp keeps 297.00, 306.99 and 375.00 apart.
- **GST is quoted as a PERCENTAGE of the base that was tried**, never of turnover — a figure
  ABOVE 18% is the note saying its base holds something this ledger has no column for, which is
  not hypothetical: True Entry carries no clearing-charges column at all.
- **Only ever for the `noRate` bucket.** A near miss already HAS its rate and is a paise of
  allocation drift; dividing there reports a rate ALREADY IN THE TABLE with noise on the end and
  swamps the list with near-duplicates of rates that need nothing done to them. Probed.
- **`mergeNoRateHints` is ONE definition**, used by the grid for its own rows and by the view
  across every twin. One missing rate appears on the delivery tab AND on both single-period tabs
  — they restate the same sales — so a view that replaced instead of adding would under-report by
  two thirds. It COPIES rather than referencing, or one tab's list gains counts from another's.
- The view's half is **SOURCE-asserted**: `generateFormulaView` is gapi-driven and the suite never
  executes it, so a probe on that path came back SILENT. The rule itself is driven directly.

**THE FIRST REAL HINT LINE KILLED THE PREMISE IT WAS BUILT TO SERVE**, which is what the
instrument was for. The owner ran it and got:

```
needs STT 1250/cr x23, SEBI 3087.2/cr x21, ET 107.83/cr x15 +5 more
```

Three different things, and only ONE is a rate:

- **STT Rs 1,250/crore is 0.0125% - exactly HALF the statutory intraday rate - and it is not a
  statute at all.** `allocateStt` splits the intraday pool *"50/50 between the buy leg and the
  sell leg (Real SEBI intraday STT is sell-side-only 0.025%; this deliberately books half on each
  leg per the client's accounting convention)"*. So BOTH legs of a squared-off round trip carry
  half, and a table holding only the statute can reproduce neither. **Added**, as a `BOTH`-side
  INTRADAY candidate, AFTER the statutory rows - on a turnover of 4,000 the statutory 0.025% at
  paise and the convention at the RUPEE are both exactly 1.00, so the order decides which the tab
  claims, and describing a plain statutory charge as this app's own convention states the
  arithmetic wrongly while footing perfectly. That coincidence is the fixture; without it the
  ordering is unreachable and the probe came back SILENT.
- **SEBI Rs 3,087/crore is 309x the statutory Rs 10, and ET Rs 107.83 is a third of NSE's Rs 307.**
  No such rates exist. They are not rates at all.
- **AND THE COUNTS ARE THE REAL FINDING: 23, 21, 15.** Eight hints covering well under a hundred
  of the 455. A handful of genuinely missing rates would show counts in the HUNDREDS; a long tail
  of near-unique implied rates is the signature of ALLOCATION, which is cause (3) all along.

**So `noRate` was over-counting, and the threshold is why.** A charge is a pro-rata share of the
note's printed total, so the residual landing on one row is a large FRACTION of a small charge -
a SEBI fee of Rs 0.50 that came out Rs 0.20 is ordinary, and nothing can tell that from a rate
three times too low. At Rs 10/crore, SEBI and IPF are sub-rupee on almost every row of this book.

**`chargeTooSmall` is the honest fourth bucket: under a rupee, no test could have told.** Those
take no implied-rate hint either - dividing a sub-rupee charge by its turnover is precisely what
produced "SEBI 3,087 per crore". The suite pins the rule with the SAME absolute miss, fifty
paise, on either side of the rupee line, landing in opposite buckets.

**THE OFF-MARKET BUCKET IS REAL, BUT IT WAS BUILT ON A WRONG DIAGNOSIS — READ THIS FIRST**
(26-Oct-2026). A second run reported `SEBI 6,980/cr x16, ET 4.81/cr x15, ET 9.94/cr x12` — 698x
the statutory SEBI fee and a sixtieth of NSE's exchange charge — and the three tabs twinned were
`Capital Gains`, `Intra-Day` and `Private Equity Capital Gains`. **The private-equity tab was
blamed on that coincidence alone, and that was wrong.**

**THREE ROUNDS WERE THEN SPENT TELLING THE OWNER TO RELOAD A PAGE THAT WAS ALREADY CURRENT**,
because an unchanged count cannot distinguish "the new code is not running" from "the new code
ran and the bucket is legitimately 0". The code was verified on disk, the dev server was verified
to be serving it by `curl`, and the badge still looked identical — because `chargeOffMarket`
really was 0.

**The fix was to make the diagnostic name the TAB each implied rate came from**, which answered
both questions in one line: `needs SEBI 6980.22/cr x16 [Intra-Day]`. Tags present means the new
code is running; the tag itself says where to look. **All three were `[Intra-Day]` — none were
Private Equity.** PE rows carry BLANK charge cells, so nothing is ever attempted on them and the
off-market bucket is correctly empty on this book.

**THE LESSON, which is the one this file keeps relearning: a COUNT cannot be a diagnostic when
zero and not-running look the same.** Every bucket added here should carry something that
identifies itself — the tab, the charge, the rate — or the next report of "still the same" is
unfalsifiable from both ends.

**The real cause is the same-day matcher, and it is a DAY AGGREGATE.** It groups on `key|ts` with
**no intraday-flag test** (already noted above for the ITR schedule), re-expresses the whole day's
rows for that scrip, sums every buy's charges and every sell's charges, and pro-rates them by
quantity:

```ts
const buyCharges = buys.reduce((c, t) => addCharges(c, t.charges), {...});
buyCharges: scaleCharges(buyCharges, matched / buyQty),
```

So one intraday row's charge block is a whole day's charges for that scrip, across every note AND
both trade kinds. A blend of 0.1% delivery STT and 0.025% intraday STT has no statutory identity
by construction — exactly the day-aggregate problem this file already documents for STT, reaching
every charge. The ratio is PRESERVED by `scaleCharges` (quantity fraction on both sides), so what
the hint reports is the day's own blended rate, which is not a rate anyone published.

**The off-market work was kept**, because it is correct on its own terms and costs nothing: an
off-market trade genuinely has no exchange levy, and a PE tab that ever did carry a figure in one
of those columns would otherwise be reported as a missing rate. It is simply not what was
happening here.

The original claim, left for the shape of the mistake:

**An off-market trade has no exchange, so no exchange levy has a statutory identity against it.**
STT is a tax on a transaction on a RECOGNISED STOCK EXCHANGE; the SEBI turnover fee, the exchange
transaction charge and IPF are levied by or for an exchange. A figure typed into one of those
columns on a Private Equity or AIF tab implies whatever rate the division gives — which is exactly
what those hints were.

- **`EXCHANGE_LEVIED` is `stt` / `et` / `sebi` / `ipf`, and STAMP DUTY and GST are deliberately
  NOT in it.** Stamp duty is payable on an off-market transfer too, collected by the depository
  rather than the exchange, and GST rides on any brokerage or fee. Both keep their identities
  there. Probed by adding stamp to the set.
- **They are still ATTEMPTED, never skipped, and that is the subtle half.** A company unlisted at
  FY start keeps its WHOLE year on the unlisted tab (`classOfKeyInFy`), so a Private Equity tab
  legitimately carries post-listing EXCHANGE trades whose real STT and exchange charges should
  derive. Only the MISS is reported differently — a new `chargeOffMarket` bucket, carrying no
  implied-rate hint. Probed by skipping them instead.
- **`isOffMarket` comes from the CLASS REGISTRY, never from the layout.** `L.id` is `DELIVERY` on
  a Private Equity tab exactly as it is on the listed one, so it cannot be derived from the
  variant and `emitTab` takes it as a parameter, fed `ASSET_CLASSES[id].offMarket`. That
  distinction is load-bearing: PE and AIF are off-market, **Mutual Fund and Bond are not**.
- **That wiring is SOURCE-asserted**, because neither suite can execute it — `derive` is filled
  only in collect mode and read only by the gapi-driven view, while `tmp-trx-run.mjs` reads the
  WRITTEN tabs. A probe that stopped the class tab passing its flag came back SILENT. Four
  assertions now cover it, including that the LISTED tabs pass no such flag, since telling the
  main tab it is off-market would stop every genuine exchange levy being reported as missing.

**What this means for the hand-maintained rate sheet the owner proposed: it is worth far less
than 455 suggested.** The measurement was built to decide that and it did - and it decided
against the thing it was built to support. Report the number that is actually actionable
(`chargeNoRate` after the sub-rupee split) before building anything on it.

**The threshold is RELATIVE with an absolute FLOOR** (`max(5 paise, 1%)`) and both arms are
load-bearing, each with its own probe. 4 paise on a ₹1.00 SEBI fee is 4%, so the relative arm
alone calls it a missing rate — and this book is full of charges that small. A rupee on a ₹30.70
exchange charge is 3.3%, so the floor alone calls it drift — which is precisely how a wrong RATE
hides. It measures the CLOSEST candidate, never the first, for the same reason `acquisitionMiss`
does.

**The tab used to say it too**, in a third banner line — a charge cell shows its rate only where
that rate reproduces the broker's own figure, so one column deriving on some rows and not others
is EXPECTED. **That line and the s.48 line came off on 03-Nov-2026** with the rest of the
narration, and **`BANNER_ROWS` went 4 → 2** with them: a one-line title and a spacer.

- **The TITLE line stays, and the reason is not decoration.** The rows copied in beneath it
  begin with the filed tab's OWN caption, so without it the workbook holds two tabs under one
  identical heading, one of them formulas — the orphan-under-a-current-heading failure arriving
  from a new direction. Probed.
- **`BANNER_ROWS` is what the paint shifts every band by**, so moving the lines without moving
  the constant puts every colour band a row off the values it describes — a rendering quirk to
  look at, a bug to debug. `rows.length === values.length + BANNER_ROWS` is the one assertion
  tying the two together, and it is what caught the change in the first place.
- **THE SUITE'S EXPECTED FORMULAS HAD THE OLD OFFSET BAKED IN, 34 of them** — `rows[6 + B]` was
  banner-relative but the string beside it said `=ROUND(G11*D8,2)`, which is row 7 plus a banner
  of 4. They are now authored in FILED-TAB rows and passed through a `tw()` helper that adds
  `BANNER_ROWS`, so the banner can never strand one again. The ones driven DIRECTLY
  (`acquisitionSumFormula`, `chargeIdentityFormulas`) are handed explicit rows by their caller,
  carry no banner, and are deliberately NOT wrapped — wrapping those would have been a silent
  two-row error in the other direction.

- **STT MOSTLY CANNOT DERIVE, AND THAT IS THE CORRECT ANSWER.** Rule 4 of the STT Rules 2004
  rounds it to the **nearest rupee** — which is this repo's documented Share India 20-paise
  residual seen from the other side: the note's Annexure II computes `0.80` and the Obligation
  Details table settles `1`. So `ROUND(…,0)` is offered beside `ROUND(…,2)` and whichever
  reproduces the figure wins. On top of that the exchange rounds a **day-aggregate** per client,
  per scrip, per side, and `allocateStt` pro-rates that down — so on any scrip with several fills
  in a day the SUM ties and the individual rows cannot. Those keep their value.
- **The count is reported as a SHARE of what was attempted**, `chargeDerived / chargeAttempted`,
  never as a bare number. A low share is expected; `41 derived` alone reads as a failure.
  `chargeDerivedBy` says which charge each came from, because the total is useless without it.
- **BROKERAGE and DMAT are never attempted.** A plan has no statutory identity and a demat charge
  is flat per scrip per day; a formula there would be numerology that happened to foot. Probed by
  giving brokerage a rate.
- **A BLANK charge cell is never written.** `chargeCells` writes `c.brok || ""`, so an uncharged
  line is a STRING — turning it into `0.00` would assert the broker levied nothing where the
  truth is that nothing was recorded. A charge of genuinely 0 still derives; `typeof` is the
  guard, exactly as on the acquisition path.
- **A row with NO turnover is skipped outright**, because `rate * ""` is 0 in JavaScript and a
  zero charge beside a missing turnover would otherwise reproduce itself and write a formula that
  multiplies an empty cell.
- **Side and segment are both tested, and both needed a fixture built to reach them.** A probe
  removing either came back **SILENT** at first: with the ordinary fixture the wrong-side and
  wrong-segment candidates simply never matched, so the guards tested green while doing nothing.
  They are load-bearing only on a COINCIDENCE — an intraday BUY whose STT equals 0.025% of
  turnover, and a delivery SELL whose STT equals the intraday rate. Both now have a case.
- **The rate is written as a PLAIN DECIMAL.** `String(1e-9)` is `"1e-9"`, which Sheets will not
  read, and the ₹0.01/crore IPFT rate is small enough to trigger it. Probed — and that probe was
  silent too until the fixture was changed to make that rate actually fire.
- **Candidate ORDER is load-bearing and the first is never taken on faith.** The suite's sale row
  carries the BSE exchange rate, so NSE's is tried and rejected first.

`npx tsx tmp-formula-view.ts` (58 → 99 → 138 → 166 → 194 → 212 → 228 → 235 → 244 → 248 → 255 → **258**) drives the pure builder
directly — a synthetic fixture is sharper here than a real tab, the same reason `tmp-recon-run.mjs`
does, and the multi-lot fixture is the owner's real block to the rupee. All 70 probes fire, across
seven sweeps (acquisition 29, expenses 14, rates 16, misses-and-banner 11 — one of which puts the
withdrawn GST shape BACK and confirms the tab refuses it — implied-rate hints 8, the undecidable
bucket 6, and off-market 7). **TWO hint
probes were SILENT first**, each for its own reason: the merge fixture inserted the COMMONEST
hint first, so the map's own insertion order already put it at the head and the sort was
unreachable; and the view's per-tab feed is not executable by this suite at all. **Five of the rate
probes were SILENT on their first run** and each named a real untested path; the fixtures that
reach them are listed above.

**A fixture cast to `as any` hid an entire feature behind a green suite** (found on the way here).
When `matched` was briefly a required field on `saleRows`, the fixture simply did not have it —
every row took the fallback, and the assertions still passed *because the fallback writes exactly
the value they expected*. A cast that exists to keep a fixture terse will hide a required field the
day one is added, and the suite will not go red. The emitter's half is covered by SOURCE assertions
for the same reason the `rateCells` exclusions are: the suite **hands** the builder its candidates,
so the code that fills them is reachable only by reading it.

## Conventions

- Every date **shown** is `dd/mm/yyyy` via `formatDMY` (`src/lib/dates.ts`). Display only —
  inputs and exports are untouched.
- Cost basis is **FIFO**, shared through `replayFifoHoldings`.
- Keep cost-per-share and rates at full precision (r6); only money amounts round to paise.
- All portfolios live in `src/lib/portfolios.ts` — adding one is a single entry.
- UI primitives: `toast` / `confirmDialog` / `ModalShell` (never `alert` or `window.confirm`),
  and `useVirtualRows` for large tables.
- Holdings shows **real sheet data only** — ₹0 until synced, never placeholder numbers.

## Layout

- `src/lib/` — engines: `holdingsCalc`, `trxRegister`, `openingBasis`, `itrUnlistedSchedule`, `scripMaster`,
  `scripPrices`, `navTimeline`, `reportDoc` / `reportPdf` / `reportXlsx`, `brokers/`
- `src/components/` — `Holdings.tsx` is the largest (portfolio list + stock detail + trade book)
- `apps-script/` — Gmail-triggered auto-import (`.gs`); leave alone unless asked
- No router: `currentView` is plain state; browser Back is wired via `src/lib/appBack.ts`.
  `APP_VIEWS` is a **value**, not just a type — the persisted view name is validated against it,
  so adding a view means one entry there or a reload falls through to Imports
- Session: `src/lib/sessionClock.ts` (pure urgency ramp, imports nothing) drives `LiveClock`,
  which is both the IST clock and the token-expiry gauge — gold from 15 min out, click to re-auth
- Keyboard: `src/lib/shortcuts.ts` (registry + the one listener), `src/lib/rowNav.ts`
  (roving-tabindex list navigation — pure key mapping + the hook over it), `ShortcutHelp`, `Settings`
  (the fifth view — holds the theme toggle and Sign out, both moved out of the header)
