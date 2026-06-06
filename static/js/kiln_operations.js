let pendingStatusSelect = null;
let pendingEstimateCellId = null;

document.addEventListener("DOMContentLoaded", function() {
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
            if(y === activeStartYear) opt.selected = true;
            ySelect.appendChild(opt);
        });
    }

    // 2. Populate Month Dropdown
    const monthSelect = document.getElementById('monthSelect');
    const monthGroup = document.getElementById('monthGroup');
    const allMonths = [
        { name: "April", index: 3 }, { name: "May", index: 4 }, { name: "June", index: 5 },
        { name: "July", index: 6 }, { name: "August", index: 7 }, { name: "September", index: 8 },
        { name: "October", index: 9 }, { name: "November", index: 10 }, { name: "December", index: 11 },
        { name: "January", index: 0 }, { name: "February", index: 1 }, { name: "March", index: 2 }
    ];

    if (monthSelect) {
        allMonths.forEach(m => {
            let opt = document.createElement('option');
            opt.value = m.index;
            opt.textContent = m.name;
            monthSelect.appendChild(opt);
        });
        const currentMonthIdx = new Date().getMonth();
        monthSelect.value = currentMonthIdx;
    }

    // 3. Mode Toggle Buttons Logic
    const modeBtns = document.querySelectorAll('.mode-btn');
    modeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            modeBtns.forEach(b => {
                b.classList.remove('active', 'btn-primary');
                b.classList.add('btn-outline-primary');
            });
            this.classList.remove('btn-outline-primary');
            this.classList.add('active', 'btn-primary');

            if (this.dataset.mode === 'yearly') {
                monthGroup.style.display = 'none';
            } else {
                monthGroup.style.display = 'block';
            }
        });
    });

    // 4. Generate Button Binding
    const genBtn = document.querySelector('.btn-generate');
    if (genBtn) {
        genBtn.onclick = () => {
            syncFromServerAndRender();
        };
    }

    // Modal Event Listeners
    document.getElementById('cancelStatusBtn').onclick = closeStatusModal;
    document.getElementById('closeModalCross').onclick = closeStatusModal;
    
    // SAVE TRANSITION LOGIC
    document.getElementById('saveStatusBtn').onclick = function() {
        const dateVal = document.getElementById('modalEstimateDate').value;
        const estimateCell = document.getElementById(pendingEstimateCellId);
        
        if(dateVal) {
            estimateCell.textContent = dateVal;
            estimateCell.classList.remove('fst-italic', 'text-muted');
        } else {
            estimateCell.textContent = ''; 
        }
        
        pendingStatusSelect.setAttribute('data-prev', pendingStatusSelect.value);
        closeStatusModal(true);
    };

    // YAHAN SE EXTRA "Save Planning" EVENT LISTENERS HATA DIYE GAYE HAIN.

    syncFromServerAndRender();
});

function handleStatusChange(selectEl, estimateId) {
    const val = selectEl.value;
    
    selectEl.className = 'grid-select fw-bold';
    if(val === 'RUNNING') selectEl.classList.add('status-running');
    if(val === 'MAINTENANCE') selectEl.classList.add('status-maintenance');
    if(val === 'SHUTDOWN') selectEl.classList.add('status-shutdown');

    if (val === 'MAINTENANCE' || val === 'SHUTDOWN') {
        pendingStatusSelect = selectEl;
        pendingEstimateCellId = estimateId;
        
        document.getElementById('modalSelectedStatus').textContent = val;
        document.getElementById('modalEstimateDate').value = '';
        document.getElementById('statusModal').style.display = 'flex';
    } else {
        const estimateCell = document.getElementById(estimateId);
        estimateCell.textContent = 'Continuous';
        estimateCell.classList.add('fst-italic', 'text-muted');
        selectEl.setAttribute('data-prev', 'RUNNING');
    }
}

function closeStatusModal(isSaved = false) {
    document.getElementById('statusModal').style.display = 'none';
    
    if (!isSaved && pendingStatusSelect) {
        const prevValue = pendingStatusSelect.getAttribute('data-prev') || 'RUNNING';
        pendingStatusSelect.value = prevValue;
        
        pendingStatusSelect.className = 'grid-select fw-bold';
        if(prevValue === 'RUNNING') pendingStatusSelect.classList.add('status-running');
        if(prevValue === 'MAINTENANCE') pendingStatusSelect.classList.add('status-maintenance');
        if(prevValue === 'SHUTDOWN') pendingStatusSelect.classList.add('status-shutdown');
    }
}

function renderKilnGrid() {
    const ySelect = document.getElementById('finYearSelect');
    const startYear = parseInt(ySelect.value);
    const tableContainer = document.querySelector('.table-responsive');

    const activeModeBtn = document.querySelector('.mode-btn.active');
    const viewMode = activeModeBtn ? activeModeBtn.dataset.mode : 'monthly';
    const monthSelect = document.getElementById('monthSelect');
    const selectedMonthIdx = monthSelect ? parseInt(monthSelect.value) : new Date().getMonth();

    const savedState = {};
    
    document.querySelectorAll('.grid-input').forEach(input => {
        const m = input.getAttribute('data-month');
        const k = input.getAttribute('data-kiln');
        const f = input.getAttribute('data-field');
        if(m && k && f) savedState[`${m}-${k}-${f}`] = input.value;
    });

    document.querySelectorAll('.grid-select').forEach(select => {
        const m = select.getAttribute('data-month');
        const k = select.getAttribute('data-kiln');
        if(m && k) savedState[`${m}-${k}-status`] = select.value;
    });

    document.querySelectorAll('td[id^="estimate-kiln-"]').forEach(td => {
        savedState[td.id] = td.textContent;
    });

    tableContainer.innerHTML = ''; 

    const allMonths = [
        { name: "April", year: startYear, index: 3 }, 
        { name: "May", year: startYear, index: 4 }, 
        { name: "June", year: startYear, index: 5 },
        { name: "July", year: startYear, index: 6 }, 
        { name: "August", year: startYear, index: 7 }, 
        { name: "September", year: startYear, index: 8 },
        { name: "October", year: startYear, index: 9 }, 
        { name: "November", year: startYear, index: 10 }, 
        { name: "December", year: startYear, index: 11 },
        { name: "January", year: startYear + 1, index: 0 }, 
        { name: "February", year: startYear + 1, index: 1 }, 
        { name: "March", year: startYear + 1, index: 2 }
    ];

    let monthsToRender = allMonths;

    if (viewMode === 'monthly') {
        monthsToRender = allMonths.filter(m => m.index === selectedMonthIdx);
    }

    monthsToRender.forEach(month => {
        const headerWrapper = document.createElement('div');
        headerWrapper.className = 'd-flex justify-content-between align-items-center mt-4 mb-3';
        
        const heading = document.createElement('h5');
        heading.className = 'month-title m-0';
        heading.innerHTML = `<i class="fa-solid fa-calendar-check me-2"></i> ${month.name} ${month.year}`;
        
        const hideBtn = document.createElement('button');
        hideBtn.className = 'btn btn-sm btn-hide-month text-danger bg-white shadow-sm';
        hideBtn.innerHTML = '<i class="fa-solid fa-trash-can me-1"></i> Hide';
        hideBtn.title = `Hide ${month.name} Block`;
        
        hideBtn.onclick = function() {
            headerWrapper.remove();
            table.remove();
            updateDynamicScorecards(); 
        };
        
        headerWrapper.appendChild(heading);
        headerWrapper.appendChild(hideBtn);
        tableContainer.appendChild(headerWrapper);

        const table = document.createElement('table');
        table.className = 'excel-table mb-5 shadow-sm';
        table.innerHTML = `
            <thead>
                <tr class="header-main">
                    <th colspan="6" class="border-left-heavy" style="background-color: #16a34a; color: white;">DRI-1 PLANNING</th>
                    <th colspan="6" class="border-left-heavy" style="background-color: #2563eb; color: white;">DRI-2 PLANNING</th>                </tr>
                <tr class="header-sub">
                    <th>KILN</th><th>CAMP. NO</th><th>START DATE</th><th>CAMPAIGN DAY TODAY</th><th>STATUS</th><th>RESTART ESTIMATE</th>
                    <th class="border-left-heavy">KILN</th><th>CAMP. NO</th><th>START DATE</th><th>CAMPAIGN DAY TODAY</th><th>STATUS</th><th>RESTART ESTIMATE</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;

        const tbody = table.querySelector('tbody');

        for (let i = 0; i < 6; i++) {
            const row = document.createElement('tr');
            const d1Index = i + 1;
            const d2Index = i + 7;

            let d1Cols = `
                <td class="kiln-name-cell"><span class="fw-bold">Kiln ${d1Index}</span><span class="tpd-label">350 TPD</span></td>
                <td><input type="number" class="grid-input" data-month="${month.name}" data-kiln="${d1Index}" data-field="camp" placeholder="No."></td>
                <td><input type="date" class="grid-input" data-month="${month.name}" data-kiln="${d1Index}" data-field="start" oninput="handleDateChange(this, '${month.name}-${d1Index}')"></td>
                <td id="days-kiln-${month.name}-${d1Index}" class="fw-bold text-secondary">-</td>
                <td>
                    <select class="grid-select fw-bold status-running" data-month="${month.name}" data-kiln="${d1Index}" data-prev="RUNNING" onchange="handleStatusChange(this, 'estimate-kiln-${month.name}-${d1Index}')">
                        <option value="RUNNING">RUNNING</option>
                        <option value="MAINTENANCE">MAINTENANCE</option>
                        <option value="SHUTDOWN">SHUTDOWN</option>
                    </select>
                </td>
                <td id="estimate-kiln-${month.name}-${d1Index}" class="text-muted fst-italic" style="font-size:13px;">Continuous</td>
            `;

            let d2Cols = (i < 4) ? `
                <td class="kiln-name-cell border-left-heavy"><span class="fw-bold">Kiln ${d2Index}</span><span class="tpd-label">500 TPD</span></td>
                <td><input type="number" class="grid-input" data-month="${month.name}" data-kiln="${d2Index}" data-field="camp" placeholder="No."></td>
                <td><input type="date" class="grid-input" data-month="${month.name}" data-kiln="${d2Index}" data-field="start" oninput="handleDateChange(this, '${month.name}-${d2Index}')"></td>
                <td id="days-kiln-${month.name}-${d2Index}" class="fw-bold text-secondary">-</td>
                <td>
                    <select class="grid-select fw-bold status-running" data-month="${month.name}" data-kiln="${d2Index}" data-prev="RUNNING" onchange="handleStatusChange(this, 'estimate-kiln-${month.name}-${d2Index}')">
                        <option value="RUNNING">RUNNING</option>
                        <option value="MAINTENANCE">MAINTENANCE</option>
                        <option value="SHUTDOWN">SHUTDOWN</option>
                    </select>
                </td>
                <td id="estimate-kiln-${month.name}-${d2Index}" class="text-muted fst-italic" style="font-size:13px;">Continuous</td>
            ` : `<td class="border-left-heavy bg-light"></td><td colspan="5" class="bg-light"></td>`;

            row.innerHTML = d1Cols + d2Cols;
            tbody.appendChild(row);
        }
        tableContainer.appendChild(table);
    });

    document.querySelectorAll('.grid-input').forEach(input => {
        const m = input.getAttribute('data-month');
        const k = input.getAttribute('data-kiln');
        const f = input.getAttribute('data-field');
        const val = savedState[`${m}-${k}-${f}`];
        if (val) {
            input.value = val;
            if (f === 'start') handleDateChange(input, `${m}-${k}`);
        }
    });

    document.querySelectorAll('.grid-select').forEach(select => {
        const m = select.getAttribute('data-month');
        const k = select.getAttribute('data-kiln');
        const val = savedState[`${m}-${k}-status`];
        if (val) {
            select.value = val;
            select.className = 'grid-select fw-bold'; 
            if(val === 'RUNNING') select.classList.add('status-running');
            if(val === 'MAINTENANCE') select.classList.add('status-maintenance');
            if(val === 'SHUTDOWN') select.classList.add('status-shutdown');
            select.setAttribute('data-prev', val);
        }
    });

    document.querySelectorAll('td[id^="estimate-kiln-"]').forEach(td => {
        const val = savedState[td.id];
        if (val && val !== 'Continuous') {
            td.textContent = val;
            td.classList.remove('fst-italic', 'text-muted');
        }
    });

    restoreKilnState();
    restoreKilnInputs();
    updateDynamicScorecards();
    setMode(currentEditMode);
}

function handleDateChange(inputElement, uniqueId) {
    const selectedDateString = inputElement.value; 
    const daysCell = document.getElementById(`days-kiln-${uniqueId}`);
    
    if (!selectedDateString) {
        daysCell.textContent = '-';
        return;
    }
    
    const [year, month, day] = selectedDateString.split('-');
    const startDate = new Date(year, month - 1, day);
    startDate.setHours(0, 0, 0, 0); 
    
    const today = new Date();
    today.setHours(0, 0, 0, 0); 
    
    const diffTime = today - startDate;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) - 1; 
    
    daysCell.textContent = diffDays;
}

function restoreKilnState() {
    const storedUI = localStorage.getItem('kilnUIState');
    if (!storedUI) return;
    const uiState = JSON.parse(storedUI);
    
    document.querySelectorAll('.grid-select').forEach(dropdown => {
        const kilnNum = dropdown.getAttribute('data-kiln');
        const month = dropdown.getAttribute('data-month');
        
        const status = uiState[`${month}-${kilnNum}-status`];
        const estimate = uiState[`${month}-${kilnNum}-estimate`];
        
        if (status && status !== 'RUNNING') {
            dropdown.value = status;
            dropdown.className = 'grid-select fw-bold';
            if (status === 'MAINTENANCE') dropdown.classList.add('status-maintenance');
            if (status === 'SHUTDOWN') dropdown.classList.add('status-shutdown');
            dropdown.setAttribute('data-prev', status);
            
            const estimateCell = document.getElementById(`estimate-kiln-${month}-${kilnNum}`);
            if (estimateCell && estimate && estimate !== 'Continuous') {
                estimateCell.textContent = estimate;
                estimateCell.classList.remove('fst-italic', 'text-muted');
            }
        } else {
            dropdown.value = 'RUNNING';
            dropdown.className = 'grid-select fw-bold status-running';
            dropdown.setAttribute('data-prev', 'RUNNING');
        }
    });
}

function restoreKilnInputs() {
    const storedInputs = localStorage.getItem('kilnInputData');
    if (!storedInputs) return;
    const inputDataMap = JSON.parse(storedInputs);

    document.querySelectorAll('.grid-input').forEach(input => {
        const month = input.getAttribute('data-month');
        const kiln = input.getAttribute('data-kiln');
        const field = input.getAttribute('data-field');
        const key = `${month}-${kiln}-${field}`;

        if (inputDataMap[key] !== undefined && inputDataMap[key] !== "") {
            input.value = inputDataMap[key];
            if (field === 'start') {
                handleDateChange(input, `${month}-${kiln}`);
            }
        }
    });
}

// YAHAN SE document.body.addEventListener WALA EXTRA CODE HATA DIYA HAI
// Kyunki HTML mein button pe 'onclick=saveAllKilns()' pehle se hi hai.

window.saveAllKilns = async function() {
    const firstTableBody = document.querySelector('.table-responsive tbody');
    if (!firstTableBody) {
        alert("No data to save.");
        return;
    }

    const ySelect = document.getElementById('finYearSelect');
    const finYear = parseInt(ySelect.value);
    const dbPayload = { fin_year: finYear, kilns: [] };

    let kilnStatusMap = {}, uiStateMap = {}, inputDataMap = {};
    try { kilnStatusMap = JSON.parse(localStorage.getItem('kilnPlanningStatus')) || {}; } catch(e){}
    try { uiStateMap = JSON.parse(localStorage.getItem('kilnUIState')) || {}; } catch(e){}
    try { inputDataMap = JSON.parse(localStorage.getItem('kilnInputData')) || {}; } catch(e){}

    for(let i = 1; i <= 10; i++) { 
        kilnStatusMap[`k${i}`] = { status: 'RUNNING', restartDate: null }; 
    }

    document.querySelectorAll('.grid-select').forEach(dropdown => {
        const kilnNum = parseInt(dropdown.getAttribute('data-kiln'));
        const month = dropdown.getAttribute('data-month');
        const status = dropdown.value;
        const estimateId = `estimate-kiln-${month}-${kilnNum}`;
        const estimateCell = document.getElementById(estimateId);
        const restartDate = estimateCell ? estimateCell.textContent.trim() : null;

        uiStateMap[`${month}-${kilnNum}-status`] = status;
        uiStateMap[`${month}-${kilnNum}-estimate`] = restartDate;

        // MOVED UP: Grab the start date input before we save to kilnStatusMap
        const campInput = document.querySelector(`.grid-input[data-month="${month}"][data-kiln="${kilnNum}"][data-field="camp"]`);
        const startInput = document.querySelector(`.grid-input[data-month="${month}"][data-kiln="${kilnNum}"][data-field="start"]`);
        const startDateVal = startInput ? startInput.value : '';

        if (status === 'MAINTENANCE' || status === 'SHUTDOWN') {
            kilnStatusMap[`k${kilnNum}`] = {
                status: status,
                restartDate: (restartDate && restartDate !== 'Continuous' && restartDate !== '') ? restartDate : null,
                startDate: startDateVal // NEW: Now saving the start date!
            };
        }

        dbPayload.kilns.push({
            fin_year: finYear,
            month: month,
            kiln: kilnNum,
            status: status,
            camp_no: campInput ? campInput.value : '',
            start_date: startDateVal,
            restart_est: (status === 'RUNNING') ? 'Continuous' : (restartDate || '') 
        });
    });

    document.querySelectorAll('.grid-input').forEach(input => {
        const month = input.getAttribute('data-month');
        const kiln = input.getAttribute('data-kiln');
        const field = input.getAttribute('data-field');
        if (month && kiln && field) {
            inputDataMap[`${month}-${kiln}-${field}`] = input.value;
        }
    });

    localStorage.setItem('kilnPlanningStatus', JSON.stringify(kilnStatusMap));
    localStorage.setItem('kilnUIState', JSON.stringify(uiStateMap)); 
    localStorage.setItem('kilnInputData', JSON.stringify(inputDataMap));

    try {
        const res = await fetch('/api/kiln/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dbPayload)
        });
        
        const result = await res.json();
        if (result.success) {
            alert("Planning saved successfully to the database!");
            updateDynamicScorecards();
        } else {
            alert("Error saving to database: " + result.message);
        }
    } catch (err) {
        alert("Network error while communicating with the database: " + err.message);
    }
};

function updateDynamicScorecards() {
    const allSelects = document.querySelectorAll('.table-responsive .grid-select');
    const totalKilnsRendered = allSelects.length || 0;

    let operationalCount = 0, maintenanceCount = 0, shutdownCount = 0;
    const kilnDetails = []; 

    allSelects.forEach(dd => {
        const k = dd.getAttribute('data-kiln');
        const m = dd.getAttribute('data-month');
        const status = dd.value;

        if (status === 'RUNNING') operationalCount++;
        else if (status === 'MAINTENANCE') maintenanceCount++;
        else if (status === 'SHUTDOWN') shutdownCount++;

        const estimateCell = document.getElementById(`estimate-kiln-${m}-${k}`);
        const estimateText = estimateCell ? estimateCell.textContent.trim() : 'Continuous';

        const startInput = document.querySelector(`.grid-input[data-month="${m}"][data-kiln="${k}"][data-field="start"]`);
        const startDate  = startInput ? startInput.value : '';

        const daysCell = document.getElementById(`days-kiln-${m}-${k}`);
        const campDays = daysCell ? parseInt(daysCell.textContent) : NaN;

        kilnDetails.push({ kilnNum: parseInt(k), status, restartEstimate: estimateText, startDate, campDays });
    });

    const unavailableCount = maintenanceCount + shutdownCount;
    const availabilityPct  = totalKilnsRendered > 0
        ? Math.round((operationalCount / totalKilnsRendered) * 100)
        : 0;

    let totalDays = 0, validDayCount = 0;
    kilnDetails.forEach(kd => {
        if (!isNaN(kd.campDays)) { totalDays += kd.campDays; validDayCount++; }
    });
    const avgCampaignDay = validDayCount > 0 ? Math.round(totalDays / validDayCount) : 0;

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('sc-operational',  operationalCount);
    set('sc-unavailable',  unavailableCount);
    set('sc-avg-camp',     avgCampaignDay);
    set('sc-maintenance',  maintenanceCount);
    set('sc-shutdown',     shutdownCount);
    set('sc-availability', availabilityPct);

    const totalLabel = document.getElementById('total-kilns-label');
    if (totalLabel) totalLabel.textContent = `/ ${totalKilnsRendered} Total`;

    const opRatePill = document.getElementById('sc-op-rate');
    if (opRatePill) {
        opRatePill.textContent = `${Math.round((operationalCount / (totalKilnsRendered || 1)) * 100)}%`;
        opRatePill.className = 'sc-pill ' + (operationalCount === totalKilnsRendered ? 'pill-green' : operationalCount >= totalKilnsRendered * 0.7 ? 'pill-amber' : 'pill-red');
    }

    const availPill = document.getElementById('sc-avail-pill');
    if (availPill) {
        availPill.textContent = availabilityPct >= 90 ? '✅ Excellent' : availabilityPct >= 70 ? '⚠️ Moderate' : '🔴 Critical';
        availPill.style.background = availabilityPct >= 90 ? '#dcfce7' : availabilityPct >= 70 ? '#fef9c3' : '#fee2e2';
        availPill.style.color      = availabilityPct >= 90 ? '#166534' : availabilityPct >= 70 ? '#854d0e' : '#991b1b';
    }

    updateKilnInsightPanel(kilnDetails, { operationalCount, maintenanceCount, shutdownCount, availabilityPct, avgCampaignDay, totalKilnsRendered });

    return { operational: operationalCount, unavailable: unavailableCount, avg: avgCampaignDay, totalRendered: totalKilnsRendered };
}

function updateKilnInsightPanel(kilnDetails, summary) {
    const panel = document.getElementById('kiln-insight-panel');
    if (!panel || kilnDetails.length === 0) return;

    const mSelect   = document.getElementById('monthSelect');
    const ySelect   = document.getElementById('finYearSelect');
    const mName     = mSelect ? mSelect.options[mSelect.selectedIndex].text : '';
    const startYear = ySelect ? parseInt(ySelect.value) : new Date().getFullYear();
    const mIdx      = mSelect ? parseInt(mSelect.value) : new Date().getMonth();
    const calYear   = mIdx < 3 ? startYear + 1 : startYear;
    const today     = new Date(); today.setHours(0, 0, 0, 0);
    const daysInMonth = new Date(calYear, mIdx + 1, 0).getDate();

    let totalDownDays = 0;

    const chipsHTML = kilnDetails
        .sort((a, b) => a.kilnNum - b.kilnNum)
        .map(kd => {
            const isDown = kd.status !== 'RUNNING';
            const chipClass = kd.status === 'RUNNING'      ? 'chip-running'
                            : kd.status === 'MAINTENANCE'  ? 'chip-maintenance'
                            :                                'chip-shutdown';

            let downDays = null;
            let daysLeft = null;

            if (isDown && kd.startDate && kd.restartEstimate && kd.restartEstimate !== 'Continuous' && kd.restartEstimate !== '') {
                const s = new Date(kd.startDate);   s.setHours(0,0,0,0);
                const e = new Date(kd.restartEstimate); e.setHours(0,0,0,0);
                downDays = Math.max(0, Math.floor((e - s) / (1000 * 60 * 60 * 24)) + 1);
                daysLeft = Math.ceil((e - today) / (1000 * 60 * 60 * 24));
                totalDownDays += downDays;
            }

            let infoLine = '';
            if (isDown) {
                if (downDays !== null) {
                    const daysLeftLabel = daysLeft > 0  ? `${daysLeft}d left`
                                        : daysLeft === 0 ? 'Today'
                                        :                  '⚠ Overdue';
                    const daysLeftColor = daysLeft > 0  ? 'inherit'
                                        : daysLeft === 0 ? '#d97706'
                                        :                  '#dc2626';
                    infoLine = `
                        <span class="chip-down-days"><strong>${downDays}</strong> days down</span>
                        <span class="chip-restart" style="color:${daysLeftColor};">${daysLeftLabel}</span>`;
                } else {
                    infoLine = `<span class="chip-down-days">No estimate set</span>`;
                }
            } else {
                const campLabel = !isNaN(kd.campDays) && kd.campDays >= 0
                    ? `Day ${kd.campDays}`
                    : 'Active';
                infoLine = `<span class="chip-down-days">Campaign ${campLabel}</span>`;
            }

            return `
                <div class="kiln-status-chip ${chipClass}">
                    <span class="chip-kiln-name">Kiln ${kd.kilnNum}</span>
                    <span class="chip-status-label">${kd.status}</span>
                    ${infoLine}
                </div>`;
        }).join('');

    panel.innerHTML = `
        <div class="kip-title">
            <i class="fa-solid fa-chart-gantt"></i>
            Kiln Fleet Status — ${mName} ${calYear}
            <span style="margin-left:auto;font-size:0.62rem;color:#94a3b8;font-weight:1000;">
                ${summary.totalKilnsRendered} kilns &nbsp;|&nbsp; ${daysInMonth} days in month
                &nbsp;|&nbsp; Total down days: <strong style="color:#7c3aed;">${totalDownDays}</strong>
            </span>
        </div>
        <div class="kiln-status-grid">${chipsHTML}</div>
    `;
}

function downloadExcel() {
    const tables = document.querySelectorAll('.table-responsive table');
    if (tables.length === 0) {
        alert("No tables found to export. Please ensure the tables are generated.");
        return;
    }
    const wb = XLSX.utils.book_new();
    tables.forEach((table, index) => {
        const heading = table.previousElementSibling;
        let sheetName = heading ? heading.textContent.trim() : `Month_${index + 1}`;
        const clonedTable = table.cloneNode(true);
        const formElements = clonedTable.querySelectorAll('input, select');
        formElements.forEach(el => {
            const cell = el.parentElement;
            if (el.tagName === 'SELECT') {
                const selectedText = el.options[el.selectedIndex]?.text || el.value;
                cell.textContent = selectedText;
            } else {
                cell.textContent = el.value;
            }
        });
        const ws = XLSX.utils.table_to_sheet(clonedTable);
        sheetName = sheetName.replace(/[\\\/\?\*\[\]]/g, '').substring(0, 31);
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
    });
    const finYearSelect = document.getElementById('finYearSelect');
    const finYear = finYearSelect ? finYearSelect.options[finYearSelect.selectedIndex].text : "Plan";
    XLSX.writeFile(wb, `Kiln_Operations_${finYear}.xlsx`);
}

let currentEditMode = 'view'; 

window.setMode = function(mode) {
    currentEditMode = mode;
    const isEdit = (mode === 'edit');
    
    const viewBtn = document.getElementById('btn-view');
    const editBtn = document.getElementById('btn-edit');
    if (viewBtn) viewBtn.classList.toggle('active', !isEdit);
    if (editBtn) editBtn.classList.toggle('active', isEdit);
    
    document.querySelectorAll('.grid-input, .grid-select').forEach(el => {
        el.disabled = !isEdit;
    });
};

async function syncFromServerAndRender() {
    const ySelect = document.getElementById('finYearSelect');
    const startYear = parseInt(ySelect.value);

    const activeModeBtn = document.querySelector('.mode-btn.active');
    const viewMode = activeModeBtn ? activeModeBtn.dataset.mode : 'monthly';
    const monthSelect = document.getElementById('monthSelect');
    const selectedMonthIdx = monthSelect ? parseInt(monthSelect.value) : new Date().getMonth();

    const allMonths = [
        { name: "April", index: 3 }, { name: "May", index: 4 }, { name: "June", index: 5 },
        { name: "July", index: 6 }, { name: "August", index: 7 }, { name: "September", index: 8 },
        { name: "October", index: 9 }, { name: "November", index: 10 }, { name: "December", index: 11 },
        { name: "January", index: 0 }, { name: "February", index: 1 }, { name: "March", index: 2 }
    ];

    let monthsToFetch = viewMode === 'monthly' 
        ? allMonths.filter(m => m.index === selectedMonthIdx) 
        : allMonths;

    let kilnUIState = JSON.parse(localStorage.getItem('kilnUIState')) || {};
    let kilnInputData = JSON.parse(localStorage.getItem('kilnInputData')) || {};

    const genBtn = document.querySelector('.btn-generate');
    const originalText = genBtn ? genBtn.innerHTML : 'Generate';
    if (genBtn) genBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Syncing...';

    for (const m of monthsToFetch) {
        try {
            const res = await fetch(`/api/kiln/load?fin_year=${startYear}&month=${m.name}`);
            if (res.ok) {
                const data = await res.json();
                (data.kilns || []).forEach(item => {
                    kilnUIState[`${item.month}-${item.kiln}-status`] = item.status;
                    kilnUIState[`${item.month}-${item.kiln}-estimate`] = item.restart_est;
                    kilnInputData[`${item.month}-${item.kiln}-start`] = item.start_date;
                    kilnInputData[`${item.month}-${item.kiln}-camp`] = item.camp_no;
                });
            }
        } catch (err) {
            console.error(`Failed to fetch DB data for ${m.name}:`, err);
        }
    }

    localStorage.setItem('kilnUIState', JSON.stringify(kilnUIState));
    localStorage.setItem('kilnInputData', JSON.stringify(kilnInputData));

    if (genBtn) genBtn.innerHTML = originalText;

    renderKilnGrid();
}