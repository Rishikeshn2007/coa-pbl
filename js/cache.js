// Module 1: Multi-Level Cache Memory Hierarchy Simulator (L1, L2, L3 + Main Memory)

(function () {
  const LATENCY = { L1: 1, L2: 4, L3: 12, RAM: 80 };

  let weights = window.TRAINS_DATA.map((t) => t.defaultWeight);
  let caches = { L1: [], L2: [], L3: [] };
  let stats = { total: 0, l1Hit: 0, l2Hit: 0, l3Hit: 0, ramMiss: 0, totalTimeNs: 0 };
  let tick = 0;
  let autoTimer = null;

  function getSizes() {
    const parts = document.getElementById('cache-sizes').value.split(',').map(Number);
    return { L1: parts[0], L2: parts[1], L3: parts[2] };
  }

  function initCaches() {
    const sizes = getSizes();
    ['L1', 'L2', 'L3'].forEach((lvl) => {
      caches[lvl] = Array.from({ length: sizes[lvl] }, () => null);
    });
    stats = { total: 0, l1Hit: 0, l2Hit: 0, l3Hit: 0, ramMiss: 0, totalTimeNs: 0 };
    tick = 0;
  }

  function renderTrainWeights() {
    const container = document.getElementById('train-weights-list');
    container.innerHTML = '';
    window.TRAINS_DATA.forEach((train, idx) => {
      const row = document.createElement('div');
      row.className = 'train-row';
      row.innerHTML = `
        <div>
          <strong>${train.code} · ${train.name}</strong>
          <small>${train.route} · Addr 0x${train.addr.toString(16).toUpperCase()}</small>
        </div>
        <input type="range" min="0" max="100" value="${weights[idx]}" data-train-idx="${idx}" />
        <span class="train-weight-num" id="tw-num-${idx}">${weights[idx]}</span>
      `;
      container.appendChild(row);
    });

    container.querySelectorAll('input[type="range"]').forEach((slider) => {
      slider.addEventListener('input', (e) => {
        const i = Number(e.target.getAttribute('data-train-idx'));
        weights[i] = Number(e.target.value);
        document.getElementById(`tw-num-${i}`).textContent = weights[i];
      });
    });
  }

  function pickWeightedTrain() {
    const sum = weights.reduce((a, b) => a + b, 0);
    if (sum <= 0) return window.TRAINS_DATA[0];
    let r = Math.random() * sum;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return window.TRAINS_DATA[i];
    }
    return window.TRAINS_DATA[0];
  }

  function getWayCount(levelSize, mapping) {
    if (mapping === 'direct') return 1;
    if (mapping === 'full') return levelSize;
    return Math.min(2, levelSize); // 2-way set associative
  }

  function accessLevel(levelName, train, mapping, replPolicy) {
    const arr = caches[levelName];
    const size = arr.length;
    const ways = getWayCount(size, mapping);
    const numSets = Math.max(1, Math.floor(size / ways));
    const setIdx = train.id % numSets;
    const start = setIdx * ways;
    const end = Math.min(size, start + ways);

    // Search in set
    for (let i = start; i < end; i++) {
      if (arr[i] && arr[i].id === train.id) {
        arr[i].lastUsed = tick;
        arr[i].hits += 1;
        return { hit: true, slotIdx: i };
      }
    }
    return { hit: false, start, end };
  }

  function insertIntoLevel(levelName, train, mapping, replPolicy) {
    const arr = caches[levelName];
    const size = arr.length;
    const ways = getWayCount(size, mapping);
    const numSets = Math.max(1, Math.floor(size / ways));
    const setIdx = train.id % numSets;
    const start = setIdx * ways;
    const end = Math.min(size, start + ways);

    // Check empty slot in set
    for (let i = start; i < end; i++) {
      if (!arr[i]) {
        arr[i] = { id: train.id, name: train.name, code: train.code, addr: train.addr, insertedAt: tick, lastUsed: tick, hits: 1 };
        return i;
      }
    }

    // Evict according to policy
    let victimIdx = start;
    if (replPolicy === 'Random') {
      victimIdx = start + Math.floor(Math.random() * (end - start));
    } else if (replPolicy === 'FIFO') {
      for (let i = start + 1; i < end; i++) {
        if (arr[i].insertedAt < arr[victimIdx].insertedAt) victimIdx = i;
      }
    } else {
      // LRU
      for (let i = start + 1; i < end; i++) {
        if (arr[i].lastUsed < arr[victimIdx].lastUsed) victimIdx = i;
      }
    }
    arr[victimIdx] = { id: train.id, name: train.name, code: train.code, addr: train.addr, insertedAt: tick, lastUsed: tick, hits: 1 };
    return victimIdx;
  }

  function stepRequest(animate = true) {
    tick++;
    const train = pickWeightedTrain();
    const mapping = document.getElementById('cache-mapping').value;
    const repl = document.getElementById('cache-replacement').value;
    const writePol = document.getElementById('cache-write').value;

    stats.total++;
    let flash = { level: 'L1', idx: -1, type: 'hit' };
    let eventMsg = '';
    let stepLatency = LATENCY.L1;

    const r1 = accessLevel('L1', train, mapping, repl);
    if (r1.hit) {
      stats.l1Hit++;
      stepLatency = LATENCY.L1;
      flash = { level: 'L1', idx: r1.slotIdx, type: 'hit' };
      eventMsg = `L1 HIT: ${train.code} (${train.name}) · 1 ns`;
    } else {
      const r2 = accessLevel('L2', train, mapping, repl);
      if (r2.hit) {
        stats.l2Hit++;
        stepLatency = LATENCY.L1 + LATENCY.L2;
        const ins1 = insertIntoLevel('L1', train, mapping, repl);
        flash = { level: 'L2', idx: r2.slotIdx, type: 'hit', ins1 };
        eventMsg = `L2 HIT -> Promoted to L1: ${train.code} · 5 ns`;
      } else {
        const r3 = accessLevel('L3', train, mapping, repl);
        if (r3.hit) {
          stats.l3Hit++;
          stepLatency = LATENCY.L1 + LATENCY.L2 + LATENCY.L3;
          insertIntoLevel('L2', train, mapping, repl);
          insertIntoLevel('L1', train, mapping, repl);
          flash = { level: 'L3', idx: r3.slotIdx, type: 'hit' };
          eventMsg = `L3 HIT -> Loaded to L2 & L1: ${train.code} · 17 ns`;
        } else {
          stats.ramMiss++;
          stepLatency = LATENCY.L1 + LATENCY.L2 + LATENCY.L3 + LATENCY.RAM + (writePol === 'write-through' ? 10 : 0);
          insertIntoLevel('L3', train, mapping, repl);
          insertIntoLevel('L2', train, mapping, repl);
          const ins1 = insertIntoLevel('L1', train, mapping, repl);
          flash = { level: 'RAM', idx: train.id, type: 'miss', ins1 };
          eventMsg = `CACHE MISS -> Fetched from DRAM: ${train.code} · ${stepLatency} ns`;
        }
      }
    }

    stats.totalTimeNs += stepLatency;
    if (animate) {
      renderCacheUI(train, flash, eventMsg);
    }
  }

  function renderCacheUI(lastTrain, flash, eventMsg) {
    // Update metrics
    const totalHits = stats.l1Hit + stats.l2Hit + stats.l3Hit;
    const hitRatio = stats.total ? (totalHits / stats.total) * 100 : 0;
    const l1Rate = stats.total ? (stats.l1Hit / stats.total) * 100 : 0;
    const amat = stats.total ? stats.totalTimeNs / stats.total : 0;

    document.getElementById('c-total').textContent = stats.total.toLocaleString();
    document.getElementById('c-l1-hit').textContent = stats.l1Hit.toLocaleString();
    document.getElementById('c-l2-hit').textContent = stats.l2Hit.toLocaleString();
    document.getElementById('c-l3-hit').textContent = stats.l3Hit.toLocaleString();
    document.getElementById('c-ram-miss').textContent = stats.ramMiss.toLocaleString();
    document.getElementById('c-hit-ratio').textContent = hitRatio.toFixed(1) + '%';
    document.getElementById('c-amat').textContent = amat.toFixed(2) + ' ns';

    window.SIM_STATE.l1HitRate = l1Rate;
    window.SIM_STATE.amat = amat;
    window.updateGlobalTelemetry();

    if (eventMsg) {
      document.getElementById('cache-last-event').textContent = eventMsg;
    }

    if (lastTrain) {
      const binAddr = lastTrain.addr.toString(2).padStart(16, '0');
      document.getElementById('cache-addr-breakdown').innerHTML = `
        <span>Last Addr <code>0x${lastTrain.addr.toString(16).toUpperCase()}</code>:</span>
        <code>Tag: ${binAddr.slice(0, 8)}</code>
        <code>Index: ${binAddr.slice(8, 12)}</code>
        <code>Offset: ${binAddr.slice(12)}</code>
      `;
    }

    // Render L1, L2, L3
    ['L1', 'L2', 'L3'].forEach((lvl) => {
      const slotCount = caches[lvl].length;
      const bytes = slotCount * 64;
      const sizeLbl = document.getElementById(`${lvl.toLowerCase()}-size-label`);
      if (sizeLbl) {
        sizeLbl.textContent = `(${slotCount} Blocks · ${bytes} B)`;
      }
      const el = document.getElementById(`${lvl.toLowerCase()}-slots`);
      el.innerHTML = '';
      caches[lvl].forEach((entry, idx) => {
        const div = document.createElement('div');
        div.className = 'cache-slot' + (entry ? '' : ' slot-empty');
        if (flash && flash.level === lvl && flash.idx === idx) {
          div.classList.add(flash.type === 'hit' ? 'flash-hit' : 'flash-miss');
        } else if (flash && lvl === 'L1' && flash.ins1 === idx && flash.level !== 'L1') {
          div.classList.add('flash-insert');
        }
        div.innerHTML = entry
          ? `<div class="slot-tag">Slot ${idx} · Tag 0x${entry.addr.toString(16).toUpperCase()}</div>
             <div class="slot-name">${entry.code} ${entry.name}</div>`
          : `<div class="slot-tag">Slot ${idx}</div><div class="slot-name">Empty</div>`;
        el.appendChild(div);
      });
    });

    // Render RAM
    const ramEl = document.getElementById('ram-slots');
    ramEl.innerHTML = '';
    window.TRAINS_DATA.forEach((t) => {
      const div = document.createElement('div');
      div.className = 'cache-slot';
      if (flash && flash.level === 'RAM' && flash.idx === t.id) {
        div.classList.add('flash-miss');
      }
      div.innerHTML = `<div class="slot-tag">0x${t.addr.toString(16).toUpperCase()}</div><div class="slot-name">${t.code} ${t.name}</div>`;
      ramEl.appendChild(div);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderTrainWeights();
    initCaches();
    renderCacheUI(null, null, 'Ready to simulate');

    document.getElementById('btn-cache-step').addEventListener('click', () => stepRequest(true));

    document.getElementById('btn-cache-burst').addEventListener('click', () => {
      for (let i = 0; i < 999; i++) stepRequest(false);
      stepRequest(true);
    });

    document.getElementById('btn-cache-auto').addEventListener('click', (e) => {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
        e.target.textContent = 'Auto Stream: OFF';
      } else {
        autoTimer = setInterval(() => stepRequest(true), 450);
        e.target.textContent = 'Auto Stream: ON';
      }
    });

    document.getElementById('btn-cache-reset').addEventListener('click', () => {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
        document.getElementById('btn-cache-auto').textContent = 'Auto Stream: OFF';
      }
      initCaches();
      renderCacheUI(null, null, 'Reset complete');
    });

    document.getElementById('cache-sizes').addEventListener('change', () => {
      initCaches();
      renderCacheUI(null, null, 'Cache resized & cleared');
    });

    document.getElementById('btn-cache-tatkal-preset').addEventListener('click', () => {
      const preset = [100, 90, 85, 30, 25, 10, 8, 5, 3, 2];
      weights = [...preset];
      renderTrainWeights();
    });
  });
})();
