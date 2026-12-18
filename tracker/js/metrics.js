// Dashboard math. Pure functions only: no page, no database. That keeps the
// rules in one place and lets them be tested on their own.
//
// Definitions (locked with Jack):
//   Sold card      = has a sale price. Everything else is inventory.
//   Cost           = total paid incl. tax and fees.
//   Sale           = net received after platform fees and shipping.
//   Total ROI      = total profit / total cost of sold cards.
//   Avg card ROI   = mean of each sold card's own ROI (sale / cost - 1).
//                    Cards with a $0 cost have no ROI and are skipped.
//   Net cash       = all sales - everything ever spent (sold and unsold).
//                    How much more could be spent and still be even, lifetime.
//   Value range    = cost of unsold cards, -20% to +20% (downside/upside case).
//   Lot            = a bundle of cards (is_lot). Counts in every total, but is
//                    left out of the tier stats: a bundle price isn't one card's.
//   Projection     = each unsold card grown by the historical ROI of sold
//                    cards in its cost tier. A tier needs MIN_SOLD_PER_TIER
//                    sold cards to count; otherwise FALLBACK_ROI is used.

// Tune these in one place. Each tier is [lower bound inclusive, label].
export const TIERS = [
  { min: 0,   label: 'Under $10' },
  { min: 10,  label: '$10–$25' },
  { min: 25,  label: '$25–$75' },
  { min: 75,  label: '$75–$200' },
  { min: 200, label: '$200–$500' },
  { min: 500, label: '$500+' },
];
export const MIN_SOLD_PER_TIER = 10;
export const FALLBACK_ROI = 0.15;
export const VALUE_RANGE = 0.20;

const MS_PER_DAY = 86400000;

// Money is summed in whole cents so floating-point drift can't creep in.
const toCents = (dollars) => Math.round(Number(dollars) * 100);

function tierIndex(costCents) {
  let index = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (costCents >= TIERS[i].min * 100) index = i;
  }
  return index;
}

// Whole days between two 'YYYY-MM-DD' dates (parsed as UTC so DST can't skew it).
function daysBetween(fromDate, toDate) {
  return Math.round((Date.parse(toDate) - Date.parse(fromDate)) / MS_PER_DAY);
}

/**
 * @param {Array<{cost:number|string, purchase_date:string,
 *                sale:number|string|null, sell_date:string|null,
 *                is_lot?:boolean}>} cards
 * @returns all numbers the dashboard shows. Money fields are in dollars.
 */
export function computeMetrics(cards) {
  const sold = [];
  const unsold = [];
  for (const c of cards) {
    const row = { cost: toCents(c.cost), c };
    if (c.sale === null || c.sale === undefined) {
      unsold.push(row);
    } else {
      sold.push({ ...row, sale: toCents(c.sale) });
    }
  }

  // ----- sold -----
  const soldCost = sold.reduce((sum, r) => sum + r.cost, 0);
  const soldRevenue = sold.reduce((sum, r) => sum + r.sale, 0);
  const profit = soldRevenue - soldCost;
  const totalRoi = soldCost > 0 ? profit / soldCost : null;
  const avgHoldDays = sold.length
    ? Math.round(
        sold.reduce((sum, r) => sum + daysBetween(r.c.purchase_date, r.c.sell_date), 0) /
          sold.length,
      )
    : null;

  const roiCards = sold.filter((r) => r.cost > 0);
  const avgCardRoi = roiCards.length
    ? roiCards.reduce((sum, r) => sum + (r.sale / r.cost - 1), 0) / roiCards.length
    : null;

  // ----- per-tier historical ROI -----
  const tierStats = TIERS.map(() => ({ count: 0, cost: 0, sale: 0 }));
  for (const r of sold) {
    if (r.c.is_lot) continue; // lots would skew a tier's ROI
    const t = tierStats[tierIndex(r.cost)];
    t.count += 1;
    t.cost += r.cost;
    t.sale += r.sale;
  }
  const tierRoi = tierStats.map((t) =>
    t.count >= MIN_SOLD_PER_TIER && t.cost > 0 ? (t.sale - t.cost) / t.cost : null,
  );

  // ----- inventory -----
  const invCost = unsold.reduce((sum, r) => sum + r.cost, 0);
  let projected = 0;
  let fallbackCount = 0;
  for (const r of unsold) {
    // A lot has no tier of its own, so it always uses the fallback.
    const roi = r.c.is_lot ? null : tierRoi[tierIndex(r.cost)];
    if (roi === null) fallbackCount += 1;
    projected += r.cost * (1 + (roi === null ? FALLBACK_ROI : roi));
  }
  projected = Math.round(projected);

  const spentCents = soldCost + invCost;
  const dollars = (cents) => cents / 100;
  return {
    overall: {
      count: cards.length,
      spent: dollars(spentCents), // everything ever bought
      cashBack: dollars(soldRevenue), // everything ever sold for
      netCash: dollars(soldRevenue - spentCents),
    },
    sold: {
      count: sold.length,
      cost: dollars(soldCost),
      revenue: dollars(soldRevenue),
      profit: dollars(profit),
      totalRoi, // fraction (0.776 = 77.6%) or null
      avgCardRoi, // fraction or null
      avgHoldDays, // whole days or null
    },
    inventory: {
      count: unsold.length,
      cost: dollars(invCost),
      rangeLow: dollars(Math.round(invCost * (1 - VALUE_RANGE))),
      rangeHigh: dollars(Math.round(invCost * (1 + VALUE_RANGE))),
      projected: dollars(projected),
      unrealized: dollars(projected - invCost),
      unrealizedPct: invCost > 0 ? (projected - invCost) / invCost : null,
      fallbackCount, // unsold cards projected at FALLBACK_ROI
    },
    tiers: TIERS.map((t, i) => ({
      label: t.label,
      soldCount: tierStats[i].count,
      roi: tierRoi[i], // null = not enough data, fallback used
    })),
  };
}
