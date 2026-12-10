// Module 5: Parallel Processing & Multi-Core Traffic Simulator

(function () {
  let simTimer = null;
  let coreLoads = [];

  const TASKS = [
    'PNR Lookup',
    'Seat Lock CAS',
    'Fare IEEE754',
    'TLB Translate',
    'L1 Cache Read',
    'DMA Ticket Write'
  ];

  function getTrafficCategory(rate) {
    if (rate <= 250) return 'Low Traffic';
    if (rate <= 900) return 'Mid Traffic';
    if (rate <= 1800) return 'Peak Time';
    return 'Tatkal Rush!';
  }

  function buildProcessorPackage() {
    const numCores = Number(document.getElementById('par-cores').value);
    const pkg = document.getElementById('processor-package');
    document.getElementById('par-pkg-label').textContent = `${numCores}-Core Server CPU`;

    pkg.innerHTML = '';
    coreLoads = Array(numCores).fill(0);

    for (let i = 0; i < numCores; i++) {
      const coreDiv = document.createElement('div');
      coreDiv.className = 'core-die';
      coreDiv.id = `core-die-${i}`;
      coreDiv.innerHTML = `
        <div class="core-head">
          <span>CORE ${i}</span>
          <span id="core-pct-${i}" class="text-cyan">0%</span>
        </div>
        <div class="core-task" id="core-task-${i}">Idle</div>
        <div class="progress-track">
          <div id="core-bar-${i}" class="progress-fill bg-emerald" style="width:0%"></div>
        </div>
      `;
      pkg.appendChild(coreDiv);
    }
  }

  function tickSimulation() {
    const rate = Number(document.getElementById('par-traffic-slider').value);
    const numCores = Number(document.getElementById('par-cores').value);
    const scenario = document.getElementById('par-scenario').value;

    const effectiveRate = scenario === 'tatkal' ? Math.max(rate, 1800) : rate;
    const capacityPerCore = 220; // req/s per core
    const totalCapacity = numCores * capacityPerCore;

    // Contention increases with core count & traffic
    const contentionPct = Math.min(48, (effectiveRate / 2500) * 28 + (numCores * 0.9) + (scenario === 'two-users' ? 12 : 0));
    const netCapacity = totalCapacity * (1 - contentionPct / 100);
    const throughput = Math.min(effectiveRate, Math.round(netCapacity));
    const queueDepth = Math.max(0, effectiveRate - throughput);
    const avgWait = queueDepth > 0 ? Math.round((queueDepth / Math.max(1, throughput)) * 45 + 8) : 4;

    document.getElementById('par-throughput').textContent = `${throughput} req/s`;
    document.getElementById('par-queue').textContent = queueDepth;
    document.getElementById('par-contention').textContent = `${contentionPct.toFixed(1)}%`;
    document.getElementById('par-wait').textContent = `${avgWait} ms`;

    const raceAlert = document.getElementById('par-race-alert');
    raceAlert.style.display = scenario === 'two-users' ? 'block' : 'none';

    // Update individual cores inside the processor package
    const baseLoad = Math.min(100, (effectiveRate / totalCapacity) * 100);
    for (let i = 0; i < numCores; i++) {
      const jitter = (Math.random() - 0.5) * 18;
      const load = Math.max(5, Math.min(100, Math.round(baseLoad + jitter)));
      const die = document.getElementById(`core-die-${i}`);
      const pct = document.getElementById(`core-pct-${i}`);
      const bar = document.getElementById(`core-bar-${i}`);
      const task = document.getElementById(`core-task-${i}`);
      if (!die) continue;

      pct.textContent = `${load}%`;
      bar.style.width = `${load}%`;
      die.classList.remove('core-hot', 'core-critical');
      bar.className = 'progress-fill';

      if (load >= 85) {
        die.classList.add('core-critical');
        bar.classList.add('bg-rose');
      } else if (load >= 55) {
        die.classList.add('core-hot');
        bar.classList.add('bg-amber');
      } else {
        bar.classList.add('bg-emerald');
      }

      if (scenario === 'two-users' && (i === 0 || i === 1)) {
        task.textContent = i === 0 ? 'LOCK: Seat B4-32' : 'WAIT: CAS Retry';
      } else {
        task.textContent = TASKS[Math.floor(Math.random() * TASKS.length)];
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    buildProcessorPackage();

    const slider = document.getElementById('par-traffic-slider');
    slider.addEventListener('input', () => {
      const val = Number(slider.value);
      document.getElementById('par-rate-label').textContent = `${val} req/s (${getTrafficCategory(val)})`;
      if (simTimer) tickSimulation();
    });

    document.getElementById('par-cores').addEventListener('change', () => {
      buildProcessorPackage();
      if (simTimer) tickSimulation();
    });

    document.getElementById('par-scenario').addEventListener('change', () => {
      if (simTimer) tickSimulation();
    });

    document.getElementById('btn-par-toggle').addEventListener('click', (e) => {
      if (simTimer) {
        clearInterval(simTimer);
        simTimer = null;
        e.target.textContent = 'Start Traffic Simulation';
      } else {
        tickSimulation();
        simTimer = setInterval(tickSimulation, 650);
        e.target.textContent = 'Stop Simulation';
      }
    });

    document.getElementById('btn-par-reset').addEventListener('click', () => {
      if (simTimer) {
        clearInterval(simTimer);
        simTimer = null;
        document.getElementById('btn-par-toggle').textContent = 'Start Traffic Simulation';
      }
      buildProcessorPackage();
      document.getElementById('par-throughput').textContent = '0 req/s';
      document.getElementById('par-queue').textContent = '0';
      document.getElementById('par-contention').textContent = '0.0%';
      document.getElementById('par-wait').textContent = '0 ms';
      document.getElementById('par-race-alert').style.display = 'none';
    });
  });
})();
