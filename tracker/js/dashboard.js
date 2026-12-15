// Dashboard rendering.
//
// renderDashboard() is not called yet: the dashboard shows dashes until it is
// wired to the cards table. Moved here unchanged from the single-file version
// so the next step can start from it.
//
// TODO (dashboard step): replace the placeholder math below with the locked
// metric definitions (cost-tier projection, "Value range" label, total ROI).

export function renderDashboard(data) {
  const fmt = (n) => n >= 0
    ? '+$' + n.toLocaleString('en-US', { minimumFractionDigits: 0 })
    : '-$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 0 });

  const fmtPlain = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 0 });

  // P&L hero
  document.getElementById('pnl-number').textContent = fmt(data.totalProfit);
  const roiEl = document.getElementById('pnl-roi');
  roiEl.textContent = (data.avgRoi >= 0 ? '+' : '') + data.avgRoi.toFixed(1) + '% avg ROI';
  roiEl.className = 'pnl-roi' + (data.avgRoi < 0 ? ' neg' : '');

  // Sold block
  document.getElementById('sold-count').textContent = data.soldCount + ' cards';
  document.getElementById('sold-cost').textContent = fmtPlain(data.soldCost);
  document.getElementById('sold-revenue').textContent = fmtPlain(data.soldRevenue);
  const profitEl = document.getElementById('sold-profit');
  profitEl.textContent = fmt(data.totalProfit);
  profitEl.className = 'stat-cell-value ' + (data.totalProfit >= 0 ? 'pos' : 'neg');
  document.getElementById('sold-hold').textContent = data.avgHoldDays + ' days';

  // Inventory block
  const estMid = Math.round(data.invCost * 1.2); // placeholder ±20% midpoint
  const estLow = Math.round(data.invCost * 0.8);
  const estHigh = Math.round(data.invCost * 1.2);
  const projReturn = Math.round(data.invCost * (1 + data.avgRoi / 100));
  const unrealized = projReturn - data.invCost;
  const unrealizedPct = ((unrealized / data.invCost) * 100).toFixed(1);

  document.getElementById('inv-count').textContent = data.invCount + ' cards';
  document.getElementById('inv-cost').textContent = fmtPlain(data.invCost);
  document.getElementById('inv-est').textContent = fmtPlain(estMid);
  document.getElementById('inv-range').textContent = fmtPlain(estLow) + ' – ' + fmtPlain(estHigh);
  document.getElementById('inv-proj').textContent = fmtPlain(projReturn);
  document.getElementById('inv-gain').textContent = fmt(unrealized);
  document.getElementById('inv-gain-pct').textContent = '+' + unrealizedPct + '% on cost';
}
