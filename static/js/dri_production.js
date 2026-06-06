document.addEventListener('DOMContentLoaded', function () {
 
    // 1. Populate Financial Year Dropdown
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
 
    // 2. Populate Month Dropdown
    const monthSelect  = document.getElementById('monthSelect');
    const monthGroup   = document.getElementById('monthGroup');
    const allMonthDefs = [
        { name: "April",     index: 3  }, { name: "May",       index: 4  },
        { name: "June",      index: 5  }, { name: "July",      index: 6  },
        { name: "August",    index: 7  }, { name: "September", index: 8  },
        { name: "October",   index: 9  }, { name: "November",  index: 10 },
        { name: "December",  index: 11 }, { name: "January",   index: 0  },
        { name: "February",  index: 1  }, { name: "March",     index: 2  }
    ];
    if (monthSelect) {
        allMonthDefs.forEach(m => {
            let opt = document.createElement('option');
            opt.value   = m.index;
            opt.textContent = m.name;
            monthSelect.appendChild(opt);
        });
        // Set current month by matching index value
        const currentMonthIdx = new Date().getMonth();
        for (let i = 0; i < monthSelect.options.length; i++) {
            if (parseInt(monthSelect.options[i].value) === currentMonthIdx) {
                monthSelect.selectedIndex = i;
                break;
            }
        }
    }
 
    // 3. Mode Toggle Buttons
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            document.querySelectorAll('.mode-btn').forEach(b => {
                b.classList.remove('active', 'btn-primary');
                b.classList.add('btn-outline-primary');
            });
            this.classList.remove('btn-outline-primary');
            this.classList.add('active', 'btn-primary');
            if (monthGroup)
                monthGroup.style.display = (this.dataset.mode === 'yearly') ? 'none' : 'block';
        });
    });
 
    // 4. Load from server first, then render
    async function handleDateChange() {
        const finYear   = parseInt(document.getElementById('finYearSelect').value);
        const mSel      = document.getElementById('monthSelect');
        const monthName = mSel.options[mSel.selectedIndex] ? mSel.options[mSel.selectedIndex].text : 'May';
        console.log('[DRI Load] Fetching fin_year=' + finYear + ' month=' + monthName);
 
        try {
            const res  = await fetch(`/api/kiln/load?fin_year=${finYear}&month=${monthName}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
 
            // Convert server response into the shape render functions expect
            const kilnUIState   = {};
            const kilnInputData = {};
            const driInputData  = {};
 
            (data.kilns || []).forEach(item => {
                kilnUIState[`${item.month}-${item.kiln}-status`]   = item.status;
                kilnUIState[`${item.month}-${item.kiln}-estimate`] = item.restart_est;
                kilnInputData[`${item.month}-${item.kiln}-start`]  = item.start_date;
                kilnInputData[`${item.month}-${item.kiln}-camp`]   = item.camp_no;
                if (item.dri_planned > 0) {
                    driInputData[`${item.month}-${item.kiln}-planned`] = item.dri_planned;
                }
            });
 
            // Save capacities from server (replaces localStorage)
            window._serverCaps = {
                c1: data.dri1_cap || 350,
                c2: data.dri2_cap || 500
            };
 
            // Save state in memory (replaces localStorage)
            window._kilnUIState   = kilnUIState;
            window._kilnInputData = kilnInputData;
            window._driInputData  = driInputData;
 
            // DEBUG: log all kiln statuses loaded from server
            console.log('[DRI Load] source=' + (data.source || 'unknown') + 
                        ' kilns=' + (data.kilns || []).length);
            (data.kilns || []).forEach(k => {
                if (k.status !== 'RUNNING') {
                    console.log('[DRI Load] Kiln ' + k.kiln + ' = ' + k.status + 
                                ' restart=' + k.restart_est + ' start=' + k.start_date);
                }
            });
 
            const grandTotal = await fetchDriScorecards();
            renderDriGrid(grandTotal);
 
        } catch (err) {
            console.error('Failed to load kiln data:', err);
            // Alert added so you know if the API routes fail
            alert("Could not load data from database. Ensure your Flask backend is running and the kiln blueprint is registered. Error: " + err.message);
            
            // Render empty grid so page is not blank
            window._serverCaps    = { c1: 350, c2: 500 };
            window._kilnUIState   = {};
            window._kilnInputData = {};
            window._driInputData  = {};
            const grandTotal = await fetchDriScorecards();
            renderDriGrid(grandTotal);
        }
    }
 
    if (monthSelect) monthSelect.addEventListener('change', handleDateChange);
    if (ySelect)     ySelect.addEventListener('change', handleDateChange);
 
    // Initial Load
    handleDateChange();
});
 
/* ═══════════════════════════════════════════════════
   MAIN RENDER
═══════════════════════════════════════════════════ */
function renderDriGrid(grandTotal) {
    // Use in-memory state (from server load) instead of localStorage
    const kilnInputData = window._kilnInputData || {};
    const kilnUIState   = window._kilnUIState   || {};
    const driInputData  = window._driInputData  || {};
 
    const ySelect    = document.getElementById('finYearSelect');
    const startYear  = parseInt(ySelect.value);
    const tableContainer = document.querySelector('.table-responsive');
 
    const activeModeBtn    = document.querySelector('.mode-btn.active');
    const viewMode         = activeModeBtn ? activeModeBtn.dataset.mode : 'monthly';
    const monthSelectEl    = document.getElementById('monthSelect');
    const selectedMonthIdx = monthSelectEl ? parseInt(monthSelectEl.value) : new Date().getMonth();
 
    const caps = getCapacities();
 
    tableContainer.innerHTML = '';
 
    const allMonths = [
        { name: "April",     year: startYear,     index: 3  },
        { name: "May",       year: startYear,     index: 4  },
        { name: "June",      year: startYear,     index: 5  },
        { name: "July",      year: startYear,     index: 6  },
        { name: "August",    year: startYear,     index: 7  },
        { name: "September", year: startYear,     index: 8  },
        { name: "October",   year: startYear,     index: 9  },
        { name: "November",  year: startYear,     index: 10 },
        { name: "December",  year: startYear,     index: 11 },
        { name: "January",   year: startYear + 1, index: 0  },
        { name: "February",  year: startYear + 1, index: 1  },
        { name: "March",     year: startYear + 1, index: 2  }
    ];
 
    const monthsToRender = (viewMode === 'monthly')
        ? allMonths.filter(m => m.index === selectedMonthIdx)
        : allMonths;
 
    monthsToRender.forEach(month => {
        const daysInMonth = new Date(month.year, month.index + 1, 0).getDate();
 
        let totalEffCap = 0;
        let kilnEffCaps = {};
 
        for (let k = 1; k <= 10; k++) {
            const cap = calcEffCap(month.name, k, kilnInputData, kilnUIState, daysInMonth, caps, month.year);
            kilnEffCaps[k] = cap;
            totalEffCap += cap;
        }
 
        const headerWrapper = document.createElement('div');
        headerWrapper.className = 'd-flex justify-content-between align-items-center mt-4 mb-3';
        headerWrapper.innerHTML = `
            <h5 class="month-title m-0"><i class="fa-solid fa-calendar-check me-2"></i> ${month.name} ${month.year}</h5>
            <button class="btn btn-sm btn-hide-month text-danger bg-white shadow-sm"
                onclick="this.parentElement.nextElementSibling.remove(); this.parentElement.remove();">
                <i class="fa-solid fa-trash-can me-1"></i> Hide
            </button>
        `;
        tableContainer.appendChild(headerWrapper);
 
        const table = document.createElement('table');
        table.className = 'excel-table mb-5 shadow-sm';
        table.innerHTML = `
            <thead>
                <tr class="header-main">
                    <th colspan="6" style="background-color:#16a34a;color:white;">
                        DRI-1 PLANNING
                        <i class="fa-solid fa-pen mode-edit-icon ms-2"
                           onclick="editCapacity('dri1')" title="Edit DRI-1 Capacity (TPD)"
                           style="display:none;cursor:pointer;"></i>
                    </th>
                    <th colspan="6" style="background-color:#2563eb;color:white;">
                        DRI-2 PLANNING
                        <i class="fa-solid fa-pen mode-edit-icon ms-2"
                           onclick="editCapacity('dri2')" title="Edit DRI-2 Capacity (TPD)"
                           style="display:none;cursor:pointer;"></i>
                    </th>
                </tr>
                <tr class="header-sub">
                    <th>KILN ID</th><th>EFFECTIVE CAP</th><th>ALLOCATED FLOW</th>
                    <th>UTILIZATION</th><th>STATUS</th><th>OPERATIONAL GUARD</th>
                    <th class="border-left-heavy">KILN ID</th><th>EFFECTIVE CAP</th>
                    <th>ALLOCATED FLOW</th><th>UTILIZATION</th><th>STATUS</th>
                    <th>OPERATIONAL GUARD</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;
 
        const tbody = table.querySelector('tbody');
 
        for (let i = 0; i < 6; i++) {
            const d1 = i + 1;
            const d2 = i + 7;
            const row = document.createElement('tr');
            row.innerHTML =
                buildKilnCells(month.name, d1, kilnEffCaps[d1], totalEffCap, grandTotal,
                               kilnUIState, driInputData, false, daysInMonth, caps) +
                (i < 4
                    ? buildKilnCells(month.name, d2, kilnEffCaps[d2], totalEffCap, grandTotal,
                                     kilnUIState, driInputData, true, daysInMonth, caps)
                    : `<td class="border-left-heavy bg-light"></td>
                       <td colspan="5" class="bg-light"></td>`
                );
            tbody.appendChild(row);
        }
 
        tableContainer.appendChild(table);
    });
 
    setMode(currentPlanningMode);
    updateInsightPanel(grandTotal);
}
 
/* ═══════════════════════════════════════════════════
   HELPER: CALCULATE EFFECTIVE CAPACITY
═══════════════════════════════════════════════════ */
function calcEffCap(monthName, kilnNum, inputData, uiState, daysInMonth, caps, renderYear) {
    const status       = uiState[`${monthName}-${kilnNum}-status`]   || 'RUNNING';
    const estimateStr  = uiState[`${monthName}-${kilnNum}-estimate`] || 'Continuous';
    const startDateStr = inputData[`${monthName}-${kilnNum}-start`]  || '';
 
    const individualCapacity = (kilnNum <= 6) ? caps.c1 : caps.c2;
    const monthlyCapacity    = individualCapacity * daysInMonth;
    let   downDays           = 0;
 
    if ((status === 'MAINTENANCE' || status === 'SHUTDOWN') &&
        (estimateStr === 'Continuous' || estimateStr === '' || !estimateStr)) {
        return 0;
    }
 
    if ((status === 'MAINTENANCE' || status === 'SHUTDOWN') &&
        estimateStr !== 'Continuous' && estimateStr !== '' && startDateStr !== '') {
        
        const estDate   = new Date(estimateStr);
        const startDate = new Date(startDateStr);
        
        if (!isNaN(estDate) && !isNaN(startDate)) {
            estDate.setHours(0,0,0,0);
            startDate.setHours(0,0,0,0);
            
            const monthMap = { "January":0, "February":1, "March":2, "April":3, "May":4, "June":5, "July":6, "August":7, "September":8, "October":9, "November":10, "December":11 };
            const mIdx = monthMap[monthName];
            
            const monthStart = new Date(renderYear, mIdx, 1);
            const monthEnd   = new Date(renderYear, mIdx + 1, 0); 
            
            const overlapStart = startDate > monthStart ? startDate : monthStart;
            const overlapEnd   = estDate < monthEnd ? estDate : monthEnd;
            
            if (overlapStart <= overlapEnd) {
                downDays = Math.floor((overlapEnd - overlapStart) / (1000 * 60 * 60 * 24)) + 1;
            }
        }
    }
 
    const effCap = monthlyCapacity - (downDays * individualCapacity);
    return effCap > 0 ? effCap : 0;
}
 
/* ═══════════════════════════════════════════════════
   BUILD CELLS FOR ONE KILN ROW
═══════════════════════════════════════════════════ */
function buildKilnCells(monthName, kilnNum, effCap, totalEffCap, grandTotal,
                        uiState, driInputData, isD2, daysInMonth, caps) {
    const borderClass = isD2 ? 'border-left-heavy' : '';
 
    const status      = uiState[`${monthName}-${kilnNum}-status`]   || 'RUNNING';
    const estimateStr = uiState[`${monthName}-${kilnNum}-estimate`] || 'Continuous';
    const statusClass = getStatusClass(status);
 
    const individualCapacity = (kilnNum <= 6) ? caps.c1 : caps.c2;
    const monthlyCapacity    = individualCapacity * daysInMonth;
 
    const isDownNoEstimate = (status === 'MAINTENANCE' || status === 'SHUTDOWN') &&
        (estimateStr === 'Continuous' || estimateStr === '' || !estimateStr);
 
    if (isDownNoEstimate) {
        return `
        <td class="kiln-name-cell ${borderClass}" style="opacity:0.5;">
            <span class="fw-bold text-uppercase" style="color:#0369a1;">Kiln ${kilnNum}</span>
            <span class="tpd-label">${individualCapacity} TPD</span>
        </td>
        <td style="opacity:0.4;"><span class="text-muted fw-bold" style="font-size:0.85rem;">-- MT</span></td>
        <td><input type="number" class="grid-input bg-white text-dark"
            data-month="${monthName}" data-kiln="${kilnNum}" data-field="planned"
            value=""
            oninput="handleFlowEdit(this, ${monthlyCapacity}, '${monthName}', ${kilnNum})"
            style="width:80px;margin:0 auto;font-weight:bold;"></td>
        <td style="opacity:0.4;"><span style="font-size:0.75rem;font-weight:700;color:#94a3b8;">--</span></td>
        <td><div><span class="status-badge ${statusClass}">${status}</span>
            <div style="font-size:10px;color:#dc2626;font-weight:600;margin-top:2px;">No estimate set</div></div></td>
        <td id="guard-${monthName}-${kilnNum}"><span class="fw-bold text-secondary" style="font-size:0.75rem;">--</span></td>
    `;
    }
 
    let allocatedFlow = 0;

    if (totalEffCap > 0 && grandTotal > 0) {
        allocatedFlow = (effCap / totalEffCap) * grandTotal;
    }

    let utilization = 0;

    if (monthlyCapacity > 0 && allocatedFlow > 0) {
        utilization = (allocatedFlow / monthlyCapacity) * 100;
    }
 
    const effCapDisplay = effCap > 0 ? effCap.toLocaleString('en-US') : '0';
    const allocDisplay  = allocatedFlow > 0 ? Math.round(allocatedFlow) : '';
    const utilDisplay   = utilization  > 0 ? utilization.toFixed(1)    : '--';
    const utilWidth     = utilization > 100 ? 100 : (utilization > 0 ? utilization : 0);
 
    const estimateDisplay = (status !== 'RUNNING' && estimateStr && estimateStr !== 'Continuous')
        ? `<div style="font-size:11px;color:#d97706;font-weight:600;">${estimateStr}</div>`
        : '';
 
    let guardHtml = '';
    if (allocatedFlow === 0 || isNaN(utilization)) {
        guardHtml = `<span class="fw-bold text-secondary" style="font-size:0.75rem;">
                       <i class="fa-regular fa-circle-check me-1"></i> --</span>`;
    } else if (utilization > 100) {
        guardHtml = `<span class="fw-bold text-danger" style="font-size:0.75rem;">
                       <i class="fa-solid fa-circle-xmark me-1"></i> NOT FEASIBLE</span>`;
    } else {
        guardHtml = `<span class="fw-bold text-success" style="font-size:0.75rem;">
                       <i class="fa-solid fa-circle-check me-1"></i> FEASIBLE</span>`;
    }
 
    return `
        <td class="kiln-name-cell ${borderClass}">
            <span class="fw-bold text-uppercase" style="color:#0369a1;">Kiln ${kilnNum}</span>
            <span class="tpd-label">${individualCapacity} TPD</span>
        </td>
        <td>
            <span class="text-muted fw-bold eff-cap-val"
                  style="font-size:0.85rem;">${effCapDisplay} MT</span>
        </td>
        <td>
            <input type="number" class="grid-input bg-white text-dark"
                data-month="${monthName}" data-kiln="${kilnNum}" data-field="planned"
                value="${allocDisplay}"
                oninput="handleFlowEdit(this, ${monthlyCapacity}, '${monthName}', ${kilnNum})"
                style="width:80px;margin:0 auto;font-weight:bold;">
        </td>
        <td>
            <div class="d-flex flex-column align-items-center justify-content-center">
                <div style="width:80%;background:#fed7aa;border-radius:4px;height:6px;margin-bottom:4px;">
                    <div id="util-bar-${monthName}-${kilnNum}"
                         style="width:${utilWidth}%;background:#ea580c;height:100%;
                                border-radius:4px;transition:width 0.3s ease;"></div>
                </div>
                <span id="util-text-${monthName}-${kilnNum}"
                      style="font-size:0.75rem;font-weight:700;color:#ea580c;">
                    ${utilDisplay} %
                </span>
            </div>
        </td>
        <td>
            <div>
                <span class="status-badge ${statusClass}">${status}</span>
                ${estimateDisplay}
            </div>
        </td>
        <td id="guard-${monthName}-${kilnNum}">${guardHtml}</td>
    `;
}
 
/* ═══════════════════════════════════════════════════
   FLOW EDIT HANDLER 
═══════════════════════════════════════════════════ */
function handleFlowEdit(input, monthlyCapacity, monthName, kilnNum) {
    if (!window._driInputData) window._driInputData = {};
    window._driInputData[`${monthName}-${kilnNum}-planned`] = parseFloat(input.value) || 0;
 
    const val  = parseFloat(input.value) || 0;
    const util = monthlyCapacity > 0 ? (val / monthlyCapacity) * 100 : 0;
 
    const bar  = document.getElementById(`util-bar-${monthName}-${kilnNum}`);
    const txt  = document.getElementById(`util-text-${monthName}-${kilnNum}`);
    const guard= document.getElementById(`guard-${monthName}-${kilnNum}`);
 
    if (bar)  bar.style.width = `${Math.min(util, 100)}%`;
    if (txt)  txt.textContent = util > 0 ? `${util.toFixed(1)} %` : '--';
 
    if (guard) {
        if (val === 0) {
            guard.innerHTML = `<span class="fw-bold text-secondary" style="font-size:0.75rem;">
                                 <i class="fa-regular fa-circle-check me-1"></i> --</span>`;
        } else if (util > 100) {
            guard.innerHTML = `<span class="fw-bold text-danger" style="font-size:0.75rem;">
                                 <i class="fa-solid fa-circle-xmark me-1"></i> NOT FEASIBLE</span>`;
        } else {
            guard.innerHTML = `<span class="fw-bold text-success" style="font-size:0.75rem;">
                                 <i class="fa-solid fa-circle-check me-1"></i> FEASIBLE</span>`;
        }
    }
}
 
/* ═══════════════════════════════════════════════════
   SCORECARDS / FETCH DATA
═══════════════════════════════════════════════════ */
/* ═══════════════════════════════════════════════════
   SCORECARDS / FETCH DATA
═══════════════════════════════════════════════════ */
async function fetchDriScorecards() {
    const ySelect       = document.getElementById('finYearSelect');
    const monthSelectEl = document.getElementById('monthSelect');
    if (!ySelect || !monthSelectEl) return 0;
 
    const startYear  = parseInt(ySelect.value);
    const monthIndex = parseInt(monthSelectEl.value);
    const monthName  = monthSelectEl.options[monthSelectEl.selectedIndex].text;
 
    // FIX 1: Calculate the actual calendar year just like the OSP page does
    const actualYear = (monthIndex <= 2) ? startYear + 1 : startYear;

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = (val > 0) ? Math.round(val).toLocaleString('en-IN') : '--';
    };
 
    ['eaf2-value','nof-value','sms2-total-value','eaf3-value','total-value'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = '...';
    });
 
    try {
        // FIX 2: Point to the OSP calculator endpoint with the corrected actualYear
        const res = await fetch(`/get_calculated_osp_plan?month=${monthName}&year=${actualYear}`);
        if (!res.ok) throw new Error('No data');
 
        const data = await res.json();
 
        let nofTotal = 0, e2Total = 0, e3Total = 0;
        data.forEach(row => {
            if (!row.date || String(row.date).toUpperCase().includes('TOTAL')) return;
            
            // Extract DRI requirements exactly as they appear in OSP data
            const parseNum = v => parseFloat(String(v).replace(/,/g, '')) || 0;
            nofTotal += parseNum(row.dri_requirement?.nof);
            e2Total  += parseNum(row.dri_requirement?.eaf2);
            e3Total  += parseNum(row.dri_requirement?.eaf3);
        });
 
        const sms2Total  = e2Total + nofTotal;
        const grandTotal = sms2Total + e3Total;
 
        setVal('eaf2-value',       e2Total);
        setVal('nof-value',        nofTotal);
        setVal('sms2-total-value', sms2Total);
        setVal('eaf3-value',       e3Total);
        setVal('total-value',      grandTotal);
 
        return grandTotal;
 
    } catch (err) {
        console.warn('DRI scorecard fetch failed:', err.message);
        ['eaf2-value','nof-value','sms2-total-value','eaf3-value','total-value'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = '--';
        });
        return 0;
    }
}
 
/* ═══════════════════════════════════════════════════
   HELPERS & SAVING
═══════════════════════════════════════════════════ */
function getStatusClass(status) {
    if (status === 'MAINTENANCE') return 'status-maintenance';
    if (status === 'SHUTDOWN')    return 'status-shutdown';
    return 'status-running';
}
 
async function saveAllData() {
    const finYear = parseInt(document.getElementById('finYearSelect').value);
    const caps    = getCapacities();
    const payload = { fin_year: finYear, dri1_cap: caps.c1, dri2_cap: caps.c2, kilns: [] };
 
    document.querySelectorAll('.grid-input[data-field="planned"]').forEach(input => {
        payload.kilns.push({
            month:       input.getAttribute('data-month'),
            kiln:        parseInt(input.getAttribute('data-kiln')),
            dri_planned: parseFloat(input.value) || 0
        });
    });
 
    try {
        const res = await fetch('/api/dri/save_planned_flow', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify(payload)
        });
        const result = await res.json();
        if (result.success) {
            alert("Saved successfully!");
        } else {
            alert("Error saving: " + result.message);
        }
    } catch (err) {
        alert("Network error: " + err.message);
    }
}
 
function downloadExcel() {
    const tables = document.querySelectorAll('.table-responsive table');
    if (!tables.length) { alert("No tables found. Please generate first."); return; }
    if (typeof XLSX === 'undefined') { alert("Excel library not loaded."); return; }
 
    const wb = XLSX.utils.book_new();
    tables.forEach((table, idx) => {
        const hdg = table.previousElementSibling;
        let name  = hdg ? hdg.textContent.trim() : `Month_${idx + 1}`;
        const cl  = table.cloneNode(true);
        cl.querySelectorAll('input, select').forEach(el => {
            el.parentElement.textContent = el.tagName === 'SELECT'
                ? (el.options[el.selectedIndex]?.text || el.value) : el.value;
        });
        name = name.replace(/[\\\/\?\*\[\]]/g, '').substring(0, 31);
        XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(cl), name);
    });
 
    const fy = document.getElementById('finYearSelect');
    const fyText = fy ? fy.options[fy.selectedIndex]?.text : 'Plan';
    XLSX.writeFile(wb, `DRI_Production_${fyText}.xlsx`);
}
 
/* ═══════════════════════════════════════════════════
   VIEW / EDIT MODE TOGGLE
═══════════════════════════════════════════════════ */
let currentPlanningMode = 'view';
 
window.setMode = function(mode) {
    currentPlanningMode = mode;
    const isEdit = (mode === 'edit');
 
    const viewBtn = document.getElementById('btn-view');
    const editBtn = document.getElementById('btn-edit');
    if (viewBtn) viewBtn.classList.toggle('active',  !isEdit);
    if (editBtn) editBtn.classList.toggle('active',   isEdit);
 
    document.querySelectorAll('.grid-input[data-field="planned"]').forEach(input => {
        input.disabled = !isEdit;
    });
 
    document.querySelectorAll('.mode-edit-icon').forEach(icon => {
        icon.style.display = isEdit ? 'inline-block' : 'none';
    });
};
 
/* ═══════════════════════════════════════════════════
   DYNAMIC CAPACITY LOGIC
═══════════════════════════════════════════════════ */
function getCapacities() {
    if (window._serverCaps) return window._serverCaps;
    return { c1: 350, c2: 500 };
}
 
window.editCapacity = async function(type) {
    const caps = getCapacities();
    const currentVal = type === 'dri1' ? caps.c1 : caps.c2;
    const groupName = type === 'dri1' ? 'DRI-1 (Kilns 1-6)' : 'DRI-2 (Kilns 7-10)';

    const input = prompt(
        `Enter new Base Capacity (TPD) for ${groupName}:`,
        currentVal
    );

    if (input !== null && !isNaN(input) && Number(input) > 0) {
        if (!window._serverCaps) {
            window._serverCaps = { c1: 350, c2: 500 };
        }
        if (type === 'dri1') {
            window._serverCaps.c1 = Number(input);
        } else {
            window._serverCaps.c2 = Number(input);
        }
        const grandTotal = await fetchDriScorecards();
        renderDriGrid(grandTotal);
        updateInsightPanel(grandTotal);
    }
};
 
/* ═══════════════════════════════════════════════════
   CAPACITY vs REQUIREMENT INSIGHT PANEL
═══════════════════════════════════════════════════ */
window.updateInsightPanel = function(grandTotalReq) {
    const panel = document.getElementById('capacity-insight-panel');
    if (!panel) return;
 
    const caps      = getCapacities();
    const ySelect   = document.getElementById('finYearSelect');
    const mSelect   = document.getElementById('monthSelect');
    const startYear = parseInt(ySelect ? ySelect.value : new Date().getFullYear());
    const mIdx      = parseInt(mSelect ? mSelect.value : new Date().getMonth());
    const mName     = mSelect ? mSelect.options[mSelect.selectedIndex].text : '';
    const calYear   = (mIdx < 3) ? startYear + 1 : startYear;
    const daysInMonth = new Date(calYear, mIdx + 1, 0).getDate();
 
    const totalTPD = (caps.c1 * 6) + (caps.c2 * 4);
    const cap      = totalTPD * daysInMonth;
    const req      = grandTotalReq || 0;
    const diff     = cap - req;
    const coverPct = req > 0 ? Math.min((cap / req) * 100, 999) : 0;
 
    const fmt = n => Math.abs(Math.round(n)).toLocaleString('en-IN');
 
    let verdictClass, verdictIcon, verdictIconClass, heading, bodyText, diffColor;
 
    if (req === 0) {
        verdictClass     = 'balanced';
        verdictIcon      = 'fa-solid fa-circle-info';
        verdictIconClass = 'balanced';
        heading          = 'DRI Requirement Not Available';
        bodyText         = 'Monthly DRI requirement data is not loaded yet.';
        diffColor        = '#0284c7';
    } else if (diff > 0) {
        verdictClass     = 'surplus';
        verdictIcon      = 'fa-solid fa-circle-arrow-up';
        verdictIconClass = 'surplus';
        heading          = '✅ Surplus Capacity — Market Opportunity';
        bodyText         = `Kiln capacity exceeds DRI requirement by <span class="verdict-qty surplus-qty">${fmt(diff)} MT</span> this month.<br><span style="color:#64748b;font-size:0.75rem;">यह अतिरिक्त <strong>${fmt(diff)} MT</strong> DRI market में sell किया जा सकता है।</span>`;
        diffColor        = '#16a34a';
    } else if (diff < 0) {
        verdictClass     = 'deficit';
        verdictIcon      = 'fa-solid fa-circle-arrow-down';
        verdictIconClass = 'deficit';
        heading          = '⚠️ Capacity Shortfall — Purchase Required';
        bodyText         = `DRI requirement exceeds kiln capacity by <span class="verdict-qty deficit-qty">${fmt(Math.abs(diff))} MT</span> this month.<br><span style="color:#64748b;font-size:0.75rem;">इस कमी (<strong>${fmt(Math.abs(diff))} MT</strong>) को पूरा करने के लिए DRI purchase करनी होगी।</span>`;
        diffColor        = '#dc2626';
    } else {
        verdictClass     = 'balanced';
        verdictIcon      = 'fa-solid fa-circle-check';
        verdictIconClass = 'balanced';
        heading          = '🎯 Perfectly Balanced';
        bodyText         = 'Kiln capacity exactly matches DRI requirement.';
        diffColor        = '#0284c7';
    }
 
    const maxVal  = Math.max(cap, req, 1);
    const capFill = ((cap / maxVal) * 100).toFixed(1);
    const reqFill = ((req / maxVal) * 100).toFixed(1);
 
    panel.innerHTML = `
        <div class="insight-title">
            <i class="fa-solid fa-scale-balanced"></i>
            DRI Capacity vs Requirement Analysis — ${mName} ${calYear}
            <span style="margin-left:auto;font-size:0.65rem;color:#94a3b8;font-weight:500;">
                DRI-1: ${caps.c1} TPD × 6 kilns &nbsp;|&nbsp; DRI-2: ${caps.c2} TPD × 4 kilns
            </span>
        </div>
        <div class="insight-metrics">
            <div class="insight-metric">
                <span class="metric-label"><i class="fa-solid fa-industry me-1"></i>Total Kiln Capacity</span>
                <span class="metric-value" style="color:#2563eb;">${cap > 0 ? cap.toLocaleString('en-IN') : '--'}</span>
                <span class="metric-unit">MT &nbsp;(${daysInMonth} days × ${totalTPD.toLocaleString('en-IN')} TPD)</span>
            </div>
            <div class="insight-metric">
                <span class="metric-label"><i class="fa-solid fa-fire-burner me-1"></i>Total DRI Requirement</span>
                <span class="metric-value" style="color:#ea580c;">${req > 0 ? req.toLocaleString('en-IN') : '--'}</span>
                <span class="metric-unit">MT / Month</span>
            </div>
            <div class="insight-metric">
                <span class="metric-label">${diff >= 0 ? '📈 Surplus' : '📉 Shortfall'}</span>
                <span class="metric-value" style="color:${diffColor};">${req > 0 ? fmt(Math.abs(diff)) : '--'}</span>
                <span class="metric-unit" style="color:${diffColor};">
                    ${diff >= 0 ? 'MT — available to sell' : 'MT — to purchase'}
                </span>
            </div>
            <div class="insight-progress-wrap">
                <div class="progress-row-label">
                    <span style="color:#2563eb;">Capacity</span>
                    <span>${cap > 0 ? cap.toLocaleString('en-IN') : '--'} MT</span>
                </div>
                <div class="insight-progress-bar">
                    <div class="insight-progress-fill"
                         style="width:${capFill}%;background:#2563eb;"></div>
                </div>
                <div class="progress-row-label" style="margin-top:6px;">
                    <span style="color:#ea580c;">Requirement</span>
                    <span>${req > 0 ? req.toLocaleString('en-IN') : '--'} MT</span>
                </div>
                <div class="insight-progress-bar">
                    <div class="insight-progress-fill"
                         style="width:${reqFill}%;background:#ea580c;"></div>
                </div>
                <div style="font-size:0.68rem;color:#94a3b8;margin-top:5px;text-align:right;">
                    Capacity covers
                    <strong style="color:${diffColor};">
                        ${req > 0 ? coverPct.toFixed(1) + '%' : '--'}
                    </strong> of requirement
                </div>
            </div>
            <div class="insight-verdict ${verdictClass}">
                <div class="verdict-icon ${verdictIconClass}">
                    <i class="${verdictIcon}"></i>
                </div>
                <div class="verdict-body">
                    <div class="verdict-heading">${heading}</div>
                    <div class="verdict-text">${bodyText}</div>
                </div>
            </div>
        </div>
    `;
    
    // THIS IS WHERE WE INJECT THE EXECUTIVE SUMMARY INTEGRATION
    renderExecutiveSummary(mName, startYear, mIdx);
};

/* ═══════════════════════════════════════════════════
   EXECUTIVE SUMMARY MODULE (ABP vs OSP & Kiln Status)
═══════════════════════════════════════════════════ */
/* ═══════════════════════════════════════════════════
   EXECUTIVE SUMMARY MODULE (ABP vs OSP & Kiln Status)
═══════════════════════════════════════════════════ */
async function renderExecutiveSummary(monthName, startYear, mIdx) {
    // 1. Create or find the container below the insight panel
    let container = document.getElementById('executive-summary-panel');
    if (!container) {
        container = document.createElement('div');
        container.id = 'executive-summary-panel';
        container.className = 'mt-4 mb-5';
        const insightPanel = document.getElementById('capacity-insight-panel');
        if (insightPanel && insightPanel.parentNode) {
            insightPanel.parentNode.insertBefore(container, insightPanel.nextSibling);
        } else {
            return; // Safety fallback
        }
    }

    container.innerHTML = '<div class="text-center p-3 text-muted"><i class="fa-solid fa-spinner fa-spin me-2"></i> Compiling Integrated Summary...</div>';

    const calYear = (mIdx < 3) ? startYear + 1 : startYear;
    
    // 2. Count Maintenance & Shutdowns separated by DRI-1 and DRI-2
    let mntD1 = 0, shdD1 = 0, mntD2 = 0, shdD2 = 0;
    const uiState = window._kilnUIState || {};
    
    for (let k = 1; k <= 10; k++) {
        const status = uiState[`${monthName}-${k}-status`] || 'RUNNING';
        if (k <= 6) {
            if (status === 'MAINTENANCE') mntD1++;
            if (status === 'SHUTDOWN') shdD1++;
        } else {
            if (status === 'MAINTENANCE') mntD2++;
            if (status === 'SHUTDOWN') shdD2++;
        }
    }

    // 3. Setup dates to fetch Daily ABP and OSP data
    const firstDay = new Date(calYear, mIdx, 1);
    const lastDay = new Date(calYear, mIdx + 1, 0);
    const formatDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const fromStr = formatDate(firstDay);
    const toStr = formatDate(lastDay);

    let abpTotalD1 = 0, abpTotalD2 = 0;
    let ospTotalD1 = 0, ospTotalD2 = 0;
    
    // Variables for the specific Day-wise target display
    const today = new Date();
    let displayDate = new Date(calYear, mIdx, 1); // Default to 1st of the month
    
    // If viewing the current month, use today's exact date
    if (today.getFullYear() === calYear && today.getMonth() === mIdx) {
        displayDate = today;
    }
    
    const displayDateStr = formatDate(displayDate);
    const displayDateFormatted = displayDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    
    let abpD1_day = 0, abpD2_day = 0;
    let ospD1_day = 0, ospD2_day = 0;

    try {
        // Fetch both ABP and OSP data concurrently
        const [abpRes, ospRes] = await Promise.all([
            fetch(`/get_dri_prod_daily?target_type=ABP&from=${fromStr}&to=${toStr}`),
            fetch(`/get_dri_prod_daily?target_type=OSP&from=${fromStr}&to=${toStr}`)
        ]);

        const abpData = abpRes.ok ? await abpRes.json() : [];
        const ospData = ospRes.ok ? await ospRes.json() : [];

        // 4. Calculate Monthly Totals and Extract the Specific Day's Totals
        for (let d = 1; d <= lastDay.getDate(); d++) {
            const dateStr = `${calYear}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const abpDay = abpData.find(r => r.date === dateStr) || {};
            const ospDay = ospData.find(r => r.date === dateStr) || {};

            let a1 = 0, a2 = 0, o1 = 0, o2 = 0;

            for (let k = 1; k <= 6; k++) {
                a1 += parseFloat(abpDay[`k${k}`]) || 0;
                o1 += parseFloat(ospDay[`k${k}`]) || 0;
            }
            for (let k = 7; k <= 10; k++) {
                a2 += parseFloat(abpDay[`k${k}`]) || 0;
                o2 += parseFloat(ospDay[`k${k}`]) || 0;
            }

            abpTotalD1 += a1; abpTotalD2 += a2;
            ospTotalD1 += o1; ospTotalD2 += o2;

            // Save the targets if it matches our display date
            if (dateStr === displayDateStr) {
                abpD1_day = a1; abpD2_day = a2;
                ospD1_day = o1; ospD2_day = o2;
            }
        }
    } catch (e) {
        console.error("Failed to fetch integrated daily targets:", e);
    }

    // 5. Inject the UI (Removed the large table, added the 4 day-wise cards)
    container.innerHTML = `
        <div class="insight-title mt-4 mb-3" style="background-color: #1e293b; color: white; padding: 12px 15px; border-radius: 6px;">
            <i class="fa-solid fa-layer-group me-2"></i> Integrated DRI Executive Summary — ${monthName} ${calYear}
        </div>
        
        <div class="row mb-4">
            <div class="col-md-6">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header bg-success text-white fw-bold">DRI-1 MONTHLY OVERVIEW (Kilns 1-6)</div>
                    <div class="card-body">
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <span>Kilns in Maintenance:</span> <span class="fw-bold text-warning">${mntD1}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <span>Kilns in Shutdown:</span> <span class="fw-bold text-danger">${shdD1}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <span>Total ABP Target:</span> <span class="fw-bold text-primary">${abpTotalD1.toLocaleString('en-IN')} MT</span>
                        </div>
                        <div class="d-flex justify-content-between">
                            <span>Total OSP Target:</span> <span class="fw-bold text-purple" style="color:#9333ea;">${ospTotalD1.toLocaleString('en-IN')} MT</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-md-6">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-header bg-primary text-white fw-bold">DRI-2 MONTHLY OVERVIEW (Kilns 7-10)</div>
                    <div class="card-body">
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <span>Kilns in Maintenance:</span> <span class="fw-bold text-warning">${mntD2}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <span>Kilns in Shutdown:</span> <span class="fw-bold text-danger">${shdD2}</span>
                        </div>
                        <div class="d-flex justify-content-between border-bottom pb-2 mb-2">
                            <span>Total ABP Target:</span> <span class="fw-bold text-primary">${abpTotalD2.toLocaleString('en-IN')} MT</span>
                        </div>
                        <div class="d-flex justify-content-between">
                            <span>Total OSP Target:</span> <span class="fw-bold text-purple" style="color:#9333ea;">${ospTotalD2.toLocaleString('en-IN')} MT</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <h6 class="fw-bold text-secondary mb-3 mt-2"><i class="fa-solid fa-calendar-day me-2"></i> Day-wise Target Allocation (Date: ${displayDateFormatted})</h6>
        <div class="row">
            <div class="col-md-3">
                <div class="card shadow-sm border-0" style="background:#f8fafc; border-left: 4px solid #64748b !important;">
                    <div class="card-body text-center p-3">
                        <div class="text-muted mb-1" style="font-size:0.8rem;font-weight:700;">TOTAL TARGET ABP DRI-1</div>
                        <div class="fw-bold text-dark fs-4">${abpD1_day.toLocaleString('en-IN')} <span class="text-muted" style="font-size:0.7rem;">MT</span></div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card shadow-sm border-0" style="background:#f8fafc; border-left: 4px solid #64748b !important;">
                    <div class="card-body text-center p-3">
                        <div class="text-muted mb-1" style="font-size:0.8rem;font-weight:700;">TOTAL TARGET ABP DRI-2</div>
                        <div class="fw-bold text-dark fs-4">${abpD2_day.toLocaleString('en-IN')} <span class="text-muted" style="font-size:0.7rem;">MT</span></div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card shadow-sm border-0" style="background:#fdf4ff; border-left: 4px solid #d8b4fe !important;">
                    <div class="card-body text-center p-3">
                        <div class="mb-1" style="font-size:0.8rem;font-weight:700;color:#9333ea;">TOTAL TARGET OSP DRI-1</div>
                        <div class="fw-bold fs-4" style="color:#701a75;">${ospD1_day.toLocaleString('en-IN')} <span style="font-size:0.7rem;">MT</span></div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card shadow-sm border-0" style="background:#fdf4ff; border-left: 4px solid #d8b4fe !important;">
                    <div class="card-body text-center p-3">
                        <div class="mb-1" style="font-size:0.8rem;font-weight:700;color:#9333ea;">TOTAL TARGET OSP DRI-2</div>
                        <div class="fw-bold fs-4" style="color:#701a75;">${ospD2_day.toLocaleString('en-IN')} <span style="font-size:0.7rem;">MT</span></div>
                    </div>
                </div>
            </div>
        </div>
    `;
}