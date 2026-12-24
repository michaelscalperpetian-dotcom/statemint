// Upload edge cases found by the CSV stress test: node test/uploads.test.mjs
import assert from "node:assert/strict";
import { parseCSV, toTransactions, buildStatement, guestIndex } from "../public/js/engine.js";
let n = 0; const ok = (name, fn) => { fn(); n++; console.log("ok -", name); };
const HEAD = "Date,Type,Confirmation code,Start date,Nights,Guest,Listing,Currency,Amount,Service fee,Cleaning fee,Gross earnings";
const row = (date, start, nights, money = "845.00,155.00,100.00,1000.00", code = "A1") => `${date},Reservation,${code},${start},${nights},Jo,Cabin,USD,${money}`;
const read = (lines, opts, map) => toTransactions(parseCSV([HEAD, ...lines].join("\n")), map || null, opts);
const st = (r, month = "2026-10") => buildStatement(r.transactions, { listing: "Cabin", month });
const NEG = "-845.00,-155.00,-100.00,-1000.00";

ok("dash dates follow the day/month/year choice, and a day over 12 is detected", () => {
  const chosen = read([row("02-10-2026", "01-10-2026", 3), row("14-10-2026", "13-10-2026", 2, undefined, "B2")], { dateFormat: "dmy" });
  assert.equal(st(chosen).totals.reservations, 2);
  const auto = read([row("02-10-2026", "01-10-2026", 3), row("14-10-2026", "13-10-2026", 2, undefined, "B2")]);
  assert.equal(auto.dateFormat.format, "dmy"); assert.equal(st(auto).totals.nights, 5);
});
ok("currency: from the column, else the € or £ symbol, else USD with a warning", () => {
  const map = { date: 0, type: 1, code: 2, start: 3, nights: 4, guest: 5, listing: 6, amount: 8, serviceFee: 9, cleaningFee: 10, gross: 11 };
  const eur = row("10/02/2026", "10/01/2026", 3).replace(",USD,", ",EUR,");
  assert.equal(st(read([eur], {}, { ...map, currency: 7 })).currency, "EUR");
  const none = read([eur], {}, map); assert.match(none.warnings.join(" "), /US dollars/);
  const sym = read([row("10/02/2026", "10/01/2026", 3, "£845.00,£155.00,£100.00,£1000.00")], {}, map);
  assert.equal(st(sym).currency, "GBP"); assert.ok(!/US dollars/.test(sym.warnings.join(" ")));
});
ok("a fully reversed booking: no stay, no nights, no fee, no money", () => {
  const s = st(read([row("10/02/2026", "10/01/2026", 3), row("10/03/2026", "10/01/2026", 3, NEG)]));
  assert.deepEqual([s.totals.reservations, s.totals.nights, s.totals.airbnbFees, s.totals.payout, s.stays.length, s.totals.occupancy], [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(s.lines.map(l => l.nights), [0, 0]);
});
ok("a booking paid in two rows counts once; the money of both is kept", () => {
  const r = read([row("10/02/2026", "10/01/2026", 20), row("10/15/2026", "10/01/2026", 20)]), s = st(r);
  assert.deepEqual([s.totals.reservations, s.totals.nights, s.totals.payout, s.stays.length], [1, 20, 1690, 1]);
  assert.equal(s.lines.reduce((a, l) => a + l.nights, 0), 20);
  assert.equal(guestIndex(r.transactions)[0].nights, 20);
});
ok("reversed and rebooked shorter counts the new stay; a partial refund keeps the stay", () => {
  const rebook = st(read([row("10/02/2026", "10/01/2026", 3), row("10/03/2026", "10/01/2026", 3, NEG), row("10/03/2026", "10/01/2026", 2, "600.00,100.00,100.00,700.00")]));
  assert.deepEqual([rebook.totals.reservations, rebook.totals.nights, rebook.totals.airbnbFees], [1, 2, 100]);
  const partial = st(read([row("10/02/2026", "10/01/2026", 3), row("10/05/2026", "10/01/2026", 3, "-84.50,-15.50,0,-100.00")]));
  assert.deepEqual([partial.totals.reservations, partial.totals.nights, partial.totals.airbnbFees, partial.totals.payout], [1, 3, 139.5, 760.5]);
});
console.log(`\n${n} upload checks passed`);
