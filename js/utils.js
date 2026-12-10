// Shared utilities, train dataset, IEEE 754 converter, and tab navigation

window.TRAINS_DATA = [
  { id: 0, code: '22436', name: 'Vande Bharat Exp', route: 'NDLS - BSB', addr: 0x1000, defaultWeight: 95 },
  { id: 1, code: '12002', name: 'Shatabdi Express', route: 'NDLS - BPL', addr: 0x1040, defaultWeight: 82 },
  { id: 2, code: '12951', name: 'Rajdhani Express', route: 'MMCT - NDLS', addr: 0x1080, defaultWeight: 78 },
  { id: 3, code: '12260', name: 'Duronto Express', route: 'NDLS - SDAH', addr: 0x10C0, defaultWeight: 60 },
  { id: 4, code: '22119', name: 'Tejas Express', route: 'CSMT - MAO', addr: 0x1100, defaultWeight: 55 },
  { id: 5, code: '12909', name: 'Garib Rath Exp', route: 'BDTS - NZM', addr: 0x1140, defaultWeight: 42 },
  { id: 6, code: '22913', name: 'Humsafar Express', route: 'PNBE - NDLS', addr: 0x1180, defaultWeight: 35 },
  { id: 7, code: '12050', name: 'Gatimaan Express', route: 'NZM - VGLJ', addr: 0x11C0, defaultWeight: 28 },
  { id: 8, code: '12649', name: 'Sampark Kranti', route: 'YPR - NZM', addr: 0x1200, defaultWeight: 18 },
  { id: 9, code: '12051', name: 'Jan Shatabdi Exp', route: 'CSMT - MAO', addr: 0x1240, defaultWeight: 12 }
];

window.SIM_STATE = {
  l1HitRate: 0,
  amat: 0,
  pageFaults: 0,
  dmaCyclesSaved: 0,
  lastIoStats: { pio: 16384, int: 6144, dma: 240 }
};

window.updateGlobalTelemetry = function () {
  document.getElementById('global-l1-hit').textContent = window.SIM_STATE.l1HitRate.toFixed(1) + '%';
  document.getElementById('global-amat').textContent = window.SIM_STATE.amat.toFixed(2) + ' ns';
  document.getElementById('global-pf').textContent = String(window.SIM_STATE.pageFaults);
  document.getElementById('global-dma-saved').textContent = window.SIM_STATE.dmaCyclesSaved.toLocaleString() + ' cyc';
};

// Convert JS number to 32-bit IEEE 754 single precision representation
window.floatToIEEE754 = function (num) {
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, num, false);
  const uint = view.getUint32(0, false);
  const roundedVal = view.getFloat32(0, false);
  const bin = uint.toString(2).padStart(32, '0');
  return {
    sign: bin.slice(0, 1),
    exponent: bin.slice(1, 9),
    mantissa: bin.slice(9),
    hex: '0x' + uint.toString(16).toUpperCase().padStart(8, '0'),
    rounded: roundedVal,
    error: Math.abs(num - roundedVal)
  };
};

// Tab navigation
document.addEventListener('DOMContentLoaded', () => {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      tabBtns.forEach((b) => b.classList.remove('active'));
      tabPanels.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + target).classList.add('active');

      // Redraw performance charts when switching to perf tab
      if (target === 'perf' && typeof window.renderPerformanceCharts === 'function') {
        window.renderPerformanceCharts();
      }
    });
  });
});
