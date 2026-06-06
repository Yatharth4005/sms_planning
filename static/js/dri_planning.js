/* dri_planning.js - Fully Fixed for Saving & Loading */

const customerOptions = ["SMS-2", "SMS-3"];
const sourceOptions = ["Market", "Nalwa", "Angul", "Stock-1(Hopper)", "Stock-2(Hopper)"];
const reqLabels = ["EAF-II", "NOF", "EAF-III", "SMS2","SMS3"];

document.addEventListener("DOMContentLoaded", function() {
    const dateInput = document.getElementById('baseDate');
    if (dateInput && !dateInput.value) dateInput.valueAsDate = new Date();

    const genBtn = document.querySelector('.btn-generate');
    if (genBtn) genBtn.onclick = generateContent;

    const saveBtn = document.querySelector('.btn-save');
    if (saveBtn) saveBtn.onclick = saveDRIPlanning;

    // Mode toggles
    document.querySelectorAll('.tgl-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.tgl-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            generateContent();
        });
    });

    generateContent();
});

// --- 1. DATA SAVING LOGIC ---
// --- 1. CORRECTED SAVING LOGIC ---
function saveDRIPlanning() {
    const baseDate = document.getElementById('baseDate').value;
    const allRows = [];

    document.querySelectorAll('.date-block-container').forEach(block => {
        const blockTbody = block.querySelector('tbody');
        blockTbody.querySelectorAll('tr.data-row').forEach(row => {
            
            // A. DRI-1
            const d1Plan = parseFloat(row.querySelector('.dri1-p')?.value) || 0;
            const d1Name = row.querySelector('.kiln-cell-content span')?.innerText;
            if (d1Plan > 0 && d1Name) {
                allRows.push({
                    kiln_name: d1Name,
                    customer: row.querySelector('.dri1-cust')?.value || '', // TARGET BY CLASS
                    plan: d1Plan,
                    actual: parseFloat(row.querySelector('.dri1-a')?.value) || 0
                });
            }

            // B. DRI-2
            const d2Plan = parseFloat(row.querySelector('.dri2-p')?.value) || 0;
            const d2Cell = row.querySelectorAll('.kiln-cell-content')[1];
            const d2Name = d2Cell ? d2Cell.querySelector('span')?.innerText : null;
            if (d2Plan > 0 && d2Name) {
                allRows.push({
                    kiln_name: d2Name,
                    customer: row.querySelector('.dri2-cust')?.value || '', // TARGET BY CLASS
                    plan: d2Plan,
                    actual: parseFloat(row.querySelector('.dri2-a')?.value) || 0
                });
            }

            // C. DRI Sources (DRI 1+2 Table)
            const srcSelect = row.querySelector('.source-select'); 
            const srcPlan = parseFloat(row.querySelector('.comb-p')?.value) || 0;
            if (srcSelect && srcSelect.value !== "") {
                allRows.push({
                    kiln_name: srcSelect.value, // Just the name (e.g., "Market")
                    customer: 'DRI_SOURCE',    // Use a flag to identify this isn't a Kiln
                    plan: srcPlan,
                    actual: parseFloat(row.querySelector('.comb-a')?.value) || 0
                });
            }
        });
    });

    fetch('/api/save_dri', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: baseDate, rows: allRows })
    })
    .then(res => res.json())
    .then(data => { if(data.status === 'success') alert("Saved Successfully!"); });
}

// --- 2. CORRECTED LOADING LOGIC ---
function loadSavedDRI(date, blockId) {
    fetch(`/api/get_dri_data/${date}`)
        .then(res => res.json())
        .then(data => {
            const tbody = document.getElementById(blockId);
            if (!data.kilns || !tbody) return;
            
            data.kilns.forEach(item => {
                const selects = tbody.querySelectorAll('tr.data-row select.item-dropdown');
                
                if (item.kiln_name.startsWith("Kiln")) {
                    const allKilnSpans = tbody.querySelectorAll('.kiln-cell-content span:first-child');
                    allKilnSpans.forEach(span => {
                        if (span.innerText === item.kiln_name) {
                            const row = span.closest('tr');
                            const rowSelects = row.querySelectorAll('select.item-dropdown');
                            const isDRI1 = parseInt(item.kiln_name.replace("Kiln ", "")) <= 6;
                            
                            const pInput = row.querySelector(isDRI1 ? '.dri1-p' : '.dri2-p');
                            const aInput = row.querySelector(isDRI1 ? '.dri1-a' : '.dri2-a');
                            const custSelect = rowSelects[isDRI1 ? 0 : 1];

                            if(pInput) pInput.value = item.plan;
                            if(aInput) aInput.value = item.actual;
                            if(custSelect) custSelect.value = item.customer || '';
                        }
                    });
                } else if (item.customer === "DRI_SOURCE") {
                    const sourceName = item.kiln_name;
                    const rows = tbody.querySelectorAll('tr.data-row');
                    
                    for (let row of rows) {
                        const sourceSel = row.querySelector('.source-select');
                        // Fill the first available source dropdown that is empty
                        if (sourceSel && (sourceSel.value === "")) {
                            sourceSel.value = sourceName;
                            row.querySelector('.comb-p').value = item.plan;
                            row.querySelector('.comb-a').value = item.actual;
                            break; 
                        }
                    }
                }
            });
            calculateAll();
        });
    // ... (keep your SMS fetch logic) ...

       

    // B. Fetch SMS Requirements (Calculated from Caster)
    fetch(`/api/get_sms/${date}`)
        .then(res => res.json())
        .then(smsData => {
            const tbody = document.getElementById(blockId);
            smsData.forEach(item => {
                const rows = tbody.querySelectorAll('tr.data-row');
                rows.forEach(row => {
                    const labelCell = row.cells[13];
                    if (labelCell && labelCell.innerText.trim() === item.furnace) {
                        row.querySelector('.req-steel').value = Math.round(item.steel);
                        row.querySelector('.req-hm').value = Math.round(item.hm);
                        row.querySelector('.req-dri').value = Math.round(item.dri);
                    }
                });
            });
            calculateAll();
        });
}

// --- 3. GENERATION LOGIC ---
function generateContent() {
    const container = document.getElementById('dynamic-tables-container');
    const baseDateVal = document.getElementById('baseDate').value;
    const activeMode = document.querySelector('.tgl-btn.active').innerText;
    
    container.innerHTML = ''; 
    const startDate = new Date(baseDateVal);
    let datesToGenerate = [];

    if (activeMode === "Daily") {
        datesToGenerate.push(new Date(startDate));
    } else if (activeMode === "Weekly") {
        const startOfWeek = new Date(startDate);
        startOfWeek.setDate(startDate.getDate() - startDate.getDay());
        for (let i = 0; i < 7; i++) {
            const d = new Date(startOfWeek);
            d.setDate(startOfWeek.getDate() + i);
            datesToGenerate.push(d);
        }
    } else if (activeMode === "Monthly") {
        const year = startDate.getFullYear();
        const month = startDate.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        for (let i = 1; i <= daysInMonth; i++) {
            datesToGenerate.push(new Date(year, month, i));
        }
    }

    datesToGenerate.forEach((d, i) => {
        const blockId = `tbody-block_${i}`;
        renderSingleTable(container, d, blockId);
        const formattedDate = d.toISOString().split('T')[0];
        loadSavedDRI(formattedDate, blockId); // CALL THE LOADER
    });
    
    attachListeners();
    calculateAll();
    checkViewMode();
}




function renderSingleTable(targetContainer, date, blockId) {
    const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
    const dateString = date.toLocaleDateString('en-US', options);

    const tableBlock = document.createElement('div');
    tableBlock.className = 'date-block-container';
    tableBlock.style.marginBottom = "30px";

    tableBlock.innerHTML = `
        <div class="block-date-header">
            <span class="date-text"><i class="fa-solid fa-calendar-days"></i> ${dateString}</span>
            <button class="btn-add-row" onclick="addDriSourceRow(this)"><i class="fa-solid fa-plus"></i> Add Row</button>
        </div>
        <div class="blue-divider"></div>
        <div class="table-scroll-container">
            <table class="excel-table seamless-grid">
               <thead>
    <tr>
        <th colspan="5" class="header-dark-green">DRI-1 PLANNING</th>
        <th colspan="5" class="header-dark-green border-left-sep">DRI-2 PLANNING</th>
        <th colspan="3" class="header-dark-green border-left-sep">DRI (1+2)</th>
        <th colspan="4" class="header-requirement border-left-sep">
            <div class="sms-header-main">
                SMS Planning <i class="fa-solid fa-calculator text-primary"></i>
            </div>
            <div class="furnace-status-container">
                <div class="furnace-unit">
                    <span class="f-name">EAF-2</span>
                    <span class="status-badge active" id="eaf2-status" onclick="handleFurnaceToggle(this, 'eaf2')">ACTIVE</span>
                    <span class="f-avail" id="eaf2-avail">Avail: 24h</span>
                </div>
                <div class="furnace-unit">
                    <span class="f-name">NOF</span>
                    <span class="status-badge active" id="nof-status" onclick="handleFurnaceToggle(this, 'nof')">ACTIVE</span>
                    <span class="f-avail" id="nof-avail">Avail: 24h</span>
                </div>
                <div class="furnace-unit">
                    <span class="f-name">EAF-3</span>
                    <span class="status-badge active" id="eaf3-status" onclick="handleFurnaceToggle(this, 'eaf3')">ACTIVE</span>
                    <span class="f-avail" id="eaf3-avail">Avail: 24h</span>
                </div>
            </div>
        </th>
    </tr>
    <tr>
        <th class="sub-label-cell border-left-sep" style="width: 80px;">KILN</th><th class="sub-label-cell" style="width: 100px;">CUSTOMER</th>
        <th class="sub-label-cell" style="width: 60px;">PLAN</th><th class="sub-label-cell" style="width: 60px;">ACTUAL</th>
        <th class="sub-label-cell" style="width: 100px;">STATUS</th><th class="sub-label-cell border-left-sep" style="width: 80px;">KILN</th>
        <th class="sub-label-cell" style="width: 100px;">CUSTOMER</th><th class="sub-label-cell" style="width: 60px;">PLAN</th>
        <th class="sub-label-cell" style="width: 60px;">ACTUAL</th><th class="sub-label-cell" style="width: 100px;">STATUS</th>
        <th class="sub-label-cell border-left-sep" style="width: 100px;">DRI SOURCE</th><th class="sub-label-cell" style="width: 60px;">PLAN</th>
        <th class="sub-label-cell" style="width: 60px;">ACTUAL</th>
        
        <th class="req-head border-left-sep">F/C</th>
        <th class="req-head">Steel</th>
        <th class="req-head">HM</th>
        <th class="req-head">DRI</th>
    </tr>
</thead>
                   
                <tbody class="dri-tbody" id="${blockId}"></tbody>
                <tfoot>
                    <tr class="grand-total-row">
                        <td colspan="2">TOTAL</td><td class="t-d1p">0</td><td class="t-d1a">0</td><td></td>
                        <td class="border-left-sep" colspan="2">TOTAL</td><td class="t-d2p">0</td><td class="t-d2a">0</td><td></td>
                        <td class="border-left-sep">TOTAL</td><td class="t-cp">0</td><td class="t-ca">0</td>
                        <td class="border-left-sep">TOTAL</td><td class="t-rs">0</td><td class="t-rh">0</td><td class="t-rd">0</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    `;

    const tbody = tableBlock.querySelector('.dri-tbody');
    // ADDED SPECIFIC CLASSES HERE
    const dri1CustDrop = `<select class="item-dropdown dri1-cust"><option value=""></option>${customerOptions.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`;
    const dri2CustDrop = `<select class="item-dropdown dri2-cust"><option value=""></option>${customerOptions.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`;
    const sourceDrop = `<select class="item-dropdown source-select"><option value=""></option>${sourceOptions.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`;

    for (let i = 0; i < 6; i++) {
        const row = document.createElement('tr');
        row.className = 'data-row';

        const d1KilnHtml = `<div class="kiln-cell-content"><span>Kiln ${i + 1}</span><span class="kiln-cap-label">350 TPD</span></div>`;
        let d1 = `<td>${d1KilnHtml}</td><td>${dri1CustDrop}</td><td><input type="number" class="dri1-p" value="350"></td><td><input type="number" class="dri1-a" value="0"></td><td>${getStatusHtml()}</td>`;
        
        let d2 = "";
        if (i < 4) {
            const d2KilnHtml = `<div class="kiln-cell-content"><span>Kiln ${i + 7}</span><span class="kiln-cap-label">500 TPD</span></div>`;
            d2 = `<td class="border-left-sep">${d2KilnHtml}</td><td>${dri2CustDrop}</td><td><input type="number" class="dri2-p" value="500"></td><td><input type="number" class="dri2-a" value="0"></td><td>${getStatusHtml()}</td>`;
        } else {
            d2 = `<td class="border-left-sep empty-cell"></td><td class="empty-cell"></td><td class="empty-cell"></td><td class="empty-cell"></td><td class="empty-cell"></td>`;
        }

        let comb = "";
        if (i === 0) comb = `<td class="border-left-sep">DRI1 Total</td><td><input type="number" class="comb-p" value="0" readonly></td><td><input type="number" class="comb-a" value="0" readonly></td>`;
        else if (i === 1) comb = `<td class="border-left-sep">DRI2 Total</td><td><input type="number" class="comb-p" value="0" readonly></td><td><input type="number" class="comb-a" value="0" readonly></td>`;
        else comb = `<td class="border-left-sep">${sourceDrop}</td><td><input type="number" class="comb-p" value="0"></td><td><input type="number" class="comb-a" value="0"></td>`;
        const label = reqLabels[i] || ""; 
        const isSMS2 = label === "SMS2";
        let req = i < 4 ? `<td class="border-left-sep">${label}</td><td><input type="number" class="req-steel" value="0"></td><td><input type="number" class="req-hm" value="0"></td><td><input type="number" class="req-dri" value="0"></td>`
                : `<td class="border-left-sep empty-cell"></td><td class="empty-cell"></td><td class="empty-cell"></td><td class="empty-cell"></td>`;

        row.innerHTML = d1 + d2 + comb + req;
        tbody.appendChild(row);

        row.querySelectorAll('.dri1-p, .dri2-p').forEach(input => validatePlanInput(input));
    }
    targetContainer.appendChild(tableBlock);
}


function addDriSourceRow(btn) {
    const tableBlock = btn.closest('.date-block-container');
    const tbody = tableBlock.querySelector('.dri-tbody');
    
    // Maintain your logic to find the first empty slot in the DRI(1+2) column
    const emptySlotRow = Array.from(tbody.querySelectorAll('tr')).find(row => 
        row.cells[10] && row.cells[10].classList.contains('comb-target-cell')
    );

    // Added the 'source-select' class here
    const dropdown = `<select class="item-dropdown source-select">${sourceOptions.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`;
    const deleteBtn = `<button class="btn-del-mini" onclick="clearSlot(this)">-</button>`;

    if (emptySlotRow) {
        const targetCell = emptySlotRow.cells[10];
        targetCell.innerHTML = `${deleteBtn}${dropdown}`;
        targetCell.classList.remove('empty-cell', 'comb-target-cell');
        targetCell.style.position = "relative";

        emptySlotRow.cells[11].innerHTML = `<input type="number" class="comb-p" value="0">`;
        emptySlotRow.cells[11].classList.remove('empty-cell');
        emptySlotRow.cells[12].innerHTML = `<input type="number" class="comb-a" value="0">`;
        emptySlotRow.cells[12].classList.remove('empty-cell');
    } else {
        const row = document.createElement('tr');
        row.className = 'data-row dynamic-extra-row';
        row.innerHTML = `
            <td class="empty-cell" colspan="10"></td>
            <td class="border-left-sep" style="position:relative">
                <button class="btn-del-mini" onclick="this.closest('tr').remove(); calculateAll();">-</button>
                <select class="item-dropdown source-select">${sourceOptions.map(o => `<option value="${o}">${o}</option>`).join('')}</select>
            </td>
            <td><input type="number" class="comb-p" value="0"></td>
            <td><input type="number" class="comb-a" value="0"></td>
            <td class="border-left-sep empty-cell" colspan="4"></td>`;
        tbody.appendChild(row);
    }
    attachListeners();
    calculateAll();
    checkViewMode();
}


function calculateAll() {
    document.querySelectorAll('.date-block-container').forEach(block => {
        let d1p = 0, d1a = 0, d2p = 0, d2a = 0, cp = 0, ca = 0;
        let rs = 0, rh = 0, rd = 0; // SMS Totals
        
        const rows = block.querySelectorAll('.data-row');

        rows.forEach((row, rowIndex) => {
            // 1. DRI-1 & DRI-2 Totals (Columns 1-10)
            d1p += parseFloat(row.querySelector('.dri1-p')?.value || 0);
            d1a += parseFloat(row.querySelector('.dri1-a')?.value || 0);
            d2p += parseFloat(row.querySelector('.dri2-p')?.value || 0);
            d2a += parseFloat(row.querySelector('.dri2-a')?.value || 0);

            // 2. SMS Planning Totals (Steel, HM, DRI)
            const labelCell = row.cells[13]?.innerText.trim();
            const validSMSTargets = ["EAF-II", "NOF", "EAF-III"];

            if (validSMSTargets.includes(labelCell)) {
                rs += parseFloat(row.querySelector('.req-steel')?.value || 0);
                rh += parseFloat(row.querySelector('.req-hm')?.value || 0);
                rd += parseFloat(row.querySelector('.req-dri')?.value || 0);
            }
        });

        // 3. Update the Source Totals in the DRI(1+2) column
        if(rows[0]) {
            rows[0].querySelector('.comb-p').value = Math.round(d1p);
            rows[0].querySelector('.comb-a').value = Math.round(d1a);
        }
        if(rows[1]) {
            rows[1].querySelector('.comb-p').value = Math.round(d2p);
            rows[1].querySelector('.comb-a').value = Math.round(d2a);
        }

        // 4. Calculate Combined DRI Total (DRI1 + DRI2 + External Sources)
        block.querySelectorAll('.comb-p').forEach(input => cp += parseFloat(input.value || 0));
        block.querySelectorAll('.comb-a').forEach(input => ca += parseFloat(input.value || 0));

        // 5. Update Footer UI
        block.querySelector('.t-d1p').innerText = Math.round(d1p);
        block.querySelector('.t-d1a').innerText = Math.round(d1a);
        block.querySelector('.t-d2p').innerText = Math.round(d2p);
        block.querySelector('.t-d2a').innerText = Math.round(d2a);
        block.querySelector('.t-cp').innerText = Math.round(cp);
        block.querySelector('.t-ca').innerText = Math.round(ca);
        
        block.querySelector('.t-rs').innerText = Math.round(rs);
        block.querySelector('.t-rh').innerText = Math.round(rh);
        block.querySelector('.t-rd').innerText = Math.round(rd);

        // ==========================================
        // PASTE THIS NEW SECTION BELOW
        // ==========================================

        const safeDiv = (num, den) => (den > 0 ? (num / den) * 100 : 0).toFixed(1);

        // 1. Update DRI-1 Card
        const p1 = safeDiv(d1a, d1p);
        document.getElementById('sum-d1p').innerText = Math.round(d1p).toLocaleString();
        document.getElementById('sum-d1a').innerText = Math.round(d1a).toLocaleString();
        document.getElementById('pct-dri1').innerText = p1 + "%";
        document.getElementById('fill-dri1').style.width = Math.min(p1, 100) + "%";

        // 2. Update DRI-2 Card
        const p2 = safeDiv(d2a, d2p);
        document.getElementById('sum-d2p').innerText = Math.round(d2p).toLocaleString();
        document.getElementById('sum-d2a').innerText = Math.round(d2a).toLocaleString();
        document.getElementById('pct-dri2').innerText = p2 + "%";
        document.getElementById('fill-dri2').style.width = Math.min(p2, 100) + "%";

        // 3. Update DRI Combined Card
        const pC = safeDiv(ca, cp);
        document.getElementById('sum-cp').innerText = Math.round(cp).toLocaleString();
        document.getElementById('sum-ca').innerText = Math.round(ca).toLocaleString();
        document.getElementById('pct-dricomb').innerText = pC + "%";
        document.getElementById('fill-dricomb').style.width = Math.min(pC, 100) + "%";

        // 4. Update SMS Planning Card (DRI Requirements)
        let eaf2Val = 0, nofVal = 0, eaf3Val = 0;
        rows.forEach(row => {
            const label = row.cells[13]?.innerText.trim();
            const val = parseFloat(row.querySelector('.req-dri')?.value || 0);
            if (label === "EAF-II") eaf2Val = val;
            if (label === "NOF") nofVal = val;
            if (label === "EAF-III") eaf3Val = val;
        });

        document.getElementById('sms-eaf2').innerText = Math.round(eaf2Val).toLocaleString();
        document.getElementById('sms-nof').innerText = Math.round(nofVal).toLocaleString();
        document.getElementById('sms-eaf3').innerText = Math.round(eaf3Val).toLocaleString();
        document.getElementById('sms-total-val').innerText = Math.round(eaf2Val + nofVal + eaf3Val).toLocaleString();
        
        // ==========================================
        // END OF NEW SECTION
        // ==========================================
    });
}


function clearSlot(btn) {
    const td = btn.parentElement; 
    const tr = td.parentElement;
    td.innerHTML = ""; 
    td.classList.add('empty-cell', 'comb-target-cell');
    tr.cells[11].innerHTML = ""; 
    tr.cells[11].classList.add('empty-cell');
    tr.cells[12].innerHTML = ""; 
    tr.cells[12].classList.add('empty-cell');
    calculateAll();
}

function getStatusHtml() {
    return `<div class="status-cell-wrapper"><select class="status-select status-active" onchange="handleStatusChange(this)"><option value="Active">Active</option><option value="Shutdown">Shutdown</option></select><div class="avail-display">Avail: 24 hr</div></div>`;
}

function handleStatusChange(el) {
    const status = el.value; const display = el.parentElement.querySelector('.avail-display');
    el.className = `status-select ${status === 'Shutdown' ? 'status-shutdown' : 'status-active'}`;
    
    // Disable prompt in view mode
    const activeSwitch = document.querySelector('.switch-btn.active');
    if (activeSwitch && activeSwitch.innerText.toLowerCase() === 'view') return;

    let hrs = parseFloat(prompt(`Hours for ${status}:`, status === 'Shutdown' ? "6" : "0")) || 0;
    hrs = Math.min(Math.max(hrs, 0), 24);
    display.innerHTML = status === 'Shutdown' ? `Shutdown (${hrs}h) | Avail: ${24-hrs}h` : `Avail: 24 hr`;
}

function attachCalcListeners() {
    // This ensures any time an input changes, the cards update immediately
    document.querySelectorAll('#driTableBody input').forEach(input => {
        input.addEventListener('input', () => {
            calculateRowTotals(); // If you have a function that sums the row
            updateDashboardCards(); // Then sum the columns for the cards
        });
    });
}

function handleInputChange(e) {
    // 1. Run validation if it's a Plan input
    if (e.target.classList.contains('dri1-p') || e.target.classList.contains('dri2-p')) {
        validatePlanInput(e.target);
    }
    // 2. Run calculations
    calculateAll();
}

function validatePlanInput(input) {
    const value = parseFloat(input.value) || 0;
    
    // Determine capacity based on class name
    const capacity = input.classList.contains('dri1-p') ? 350 : 500;
    
    // Calculation: Range is +/- 10%
    const min = Math.round(capacity * 0.9);
    const max = Math.round(capacity * 1.1);
    
    const existingMsg = input.parentElement.querySelector('.validation-msg');
    if (existingMsg) existingMsg.remove();
    input.classList.remove('invalid-input');

    // Validation logic: Highlight if user deviates from the 90%-110% range
    if (value !== 0 && (value < min || value > max)) {
        input.classList.add('invalid-input');
        const msg = document.createElement('span');
        msg.className = 'validation-msg';
        msg.innerText = `Range: ${min}-${max}`;
        input.parentElement.appendChild(msg);
    }
}

function handleFurnaceToggle(btn, id) {
    const availEl = document.getElementById(`${id}-avail`);
    if (btn.classList.contains('active')) {
        let hrs = prompt("Enter Shutdown duration (0-24):", "8");
        if (hrs !== null) {
            let n = parseFloat(hrs) || 0;
            btn.classList.replace('active', 'shutdown');
            btn.innerText = `SHUTDOWN ${n}H`;
            availEl.innerText = `Avail: ${24 - n}h`;
        }
    } else {
        btn.classList.replace('shutdown', 'active');
        btn.innerText = "ACTIVE";
        availEl.innerText = "Avail: 24h";
    }
}


function checkViewMode() {
    // Finds the active button in the View/Edit switch from base.html
    const activeBtn = document.querySelector('.switch-btn.active');
    const mode = activeBtn ? activeBtn.innerText.toLowerCase() : 'view';
    
    const container = document.getElementById('dynamic-tables-container');
    if (mode === 'view') {
        container.querySelectorAll('input, select').forEach(el => el.disabled = true);
    } else {
        container.querySelectorAll('input, select').forEach(el => el.disabled = false);
    }
}

// Also add a global toggle for the buttons in base.html
window.toggleMode = function(mode) {
    document.querySelectorAll('.switch-btn').forEach(btn => {
        btn.classList.remove('active');
        if(btn.innerText.toLowerCase() === mode) btn.classList.add('active');
    });
    checkViewMode();
};