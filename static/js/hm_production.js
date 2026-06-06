document.addEventListener('DOMContentLoaded', function () {

    const ySelect = document.getElementById('finYearSelect');
    if (ySelect) {
        const now = new Date();
        const activeStartYear = (now.getMonth() >= 3) ? now.getFullYear() : now.getFullYear() - 1;
        const years = [activeStartYear - 1, activeStartYear, activeStartYear + 1];
        ySelect.innerHTML = '';
        years.forEach(y => {
            let opt = document.createElement('option');
            opt.value = y;
            opt.textContent = `${y} - ${y + 1}`;
            if (y === activeStartYear) opt.selected = true;
            ySelect.appendChild(opt);
        });
    }

    const monthSelect = document.getElementById('monthSelect');
    const allMonthDefs = [
        { name: "April", index: 3 }, { name: "May", index: 4 }, { name: "June", index: 5 }, 
        { name: "July", index: 6 }, { name: "August", index: 7 }, { name: "September", index: 8 },
        { name: "October", index: 9 }, { name: "November", index: 10 }, { name: "December", index: 11 }, 
        { name: "January", index: 0 }, { name: "February", index: 1 }, { name: "March", index: 2 }
    ];
    
    if (monthSelect) {
        allMonthDefs.forEach(m => {
            let opt = document.createElement('option');
            opt.value = m.index;
            opt.textContent = m.name;
            monthSelect.appendChild(opt);
        });
        monthSelect.value = new Date().getMonth();
    }

    if (monthSelect) monthSelect.addEventListener('change', handleDateChange);
    if (ySelect) ySelect.addEventListener('change', handleDateChange);

    handleDateChange();
});

/* ═══════════════════════════════════════════════════
   CAPACITIES
═══════════════════════════════════════════════════ */
function getCapacities() {
    const bf1 = parseInt(localStorage.getItem('hm_bf1Capacity')) || 2700;
    const bf2 = parseInt(localStorage.getItem('hm_bf2Capacity')) || 4500;
    return { bf1, bf2 };
}

window.editCapacity = function(type) {
    const caps = getCapacities();
    const currentVal = type === 'bf1' ? caps.bf1 : caps.bf2;
    const groupName = type === 'bf1' ? 'BF-1' : 'BF-2';
    
    const input = prompt(`Enter new Base Capacity (TPD) for ${groupName}:`, currentVal);
    if (input !== null && !isNaN(input) && input > 0) {
        localStorage.setItem(type === 'bf1' ? 'hm_bf1Capacity' : 'hm_bf2Capacity', input);
        handleDateChange(); // Refresh grid
    }
};

/* ═══════════════════════════════════════════════════
   FETCH BOTH APIS (REQUIREMENT & BLAST PLAN)
═══════════════════════════════════════════════════ */
async function handleDateChange() {
    const ySelect = document.getElementById('finYearSelect');
    const monthSelectEl = document.getElementById('monthSelect');
    const startYear = parseInt(ySelect ? ySelect.value : new Date().getFullYear());
    const monthName = monthSelectEl ? monthSelectEl.options[monthSelectEl.selectedIndex].text : '';

    const ids = ['hm-eaf2-value', 'hm-nof-value', 'hm-sms2-total-value', 'hm-eaf3-value', 'hm-total-value'];
    ids.forEach(id => { const el = document.getElementById(id); if (el) el.textContent = '...'; });

    try {
        // 1. Fetch HM Requirements
        const reqRes = await fetch(`/get_calculated_monthly_plan?month=${monthName}&year=${startYear}`);
        const reqData = reqRes.ok ? await reqRes.json() : [];

        // 2. Fetch Blast Furnace Data (Connecting to old backend)
        const blastRes = await fetch(`/get_blast_monthly_plan?month=${monthName}&year=${startYear}`);
        const parsedBlast = blastRes.ok ? await blastRes.json() : [];
        const blastData = parsedBlast.error ? [] : parsedBlast;

        // 3. Calculate Scorecards
        let nofHm = 0, eaf2Hm = 0, eaf3Hm = 0;
        reqData.forEach(row => {
            if (!row.date || String(row.date).toUpperCase().includes('TOTAL')) return;
            const p = v => parseFloat(String(v || '0').replace(/,/g, '')) || 0;
            nofHm += p(row.hm_requirement?.nof);
            eaf2Hm += p(row.hm_requirement?.eaf2);
            eaf3Hm += p(row.hm_requirement?.eaf3);
        });

        const sms2Hm = nofHm + eaf2Hm;
        const hmTotal = sms2Hm + eaf3Hm;

        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = (val > 0) ? Math.round(val).toLocaleString('en-IN') : '--';
        };

        setVal('hm-eaf2-value', eaf2Hm);
        setVal('hm-nof-value', nofHm);
        setVal('hm-sms2-total-value', sms2Hm);
        setVal('hm-eaf3-value', eaf3Hm);
        setVal('hm-total-value', hmTotal);

        const totals = { hmTotal, nofHm, eaf2Hm, eaf3Hm };

        renderHmDailyGrid(reqData, blastData, totals);
        updateInsightPanel(totals);

    } catch (err) {
        console.warn('Fetch failed:', err.message);
        ids.forEach(id => { const el = document.getElementById(id); if (el) el.textContent = '--'; });
        renderHmDailyGrid([], [], { hmTotal: 0, nofHm: 0, eaf2Hm: 0, eaf3Hm: 0 });
    }
}

/* ═══════════════════════════════════════════════════
   RENDER DAILY GRID (BACKEND SYNCED)
═══════════════════════════════════════════════════ */
function renderHmDailyGrid(reqData, blastData, totals) {
    const ySelect = document.getElementById('finYearSelect');
    const startYear = parseInt(ySelect.value);
    const tableContainer = document.querySelector('.table-responsive');
    const monthSelectEl = document.getElementById('monthSelect');
    const mIdx = parseInt(monthSelectEl.value);
    const monthName = monthSelectEl.options[monthSelectEl.selectedIndex].text;
    const calYear = (mIdx < 3) ? startYear + 1 : startYear;
    const daysInMonth = new Date(calYear, mIdx + 1, 0).getDate();
    const caps = getCapacities();

    tableContainer.innerHTML = '';
    const table = document.createElement('table');
    table.className = 'daily-hm-table';
    
    // UPDATED: Removed HM Requirement & Pig Iron columns from the header
    table.innerHTML = `
        <thead>
            <tr>
                <th>DATE</th>
                <th>BF-1 SHUTDOWN</th><th>BF-1 PLANNING</th><th>BF-1 PIG CASTING</th><th>SMS-2 PROD. TRANSFER</th>
                <th>BF-2 SHUTDOWN</th><th>BF-2 PLANNING</th><th>BF-2 PIG CASTING</th><th>SMS-3 PROD. TRANSFER</th>
                <th>BF(1+2) TOTAL</th><th>PIG IRON(1+2) TOTAL</th><th>TOTAL (T)</th>
            </tr>
        </thead>
        <tbody></tbody>
    `;

    const tbody = table.querySelector('tbody');

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${String(day).padStart(2, '0')}-${String(mIdx + 1).padStart(2, '0')}-${calYear}`;
        const dayKey = `${monthName}-${day}`;
        
        // Get Blast Planning (From DB)
        const bRow = blastData.find(d => d.date && d.date.replace(/\//g, '-') === dateStr) || {};

        let bf1Status = bRow.bf1_status || 'Normal';
        let bf2Status = bRow.bf2_status || 'Normal';

        let bf1Plan = bRow.bf1_cap !== undefined ? parseFloat(bRow.bf1_cap) : (bf1Status === 'Shutdown' ? 0 : caps.bf1);
        let bf1Pig = bRow.bf1_pig !== undefined ? parseFloat(bRow.bf1_pig) : 0;
        let sms2Trans = bRow.sms2_transfer !== undefined ? parseFloat(bRow.sms2_transfer) : 0;

        let bf2Plan = bRow.bf2_cap !== undefined ? parseFloat(bRow.bf2_cap) : (bf2Status === 'Shutdown' ? 0 : caps.bf2);
        let bf2Pig = bRow.bf2_pig !== undefined ? parseFloat(bRow.bf2_pig) : 0;
        let sms3Trans = bRow.sms3_transfer !== undefined ? parseFloat(bRow.sms3_transfer) : 0;

        let bf12Total = bf1Plan + bf2Plan;
        let pigIron12 = bf1Pig + bf2Pig;
        let totalT = bf12Total + pigIron12;

        const s1Class = bf1Status === 'Normal' ? 'text-success' : 'text-warning';
        const s2Class = bf2Status === 'Normal' ? 'text-success' : 'text-warning';

        const tr = document.createElement('tr');
        // UPDATED: Removed HM Requirement & Pig Iron columns from the row
        tr.innerHTML = `
            <td class="fw-bold text-dark">${dateStr}</td>
            <td>
                <select class="grid-select ${s1Class}" data-key="${dayKey}-bf1-status" onchange="handleDailyEdit(this, '${dayKey}', 'bf1', ${caps.bf1})">
                    <option value="Normal" ${bf1Status === 'Normal' ? 'selected' : ''}>Normal</option>
                    <option value="Shutdown" ${bf1Status === 'Shutdown' ? 'selected' : ''}>Shutdown</option>
                </select>
            </td>
            <td><input type="number" class="grid-input" data-key="${dayKey}-bf1-planning" value="${bf1Plan}" oninput="handleDailyMath('${dayKey}')"></td>
            <td><input type="number" class="grid-input" data-key="${dayKey}-bf1-pig" value="${bf1Pig}" oninput="handleDailyMath('${dayKey}')"></td>
            <td><input type="number" class="grid-input" data-key="${dayKey}-sms2-transfer" value="${sms2Trans}"></td>
            <td>
                <select class="grid-select ${s2Class}" data-key="${dayKey}-bf2-status" onchange="handleDailyEdit(this, '${dayKey}', 'bf2', ${caps.bf2})">
                    <option value="Normal" ${bf2Status === 'Normal' ? 'selected' : ''}>Normal</option>
                    <option value="Shutdown" ${bf2Status === 'Shutdown' ? 'selected' : ''}>Shutdown</option>
                </select>
            </td>
            <td><input type="number" class="grid-input" data-key="${dayKey}-bf2-planning" value="${bf2Plan}" oninput="handleDailyMath('${dayKey}')"></td>
            <td><input type="number" class="grid-input" data-key="${dayKey}-bf2-pig" value="${bf2Pig}" oninput="handleDailyMath('${dayKey}')"></td>
            <td><input type="number" class="grid-input" data-key="${dayKey}-sms3-transfer" value="${sms3Trans}"></td>

            <td class="calc-bf12 fw-bold text-dark" id="calc-bf12-${dayKey}">${bf12Total}</td>
            <td class="calc-pig12 text-secondary" id="calc-pig12-${dayKey}">${pigIron12}</td>
            <td class="calc-totalt fw-bold text-dark" id="calc-totalt-${dayKey}">${totalT}</td>
        `;
        tbody.appendChild(tr);
    }
    
    tableContainer.appendChild(table);
    setMode(currentPlanningMode);
}

/* ═══════════════════════════════════════════════════
   LIVE GRID RECALCULATION
═══════════════════════════════════════════════════ */
window.handleDailyEdit = function(selectEl, dayKey, bfId, cap) {
    selectEl.className = `grid-select ${selectEl.value === 'Normal' ? 'text-success' : 'text-warning'}`;
    const planInput = document.querySelector(`input[data-key="${dayKey}-${bfId}-planning"]`);
    if (planInput) planInput.value = (selectEl.value === 'Shutdown') ? 0 : cap;
    handleDailyMath(dayKey);
};

window.handleDailyMath = function(dayKey) {
    const getVal = (suffix) => parseFloat(document.querySelector(`input[data-key="${dayKey}-${suffix}"]`)?.value || 0);
    const bf1Plan = getVal('bf1-planning'), bf2Plan = getVal('bf2-planning');
    const bf1Pig = getVal('bf1-pig'), bf2Pig = getVal('bf2-pig');

    const bf12Total = bf1Plan + bf2Plan;
    const pig12Total = bf1Pig + bf2Pig;

    // UPDATED: Removed Pig Iron Balance math
    document.getElementById(`calc-bf12-${dayKey}`).textContent = bf12Total;
    document.getElementById(`calc-pig12-${dayKey}`).textContent = pig12Total;
    document.getElementById(`calc-totalt-${dayKey}`).textContent = bf12Total + pig12Total;
};

/* ═══════════════════════════════════════════════════
   SAVE DATA TO DATABASE BACKEND
═══════════════════════════════════════════════════ */
window.saveAllData = async function() {
    const payload = [];
    const rows = document.querySelectorAll('.daily-hm-table tbody tr');
    
    rows.forEach(row => {
        const dateStr = row.querySelector('td:first-child').innerText.trim();
        const selects = row.querySelectorAll('.grid-select');
        const inputs = row.querySelectorAll('.grid-input');
        
        if (selects.length >= 2 && inputs.length >= 6) {
            const bf1_status = selects[0].value;
            const bf1_cap = parseFloat(inputs[0].value) || 0;
            const bf1_pig = parseFloat(inputs[1].value) || 0;
            const sms2_transfer = parseFloat(inputs[2].value) || 0;

            const bf2_status = selects[1].value;
            const bf2_cap = parseFloat(inputs[3].value) || 0;
            const bf2_pig = parseFloat(inputs[4].value) || 0;
            const sms3_transfer = parseFloat(inputs[5].value) || 0;

            const bf_combined = bf1_cap + bf2_cap;
            const pig_combined = bf1_pig + bf2_pig;
            const total_prod = bf_combined + pig_combined;

            payload.push({
                date: dateStr,
                bf1_status, bf1_cap, bf1_pig, sms2_transfer,
                bf2_status, bf2_cap, bf2_pig, sms3_transfer,
                total_prod, bf_combined, pig_combined
            });
        }
    });

    const btn = document.querySelector('.btn-primary');
    const origText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>Saving...';
    btn.disabled = true;

    try {
        const response = await fetch('/save_blast_monthly_batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ days: payload }) 
        });

        const result = await response.json();
        if (result.success) {
            alert("Planning saved directly to Database successfully!");
        } else {
            alert("Error saving data: " + result.message);
        }
    } catch (error) {
        console.error("Error:", error);
        alert("Network error occurred while saving.");
    } finally {
        btn.innerHTML = origText;
        btn.disabled = false;
    }
};

/* ═══════════════════════════════════════════════════
   INSIGHT PANEL, EXCEL & MODES
═══════════════════════════════════════════════════ */
window.updateInsightPanel = function(totals) {
    const panel = document.getElementById('capacity-insight-panel');
    if (!panel) return;

    const caps = getCapacities();
    const ySelect = document.getElementById('finYearSelect');
    const mSelect = document.getElementById('monthSelect');
    const startYear = parseInt(ySelect ? ySelect.value : new Date().getFullYear());
    const mIdx = parseInt(mSelect ? mSelect.value : new Date().getMonth());
    const mName = mSelect ? mSelect.options[mSelect.selectedIndex].text : '';
    const calYear = (mIdx < 3) ? startYear + 1 : startYear;
    const days = new Date(calYear, mIdx + 1, 0).getDate();

    const totalCapTPD = caps.bf1 + caps.bf2;
    const cap = totalCapTPD * days;
    const req = totals.hmTotal || 0;
    const diff = cap - req;
    const coverPct = req > 0 ? Math.min((cap / req) * 100, 999) : 0;
    const fmt = n => Math.abs(Math.round(n)).toLocaleString('en-IN');

    let verdictClass, circleIcon, titleIcon, titleIconColor, heading, bodyText, diffColor, diffLabel;

    if (req === 0) {
        verdictClass = 'balanced'; circleIcon = 'fa-solid fa-minus'; titleIcon = 'fa-solid fa-circle-info'; titleIconColor = '#0284c7';
        heading = 'HM Requirement Not Available'; bodyText = 'Monthly Hot Metal requirement data is not loaded yet.'; diffColor = '#0284c7'; diffLabel = 'WAITING';
    } else if (diff > 0) {
        verdictClass = 'surplus'; circleIcon = 'fa-solid fa-arrow-up'; titleIcon = 'fa-solid fa-square-check'; titleIconColor = '#16a34a';
        heading = 'Surplus Capacity — Market Opportunity'; bodyText = `BF capacity exceeds HM requirement by <span class="verdict-qty surplus-qty">${fmt(diff)} MT</span>.<br><span style="color:#64748b;font-size:0.75rem;">यह अतिरिक्त <strong>${fmt(diff)} MT</strong> PIG IRON market में sell किया जा सकता है।</span>`; diffColor = '#16a34a'; diffLabel = 'SURPLUS';
    } else if (diff < 0) {
        verdictClass = 'deficit'; circleIcon = 'fa-solid fa-arrow-down'; titleIcon = 'fa-solid fa-square-xmark'; titleIconColor = '#dc2626';
        heading = 'Capacity Shortfall — Purchase Required'; bodyText = `HM requirement exceeds BF capacity by <span class="verdict-qty deficit-qty">${fmt(Math.abs(diff))} MT</span>.<br><span style="color:#64748b;font-size:0.75rem;">इस कमी (<strong>${fmt(Math.abs(diff))} MT</strong>) को पूरा करने के लिए PIG IRON purchase करनी होगी।</span>`; diffColor = '#dc2626'; diffLabel = 'SHORTFALL';
    } else {
        verdictClass = 'balanced'; circleIcon = 'fa-solid fa-check'; titleIcon = 'fa-solid fa-circle-check'; titleIconColor = '#0284c7';
        heading = 'Perfectly Balanced'; bodyText = 'BF capacity exactly matches HM requirement.'; diffColor = '#0284c7'; diffLabel = 'BALANCED';
    }

    const maxVal = Math.max(cap, req, 1);
    const capFill = ((cap / maxVal) * 100).toFixed(1);
    const reqFill = ((req / maxVal) * 100).toFixed(1);

    panel.innerHTML = `
        <div class="insight-header-row"><div class="insight-title"><i class="fa-solid fa-scale-balanced"></i> HM CAPACITY VS REQUIREMENT ANALYSIS — ${mName.toUpperCase()} ${calYear}</div><div class="insight-subtitle">BF-1: ${caps.bf1.toLocaleString('en-IN')} TPD | BF-2: ${caps.bf2.toLocaleString('en-IN')} TPD</div></div>
        <div class="insight-body-row">
            <div class="insight-metric"><div class="metric-label"><i class="fa-solid fa-industry"></i> TOTAL BF CAPACITY</div><div class="metric-value" style="color: #2563eb;">${cap > 0 ? cap.toLocaleString('en-IN') : '--'}</div><div class="metric-subtext">MT (${days} days × ${totalCapTPD.toLocaleString('en-IN')} TPD)</div></div>
            <div class="insight-divider"></div>
            <div class="insight-metric"><div class="metric-label"><i class="fa-solid fa-fire-burner"></i> TOTAL HM REQUIREMENT</div><div class="metric-value" style="color: #ea580c;">${req > 0 ? req.toLocaleString('en-IN') : '--'}</div><div class="metric-subtext">MT / Month</div></div>
            <div class="insight-divider"></div>
            <div class="insight-metric"><div class="metric-label"><i class="fa-solid ${diff >= 0 ? 'fa-chart-line' : 'fa-chart-line-down'}"></i> ${diffLabel}</div><div class="metric-value" style="color: ${diffColor};">${req > 0 ? fmt(Math.abs(diff)) : '--'}</div><div class="metric-subtext" style="color: ${diffColor};">MT — ${diff >= 0 ? 'available to sell' : 'to purchase'}</div></div>
            <div class="insight-divider"></div>
            <div class="insight-progress-wrap">
                <div class="prog-row"><span class="prog-label" style="color: #2563eb;">Capacity</span><span class="prog-val">${cap > 0 ? cap.toLocaleString('en-IN') : '--'} MT</span></div><div class="prog-bar-bg"><div class="prog-bar-fill" style="width: ${capFill}%; background: #2563eb;"></div></div>
                <div class="prog-row" style="margin-top: 8px;"><span class="prog-label" style="color: #ea580c;">Requirement</span><span class="prog-val">${req > 0 ? req.toLocaleString('en-IN') : '--'} MT</span></div><div class="prog-bar-bg"><div class="prog-bar-fill" style="width: ${reqFill}%; background: #ea580c;"></div></div>
                <div class="prog-footer">Capacity covers <strong style="color: ${diffColor};">${req > 0 ? coverPct.toFixed(1) + '%' : '--'}</strong> of requirement</div>
            </div>
            <div class="insight-divider"></div>
            <div class="insight-verdict-box ${verdictClass}"><div class="verdict-icon-circle ${verdictClass}"><i class="${circleIcon}"></i></div><div class="verdict-text-content"><div class="verdict-title"><i class="${titleIcon}" style="color: ${titleIconColor};"></i> ${heading}</div><div class="verdict-desc">${bodyText}</div></div></div>
        </div>
    `;
};

window.downloadExcel = function() {
    const tables = document.querySelectorAll('.table-responsive table');
    if (!tables.length) { alert("No tables found."); return; }
    if (typeof XLSX === 'undefined') { alert("Excel library not loaded."); return; }
    const wb = XLSX.utils.book_new();
    tables.forEach((table, idx) => {
        const hdg = table.previousElementSibling;
        let name = hdg ? hdg.textContent.trim() : `Month_${idx + 1}`;
        const cl = table.cloneNode(true);
        cl.querySelectorAll('input, select').forEach(el => { el.parentElement.textContent = el.tagName === 'SELECT' ? (el.options[el.selectedIndex]?.text || el.value) : el.value; });
        name = name.replace(/[\\\/\?\*\[\]]/g, '').substring(0, 31);
        XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(cl), name);
    });
    const fy = document.getElementById('finYearSelect');
    XLSX.writeFile(wb, `HM_Production_Analysis_${fy ? fy.options[fy.selectedIndex]?.text : 'Plan'}.xlsx`);
};

let currentPlanningMode = 'view';
window.setMode = function(mode) {
    currentPlanningMode = mode;
    const isEdit = (mode === 'edit');
    const viewBtn = document.getElementById('btn-view');
    const editBtn = document.getElementById('btn-edit');
    if (viewBtn) viewBtn.classList.toggle('active', !isEdit);
    if (editBtn) editBtn.classList.toggle('active', isEdit);
    document.querySelectorAll('.grid-input, .grid-select').forEach(el => el.disabled = !isEdit);
};