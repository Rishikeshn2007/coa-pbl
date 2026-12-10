// Module 3: IEEE 754 Floating-Point Fare Engine & Animated Assembly CPU Simulator

(function () {
  let regs = { R0: 0, R1: 0, R2: 0, R3: 0, R4: 0, R5: 0, R6: 0, R7: 0 };
  let pc = 0;
  let stageIdx = 0; // 0: FETCH, 1: DECODE, 2: EXECUTE
  let cycle = 0;
  let lastUpdatedReg = null;
  let autoTimer = null;

  let fareParams = { base: 1450.75, gstRate: 0.05, surcharge: 315.4, cancelPct: 0.15 };

  function getProgram() {
    return [
      { op: 'LDR', text: `LDR  R0, [BASE_FARE]`, desc: `Load Base Fare (${fareParams.base}) into R0`, exec: () => { regs.R0 = fareParams.base; return 'R0'; } },
      { op: 'LDR', text: `LDR  R1, [GST_RATE]`, desc: `Load GST Rate (${fareParams.gstRate}) into R1`, exec: () => { regs.R1 = fareParams.gstRate; return 'R1'; } },
      { op: 'FMUL', text: `FMUL R2, R0, R1`, desc: `Compute GST = R0 * R1 -> R2`, exec: () => { regs.R2 = Math.fround(regs.R0 * regs.R1); return 'R2'; } },
      { op: 'FADD', text: `FADD R3, R0, R2`, desc: `Subtotal = Base + GST -> R3`, exec: () => { regs.R3 = Math.fround(regs.R0 + regs.R2); return 'R3'; } },
      { op: 'LDR', text: `LDR  R4, [SURCHARGE]`, desc: `Load Tatkal Surcharge (${fareParams.surcharge}) into R4`, exec: () => { regs.R4 = fareParams.surcharge; return 'R4'; } },
      { op: 'FADD', text: `FADD R5, R3, R4`, desc: `Total Payable = R3 + R4 -> R5`, exec: () => { regs.R5 = Math.fround(regs.R3 + regs.R4); return 'R5'; } },
      { op: 'LDR', text: `LDR  R6, [CANCEL_RATE]`, desc: `Load Refund Factor (${(1 - fareParams.cancelPct).toFixed(2)}) into R6`, exec: () => { regs.R6 = Math.fround(1 - fareParams.cancelPct); return 'R6'; } },
      { op: 'FMUL', text: `FMUL R7, R5, R6`, desc: `Refund Amount = R5 * R6 -> R7`, exec: () => { regs.R7 = Math.fround(regs.R5 * regs.R6); return 'R7'; } }
    ];
  }

  function calculateIEEE() {
    const base = Math.max(0, Number(document.getElementById('fp-base').value) || 0);
    const gstPct = Number(document.getElementById('fp-gst').value) || 0;
    const surcharge = Math.max(0, Number(document.getElementById('fp-surcharge').value) || 0);
    const cancelPct = Math.min(100, Math.max(0, Number(document.getElementById('fp-cancel-pct').value) || 0));

    fareParams = {
      base,
      gstRate: gstPct / 100,
      surcharge,
      cancelPct: cancelPct / 100
    };

    const exactGst = base * fareParams.gstRate;
    const exactTotal = base + exactGst + surcharge;
    const exactRefund = exactTotal * (1 - fareParams.cancelPct);

    const ieeeTotal = window.floatToIEEE754(exactTotal);
    const ieeeGst = window.floatToIEEE754(exactGst);
    const ieeeRefund = window.floatToIEEE754(exactRefund);

    document.getElementById('fp-results').innerHTML = `
      <div class="fp-res-item"><span>Base Fare:</span><br><strong>₹${base.toFixed(2)}</strong></div>
      <div class="fp-res-item"><span>GST (${gstPct}%):</span><br><strong>₹${ieeeGst.rounded.toFixed(4)}</strong></div>
      <div class="fp-res-item"><span>Total Payable:</span><br><strong class="text-emerald">₹${ieeeTotal.rounded.toFixed(2)}</strong></div>
      <div class="fp-res-item"><span>Refund (${100 - cancelPct}%):</span><br><strong class="text-cyan">₹${ieeeRefund.rounded.toFixed(2)}</strong></div>
    `;

    document.getElementById('ieee-sign-bits').textContent = ieeeTotal.sign;
    document.getElementById('ieee-exp-bits').textContent = ieeeTotal.exponent;
    document.getElementById('ieee-mant-bits').textContent = ieeeTotal.mantissa;
    document.getElementById('ieee-hex').textContent = ieeeTotal.hex;
    document.getElementById('ieee-val').textContent = '₹' + ieeeTotal.rounded.toFixed(6);
    document.getElementById('ieee-err').textContent = ieeeTotal.error.toExponential(3);

    resetCPU();
  }

  function resetCPU() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
      document.getElementById('btn-asm-run').textContent = 'Auto Execute';
    }
    regs = { R0: 0, R1: 0, R2: 0, R3: 0, R4: 0, R5: 0, R6: 0, R7: 0 };
    pc = 0;
    stageIdx = 0;
    cycle = 0;
    lastUpdatedReg = null;
    renderCPU('IDLE', '—', '—', '—');
  }

  function stepCPU() {
    const prog = getProgram();
    if (pc >= prog.length) {
      resetCPU();
      return;
    }
    cycle++;
    const instr = prog[pc];
    let stageName = '';
    let fTxt = '—', dTxt = '—', eTxt = '—';

    if (stageIdx === 0) {
      stageName = 'FETCH';
      fTxt = instr.text;
      lastUpdatedReg = null;
      stageIdx = 1;
    } else if (stageIdx === 1) {
      stageName = 'DECODE';
      dTxt = `${instr.op} · ${instr.desc}`;
      lastUpdatedReg = null;
      stageIdx = 2;
    } else {
      stageName = 'EXECUTE';
      lastUpdatedReg = instr.exec();
      eTxt = `${lastUpdatedReg} = ${regs[lastUpdatedReg].toFixed(2)}`;
      stageIdx = 0;
      pc++;
    }

    renderCPU(stageName, fTxt, dTxt, eTxt, instr);
  }

  function renderCPU(stageName, fTxt, dTxt, eTxt, currentInstr) {
    document.getElementById('asm-cycle-badge').textContent = `Cycle: ${cycle} | Stage: ${stageName}`;

    const pFetch = document.getElementById('pipe-fetch');
    const pDecode = document.getElementById('pipe-decode');
    const pExec = document.getElementById('pipe-execute');
    [pFetch, pDecode, pExec].forEach((p) => p.classList.remove('pipe-active'));

    if (stageName === 'FETCH') pFetch.classList.add('pipe-active');
    if (stageName === 'DECODE') pDecode.classList.add('pipe-active');
    if (stageName === 'EXECUTE') pExec.classList.add('pipe-active');

    document.getElementById('pipe-fetch-txt').textContent = fTxt;
    document.getElementById('pipe-decode-txt').textContent = dTxt;
    document.getElementById('pipe-execute-txt').textContent = eTxt;

    // Assembly listing
    const prog = getProgram();
    const listEl = document.getElementById('asm-code-list');
    listEl.innerHTML = '';
    prog.forEach((line, idx) => {
      const div = document.createElement('div');
      const activeIdx = stageName === 'EXECUTE' ? pc - 1 : pc;
      div.className = 'asm-line' + (idx === activeIdx && stageName !== 'IDLE' ? ' asm-current' : '');
      div.textContent = `0x${(idx * 4).toString(16).padStart(2, '0')}  ${line.text}`;
      listEl.appendChild(div);
    });

    // Registers
    const regEl = document.getElementById('cpu-registers');
    regEl.innerHTML = '';
    Object.keys(regs).forEach((r) => {
      const box = document.createElement('div');
      box.className = 'reg-box' + (r === lastUpdatedReg ? ' reg-updated' : '');
      box.innerHTML = `<strong>${r}</strong><span>${regs[r].toFixed(2)}</span>`;
      regEl.appendChild(box);
    });

    document.getElementById('reg-pc').textContent = '0x' + (pc * 4).toString(16).padStart(2, '0');
    document.getElementById('reg-ir').textContent = currentInstr ? currentInstr.op : 'NOP';
    document.getElementById('reg-flag').textContent = regs.R5 === 0 ? 'Z=1 N=0' : 'Z=0 N=0';
  }

  document.addEventListener('DOMContentLoaded', () => {
    calculateIEEE();

    document.getElementById('btn-fp-calc').addEventListener('click', calculateIEEE);
    document.getElementById('btn-asm-step').addEventListener('click', stepCPU);
    document.getElementById('btn-asm-reset').addEventListener('click', resetCPU);

    document.getElementById('btn-asm-run').addEventListener('click', (e) => {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
        e.target.textContent = 'Auto Execute';
      } else {
        e.target.textContent = 'Pause CPU';
        autoTimer = setInterval(() => {
          const prog = getProgram();
          if (pc >= prog.length) {
            clearInterval(autoTimer);
            autoTimer = null;
            e.target.textContent = 'Auto Execute';
            return;
          }
          stepCPU();
        }, 550);
      }
    });
  });
})();
