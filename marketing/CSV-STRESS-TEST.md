# CSV stress test: Mint Statements engine

Run 2026-12-24 on Node 22 against `public/js/engine.js` (imported directly, app code unchanged).
Existing `engine`, `samples` and `financial` tests pass, so none of the failures below is covered by them.

## How far to trust the "real Airbnb format" claims

I had **no real Airbnb export**. Inputs are hand-made. Confirmed by running means the engine does this with that input, not that Airbnb is known to produce that input.

What search results support (result summaries only; fetches to community.withairbnb.com and fullstreak.com were blocked):

| Claim | Source | Status |
|---|---|---|
| `Type` includes `Payout` and `Reservation`; columns `Date`, `Paid Out`, `Nights` exist | [CMCDragonkai script](https://github.com/CMCDragonkai/airbnb-transaction-history/blob/master/airbnb-transaction-history) (page read) | Third-party script |
| `Resolution Adjustment`, `Resolution Payout`, `Adjustment` types exist | [Airbnb tax forms page](https://www.airbnb.com/taxes/forms/new), [repull.dev](https://repull.dev/docs/channels/airbnb/transactions) | Search summary |
| `Pass Through TOT` type exists | [Airbnb help 2524](https://www.Airbnb.com/help/article/2524) | Search summary |
| One reservation can have several payout lines; corrections appear as negative adjustments | [Airbnb help 2666](https://www.airbnb.com/help/article/2666), [community thread](https://community.withairbnb.com/t5/Hosting/Book-keeping-and-reconciling-Airbnb-payments/m-p/1585046) | Search summary; CSV layout unknown |
| Hosts see mixed US/UK dates after opening the CSV in Excel | [community thread](https://community.withairbnb.com/t5/Help-with-your-business/Dates-in-csv-transactions-download/td-p/1950688) | Search summary |

**Not confirmed:** exact full header list and order; localized headers or type values; how long-stay installments, cancellations, co-host splits and tax withholding are laid out; whether any adjustment row has a blank `Listing`; currency-symbol or dot-thousands amounts.

## Findings

Severity: **High** = wrong money or missing lines with no clear warning; **Medium** = wrong but warned or less likely; **Low** = edge case.
"Base row" means `10/02/2026,Reservation,A1,10/01/2026,3,Jo,Cabin,USD,845.00,155.00,100.00,1000.00` under `Date,Type,Confirmation code,Start date,Nights,Guest,Listing,Currency,Amount,Service fee,Cleaning fee,Gross earnings`.

### High

**1. Day-month-year dates land in the wrong month, and dash dates ignore the date-format setting**
- Input A: `01-10-2026` (1 Oct) and `13-10-2026`, with date format **set to Day/Month/Year**.
- Expected: both in October. Actual: first becomes 10 January; second is unreadable and gets no month. October shows 0 reservations. One "no readable date" warning covers only the second row.
- Input B: slash dates `01/10/2026, 03/10/2026, 05/10/2026, 07/10/2026` (all October, DMY).
- Expected: one October statement. Actual: four months (Jan, Mar, May, Jul). Only a sidebar notice; no warning on the statement.
- Where: `engine.js:79` and `:87` match only `/` and `.`; dashes fall to `new Date()` at `:81`, which reads US order and ignores `fmt`. `:93` defaults ambiguous files to US.
- Confirmed by running: yes.

**2. Manual column matching drops currency, so EUR/GBP show as dollars**
- Input: any non-USD file where the host uses "Fix column matching" or the mapper (for example Spanish headers `Fecha,Tipo,...,Moneda,Importe`).
- Expected: EUR. Actual: every row is `USD`, no warning. The choice is saved and reapplied to later uploads with the same header.
- Also dropped: check-out, paid out, occupancy taxes, discount.
- Where: `app.html:146-147` (`MAP_FIELDS` has no currency), `app.html:893` (saved), `engine.js:145` (defaults to USD).
- Confirmed by running: yes at engine level with a map limited to the mapper's fields; the button itself was not clicked in a browser.

**3. Reversed or split reservation rows double nights, stays and occupancy**
- Input A: base row plus the same code as `Reservation` with `-845.00,-155.00,-100.00,-1000.00`.
- Expected: 0 stays, 0 nights, 0 fees. Actual: **2 stays, 6 nights, Airbnb fees 310** (payout and gross correctly net to 0). `engine.js:124` takes `Math.abs` of the fee, so the refunded fee is added instead of subtracted.
- Input B: a 60-night stay paid in two `Reservation` rows with the same code and start date.
- Expected: 60 nights, 1 stay. Actual: **120 nights, 2 stays**, occupancy 100%, average nightly rate halved. All money sits on the check-in month.
- Where: `engine.js:134`, `:216-217`, `:250`. Nothing groups by confirmation code.
- Confirmed by running: yes. Whether Airbnb lays rows out this way: **not confirmed**.

**4. Localized type words give 0 reservations**
- Input: base row with `Type` = `Buchung`, `Réservation` or `Reserva`.
- Expected: 1 reservation, 3 nights. Actual: **0 reservations, 0 nights, 0% occupancy**; money is counted as an "adjustment" (and drops out of commission if "commission on adjustments" is off). No warning.
- Where: `engine.js:134`. Non-English headers also fail auto-detect (`:27-44`).
- Confirmed by running: yes. Whether Airbnb localizes the CSV: **not confirmed**.

**5. An adjustment with a blank Listing disappears from the property's statement**
- Input: base row plus `10/20/2026,Resolution Adjustment,A1,,,Jo,,USD,-300.00,,,-300.00`.
- Expected: owner payout 545 (row joined to A1's listing). Actual: payout **845**; the -300 goes to a made-up property called `Listing`. No warning. That fake property may also count against the plan's property limit (not tested).
- Where: `engine.js:144`, `:198`. `guestIndex` already joins by code (`:313`), the statement does not.
- Confirmed by running: yes. Blank Listing in real exports: **not confirmed**.

**6. Amounts that are read wrong with no warning**

| Input | Expected | Actual |
|---|---|---|
| `€1.200` (dot thousands, with symbol) | 1200 | 1.2 (statement gross 1.24) |
| `−50.00` / `–50.00` (Unicode minus or dash) | -50 | **+50** |
| `12,5` / `-12,5` | 12.5 / -12.5 | 125 / -125 |
| `Fr. 100.00` / `Rs. 500` | 100 / 500 | 0.1 / 0.5 |
| `1.234.567` | 1234567 | 1.234 |
| Expense typed as `1.200` on a EUR statement | 1200 | 1.20 |

- Where: `engine.js:59-64`. The three-decimal warning (`:115`) does not fire when a currency symbol is present, and never checks expenses.
- Confirmed by running: yes. Whether Airbnb ever emits these: **not confirmed**; hand-edited or re-saved files and typed expenses are the realistic routes. A bare `1.234` does raise the warning.

**7. Large file: the previous report comes back on the next visit**
- Input: upload a small CSV, then one of 1,500,000 characters or more (roughly 10,000 rows).
- Expected: the new file, or nothing, on return. Actual: the new file is not saved but the **old one is not removed**, so it loads again. The notice says only that the new file "won't be here next time". The dashboard reads the same stored file.
- Where: `app.html:181-182`, `:899`.
- Confirmed by running: **no, code reading only**.

### Medium

**8. Negative adjustment in a file with no Gross column**
- Input: no `Gross earnings` column; `Adjustment` with Amount `-845.00`, Service fee `-155.00`.
- Expected: gross -1000, fee -155. Actual: gross **-690**, fee **+155**.
- Where: `engine.js:124`, `:148`. Confirmed: yes.

**9. Overlapping exports with any formatting difference are counted twice, silently**
- Input: base row, then the same booking with `845,155,100,"1,000.00"`.
- Expected: duplicate warning. Actual: payout doubled to 1690, no warning. Same would apply to a changed `Paid out`, arrival date or column value.
- Where: `engine.js:127` compares the whole raw row. Confirmed: yes.
- Related: two genuine identical adjustments are flagged, and "Leave out exact duplicates" removes one (confirmed).

**10. Co-host split can be deducted twice**
- Input: base row, `Co-Host payout` row of -169, payout receiver = Airbnb split, paid to host 169.
- Actual: payout 676, commission 135.20 (20% of the reduced figure), and the 169 is then also subtracted as already paid.
- Where: `engine.js:125`, `:134`, `:240`. Confirmed: engine yes. That Airbnb emits such a row: **not confirmed**.

**11. Tax withholding is commissioned**
- Input: `Tax Withholding` row of -200.
- Actual: commission falls from 169 to 129, so the host bears part of the owner's tax. Only `Pass Through TOT`, occupancy and lodging tax are recognised.
- Where: `engine.js:137`, `:204`. Confirmed: yes. Type label: **not confirmed**.

**12. Semicolon or tab files, `sep=,` line, or a title line above the header**
- Expected: parsed, or a message naming the cause. Actual: 0 transactions, "Couldn't find an Amount or Gross earnings column." A European Excel re-save gives semicolons.
- Where: `engine.js:13` (comma only), `:103` (row 1 is the header). Confirmed: yes.

**13. A stray quote swallows the rest of the file**
- Input: three rows, the second with guest `Jo "JJ`.
- Expected: 3 rows, or a warning. Actual: 1 row (payout 845), **no warning**.
- Where: `engine.js:12`, `:21-23` (no unterminated-quote check). Confirmed: yes. A properly quoted export would not trigger this.

**14. Mixed currencies are still added up**
- Input: one USD and one EUR reservation in the same month.
- Actual: payout 1345, labelled USD, with a warning. A blank Currency cell in a EUR file becomes USD and raises the same warning.
- Where: `engine.js:145`, `:208`, `:252`. Confirmed: yes.

### Low

**15. Renamed amount header is ignored without saying so.** `Amount (USD)` is not matched; the engine falls back to gross minus fee, and a `Resolution Payout` row with Amount 300 and no gross is dropped (listed only in the audit trail). `engine.js:37`, `:126`, `:147`. Confirmed: yes.

**16. Non-English month names** (`1. Oktober 2026`) and `20261001` are unreadable; rows are warned about and left out. `engine.js:81`. Confirmed: yes.

## Handled correctly (run)

- Shuffled column order.
- BOM, CRLF, quoted commas and quoted newlines.
- `1,000.00`, `1.234,56`, `1 234,56`, `(€ 85,00)`, `CHF 1’234.50`, `R$ 1.234,56`.
- A stay from 31 October into November (attributed to October; occupancy counts one night).
- A second header row from two concatenated files is ignored (the duplicate rows are warned).
- Speed: 100,000 rows (8.9 MB) parsed in about 0.5 s and one statement built in about 0.4 s in Node. Browser rendering was not tested.

## Not tested

Browser behaviour (UTF-16 or Windows-1252 encoding, rendering large files, the 20 MB limit), owner-link and dashboard flows.

## Suggested next step

Get one real export from a host, ideally with a long stay, a refund, a resolution and a co-host split. It settles the unconfirmed items in 3, 5, 6, 10 and 11.
