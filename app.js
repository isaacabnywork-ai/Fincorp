(() => {
  'use strict';

  const STORAGE_KEY = 'financial_ledger_calc_v1';

  const DEFAULT_COLUMNS = [
    { id: 'downpmt', label: 'Downpmt', color: '#0f294a', builtIn: true },
    { id: 'emi', label: 'EMI', color: '#1d5fa3', builtIn: true },
    { id: 'examFee', label: 'Exam Fee', color: '#6d28d9', builtIn: true },
    { id: 'studies', label: 'Studies', color: '#0d7a6f', builtIn: true },
    { id: 'majorExp', label: '10k Exp', color: '#d97706', builtIn: true }
  ];

  function createSampleState() {
    const months = [
      { month: 'January (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: {} },
      { month: 'February (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: {} },
      { month: 'March (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { examFee: 2000, majorExp: 10000 } },
      { month: 'April (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { downpmt: 16250, emi: 5417 } },
      { month: 'May (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: {} },
      { month: 'June (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { emi: 5417 } },
      { month: 'July (Yr 1)', salary: 10000, persExp: 1000, topUp: 1, outflows: { emi: 5417, studies: 5000, majorExp: 10000 } },
      { month: 'August (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { emi: 5417 } },
      { month: 'September (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { emi: 5417 } },
      { month: 'October (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { emi: 5417 } },
      { month: 'November (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { emi: 5417, majorExp: 10000 } },
      { month: 'December (Yr 1)', salary: 10000, persExp: 1000, topUp: 0, outflows: { emi: 5417 } },
      { month: 'January (Yr 2)', salary: 10000, persExp: 1000, topUp: 0, outflows: { emi: 5417 } },
      { month: 'February (Yr 2)', salary: 10000, persExp: 1000, topUp: 2, outflows: {} },
      { month: 'March (Yr 2)', salary: 10000, persExp: 1000, topUp: 0, outflows: { majorExp: 10000 } }
    ];

    return {
      title: 'Complete 15-Month Financial Ledger',
      startingBalance: 0,
      columns: structuredClone(DEFAULT_COLUMNS),
      rows: months
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createSampleState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.rows) || !Array.isArray(parsed.columns)) {
        return createSampleState();
      }
      return parsed;
    } catch {
      return createSampleState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function num(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    const cleaned = String(val ?? '').replace(/[^0-9.-]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function fmt(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  function fmtCompact(n) {
    const abs = Math.abs(n);
    if (abs >= 1000 && abs % 1000 === 0) return `${n / 1000}k`;
    return fmt(n);
  }

  function announce(msg) {
    const el = document.getElementById('status-announcer');
    if (el) el.textContent = msg;
  }

  // Core calculation engine: computes every row sequentially from row 0 -> N-1
  function computeLedger() {
    let runningBalance = num(state.startingBalance);
    const colTotals = {};
    for (const col of state.columns) colTotals[col.id] = 0;

    let totalSalary = 0;
    let totalPersExp = 0;
    let totalTopUp = 0;
    let totalNetSaved = 0;
    let totalOutflows = 0;

    let lowestRemaining = Infinity;
    let lowestMonth = '-';
    let peakRemaining = -Infinity;
    let peakMonth = '-';

    const computedRows = state.rows.map((row, idx) => {
      const lastSav = runningBalance;
      const salary = num(row.salary);
      const persExp = num(row.persExp);
      const topUp = num(row.topUp);
      const netSaved = salary - persExp + topUp;
      const totalPool = lastSav + netSaved;

      let rowOutflow = 0;
      const activeOutflows = [];
      for (const col of state.columns) {
        const val = num(row.outflows?.[col.id]);
        colTotals[col.id] += val;
        rowOutflow += val;
        if (val !== 0) {
          activeOutflows.push(`${fmt(val)} ${col.label}`);
        }
      }

      const remaining = totalPool - rowOutflow;
      runningBalance = remaining;

      totalSalary += salary;
      totalPersExp += persExp;
      totalTopUp += topUp;
      totalNetSaved += netSaved;
      totalOutflows += rowOutflow;

      if (remaining < lowestRemaining) {
        lowestRemaining = remaining;
        lowestMonth = row.month || `Month ${idx + 1}`;
      }
      if (remaining > peakRemaining) {
        peakRemaining = remaining;
        peakMonth = row.month || `Month ${idx + 1}`;
      }

      // Build human-readable Flow explanation automatically
      let flow = '';
      if (idx === 0 && lastSav === 0) {
        flow = `${fmtCompact(salary)} sal − ${fmtCompact(persExp)} pers = ${fmt(netSaved)} saved`;
      } else {
        flow = `${fmt(totalPool)} pool`;
      }
      if (activeOutflows.length > 0) {
        if (idx === 0 && lastSav === 0) {
          flow = `${fmt(totalPool)} pool − ${activeOutflows.join(' − ')} = ${fmt(remaining)}`;
        } else {
          flow += ` − ${activeOutflows.join(' − ')} = ${fmt(remaining)}`;
        }
      } else if (idx > 0 || lastSav !== 0) {
        flow += ` (+${fmt(netSaved)} net) = ${fmt(remaining)}`;
      }
      if (topUp !== 0) {
        flow += ` (incl. +${fmt(topUp)} top-up)`;
      }

      return {
        lastSav,
        salary,
        persExp,
        topUp,
        netSaved,
        totalPool,
        rowOutflow,
        remaining,
        flow
      };
    });

    const endingBalance = computedRows.length
      ? computedRows[computedRows.length - 1].remaining
      : num(state.startingBalance);

    return {
      computedRows,
      colTotals,
      totalSalary,
      totalPersExp,
      totalTopUp,
      totalNetSaved,
      totalOutflows,
      endingBalance,
      lowestRemaining: computedRows.length ? lowestRemaining : 0,
      lowestMonth,
      peakRemaining: computedRows.length ? peakRemaining : 0,
      peakMonth
    };
  }

  // Full table render (used on init, add/remove row, add/remove column, reset)
  function renderTableStructure() {
    const thead = document.getElementById('ledger-thead');
    const tbody = document.getElementById('ledger-tbody');
    const tfoot = document.getElementById('ledger-tfoot');

    // Header
    const headRow = document.createElement('tr');
    const fixedBefore = ['Month', 'Last Sav.', 'Salary', 'Pers. Exp', 'Top-Up', 'Net Saved', 'Total Pool'];
    fixedBefore.forEach((label) => {
      const th = document.createElement('th');
      th.textContent = label;
      headRow.appendChild(th);
    });

    state.columns.forEach((col) => {
      const th = document.createElement('th');
      th.textContent = col.label;
      if (!col.builtIn) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'col-del-btn';
        delBtn.title = `Remove ${col.label} column`;
        delBtn.setAttribute('aria-label', `Remove ${col.label} column`);
        delBtn.textContent = '×';
        delBtn.addEventListener('click', () => {
          state.columns = state.columns.filter((c) => c.id !== col.id);
          state.rows.forEach((r) => {
            if (r.outflows) delete r.outflows[col.id];
          });
          saveState();
          renderTableStructure();
          recalculateAndPatch();
          announce(`Removed column ${col.label}`);
        });
        th.appendChild(delBtn);
      }
      headRow.appendChild(th);
    });

    const thRem = document.createElement('th');
    thRem.textContent = 'Remaining';
    headRow.appendChild(thRem);

    const thFlow = document.createElement('th');
    thFlow.textContent = 'How It Works (Flow)';
    thFlow.className = 'col-flow';
    headRow.appendChild(thFlow);

    thead.replaceChildren(headRow);

    // Body
    const frag = document.createDocumentFragment();
    state.rows.forEach((row, rIdx) => {
      const tr = document.createElement('tr');
      tr.dataset.rowIndex = String(rIdx);

      // Month TH
      const th = document.createElement('th');
      const mInput = document.createElement('input');
      mInput.type = 'text';
      mInput.className = 'month-input';
      mInput.value = row.month;
      mInput.setAttribute('aria-label', `Month name for row ${rIdx + 1}`);
      mInput.addEventListener('input', () => {
        state.rows[rIdx].month = mInput.value;
        saveState();
        recalculateAndPatch();
        populateDpMonthSelect();
      });
      th.appendChild(mInput);

      if (state.rows.length > 1) {
        const delRowBtn = document.createElement('button');
        delRowBtn.type = 'button';
        delRowBtn.className = 'row-del-btn';
        delRowBtn.title = `Delete ${row.month}`;
        delRowBtn.setAttribute('aria-label', `Delete ${row.month}`);
        delRowBtn.textContent = '×';
        delRowBtn.addEventListener('click', () => {
          state.rows.splice(rIdx, 1);
          saveState();
          renderTableStructure();
          recalculateAndPatch();
          populateDpMonthSelect();
          announce(`Deleted row ${row.month}`);
        });
        th.appendChild(delRowBtn);
      }
      tr.appendChild(th);

      // Last Sav (calc)
      const tdLast = document.createElement('td');
      tdLast.className = 'calc-cell';
      tdLast.dataset.calc = 'lastSav';
      tdLast.dataset.label = 'Last Sav.';
      tr.appendChild(tdLast);

      // Editable: Salary, Pers. Exp, Top-Up
      tr.appendChild(makeEditableCell(rIdx, 'salary', row.salary, 'Salary'));
      tr.appendChild(makeEditableCell(rIdx, 'persExp', row.persExp, 'Pers. Exp'));
      tr.appendChild(makeEditableCell(rIdx, 'topUp', row.topUp, 'Top-Up'));

      // Net Saved (calc)
      const tdNet = document.createElement('td');
      tdNet.className = 'calc-cell net-saved';
      tdNet.dataset.calc = 'netSaved';
      tdNet.dataset.label = 'Net Saved';
      tr.appendChild(tdNet);

      // Total Pool (calc)
      const tdPool = document.createElement('td');
      tdPool.className = 'calc-cell';
      tdPool.dataset.calc = 'totalPool';
      tdPool.dataset.label = 'Total Pool';
      tr.appendChild(tdPool);

      // Outflow columns (editable)
      state.columns.forEach((col) => {
        const val = row.outflows?.[col.id] ?? 0;
        tr.appendChild(makeEditableCell(rIdx, `outflow:${col.id}`, val, col.label));
      });

      // Remaining (calc)
      const tdRem = document.createElement('td');
      tdRem.className = 'calc-cell';
      tdRem.dataset.calc = 'remaining';
      tdRem.dataset.label = 'Remaining';
      tr.appendChild(tdRem);

      // Flow (calc)
      const tdFlow = document.createElement('td');
      tdFlow.className = 'flow-cell';
      tdFlow.dataset.calc = 'flow';
      tdFlow.dataset.label = 'Flow';
      tr.appendChild(tdFlow);

      frag.appendChild(tr);
    });
    tbody.replaceChildren(frag);

    // Footer
    const footRow = document.createElement('tr');
    const footTh = document.createElement('th');
    footTh.textContent = 'TOTAL / END';
    footRow.appendChild(footTh);

    const footIds = [
      { id: 'foot-start', label: 'Starting' },
      { id: 'foot-salary', label: 'Total Salary' },
      { id: 'foot-pers', label: 'Total Pers. Exp' },
      { id: 'foot-topup', label: 'Total Top-Up' },
      { id: 'foot-net', label: 'Total Net Saved' },
      { id: 'foot-pool', label: 'Total Pool' }
    ];
    footIds.forEach((f) => {
      const td = document.createElement('td');
      td.id = f.id;
      td.dataset.label = f.label;
      footRow.appendChild(td);
    });

    state.columns.forEach((col) => {
      const td = document.createElement('td');
      td.id = `foot-col-${col.id}`;
      td.dataset.label = `Total ${col.label}`;
      footRow.appendChild(td);
    });

    const tdEnd = document.createElement('td');
    tdEnd.id = 'foot-ending';
    tdEnd.dataset.label = 'Ending Balance';
    footRow.appendChild(tdEnd);

    const tdSummary = document.createElement('td');
    tdSummary.id = 'foot-summary';
    tdSummary.className = 'flow-cell';
    tdSummary.dataset.label = 'Summary';
    footRow.appendChild(tdSummary);

    tfoot.replaceChildren(footRow);
  }

  function makeEditableCell(rIdx, fieldKey, initialValue, label) {
    const td = document.createElement('td');
    td.dataset.label = label;
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'decimal';
    input.className = 'cell-input';
    input.value = initialValue === 0 ? '' : String(initialValue);
    input.placeholder = '0';
    input.setAttribute('aria-label', `${label} for row ${rIdx + 1}`);

    input.addEventListener('input', () => {
      const val = num(input.value);
      if (fieldKey.startsWith('outflow:')) {
        const colId = fieldKey.slice('outflow:'.length);
        if (!state.rows[rIdx].outflows) state.rows[rIdx].outflows = {};
        state.rows[rIdx].outflows[colId] = val;
      } else {
        state.rows[rIdx][fieldKey] = val;
      }
      saveState();
      recalculateAndPatch();
    });

    input.addEventListener('blur', () => {
      const val = num(input.value);
      input.value = val === 0 ? '' : String(val);
    });

    td.appendChild(input);
    return td;
  }

  function recalculateAndPatch() {
    const res = computeLedger();
    const tbody = document.getElementById('ledger-tbody');
    const trs = tbody.querySelectorAll('tr');

    res.computedRows.forEach((c, idx) => {
      const tr = trs[idx];
      if (!tr) return;

      tr.querySelector('[data-calc="lastSav"]').textContent = fmt(c.lastSav);

      const netCell = tr.querySelector('[data-calc="netSaved"]');
      if (c.topUp !== 0) {
        netCell.innerHTML = `${fmt(c.salary - c.persExp)} <span class="topup-tag">(+${fmt(c.topUp)})</span>`;
      } else {
        netCell.textContent = fmt(c.netSaved);
      }

      tr.querySelector('[data-calc="totalPool"]').textContent = fmt(c.totalPool);

      const remCell = tr.querySelector('[data-calc="remaining"]');
      remCell.textContent = fmt(c.remaining);
      remCell.classList.remove('remaining-ok', 'remaining-low', 'remaining-neg', 'remaining-final');
      if (c.remaining < 0) {
        remCell.classList.add('remaining-neg');
      } else if (idx === res.computedRows.length - 1) {
        remCell.classList.add('remaining-final');
      } else if (c.remaining < 5000) {
        remCell.classList.add('remaining-low');
      } else {
        remCell.classList.add('remaining-ok');
      }

      const flowCell = tr.querySelector('[data-calc="flow"]');
      flowCell.textContent = c.flow;
      flowCell.title = c.flow;
    });

    // Footer
    document.getElementById('foot-start').textContent = fmt(state.startingBalance);
    document.getElementById('foot-salary').textContent = fmt(res.totalSalary);
    document.getElementById('foot-pers').textContent = fmt(res.totalPersExp);
    document.getElementById('foot-topup').textContent = fmt(res.totalTopUp);
    document.getElementById('foot-net').textContent = fmt(res.totalNetSaved);
    document.getElementById('foot-pool').textContent = '-';
    state.columns.forEach((col) => {
      const el = document.getElementById(`foot-col-${col.id}`);
      if (el) el.textContent = fmt(res.colTotals[col.id] || 0);
    });
    document.getElementById('foot-ending').textContent = fmt(res.endingBalance);
    document.getElementById('foot-summary').textContent =
      `${fmt(res.totalNetSaved + num(state.startingBalance))} Available − ${fmt(res.totalOutflows)} Outflows = ${fmt(res.endingBalance)}`;

    // 4 Top Pills
    const avgSal = state.rows.length ? res.totalSalary / state.rows.length : 0;
    const avgPers = state.rows.length ? res.totalPersExp / state.rows.length : 0;
    document.getElementById('pill-monthly-rule').textContent =
      `Avg ${fmtCompact(avgSal)} Sal − ${fmtCompact(avgPers)} Pers = ${fmtCompact(avgSal - avgPers)} Saved/mo`;

    const dpTotal = res.colTotals.downpmt || 0;
    const emiTotal = res.colTotals.emi || 0;
    const emiMonths = state.rows.filter((r) => num(r.outflows?.emi) > 0).length;
    const avgEmi = emiMonths > 0 ? emiTotal / emiMonths : 0;
    document.getElementById('pill-purchase').textContent =
      `${fmt(dpTotal)} DP + ${emiMonths} × ${fmt(avgEmi)} EMI`;

    const extraParts = state.columns
      .filter((c) => c.id !== 'downpmt' && c.id !== 'emi' && (res.colTotals[c.id] || 0) > 0)
      .map((c) => `${fmtCompact(res.colTotals[c.id])} ${c.label}`);
    if (res.totalTopUp > 0) extraParts.push(`${fmt(res.totalTopUp)} Top-up`);
    document.getElementById('pill-extras').textContent = extraParts.length ? extraParts.join(' + ') : 'No extra outflows';

    const pillEndWrap = document.getElementById('pill-ending-wrap');
    pillEndWrap.classList.remove('rule-green', 'rule-red');
    pillEndWrap.classList.add(res.endingBalance < 0 ? 'rule-red' : 'rule-green');
    document.getElementById('pill-ending').textContent =
      res.endingBalance < 0
        ? `${fmt(res.endingBalance)} (Deficit!)`
        : `${fmt(res.endingBalance)} (Balanced)`;

    // 6 KPI Cards
    document.getElementById('kpi-salary').textContent = fmt(res.totalSalary + res.totalTopUp);
    document.getElementById('kpi-salary-sub').textContent =
      `${state.rows.length} months (+${fmt(res.totalTopUp)} top-up)`;

    document.getElementById('kpi-purchase').textContent = fmt(dpTotal + emiTotal);
    document.getElementById('kpi-purchase-sub').textContent =
      `${fmt(dpTotal)} DP + ${emiMonths} EMIs`;

    const examTotal = res.colTotals.examFee || 0;
    const studiesTotal = res.colTotals.studies || 0;
    document.getElementById('kpi-edu').textContent = fmt(examTotal + studiesTotal);
    document.getElementById('kpi-edu-sub').textContent =
      `${fmtCompact(examTotal)} Exam + ${fmtCompact(studiesTotal)} Studies`;

    const otherOutflows = res.totalOutflows - dpTotal - emiTotal - examTotal - studiesTotal;
    document.getElementById('kpi-living').textContent = fmt(res.totalPersExp + otherOutflows);
    document.getElementById('kpi-living-sub').textContent =
      `${fmt(res.totalPersExp)} personal + ${fmt(otherOutflows)} extra`;

    document.getElementById('kpi-lowest').textContent = fmt(res.lowestRemaining);
    document.getElementById('kpi-lowest-sub').textContent = res.lowestMonth;

    document.getElementById('kpi-ending').textContent = fmt(res.endingBalance);
    document.getElementById('kpi-ending-sub').textContent =
      res.endingBalance >= 0 ? 'Debt-free ending reserve' : 'Shortfall — adjust outflows or income';

    // Charts
    renderTrajectoryChart(res);
    renderOutflowBreakdown(res);
  }

  function renderTrajectoryChart(res) {
    const wrap = document.getElementById('trajectory-chart');
    document.getElementById('chart-peak-badge').textContent = `Peak: ${fmt(res.peakRemaining)} (${res.peakMonth})`;

    const data = res.computedRows.map((c, idx) => {
      const raw = state.rows[idx].month || `M${idx + 1}`;
      const short = raw
        .replace(/\s*\(Yr\s*(\d+)\)/i, ' Y$1')
        .replace(/^([A-Za-z]{3})[a-z]+/, '$1');
      return { label: short, val: c.remaining };
    });

    if (data.length === 0) {
      wrap.innerHTML = '<p class="hint-text">No months to chart.</p>';
      return;
    }

    const width = Math.max(560, data.length * 44);
    const height = 220;
    const padL = 54;
    const padR = 20;
    const padT = 22;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const vals = data.map((d) => d.val);
    const minV = Math.min(0, ...vals);
    const maxV = Math.max(1000, ...vals);
    const span = maxV - minV || 1;

    const xFor = (i) => padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
    const yFor = (v) => padT + ((maxV - v) / span) * plotH;

    const points = data.map((d, i) => `${xFor(i).toFixed(1)},${yFor(d.val).toFixed(1)}`).join(' ');
    const zeroY = yFor(0).toFixed(1);
    const areaPoints = `${xFor(0).toFixed(1)},${zeroY} ${points} ${xFor(data.length - 1).toFixed(1)},${zeroY}`;

    const dotsAndLabels = data
      .map((d, i) => {
        const x = xFor(i).toFixed(1);
        const y = yFor(d.val).toFixed(1);
        const fill = d.val < 0 ? '#dc2626' : d.val === res.lowestRemaining ? '#d97706' : '#0f294a';
        const shortVal = fmtCompact(d.val);
        return `
          <circle cx="${x}" cy="${y}" r="4.5" fill="${fill}" stroke="#ffffff" stroke-width="1.5">
            <title>${d.label}: ${fmt(d.val)}</title>
          </circle>
          <text x="${x}" y="${(yFor(d.val) - 8).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="${fill}">${shortVal}</text>
          <text x="${x}" y="${height - 10}" text-anchor="middle" font-size="9.5" fill="#5b6b7f">${d.label}</text>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Remaining balance trajectory line chart">
        <line x1="${padL}" y1="${zeroY}" x2="${width - padR}" y2="${zeroY}" stroke="#cbd5e1" stroke-dasharray="3 3" />
        <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="10" fill="#5b6b7f">${fmtCompact(maxV)}</text>
        <text x="${padL - 6}" y="${zeroY}" text-anchor="end" font-size="10" fill="#5b6b7f">0</text>
        <polygon points="${areaPoints}" fill="rgba(29, 95, 163, 0.12)" />
        <polyline fill="none" stroke="#0f294a" stroke-width="2.5" stroke-linejoin="round" points="${points}" />
        ${dotsAndLabels}
      </svg>
    `;
  }

  function renderOutflowBreakdown(res) {
    const container = document.getElementById('outflow-breakdown');
    document.getElementById('chart-outflow-badge').textContent = `Total Outflows: ${fmt(res.totalOutflows)}`;

    const total = res.totalOutflows;
    if (total <= 0) {
      container.innerHTML = '<p class="hint-text">No outflows recorded yet.</p>';
      return;
    }

    const items = state.columns
      .map((col) => ({
        label: col.label,
        color: col.color || '#1d5fa3',
        amount: res.colTotals[col.id] || 0
      }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    container.innerHTML = items
      .map((item) => {
        const pct = ((item.amount / total) * 100).toFixed(1);
        return `
          <div class="breakdown-item">
            <div class="breakdown-meta">
              <span>${item.label}</span>
              <span>${fmt(item.amount)} (${pct}%)</span>
            </div>
            <div class="breakdown-bar-bg">
              <div class="breakdown-bar-fill" style="width: ${pct}%; background-color: ${item.color};"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function populateDpMonthSelect() {
    const sel = document.getElementById('emi-dp-month');
    const prev = sel.value;
    sel.innerHTML = '';
    state.rows.forEach((r, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = r.month || `Month ${idx + 1}`;
      sel.appendChild(opt);
    });
    if (prev && Number(prev) < state.rows.length) {
      sel.value = prev;
    } else if (state.rows.length > 3) {
      sel.value = '3';
    }
  }

  // Event Listeners for Controls & Actions
  function bindEvents() {
    const titleEl = document.getElementById('plan-title');
    titleEl.textContent = state.title || 'Complete 15-Month Financial Ledger';
    titleEl.addEventListener('input', () => {
      state.title = titleEl.textContent.trim();
      saveState();
    });

    const startInput = document.getElementById('starting-balance');
    startInput.value = String(state.startingBalance || 0);
    startInput.addEventListener('input', () => {
      state.startingBalance = num(startInput.value);
      saveState();
      recalculateAndPatch();
    });

    // Toggle Quick Controls
    const toggleBtn = document.getElementById('btn-toggle-controls');
    const controlsEl = document.getElementById('quick-controls');
    toggleBtn.addEventListener('click', () => {
      const isHidden = controlsEl.hidden;
      controlsEl.hidden = !isHidden;
      toggleBtn.setAttribute('aria-expanded', String(isHidden));
    });

    // Bulk Income / Personal Expense
    document.getElementById('bulk-income-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const sal = num(document.getElementById('bulk-salary').value);
      const pers = num(document.getElementById('bulk-pers').value);
      state.rows.forEach((r) => {
        r.salary = sal;
        r.persExp = pers;
      });
      saveState();
      renderTableStructure();
      recalculateAndPatch();
      announce('Applied salary and personal expense to all months.');
    });

    // EMI Generator
    document.getElementById('emi-generator-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const dpIdx = parseInt(document.getElementById('emi-dp-month').value, 10) || 0;
      const dpAmt = num(document.getElementById('emi-dp-amount').value);
      const emiAmt = num(document.getElementById('emi-amount').value);
      const emiCount = Math.max(0, parseInt(document.getElementById('emi-count').value, 10) || 0);
      const advanceFirst = document.getElementById('emi-advance-first').checked;

      // Clear existing DP and EMI
      state.rows.forEach((r) => {
        if (!r.outflows) r.outflows = {};
        r.outflows.downpmt = 0;
        r.outflows.emi = 0;
      });

      if (state.rows[dpIdx]) {
        state.rows[dpIdx].outflows.downpmt = dpAmt;
      }

      let placed = 0;
      if (advanceFirst && emiCount > 0 && state.rows[dpIdx]) {
        state.rows[dpIdx].outflows.emi = emiAmt;
        placed = 1;
      }

      let cursor = advanceFirst ? dpIdx + 2 : dpIdx + 1;
      while (placed < emiCount && cursor < state.rows.length) {
        state.rows[cursor].outflows.emi = emiAmt;
        placed++;
        cursor++;
      }

      saveState();
      renderTableStructure();
      recalculateAndPatch();
      announce(`Applied downpayment and ${placed} EMIs.`);
    });

    // Add Month
    const addMonthHandler = () => {
      const last = state.rows[state.rows.length - 1];
      state.rows.push({
        month: `Month ${state.rows.length + 1}`,
        salary: last ? last.salary : 10000,
        persExp: last ? last.persExp : 1000,
        topUp: 0,
        outflows: {}
      });
      saveState();
      renderTableStructure();
      recalculateAndPatch();
      populateDpMonthSelect();
      announce('Added a new month.');
    };
    document.getElementById('btn-add-month').addEventListener('click', addMonthHandler);
    document.getElementById('btn-quick-add-month').addEventListener('click', addMonthHandler);

    // Add Custom Expense Column
    document.getElementById('btn-add-column').addEventListener('click', () => {
      const name = prompt('Enter new expense column name (e.g., Travel, Rent, Insurance):');
      if (!name || !name.trim()) return;
      const clean = name.trim();
      const id = `custom_${Date.now()}`;
      state.columns.push({ id, label: clean, color: '#0284c7', builtIn: false });
      saveState();
      renderTableStructure();
      recalculateAndPatch();
      announce(`Added expense column ${clean}`);
    });

    // Export CSV
    document.getElementById('btn-export-csv').addEventListener('click', () => {
      const res = computeLedger();
      const headers = [
        'Month', 'Last Sav.', 'Salary', 'Pers. Exp', 'Top-Up', 'Net Saved', 'Total Pool',
        ...state.columns.map((c) => c.label),
        'Remaining', 'How It Works (Flow)'
      ];
      const csvRows = [headers.map(csvEscape).join(',')];

      state.rows.forEach((r, idx) => {
        const c = res.computedRows[idx];
        const rowVals = [
          r.month, c.lastSav, c.salary, c.persExp, c.topUp, c.netSaved, c.totalPool,
          ...state.columns.map((col) => num(r.outflows?.[col.id])),
          c.remaining, c.flow
        ];
        csvRows.push(rowVals.map(csvEscape).join(','));
      });

      downloadBlob(csvRows.join('\n'), 'financial-ledger.csv', 'text/csv;charset=utf-8;');
    });

    // Export PNG
    document.getElementById('btn-export-png').addEventListener('click', exportLedgerPng);

    // Export JSON
    document.getElementById('btn-export-json').addEventListener('click', () => {
      downloadBlob(JSON.stringify(state, null, 2), 'financial-ledger-backup.json', 'application/json');
    });

    // Import JSON
    document.getElementById('import-json-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!Array.isArray(parsed.rows) || !Array.isArray(parsed.columns)) {
            throw new Error('Invalid ledger JSON');
          }
          state = parsed;
          saveState();
          titleEl.textContent = state.title || 'Financial Ledger';
          startInput.value = String(state.startingBalance || 0);
          renderTableStructure();
          recalculateAndPatch();
          populateDpMonthSelect();
          announce('Restored ledger from JSON backup.');
        } catch {
          alert('Could not restore file. Please select a valid Financial Ledger JSON backup.');
        }
      };
      reader.readAsText(file);
    });

    // Reset Sample
    document.getElementById('btn-reset-sample').addEventListener('click', () => {
      state = createSampleState();
      saveState();
      titleEl.textContent = state.title;
      startInput.value = String(state.startingBalance);
      renderTableStructure();
      recalculateAndPatch();
      populateDpMonthSelect();
      announce('Reset to 15-month sample plan.');
    });

    // Clear All Values
    document.getElementById('btn-clear-all').addEventListener('click', () => {
      state.startingBalance = 0;
      startInput.value = '0';
      state.rows.forEach((r) => {
        r.salary = 0;
        r.persExp = 0;
        r.topUp = 0;
        r.outflows = {};
      });
      saveState();
      renderTableStructure();
      recalculateAndPatch();
      announce('Cleared all numeric values.');
    });

    // Mobile Landscape Fullscreen Toggle
    const ledgerCard = document.getElementById('ledger-card');
    const fabBtn = document.getElementById('btn-mobile-fullscreen');
    const exitBtn = document.getElementById('btn-exit-landscape');

    function syncLandscapeRotation() {
      if (!ledgerCard.classList.contains('landscape-fullscreen')) {
        ledgerCard.classList.remove('rotate-landscape');
        return;
      }
      const isPortrait = window.innerHeight > window.innerWidth;
      ledgerCard.classList.toggle('rotate-landscape', isPortrait);
    }

    async function enterLandscapeFullscreen() {
      ledgerCard.classList.add('landscape-fullscreen');
      document.body.classList.add('has-landscape-fullscreen');
      exitBtn.hidden = false;
      fabBtn.setAttribute('aria-pressed', 'true');

      if (ledgerCard.requestFullscreen) {
        try {
          await ledgerCard.requestFullscreen();
          if (screen.orientation && screen.orientation.lock) {
            await screen.orientation.lock('landscape');
          }
        } catch {
          // Fallback to CSS landscape overlay/rotation when native fullscreen or orientation lock is unavailable
        }
      }
      syncLandscapeRotation();
      announce('Expanded ledger table in landscape fullscreen mode.');
    }

    async function exitLandscapeFullscreen() {
      ledgerCard.classList.remove('landscape-fullscreen', 'rotate-landscape');
      document.body.classList.remove('has-landscape-fullscreen');
      exitBtn.hidden = true;
      fabBtn.setAttribute('aria-pressed', 'false');

      if (screen.orientation && screen.orientation.unlock) {
        try {
          screen.orientation.unlock();
        } catch {
          // Ignore unlock errors
        }
      }
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore exitFullscreen errors
        }
      }
      announce('Exited landscape fullscreen mode.');
    }

    fabBtn.addEventListener('click', enterLandscapeFullscreen);
    exitBtn.addEventListener('click', exitLandscapeFullscreen);
    window.addEventListener('resize', syncLandscapeRotation);
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && ledgerCard.classList.contains('landscape-fullscreen')) {
        // Keep CSS landscape mode if user only exited native fullscreen, or sync rotation
        syncLandscapeRotation();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && ledgerCard.classList.contains('landscape-fullscreen')) {
        exitLandscapeFullscreen();
      }
    });
  }

  function exportLedgerPng() {
    const res = computeLedger();
    const scale = 2;
    const fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif';

    const columns = [
      { label: 'Month', align: 'left', pad: 12 },
      { label: 'Last Sav.', align: 'right', pad: 10 },
      { label: 'Salary', align: 'right', pad: 10 },
      { label: 'Pers. Exp', align: 'right', pad: 10 },
      { label: 'Top-Up', align: 'right', pad: 10 },
      { label: 'Net Saved', align: 'right', pad: 10 },
      { label: 'Total Pool', align: 'right', pad: 10 },
      ...state.columns.map((c) => ({ label: c.label, align: 'right', pad: 10 })),
      { label: 'Remaining', align: 'right', pad: 10 },
      { label: 'How It Works (Flow)', align: 'left', pad: 12 }
    ];

    const bodyRows = state.rows.map((r, idx) => {
      const c = res.computedRows[idx];
      const netLabel = c.topUp !== 0 ? `${fmt(c.salary - c.persExp)} (+${fmt(c.topUp)})` : fmt(c.netSaved);
      return [
        r.month || `Month ${idx + 1}`,
        fmt(c.lastSav),
        fmt(c.salary),
        fmt(c.persExp),
        c.topUp ? fmt(c.topUp) : '-',
        netLabel,
        fmt(c.totalPool),
        ...state.columns.map((col) => {
          const val = num(r.outflows?.[col.id]);
          return val ? fmt(val) : '-';
        }),
        fmt(c.remaining),
        c.flow
      ];
    });

    const footerRow = [
      'TOTAL / END',
      fmt(state.startingBalance),
      fmt(res.totalSalary),
      fmt(res.totalPersExp),
      fmt(res.totalTopUp),
      fmt(res.totalNetSaved),
      '-',
      ...state.columns.map((col) => fmt(res.colTotals[col.id] || 0)),
      fmt(res.endingBalance),
      `${fmt(res.totalNetSaved + num(state.startingBalance))} Available − ${fmt(res.totalOutflows)} Outflows = ${fmt(res.endingBalance)}`
    ];

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    mCtx.font = `600 12px ${fontFamily}`;

    const colWidths = columns.map((col, cIdx) => {
      let maxW = mCtx.measureText(col.label).width;
      for (const row of bodyRows) {
        maxW = Math.max(maxW, mCtx.measureText(String(row[cIdx])).width);
      }
      maxW = Math.max(maxW, mCtx.measureText(String(footerRow[cIdx])).width);
      return Math.ceil(maxW) + col.pad * 2 + 6;
    });

    const padX = 28;
    const headerBlockH = 74;
    const rowH = 30;
    const theadH = 34;
    const tableW = colWidths.reduce((a, b) => a + b, 0);
    const totalW = tableW + padX * 2;
    const totalH = headerBlockH + theadH + (bodyRows.length + 1) * rowH + 28;

    const canvas = document.createElement('canvas');
    canvas.width = totalW * scale;
    canvas.height = totalH * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Background
    ctx.fillStyle = '#f4f7fa';
    ctx.fillRect(0, 0, totalW, totalH);

    // Title & Subtitle
    ctx.fillStyle = '#0f294a';
    ctx.font = `700 22px ${fontFamily}`;
    ctx.textBaseline = 'top';
    ctx.fillText(state.title || 'Complete Financial Ledger', padX, 18);

    ctx.fillStyle = '#5b6b7f';
    ctx.font = `400 12.5px ${fontFamily}`;
    ctx.fillText(
      `Salary − Personal Exp + Top-Up = Net Saved + Prior Savings − Outflows = Remaining   |   Ending Balance: ${fmt(res.endingBalance)}`,
      padX,
      48
    );

    const tableY = headerBlockH;

    // Table Header
    ctx.fillStyle = '#0f294a';
    ctx.fillRect(padX, tableY, tableW, theadH);

    ctx.font = `600 12px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    let x = padX;
    columns.forEach((col, cIdx) => {
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = col.align;
      const textX = col.align === 'left' ? x + col.pad : x + colWidths[cIdx] - col.pad;
      ctx.fillText(col.label, textX, tableY + theadH / 2);
      x += colWidths[cIdx];
    });

    // Body Rows
    const remIdx = columns.length - 2;
    const netIdx = 5;
    const flowIdx = columns.length - 1;

    bodyRows.forEach((row, rIdx) => {
      const y = tableY + theadH + rIdx * rowH;
      ctx.fillStyle = rIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
      ctx.fillRect(padX, y, tableW, rowH);

      const remVal = res.computedRows[rIdx].remaining;
      const isLast = rIdx === bodyRows.length - 1;

      x = padX;
      row.forEach((val, cIdx) => {
        const col = columns[cIdx];
        const w = colWidths[cIdx];

        if (cIdx === remIdx) {
          if (remVal < 0) {
            ctx.fillStyle = '#fef2f2';
            ctx.fillRect(x, y, w, rowH);
          } else if (isLast) {
            ctx.fillStyle = '#ecfdf5';
            ctx.fillRect(x, y, w, rowH);
          } else if (remVal < 5000) {
            ctx.fillStyle = '#fffbeb';
            ctx.fillRect(x, y, w, rowH);
          }
        }

        if (cIdx === 0) {
          ctx.fillStyle = '#0f294a';
          ctx.font = `600 12px ${fontFamily}`;
        } else if (cIdx === netIdx) {
          ctx.fillStyle = '#15803d';
          ctx.font = `600 12px ${fontFamily}`;
        } else if (cIdx === remIdx) {
          ctx.fillStyle = remVal < 0 ? '#dc2626' : isLast ? '#15803d' : remVal < 5000 ? '#b45309' : '#0f172a';
          ctx.font = `700 12px ${fontFamily}`;
        } else if (cIdx === flowIdx) {
          ctx.fillStyle = '#5b6b7f';
          ctx.font = `400 11.5px ${fontFamily}`;
        } else {
          ctx.fillStyle = val === '-' ? '#94a3b8' : '#334155';
          ctx.font = `400 12px ${fontFamily}`;
        }

        ctx.textAlign = col.align;
        const textX = col.align === 'left' ? x + col.pad : x + w - col.pad;
        ctx.fillText(String(val), textX, y + rowH / 2);
        x += w;
      });

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, y + rowH);
      ctx.lineTo(padX + tableW, y + rowH);
      ctx.stroke();
    });

    // Footer Row
    const footY = tableY + theadH + bodyRows.length * rowH;
    ctx.fillStyle = '#e8eef5';
    ctx.fillRect(padX, footY, tableW, rowH);

    ctx.strokeStyle = '#0f294a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, footY);
    ctx.lineTo(padX + tableW, footY);
    ctx.stroke();

    x = padX;
    footerRow.forEach((val, cIdx) => {
      const col = columns[cIdx];
      const w = colWidths[cIdx];
      ctx.fillStyle = cIdx === remIdx ? (res.endingBalance < 0 ? '#dc2626' : '#15803d') : '#0a1b33';
      ctx.font = `700 12px ${fontFamily}`;
      ctx.textAlign = col.align;
      const textX = col.align === 'left' ? x + col.pad : x + w - col.pad;
      ctx.fillText(String(val), textX, footY + rowH / 2);
      x += w;
    });

    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, 'financial-ledger.png', 'image/png');
        announce('Exported ledger table as PNG image.');
      }
    }, 'image/png');
  }

  function csvEscape(v) {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function downloadBlob(content, filename, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Code Lock
  const LOCK_STORAGE_KEY = 'financialLedgerUnlocked';
  const LOCK_HASH_HEX = '4700c47ee6025522cdf46124865998d5c5a87db05ab9489cb4025dd4e187b408';

  async function hashCode(text) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return null;
  }

  function setLockedState(locked) {
    const overlay = document.getElementById('lock-screen');
    const appSections = document.querySelectorAll('body > header, body > main, body > .fab-fullscreen');
    const input = document.getElementById('lock-code-input');
    const errorEl = document.getElementById('lock-error');

    document.body.classList.toggle('is-locked', locked);
    appSections.forEach((el) => {
      el.inert = locked;
    });

    if (overlay) {
      overlay.hidden = !locked;
    }

    if (locked) {
      sessionStorage.removeItem(LOCK_STORAGE_KEY);
      if (errorEl) errorEl.hidden = true;
      if (input) {
        input.value = '';
        input.type = 'password';
        setTimeout(() => input.focus(), 0);
      }
      const toggleBtn = document.getElementById('btn-toggle-code-visibility');
      if (toggleBtn) {
        toggleBtn.textContent = 'Show';
        toggleBtn.setAttribute('aria-pressed', 'false');
      }
    } else {
      sessionStorage.setItem(LOCK_STORAGE_KEY, '1');
    }
  }

  function initCodeLock() {
    const form = document.getElementById('lock-form');
    const input = document.getElementById('lock-code-input');
    const errorEl = document.getElementById('lock-error');
    const toggleBtn = document.getElementById('btn-toggle-code-visibility');
    const lockBtn = document.getElementById('btn-lock-app');

    const alreadyUnlocked = sessionStorage.getItem(LOCK_STORAGE_KEY) === '1';
    setLockedState(!alreadyUnlocked);

    if (toggleBtn && input) {
      toggleBtn.addEventListener('click', () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        toggleBtn.textContent = show ? 'Hide' : 'Show';
        toggleBtn.setAttribute('aria-pressed', String(show));
        input.focus();
      });
    }

    if (input && errorEl) {
      input.addEventListener('input', () => {
        errorEl.hidden = true;
      });
    }

    if (form && input && errorEl) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const candidate = input.value;
        const hashed = await hashCode(candidate);
        const matches = hashed
          ? hashed === LOCK_HASH_HEX
          : btoa(candidate) === 'b25lbGlmZQ==';

        if (matches) {
          setLockedState(false);
          announce('Financial ledger unlocked.');
        } else {
          errorEl.hidden = false;
          form.classList.remove('is-shaking');
          void form.offsetWidth;
          form.classList.add('is-shaking');
          input.select();
          input.focus();
        }
      });
    }

    if (lockBtn) {
      lockBtn.addEventListener('click', () => {
        setLockedState(true);
        announce('Financial ledger locked.');
      });
    }
  }

  // Init
  initCodeLock();
  populateDpMonthSelect();
  renderTableStructure();
  recalculateAndPatch();
  bindEvents();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
