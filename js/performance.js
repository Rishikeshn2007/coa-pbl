// Module 6: Performance Evaluation & HTML5 Canvas Graphs

(function () {
  const SCENARIOS = [
    { name: 'Low Req', hitRatio: 94.2, missRatio: 5.8, amat: 3.8, pfRate: 1.2, pioCyc: 4096, intCyc: 1536, dmaCyc: 60, throughput: 120, contention: 3 },
    { name: 'Mid Req', hitRatio: 88.5, missRatio: 11.5, amat: 6.4, pfRate: 3.5, pioCyc: 16384, intCyc: 6144, dmaCyc: 85, throughput: 480, contention: 9 },
    { name: 'Peak Time', hitRatio: 79.4, missRatio: 20.6, amat: 13.2, pfRate: 8.4, pioCyc: 32768, intCyc: 12288, dmaCyc: 120, throughput: 810, contention: 22 },
    { name: 'Tatkal Rush', hitRatio: 68.0, missRatio: 32.0, amat: 22.8, pfRate: 16.5, pioCyc: 65536, intCyc: 24576, dmaCyc: 180, throughput: 740, contention: 38 },
    { name: '2 Simult. Users', hitRatio: 84.0, missRatio: 16.0, amat: 11.5, pfRate: 4.0, pioCyc: 8192, intCyc: 3072, dmaCyc: 70, throughput: 290, contention: 28 }
  ];

  function drawGroupedBarChart(canvasId, labels, seriesList, yUnit) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const pad = { top: 30, right: 20, bottom: 42, left: 48 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    let maxVal = 0;
    seriesList.forEach((s) => s.data.forEach((v) => { if (v > maxVal) maxVal = v; }));
    maxVal = maxVal === 0 ? 10 : maxVal * 1.15;

    // Grid lines
    ctx.strokeStyle = '#1e293b';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(W - pad.right, y);
      ctx.stroke();
      const val = Math.round(maxVal * (1 - i / 4));
      ctx.fillText(val + yUnit, 4, y + 4);
    }

    // Legend
    let lx = pad.left;
    seriesList.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.fillRect(lx, 8, 12, 10);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(s.label, lx + 16, 17);
      lx += ctx.measureText(s.label).width + 32;
    });

    // Bars
    const groupW = plotW / labels.length;
    const barW = Math.min(24, (groupW - 16) / seriesList.length);

    labels.forEach((lbl, i) => {
      const gx = pad.left + i * groupW + (groupW - barW * seriesList.length) / 2;
      seriesList.forEach((s, si) => {
        const val = s.data[i];
        const bh = (val / maxVal) * plotH;
        const bx = gx + si * barW;
        const by = pad.top + plotH - bh;
        ctx.fillStyle = s.color;
        ctx.fillRect(bx, by, barW - 2, bh);
      });
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, pad.left + i * groupW + groupW / 2, H - 14);
      ctx.textAlign = 'left';
    });
  }

  function renderSummaryCards() {
    const container = document.getElementById('perf-summary-cards');
    const liveHit = window.SIM_STATE.l1HitRate > 0 ? window.SIM_STATE.l1HitRate.toFixed(1) + '%' : '88.5% (Ref)';
    const liveAmat = window.SIM_STATE.amat > 0 ? window.SIM_STATE.amat.toFixed(2) + ' ns' : '6.40 ns (Ref)';
    const livePf = window.SIM_STATE.pageFaults;
    const liveDma = window.SIM_STATE.dmaCyclesSaved > 0 ? window.SIM_STATE.dmaCyclesSaved.toLocaleString() : '16,144 (Ref)';

    container.innerHTML = `
      <div class="metric-box"><span class="m-label">Current L1 Hit Ratio</span><span class="m-val text-emerald">${liveHit}</span></div>
      <div class="metric-box"><span class="m-label">Current AMAT</span><span class="m-val text-cyan">${liveAmat}</span></div>
      <div class="metric-box"><span class="m-label">Observed Page Faults</span><span class="m-val text-rose">${livePf}</span></div>
      <div class="metric-box"><span class="m-label">CPU Cycles Saved (DMA)</span><span class="m-val text-amber">${liveDma}</span></div>
    `;
  }

  window.renderPerformanceCharts = function () {
    renderSummaryCards();
    const labels = SCENARIOS.map((s) => s.name);

    // Chart 1: Hit vs Miss Ratio
    drawGroupedBarChart('chart-hit-miss', labels, [
      { label: 'Hit Ratio (%)', color: '#10b981', data: SCENARIOS.map((s) => s.hitRatio) },
      { label: 'Miss Ratio (%)', color: '#ef4444', data: SCENARIOS.map((s) => s.missRatio) }
    ], '%');

    // Chart 2: AMAT & Page Fault Rate
    drawGroupedBarChart('chart-amat-pf', labels, [
      { label: 'AMAT (ns)', color: '#06b6d4', data: SCENARIOS.map((s) => s.amat) },
      { label: 'Page Fault (%)', color: '#f59e0b', data: SCENARIOS.map((s) => s.pfRate) }
    ], '');

    // Chart 3: I/O Execution Cycles (in K cycles for readability)
    drawGroupedBarChart('chart-io-cycles', labels, [
      { label: 'Prog I/O (K cyc)', color: '#ef4444', data: SCENARIOS.map((s) => +(s.pioCyc / 1000).toFixed(1)) },
      { label: 'Interrupt (K cyc)', color: '#f59e0b', data: SCENARIOS.map((s) => +(s.intCyc / 1000).toFixed(1)) },
      { label: 'DMA (K cyc)', color: '#10b981', data: SCENARIOS.map((s) => +(s.dmaCyc / 1000).toFixed(2)) }
    ], 'K');

    // Chart 4: Parallel Throughput vs Contention
    drawGroupedBarChart('chart-parallel', labels, [
      { label: 'Throughput (req/s)', color: '#6366f1', data: SCENARIOS.map((s) => s.throughput) },
      { label: 'Contention (% x10)', color: '#ef4444', data: SCENARIOS.map((s) => s.contention * 10) }
    ], '');
  };

  document.addEventListener('DOMContentLoaded', () => {
    window.renderPerformanceCharts();
    document.getElementById('btn-perf-run').addEventListener('click', window.renderPerformanceCharts);
  });
})();
