// Module 2: Virtual Memory, TLB, Page Table & Page Replacement Visualizer

(function () {
  const PAGE_NAMES = [
    'Auth_Session',
    'Seat_Matrix',
    'Train_Schedule',
    'PNR_Index',
    'Fare_Calc',
    'Payment_GW',
    'Coach_Layout',
    'Audit_Buffer'
  ];

  let trace = [1, 2, 1, 3, 4, 1, 5, 2, 6, 3, 1, 7, 2, 4];
  let traceIdx = 0;
  let tick = 0;
  let tlb = []; // max 4 entries: { vp, frame, insertedAt, lastUsed }
  let pageTable = []; // 8 entries: { vp, valid, frame }
  let ramFrames = []; // { frameId, vp, insertedAt, lastUsed }
  let vmStats = { accesses: 0, tlbHits: 0, pageFaults: 0, totalLat: 0, lastLat: 0 };
  let autoTimer = null;

  function getFrameCount() {
    return Number(document.getElementById('vm-frames-count').value);
  }

  function initVM() {
    tick = 0;
    traceIdx = 0;
    tlb = [];
    pageTable = PAGE_NAMES.map((name, vp) => ({ vp, name, valid: false, frame: null }));
    const fCount = getFrameCount();
    ramFrames = Array.from({ length: fCount }, (_, i) => ({
      frameId: i,
      vp: null,
      insertedAt: 0,
      lastUsed: 0
    }));
    vmStats = { accesses: 0, tlbHits: 0, pageFaults: 0, totalLat: 0, lastLat: 0 };
    window.SIM_STATE.pageFaults = 0;
    window.updateGlobalTelemetry();
    renderVMUI(null);
  }

  function renderTrace() {
    const el = document.getElementById('vm-trace-queue');
    el.innerHTML = '';
    trace.forEach((vp, idx) => {
      const chip = document.createElement('span');
      chip.className = 'trace-chip' + (idx === traceIdx ? ' current' : idx < traceIdx ? ' done' : '');
      chip.textContent = `VP${vp} (${PAGE_NAMES[vp].split('_')[0]})`;
      el.appendChild(chip);
    });
  }

  function stepVM() {
    if (traceIdx >= trace.length) {
      traceIdx = 0; // Loop trace for continuous demo
    }
    tick++;
    const vp = trace[traceIdx];
    const offsetHex = '0x' + Math.floor(Math.random() * 4096).toString(16).toUpperCase().padStart(3, '0');
    const algo = document.getElementById('vm-algo').value;
    const tlbLat = Number(document.getElementById('vm-tlb-lat').value) || 2;
    const ramLat = Number(document.getElementById('vm-ram-lat').value) || 80;
    const pfLat = Number(document.getElementById('vm-pf-lat').value) || 5000;

    vmStats.accesses++;
    let tlbHit = false;
    let pageFault = false;
    let stepLat = 0;
    let statusMsg = '';
    let frameUsed = null;

    // 1. Check TLB
    const tlbEntry = tlb.find((e) => e.vp === vp);
    if (tlbEntry) {
      tlbHit = true;
      vmStats.tlbHits++;
      tlbEntry.lastUsed = tick;
      frameUsed = tlbEntry.frame;
      const fr = ramFrames[frameUsed];
      if (fr) fr.lastUsed = tick;
      stepLat = tlbLat + ramLat;
      statusMsg = `TLB HIT! VP${vp} -> Frame ${frameUsed} (${stepLat} ns)`;
    } else {
      // 2. Check Page Table
      const ptEntry = pageTable[vp];
      if (ptEntry.valid) {
        frameUsed = ptEntry.frame;
        ramFrames[frameUsed].lastUsed = tick;
        stepLat = tlbLat + 2 * ramLat;
        statusMsg = `TLB MISS -> Page Table HIT (Frame ${frameUsed}) (${stepLat} ns)`;
      } else {
        // 3. Page Fault!
        pageFault = true;
        vmStats.pageFaults++;
        stepLat = tlbLat + ramLat + pfLat + ramLat;

        // Find free frame or evict
        let targetFrame = ramFrames.find((f) => f.vp === null);
        if (!targetFrame) {
          targetFrame = ramFrames[0];
          for (let i = 1; i < ramFrames.length; i++) {
            if (algo === 'FIFO') {
              if (ramFrames[i].insertedAt < targetFrame.insertedAt) targetFrame = ramFrames[i];
            } else {
              if (ramFrames[i].lastUsed < targetFrame.lastUsed) targetFrame = ramFrames[i];
            }
          }
          // Invalidate evicted page in page table and TLB
          const oldVp = targetFrame.vp;
          pageTable[oldVp].valid = false;
          pageTable[oldVp].frame = null;
          tlb = tlb.filter((t) => t.vp !== oldVp);
        }

        targetFrame.vp = vp;
        targetFrame.insertedAt = tick;
        targetFrame.lastUsed = tick;
        ptEntry.valid = true;
        ptEntry.frame = targetFrame.frameId;
        frameUsed = targetFrame.frameId;
        statusMsg = `PAGE FAULT! Swapped VP${vp} into Frame ${frameUsed} (${stepLat} ns)`;
      }

      // Insert into 4-entry TLB (LRU)
      if (tlb.length >= 4) {
        tlb.sort((a, b) => a.lastUsed - b.lastUsed);
        tlb.shift();
      }
      tlb.push({ vp, frame: frameUsed, insertedAt: tick, lastUsed: tick });
    }

    vmStats.lastLat = stepLat;
    vmStats.totalLat += stepLat;
    window.SIM_STATE.pageFaults = vmStats.pageFaults;
    window.updateGlobalTelemetry();

    renderVMUI({ vp, offsetHex, tlbHit, pageFault, frameUsed, statusMsg });
    traceIdx++;
    renderTrace();
  }

  function renderVMUI(stepInfo) {
    renderTrace();

    // Update stats & EAT
    const alpha = vmStats.accesses ? vmStats.tlbHits / vmStats.accesses : 0;
    const pFault = vmStats.accesses ? vmStats.pageFaults / vmStats.accesses : 0;
    const tlbLat = Number(document.getElementById('vm-tlb-lat').value) || 2;
    const ramLat = Number(document.getElementById('vm-ram-lat').value) || 80;
    const pfLat = Number(document.getElementById('vm-pf-lat').value) || 5000;
    const eat = alpha * (tlbLat + ramLat) + (1 - alpha) * (tlbLat + 2 * ramLat) + pFault * pfLat;

    document.getElementById('vm-accesses').textContent = vmStats.accesses;
    document.getElementById('vm-tlb-rate').textContent = (alpha * 100).toFixed(1) + '%';
    document.getElementById('vm-pf-count').textContent = vmStats.pageFaults;
    document.getElementById('vm-pf-rate').textContent = (pFault * 100).toFixed(1) + '%';
    document.getElementById('vm-last-lat').textContent = vmStats.lastLat.toLocaleString() + ' ns';
    document.getElementById('vm-eat').textContent = eat.toFixed(2) + ' ns';

    // MMU pipeline visual
    const cpuEl = document.getElementById('mmu-cpu');
    const tlbEl = document.getElementById('mmu-tlb-stage');
    const ptEl = document.getElementById('mmu-pt-stage');
    const ramEl = document.getElementById('mmu-ram-stage');
    [cpuEl, tlbEl, ptEl, ramEl].forEach((el) => el.classList.remove('active-hit', 'active-miss'));

    if (stepInfo) {
      document.getElementById('vm-step-status').textContent = stepInfo.statusMsg;
      document.getElementById('mmu-cpu-val').textContent = `VP${stepInfo.vp} | ${stepInfo.offsetHex}`;
      cpuEl.classList.add('active-hit');

      if (stepInfo.tlbHit) {
        tlbEl.classList.add('active-hit');
        document.getElementById('mmu-tlb-val').textContent = `HIT -> Frame ${stepInfo.frameUsed}`;
        document.getElementById('mmu-pt-val').textContent = 'Bypassed';
      } else {
        tlbEl.classList.add('active-miss');
        document.getElementById('mmu-tlb-val').textContent = 'MISS';
        ptEl.classList.add(stepInfo.pageFault ? 'active-miss' : 'active-hit');
        document.getElementById('mmu-pt-val').textContent = stepInfo.pageFault ? 'Invalid (Fault!)' : `Frame ${stepInfo.frameUsed}`;
      }
      ramEl.classList.add(stepInfo.pageFault ? 'active-miss' : 'active-hit');
      document.getElementById('mmu-ram-val').textContent = `Frame ${stepInfo.frameUsed} (${stepInfo.offsetHex})`;
    } else {
      document.getElementById('vm-step-status').textContent = 'Waiting for CPU request';
      document.getElementById('mmu-cpu-val').textContent = 'VP: -- | Offset: --';
      document.getElementById('mmu-tlb-val').textContent = 'Idle';
      document.getElementById('mmu-pt-val').textContent = 'Idle';
      document.getElementById('mmu-ram-val').textContent = 'Idle';
    }

    // TLB Table
    const tlbBody = document.getElementById('vm-tlb-body');
    tlbBody.innerHTML = tlb.length
      ? tlb.map((t) => `<tr><td>VP${t.vp}</td><td>F${t.frame}</td><td>t=${t.lastUsed}</td></tr>`).join('')
      : '<tr><td colspan="3" style="color:var(--text-muted)">TLB Empty</td></tr>';

    // Page Table
    const ptBody = document.getElementById('vm-pt-body');
    ptBody.innerHTML = pageTable
      .map(
        (p) => `<tr>
          <td>VP${p.vp}</td>
          <td>${p.name}</td>
          <td class="${p.valid ? 'text-emerald' : 'text-rose'}">${p.valid ? '1 (RAM)' : '0 (Disk)'}</td>
          <td>${p.valid ? 'F' + p.frame : '—'}</td>
        </tr>`
      )
      .join('');

    // Physical RAM Frames
    const framesEl = document.getElementById('vm-frames-visual');
    framesEl.innerHTML = '';
    ramFrames.forEach((f) => {
      const div = document.createElement('div');
      div.className = 'ram-frame-box' + (stepInfo && stepInfo.pageFault && stepInfo.frameUsed === f.frameId ? ' frame-fault' : '');
      div.innerHTML = f.vp !== null
        ? `<div class="slot-tag">Frame ${f.frameId}</div><div class="slot-name text-cyan">VP${f.vp} · ${PAGE_NAMES[f.vp]}</div><small>t=${f.lastUsed}</small>`
        : `<div class="slot-tag">Frame ${f.frameId}</div><div class="slot-name" style="color:var(--text-muted)">Free</div>`;
      framesEl.appendChild(div);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initVM();

    document.getElementById('btn-vm-step').addEventListener('click', stepVM);

    document.getElementById('btn-vm-run').addEventListener('click', (e) => {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
        e.target.textContent = 'Auto Run: OFF';
      } else {
        autoTimer = setInterval(stepVM, 900);
        e.target.textContent = 'Auto Run: ON';
      }
    });

    document.getElementById('btn-vm-reset').addEventListener('click', () => {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
        document.getElementById('btn-vm-run').textContent = 'Auto Run: OFF';
      }
      initVM();
    });

    document.getElementById('vm-frames-count').addEventListener('change', initVM);

    document.getElementById('btn-vm-random').addEventListener('click', () => {
      trace = Array.from({ length: 14 }, () => Math.floor(Math.random() * PAGE_NAMES.length));
      initVM();
    });
  });
})();
