// Deal scoring for PriceLedger. The score is a plain function of the deal itself:
// the verified discount percentage, a bonus for a genuine new low, and a bonus for
// a large dollar saving. Bigger score = better deal, and the ledger sorts by it.

export function saving(d) {
  return Math.round((d.was - d.sale) * 100) / 100;
}

export function score(d) {
  let s = Math.round(d.pct * 1.15);
  if (d.verdict === "NEW LOW") s += 12;
  const save = saving(d);
  if (save >= 300) s += 6;
  else if (save >= 100) s += 3;
  return Math.min(99, s);
}

export function money(v) {
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function moneyShort(v) {
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function verdictClass(v) {
  return v === "NEW LOW" ? "v-new" : v === "STRONG" ? "v-strong" : "v-routine";
}
