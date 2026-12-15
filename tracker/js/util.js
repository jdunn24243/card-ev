// Small helpers shared by several screens: dates, money parsing, formatting.

// Today in the phone's local time zone (not UTC), as YYYY-MM-DD.
export function todayLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Whole days between two YYYY-MM-DD dates (parsed as UTC so DST can't skew it).
export function daysBetween(fromDate, toDate) {
  return Math.round((Date.parse(toDate) - Date.parse(fromDate)) / 86400000);
}

// 'Dec 12', or 'Dec 12, 2025' when it isn't this year.
export function formatShortDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const sameYear = y === new Date().getFullYear();
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/**
 * Turn what the user typed into dollars. Accepts "$1,234.5", "12", "12.50".
 * Returns null unless it is a non-negative amount with at most two decimals.
 */
export function parseDollars(text) {
  const cleaned = String(text).replace(/[$,\s]/g, '');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

const moneyFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatMoney = (dollars) => '$' + moneyFormat.format(dollars);

// +$12.50 / -$3.00 / $0.00
export function formatSignedMoney(dollars) {
  const cents = Math.round(dollars * 100);
  if (cents === 0) return '$0.00';
  return (cents > 0 ? '+' : '-') + formatMoney(Math.abs(cents) / 100);
}

// +25.0% / -8.3%
export const formatSignedPct = (fraction) =>
  (fraction >= 0 ? '+' : '-') + (Math.abs(fraction) * 100).toFixed(1) + '%';

/** Profit and ROI for a card given its cost and net sale, both in dollars. */
export function profitOf(cost, sale) {
  const profitCents = Math.round(sale * 100) - Math.round(cost * 100);
  return {
    profit: profitCents / 100,
    roi: cost > 0 ? profitCents / Math.round(cost * 100) : null,
  };
}
