// Module 4: I/O Organization, DMA Controller & Interactive Arduino Circuit

(function () {
  function runIOComparison() {
    const bytes = Number(document.getElementById('io-payload').value);
    const dmaMode = document.getElementById('io-dma-mode').value;
    const words = bytes / 4; // 32-bit words

    // Cycle models:
    // Programmed I/O: CPU polls status + reads/writes each word (~16 cycles/word)
    const pioCycles = words * 16;
    // Interrupt-Driven I/O: ISR entry/exit + word transfer (~6 cycles/word)
    const intCycles = words * 6;
    // DMA: CPU setup (~40 cycles) + completion interrupt (~20 cycles) + cycle-stealing overhead if enabled
    const dmaCpuCycles = dmaMode === 'burst' ? 60 : 60 + Math.round(words * 0.15);

    window.SIM_STATE.dmaCyclesSaved = pioCycles - dmaCpuCycles;
    window.SIM_STATE.lastIoStats = { pio: pioCycles, int: intCycles, dma: dmaCpuCycles };
    window.updateGlobalTelemetry();

    document.getElementById('io-pio-cycles').textContent = `${pioCycles.toLocaleString()} CPU cycles`;
    document.getElementById('io-int-cycles').textContent = `${intCycles.toLocaleString()} CPU cycles`;
    document.getElementById('io-dma-cycles').textContent = `${dmaCpuCycles.toLocaleString()} CPU cycles`;

    document.getElementById('bar-pio').style.width = '100%';
    document.getElementById('bar-int').style.width = Math.max(8, (intCycles / pioCycles) * 100) + '%';
    document.getElementById('bar-dma').style.width = Math.max(3, (dmaCpuCycles / pioCycles) * 100) + '%';

    // Animate bus diagram
    const cpuState = document.getElementById('bus-cpu-state');
    const dmaState = document.getElementById('bus-dma-state');
    const ramState = document.getElementById('bus-ram-state');

    cpuState.textContent = 'Init DMA (60 cyc)';
    dmaState.textContent = dmaMode === 'burst' ? 'Burst Transferring...' : 'Cycle-Stealing...';
    ramState.textContent = `Receiving ${bytes} B`;

    setTimeout(() => {
      cpuState.textContent = 'Free for Bookings!';
      dmaState.textContent = 'IRQ Done';
      ramState.textContent = 'Tickets Stored';
    }, 900);
  }

  function resetIO() {
    document.getElementById('io-pio-cycles').textContent = '0 CPU cycles';
    document.getElementById('io-int-cycles').textContent = '0 CPU cycles';
    document.getElementById('io-dma-cycles').textContent = '0 CPU cycles';
    document.getElementById('bar-pio').style.width = '0%';
    document.getElementById('bar-int').style.width = '0%';
    document.getElementById('bar-dma').style.width = '0%';
    document.getElementById('bus-cpu-state').textContent = 'Idle';
    document.getElementById('bus-dma-state').textContent = 'Standby';
    document.getElementById('bus-ram-state').textContent = 'Ready';
  }

  function triggerArduinoInterrupt() {
    const wireInt = document.getElementById('wire-int');
    const wireLed = document.getElementById('wire-led');
    const wireDma = document.getElementById('wire-dma');
    const ledBulb = document.getElementById('svg-led-bulb');
    const ledGlow = document.getElementById('svg-led-glow');
    const status = document.getElementById('arduino-status');

    // Step 1: Push button pulls INT0
    wireInt.setAttribute('stroke', '#f59e0b');
    status.textContent = 'INT0 Triggered -> Running ISR()';

    setTimeout(() => {
      // Step 2: MCU lights D13 LED & triggers SPI/DMA transfer
      wireLed.setAttribute('stroke', '#10b981');
      wireDma.setAttribute('stroke', '#38bdf8');
      ledBulb.setAttribute('fill', '#10b981');
      ledGlow.setAttribute('fill', 'rgba(16,185,129,0.35)');
      status.textContent = 'Pin D2: FALLING | LED: ON | DMA Burst!';
    }, 180);

    setTimeout(() => {
      wireInt.setAttribute('stroke', '#64748b');
      wireLed.setAttribute('stroke', '#64748b');
      wireDma.setAttribute('stroke', '#64748b');
      ledBulb.setAttribute('fill', '#064e3b');
      ledGlow.setAttribute('fill', 'rgba(16,185,129,0)');
      status.textContent = 'Pin D2: LOW | LED: OFF (Ticket Logged)';
    }, 1100);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-io-run').addEventListener('click', runIOComparison);
    document.getElementById('btn-io-reset').addEventListener('click', resetIO);
    document.getElementById('btn-arduino-trigger').addEventListener('click', triggerArduinoInterrupt);

    document.getElementById('btn-copy-arduino').addEventListener('click', (e) => {
      const code = document.getElementById('arduino-code-text').textContent;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(code);
        e.target.textContent = 'Copied!';
        setTimeout(() => { e.target.textContent = 'Copy Code'; }, 1200);
      }
    });
  });
})();
