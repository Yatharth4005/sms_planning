document.addEventListener('DOMContentLoaded', () => {
    initializeDateRange();
    setTarget('OSP'); 
    setMode('view');
    checkAndDisplayAlerts();
});

function initializeDateRange() {
    const fromInput = document.getElementById('date-from');
    const toInput = document.getElementById('date-to');
    
    const today = new Date();
    
    // First day of the current month (e.g., May 1)
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    
    // Last day of the current month (e.g., May 31)
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    
    // Helper function to format date as local YYYY-MM-DD
    const formatLocalDate = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    
    // Set default range to the full current month
    fromInput.value = formatLocalDate(firstDay);
    toInput.value = formatLocalDate(lastDay); 
}

function setTarget(type) {
    currentTargetType = type;
    document.getElementById('btn-abp').classList.toggle('active', type === 'ABP');
    document.getElementById('btn-osp').classList.toggle('active', type === 'OSP');
    
    const mainTitle = document.getElementById('main-table-title');
    mainTitle.innerText = `Range-wise ${type} target (Planner Editable)`;
    mainTitle.className = `table-main-title theme-${type.toLowerCase()}`;

    fetchRangeData(); // Trigger the new range fetch
}

// --- INFRASTRUCTURE ALERTS ---
function checkAndDisplayAlerts() {
    const stored = localStorage.getItem('kilnPlanningStatus');
    const alertBanner = document.getElementById('infrastructure-alert');
    const alertMessage = document.getElementById('alert-message');

    if (!stored) {
        if(alertBanner) alertBanner.style.display = 'none';
        return;
    }

    const kilnData = JSON.parse(stored);
    let affectedKilns = [];

    for (const [kKey, kInfo] of Object.entries(kilnData)) {
        if (kInfo.status !== 'RUNNING' && kInfo.restartDate) {
            const kilnNum = parseInt(kKey.replace('k', ''));
            const driUnit = kilnNum <= 6 ? 'DRI-1' : 'DRI-2';
            affectedKilns.push(`Kiln K${kilnNum} (${driUnit}) is in ${kInfo.status}.`);
        }
    }

    if (affectedKilns.length > 0 && alertBanner && alertMessage) {
        const combinedMessage = affectedKilns.join(' ');
        alertMessage.innerHTML = `${combinedMessage} Production is forced to 0 MT across restricted dates. Cells are locked for security analysis.`;
        alertBanner.style.display = 'flex';
    } else if (alertBanner) {
        alertBanner.style.display = 'none';
    }
}

// --- MODE SWITCHER ---
function setMode(mode) {
    const isEdit = (mode === 'edit');
    document.getElementById('btn-view').classList.toggle('active', !isEdit);
    document.getElementById('btn-edit').classList.toggle('active', isEdit);
    
    const inputs = document.querySelectorAll('#planning-body input:not([data-locked="true"]):not(.date-in)');
    inputs.forEach(el => el.disabled = !isEdit);
}

// --- KILN CELL GENERATOR ---
function getKilnState(kKey, rowDateStr) {
    const stored = localStorage.getItem('kilnPlanningStatus');
    if (!stored) return null;
    
    const kilnData = JSON.parse(stored);
    const kInfo = kilnData[kKey];
    
    if (!kInfo || !kInfo.restartDate || kInfo.status === 'RUNNING') return null;

    // NEW LOGIC: Check if row date is AFTER start date AND BEFORE restart date
    const isAfterStart = kInfo.startDate ? (rowDateStr >= kInfo.startDate) : true;
    const isBeforeRestart = (rowDateStr <= kInfo.restartDate);

    if (isAfterStart && isBeforeRestart) {
        return kInfo.status; 
    }
    return null;
}

function generateKilnTd(kKey, dateStr, val) {
    const state = getKilnState(kKey, dateStr);
    
    if (state) {
        const badge = state === 'SHUTDOWN' ? 'SHD' : 'MNT';
        const badgeClass = state === 'SHUTDOWN' ? 'shutdown' : 'maintenance';
        return `<td class="locked-cell" title="${state} until ${dateStr}">
                    <div class="badge-status ${badgeClass}">${badge}</div>
                    <input type="number" class="k-in ${kKey}" value="0" disabled data-locked="true" oninput="calculateTotal()">
                </td>`;
    }
    return `<td><input type="number" class="k-in ${kKey}" value="${val}" oninput="calculateTotal()"></td>`;
}

async function fetchRangeData() {
    const tbody = document.getElementById('planning-body');
    tbody.innerHTML = '<tr><td colspan="16" class="text-center p-3">Loading data from server...</td></tr>';

    const fromDateStr = document.getElementById('date-from').value;
    const toDateStr = document.getElementById('date-to').value;

    if (!fromDateStr || !toDateStr) {
        alert("Please select both From and To dates.");
        return;
    }

    const fromDate = new Date(fromDateStr);
    const toDate = new Date(toDateStr);

    if (fromDate > toDate) {
        alert("From Date cannot be later than To Date.");
        tbody.innerHTML = '';
        return;
    }

    try {
        // NOTE: Your backend route needs to accept 'from' and 'to' parameters now
        const response = await fetch(`/get_dri_prod_daily?target_type=${currentTargetType}&from=${fromDateStr}&to=${toDateStr}`);
        const localData = await response.json();

        tbody.innerHTML = '';
        
        let currentDate = new Date(fromDate);
        
        // Loop through the dates and generate rows
        while (currentDate <= toDate) {
            const yearStr = currentDate.getFullYear();
            const monthStr = String(currentDate.getMonth() + 1).padStart(2, '0');
            const dayStr = String(currentDate.getDate()).padStart(2, '0');
            const dateStr = `${yearStr}-${monthStr}-${dayStr}`;
            const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][currentDate.getDay()];

            let rowData = localData.find(r => r.date === dateStr) || {};

            const tr = document.createElement('tr');
            const kCols1 = ['k1','k2','k3','k4','k5','k6'].map(k => generateKilnTd(k, dateStr, rowData[k] || 0)).join('');
            const kCols2 = ['k7','k8','k9','k10'].map(k => generateKilnTd(k, dateStr, rowData[k] || 0)).join('');

            tr.innerHTML = `
                <td class="sticky-col-left"><input type="date" class="date-in" value="${dateStr}" disabled></td>
                <td class="sticky-col-left-2 day-display">${dayName}</td>
                ${kCols1}
                <td class="row-dri1 fw-bold col-dri1">0</td>
                ${kCols2}
                <td class="row-dri2 fw-bold col-dri2">0</td>
                <td class="row-dric fw-bold col-dric">0</td>
                <td class="sticky-col-right"><input type="text" class="remark-in" value="${rowData.remarks || ''}"></td>
            `;
            tbody.appendChild(tr);
            
            // Increment by 1 day
            currentDate.setDate(currentDate.getDate() + 1);
        }
        
        renderKilnFleetStatus();
        calculateTotal();
        setMode(document.getElementById('btn-edit').classList.contains('active') ? 'edit' : 'view');

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="16" class="text-danger p-3 fw-bold bg-light">Database Connection Error: ${err.message}</td></tr>`;
    }
}

async function saveData() {
    const rows = document.querySelectorAll('#planning-body tr');
    let dataToSave = [];

    rows.forEach(row => {
        const dateInput = row.querySelector('.date-in');
        if (!dateInput || !dateInput.value) return; 

        const dateStr = dateInput.value;

        let rowData = {
            date: dateStr,
            k1: parseFloat(row.querySelector('.k1')?.value) || 0,
            k2: parseFloat(row.querySelector('.k2')?.value) || 0,
            k3: parseFloat(row.querySelector('.k3')?.value) || 0,
            k4: parseFloat(row.querySelector('.k4')?.value) || 0,
            k5: parseFloat(row.querySelector('.k5')?.value) || 0,
            k6: parseFloat(row.querySelector('.k6')?.value) || 0,
            k7: parseFloat(row.querySelector('.k7')?.value) || 0,
            k8: parseFloat(row.querySelector('.k8')?.value) || 0,
            k9: parseFloat(row.querySelector('.k9')?.value) || 0,
            k10: parseFloat(row.querySelector('.k10')?.value) || 0,
            remarks: row.querySelector('.remark-in')?.value || ""
        };
        
        dataToSave.push(rowData);
    });

    try {
        // LOCAL STORAGE HATA DIYA -> AB SERVER PAR BHEJ RAHE HAIN
        const response = await fetch('/save_dri_prod_daily', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                targetType: currentTargetType,
                rows: dataToSave
            })
        });

        const result = await response.json();
        
        if (result.status === 'success') {
            alert(result.message);
        } else {
            alert("Database Error: " + result.message);
        }
        
    } catch (err) {
        alert("Error sending data to server: " + err.message);
    }
}

// --- TOTALS, SCORECARDS & EXPORT ---
function calculateTotal() {
    const rows = document.querySelectorAll('#planning-body tr');
    let totalDri1 = 0, totalDri2 = 0, totalDriC = 0;
    
    let colTotals = { k1: 0, k2: 0, k3: 0, k4: 0, k5: 0, k6: 0, k7: 0, k8: 0, k9: 0, k10: 0 };

    rows.forEach(row => {
        let rowDri1 = 0, rowDri2 = 0;
        
        // Sum DRI-1 Kilns
        ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'].forEach((k) => {
            const val = parseFloat(row.querySelector('.' + k)?.value) || 0;
            rowDri1 += val;
            colTotals[k] += val;
        });
        
        const d1Cell = row.querySelector('.row-dri1');
        if(d1Cell) d1Cell.innerText = rowDri1;
        totalDri1 += rowDri1;

        // Sum DRI-2 Kilns
        ['k7', 'k8', 'k9', 'k10'].forEach((k) => {
            const val = parseFloat(row.querySelector('.' + k)?.value) || 0;
            rowDri2 += val;
            colTotals[k] += val;
        });
        
        const d2Cell = row.querySelector('.row-dri2');
        if(d2Cell) d2Cell.innerText = rowDri2;
        totalDri2 += rowDri2;

        // Row Total DRI-C
        let rowDriC = rowDri1 + rowDri2;
        const dcCell = row.querySelector('.row-dric');
        if(dcCell) dcCell.innerText = rowDriC;
        totalDriC += rowDriC;
    });

    // 1. Update the bottom Table Footer (Existing behavior)
    Object.keys(colTotals).forEach(k => {
        const ft = document.getElementById(`ft-${k}`);
        if(ft) ft.innerText = colTotals[k];
    });
    
    const ftDri1 = document.getElementById('ft-dri1');
    if(ftDri1) ftDri1.innerText = totalDri1;
    const ftDri2 = document.getElementById('ft-dri2');
    if(ftDri2) ftDri2.innerText = totalDri2;
    const ftDric = document.getElementById('ft-dric');
    if(ftDric) ftDric.innerText = totalDriC;

    // 2. Update the Dashboard Scorecards (New behavior)
    document.getElementById('sc-dri1').innerText = totalDri1;
    document.getElementById('sc-dri2').innerText = totalDri2;
    document.getElementById('sc-dric').innerText = totalDriC;
    
    for(let i = 1; i <= 10; i++) {
        const scCard = document.getElementById(`sc-k${i}`);
        if(scCard) scCard.innerText = colTotals[`k${i}`];
    }
}

function exportToExcel() {
    const table = document.querySelector('.dri-table');
    if (!table) return;

    const clonedTable = table.cloneNode(true);
    const inputs = clonedTable.querySelectorAll('input');
    inputs.forEach(input => {
        const cell = input.parentElement;
        cell.textContent = input.value; 
    });

    const wb = XLSX.utils.table_to_book(clonedTable, { sheet: "Weekly Production" });
    XLSX.writeFile(wb, "DRI_Weekly_Production_Plan.xlsx");
}

// --- KILN FLEET STATUS GENERATOR (UPDATED) ---
function renderKilnFleetStatus() {
    const grid = document.getElementById('kiln-fleet-grid');
    if (!grid) return;
    
    grid.innerHTML = '';

    // Render the 10 exactly sized cards for Totals Only
    for (let i = 1; i <= 10; i++) {
        grid.innerHTML += `
            <div class="kiln-status-chip" style="background-color: #f0f7ff; border-color: #cce3fd; color: #0056b3; justify-content: center;">
                <div class="chip-kiln-name" style="font-size: 0.85rem;">KILN ${i}</div>
                <div class="chip-down-days mt-2" style="font-size: 1.1rem; font-weight: 800; color: #1e293b;">
                    <span id="sc-k${i}">0</span> <span style="font-size: 0.7rem; color: #64748b;">MT</span>
                </div>
            </div>
        `;
    }

    // Replace the old monthSelect/yearSelect logic at the bottom of the function with this:
    const fromVal = document.getElementById('date-from').value;
    const toVal = document.getElementById('date-to').value;
    const fleetDisplay = document.getElementById('fleet-month-display');
    if (fleetDisplay) {
        fleetDisplay.innerText = `RANGE: ${fromVal} to ${toVal}`;
    }
}