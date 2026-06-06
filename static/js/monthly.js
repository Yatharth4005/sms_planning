// Global tracking variable for dynamic Parsada column calculations
window.CURRENT_PARSADA_FACTOR = 5.0;

document.addEventListener("DOMContentLoaded", () => {
    const mSelect = document.getElementById('monthSelect');
    const ySelect = document.getElementById('finYearSelect');

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonthIndex = now.getMonth(); 

    const activeStartYear = (currentMonthIndex >= 3) ? currentYear : currentYear - 1;

    const years = [activeStartYear - 1, activeStartYear, activeStartYear + 1];
    ySelect.innerHTML = '';
    years.forEach(y => {
        let opt = document.createElement('option');
        opt.value = y;
        opt.textContent = `${y} - ${y + 1}`;
        if (y === activeStartYear) opt.selected = true;
        ySelect.appendChild(opt);
    });

    const downloadBtn = document.getElementById('downloadExcelBtn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', exportToExcel);
    }

    const financialMonths = [
        { name: "April", value: 3 }, { name: "May", value: 4 }, { name: "June", value: 5 },
        { name: "July", value: 6 }, { name: "August", value: 7 }, { name: "September", value: 8 },
        { name: "October", value: 9 }, { name: "November", value: 10 }, { name: "December", value: 11 },
        { name: "January", value: 0 }, { name: "February", value: 1 }, { name: "March", value: 2 }
    ];

    mSelect.innerHTML = '';
    financialMonths.forEach(m => {
        let opt = document.createElement('option');
        opt.value = m.value;
        opt.textContent = m.name;
        if (m.value === currentMonthIndex) opt.selected = true;
        mSelect.appendChild(opt);
    });

    mSelect.addEventListener('change', () => { renderTable(); updateMasterSettings(); });
    ySelect.addEventListener('change', () => { renderTable(); updateMasterSettings(); });

    renderTable();
    updateMasterSettings();
});

async function renderTable() {
    const mSelect = document.getElementById('monthSelect');
    const ySelect = document.getElementById('finYearSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    
    const startYear = parseInt(ySelect.value);
    const monthIndex = parseInt(mSelect.value);
    const actualYear = (monthIndex <= 2) ? startYear + 1 : startYear;

    const tbody = document.getElementById('planningBody');
    tbody.innerHTML = '<tr><td colspan="44" class="text-center"><div class="spinner-border spinner-border-sm text-primary"></div> Loading...</td></tr>';

    try {
        try {
            const stateRes = await fetch(`/get_previous_month_state?month=${monthName}&year=${actualYear}`);
            if (stateRes.ok) {
                INITIAL_MONTH_STATE = await stateRes.json();
            } else {
                INITIAL_MONTH_STATE = { nof: { cum: 0, ebtCount: 0 }, e2: { cum: 0 }, e3: { cum: 0 } };
            }
        } catch (e) {
            console.error("Error fetching previous state:", e);
        }

        const pFactor = window.CURRENT_PARSADA_FACTOR || 5.0;
        const response = await fetch(`/get_calculated_monthly_plan?month=${monthName}&year=${actualYear}&parsada_factor=${pFactor}`);
        if (!response.ok) throw new Error("Settings not found for this month.");

        const data = await response.json();
        tbody.innerHTML = '';

        data.forEach(row => {
            const tr = document.createElement('tr');

            const getDropdown = (current, cls) => {
                const isManual = current && current.endsWith('|M');
                const val = isManual ? current.split('|')[0] : current;
                const isEaf = cls.includes('e2') || cls.includes('e3');
                return `
                <select class="form-select form-select-sm ${cls}" onchange="handleConditionChange(this)" ${isManual ? 'data-manual="true"' : ''} disabled>
                    <option value="Normal" ${val === 'Normal' ? 'selected' : ''}>Normal</option>
                    ${!isEaf ? `<option value="EBT Change" ${val === 'EBT Change' ? 'selected' : ''}>EBT Change</option>` : ''}
                    <option value="Shell Change" ${val === 'Shell Change' ? 'selected' : ''}>Shell Change</option>
                </select>`;
            };

           tr.innerHTML = `
                <td class="sticky-col-cell">${row.date}</td>
                <td>${getDropdown(row.conditions.nof, 'sd-nof')}</td>
                <td><input type="number" class="form-control form-control-sm edit-input h-nof bg-transparent border-0 text-center" style="min-width: 65px;" data-base="${row.no_of_heats.nof}" value="${row.no_of_heats.nof}" oninput="manualRecalculate(this)"></td>
                
                <td>${getDropdown(row.conditions.eaf2, 'sd-e2')}</td>
                <td><input type="number" class="form-control form-control-sm edit-input h-e2 bg-transparent border-0 text-center" style="min-width: 65px;" data-base="${row.no_of_heats.eaf2}" value="${row.no_of_heats.eaf2}" oninput="manualRecalculate(this)"></td>
                
                <td>${getDropdown(row.conditions.eaf3, 'sd-e3')}</td>
                <td><input type="number" class="form-control form-control-sm edit-input h-e3 bg-transparent border-0 text-center" style="min-width: 65px;" data-base="${row.no_of_heats.eaf3}" value="${row.no_of_heats.eaf3}" oninput="manualRecalculate(this)"></td>  
                
                <td class="h-tot fw-bold">${row.no_of_heats.total}</td>

                <td class="s-nof">${row.steel_production.nof}</td>
                <td class="s-e2">${row.steel_production.eaf2}</td>
                <td class="s-e3">${row.steel_production.eaf3}</td>
                <td class="s-tot fw-bold text-primary">${row.steel_production.total}</td>
                
                <td><input type="number" class="form-control form-control-sm edit-input hp-nof bg-transparent border-0 text-center" style="min-width: 75px;" value="${row.hm_pct.nof}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input hp-e2 bg-transparent border-0 text-center" style="min-width: 75px;" value="${row.hm_pct.eaf2}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input hp-e3 bg-transparent border-0 text-center" style="min-width: 75px;" value="${row.hm_pct.eaf3}" disabled oninput="manualRecalculate(this)"></td>

                <td class="m-nof">${row.hm_requirement.nof}</td>
                <td class="m-e2">${row.hm_requirement.eaf2}</td>
                <td class="m-e3">${row.hm_requirement.eaf3}</td>
                <td class="m-tot fw-bold">${row.hm_requirement.total}</td>

                <td class="d-nof">${row.dri_requirement.nof}</td>
                <td class="d-e2">${row.dri_requirement.eaf2}</td>
                <td class="d-e3">${row.dri_requirement.eaf3}</td>
                <td class="d-tot fw-bold">${row.dri_requirement.total}</td>

                <td class="c-nof">${row.total_charge.nof}</td>
                <td class="c-e2">${row.total_charge.eaf2}</td>
                <td class="c-e3">${row.total_charge.eaf3}</td>
                <td class="grand-total-cell fw-bold text-success">${row.total_charge.total}</td>

                <td><input type="number" class="form-control form-control-sm edit-input gpi-nof bg-transparent border-0 text-center" value="${row.gpi?.nof || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input gpi-e2 bg-transparent border-0 text-center" value="${row.gpi?.eaf2 || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input gpi-e3 bg-transparent border-0 text-center" value="${row.gpi?.eaf3 || 0}" disabled oninput="manualRecalculate(this)"></td>
                
                <td><input type="number" class="form-control form-control-sm edit-input b-e2 bg-transparent border-0 text-center" value="${row.buckets?.eaf2 || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input b-e3 bg-transparent border-0 text-center" value="${row.buckets?.eaf3 || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td class="sc-e2">${row.scrap?.eaf2 || 0}</td><td class="sc-e3">${row.scrap?.eaf3 || 0}</td>
                <td class="p-e2">${row.parsada?.eaf2 || 0}</td><td class="p-e3">${row.parsada?.eaf3 || 0}</td>
                <td class="df-e2">${row.dri_fines?.eaf2 || 0}</td><td class="df-e3">${row.dri_fines?.eaf3 || 0}</td>
                <td class="bc-e2">${row.bucket_charge?.eaf2 || 0}</td><td class="bc-e3">${row.bucket_charge?.eaf3 || 0}</td>
                
                <td><input type="number" step="0.01" class="form-control form-control-sm edit-input y-nof bg-transparent border-0 text-center" style="min-width: 65px;" value="${row.yield_pct?.nof || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" step="0.01" class="form-control form-control-sm edit-input y-e2 bg-transparent border-0 text-center" style="min-width: 65px;" value="${row.yield_pct?.eaf2 || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" step="0.01" class="form-control form-control-sm edit-input y-e3 bg-transparent border-0 text-center" style="min-width: 65px;" value="${row.yield_pct?.eaf3 || 0}" disabled oninput="manualRecalculate(this)"></td>

                <td><button class="btn btn-outline-primary btn-sm" onclick="toggleEdit(this)"><i class="fa-solid fa-pen"></i></button></td>
            `;

            tbody.appendChild(tr);

            // --- NEW DRAG & DROP ZONE INITIALIZATION ---
        const conditionCells = tr.querySelectorAll('td:nth-child(2), td:nth-child(4), td:nth-child(6)');
        conditionCells.forEach(cell => {
            cell.addEventListener('dragover', (e) => {
                e.preventDefault(); 
                cell.style.backgroundColor = 'rgba(13, 110, 253, 0.1)';
            });

            cell.addEventListener('dragleave', () => {
                cell.style.backgroundColor = '';
            });

            cell.addEventListener('drop', async (e) => {
                e.preventDefault();
                cell.style.backgroundColor = '';

                try {
                    const dragData = JSON.parse(e.dataTransfer.getData('text/plain'));
                    const targetSelect = cell.querySelector('select');
                    
                    if (!targetSelect.classList.contains(dragData.furnaceClass)) {
                        alert("Invalid Move: You cannot drag maintenance events across different furnaces.");
                        return;
                    }

                    const targetRow = cell.closest('tr');
                    const targetDateStr = targetRow.cells[0].textContent.trim();

                    if (dragData.sourceDate === targetDateStr) return;

                    const allRows = Array.from(document.querySelectorAll('#planningBody tr'));
                    const sourceRow = allRows.find(r => r.cells[0].textContent.trim() === dragData.sourceDate);
                    
                    // Clear out memory properties from ALL downstream rows so they calculate fresh
                    allRows.forEach(r => {
                        const inputNof = r.querySelector('.h-nof');
                        const inputE2 = r.querySelector('.h-e2');
                        const inputE3 = r.querySelector('.h-e3');
                        if (inputNof) delete inputNof.dataset.plannedHeats;
                        if (inputE2) delete inputE2.dataset.plannedHeats;
                        if (inputE3) delete inputE3.dataset.plannedHeats;
                    });

                    if (sourceRow) {
                        const sourceSelect = sourceRow.querySelector(`.${dragData.furnaceClass}`);
                        const sourceInput = sourceRow.querySelector(`.h-${dragData.furnaceClass.split('-')[1]}`);
                        
                        sourceSelect.value = "Normal";
                        sourceSelect.dataset.manual = "true"; 
                        
                        if (sourceInput) {
                            sourceInput.value = ''; 
                            delete sourceInput.dataset.base;
                            delete sourceInput.dataset.lastValue;
                        }
                    }

                    const targetInput = targetRow.querySelector(`.h-${dragData.furnaceClass.split('-')[1]}`);
                    targetSelect.value = dragData.maintenanceType;
                    targetSelect.dataset.manual = "true"; 
                    if (targetInput) {
                        targetInput.value = '';
                        delete targetInput.dataset.base;
                        delete targetInput.dataset.lastValue;
                    }

                    applyMaintenanceLogic();
                    
                    await fetchRowUpdate(sourceRow, null, null, null, true);
                    await fetchRowUpdate(targetRow, null, null, null, true);
                    
                } catch (err) {
                    console.error("Drag drop tracking failure:", err);
                }
            });
                
        });
    }); // End of data.forEach loop
        

        applyMaintenanceLogic();
        updateGrandTotals();

        // Highlight Current Date Row
        const today = new Date();
        const todayStr = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
        const targetRow = Array.from(tbody.querySelectorAll('tr')).find(r => r.cells[0].textContent.trim() === todayStr);
        
        if (targetRow) {
            Array.from(targetRow.cells).forEach(cell => {
                cell.style.backgroundColor = '#fffbeb';
                cell.style.borderTop = '2px solid #d97706';
                cell.style.borderBottom = '2px solid #d97706';
            });
            setTimeout(() => targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400);
        }

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="44" class="text-danger fw-bold">Error: ${err.message} <br> <small>Please ensure Master Settings are saved for ${monthName} ${actualYear}</small></td></tr>`;
    }
}

function toggleEdit(btn) {
    const row = btn.closest('tr');
    const selects = row.querySelectorAll('select');
    const inputs = row.querySelectorAll('.edit-input');
    const isEditing = btn.classList.contains('editing');

    if (!isEditing) {
        selects.forEach(s => s.disabled = false);
        inputs.forEach(i => {
            i.disabled = false;
            i.classList.remove('bg-transparent', 'border-0');
            i.classList.add('bg-white', 'border', 'border-primary', 'shadow-sm');
        });
        btn.classList.add('editing', 'btn-success');
        btn.innerHTML = '<i class="fa-solid fa-check"></i>';
    } else {
        selects.forEach(s => s.disabled = true);
        inputs.forEach(i => {
            i.disabled = true;
            i.classList.add('bg-transparent', 'border-0');
            i.classList.remove('bg-white', 'border', 'border-primary', 'shadow-sm');
        });
        btn.classList.remove('editing', 'btn-success');
        btn.innerHTML = '<i class="fa-solid fa-pen"></i>';
    }
}

function updateGrandTotals() {
    const rows = document.querySelectorAll('#planningBody tr');
    const targets = [
        'h-nof', 'h-e2', 'h-e3', 'h-tot',
        's-nof', 's-e2', 's-e3', 's-tot',
        'm-nof', 'm-e2', 'm-e3', 'm-tot',
        'd-nof', 'd-e2', 'd-e3', 'd-tot',
        'c-nof', 'c-e2', 'c-e3', 'grand-total-cell',
        'gpi-nof', 'gpi-e2', 'gpi-e3',
        'b-e2', 'b-e3', 'sc-e2', 'sc-e3',
        'p-e2', 'p-e3', 'df-e2', 'df-e3', 'bc-e2', 'bc-e3'
    ];

    let totals = {};
    targets.forEach(t => totals[t] = 0);

    rows.forEach(row => {
        targets.forEach(t => {
            const el = row.querySelector(`.${t}`);
            if (el) {
                let val = (el.tagName === 'INPUT') ? (parseFloat(el.value) || 0) : (parseFloat(el.textContent.replace(/,/g, '')) || 0);
                totals[t] += val;
            }
        });
    });

    const fmt = (val, dec = 0) => val.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const setT = (id, val, dec = 0) => { const el = document.getElementById(id); if (el) el.textContent = fmt(val, dec); };

    setT('card-heats-total', totals['h-tot']);
    setT('val-h-nof', totals['h-nof']);
    setT('val-h-e2', totals['h-e2']);
    setT('val-h-e3', totals['h-e3']);

    setT('card-steel-total', totals['s-tot'], 0);
    setT('val-s-nof', totals['s-nof'], 0);
    setT('val-s-e2', totals['s-e2'], 0);
    setT('val-s-e3', totals['s-e3'], 0);

    setT('card-hm-total', totals['m-tot'], 0);
    setT('val-m-nof', totals['m-nof'], 0);
    setT('val-m-e2', totals['m-e2'], 0);
    setT('val-m-e3', totals['m-e3'], 0);

    setT('card-dri-total', totals['d-tot'], 0);
    setT('val-d-nof', totals['d-nof'], 0);
    setT('val-d-e2', totals['d-e2'], 0);
    setT('val-d-e3', totals['d-e3'], 0);

    setT('card-charge-total', totals['grand-total-cell'], 0);
    setT('val-c-nof', totals['c-nof'], 0);
    setT('val-c-e2', totals['c-e2'], 0);
    setT('val-c-e3', totals['c-e3'], 0);

    setT('total-h-nof', totals['h-nof'], 0); setT('total-h-e2', totals['h-e2'], 0); setT('total-h-e3', totals['h-e3'], 0); setT('total-h-tot', totals['h-tot'], 0);
    setT('total-s-nof', totals['s-nof'], 0); setT('total-s-e2', totals['s-e2'], 0); setT('total-s-e3', totals['s-e3'], 0); setT('total-s-tot', totals['s-tot'], 0);
    setT('total-m-nof', totals['m-nof'], 0); setT('total-m-e2', totals['m-e2'], 0); setT('total-m-e3', totals['m-e3'], 0); setT('total-m-tot', totals['m-tot'], 0);
    setT('total-d-nof', totals['d-nof'], 0); setT('total-d-e2', totals['d-e2'], 0); setT('total-d-e3', totals['d-e3'], 0); setT('total-d-tot', totals['d-tot'], 0);
    setT('total-c-nof', totals['c-nof'], 0); setT('total-c-e2', totals['c-e2'], 0); setT('total-c-e3', totals['c-e3'], 0); setT('total-c-gt', totals['grand-total-cell'], 0);
    
    setT('total-gpi-nof', totals['gpi-nof'], 0); setT('total-gpi-e2', totals['gpi-e2'], 0); setT('total-gpi-e3', totals['gpi-e3'], 0);
    setT('total-b-e2', totals['b-e2'], 0); setT('total-b-e3', totals['b-e3'], 0);
    setT('total-sc-e2', totals['sc-e2'], 0); setT('total-sc-e3', totals['sc-e3'], 0);
    setT('total-p-e2', totals['p-e2'], 0); setT('total-p-e3', totals['p-e3'], 0);
    setT('total-df-e2', totals['df-e2'], 0); setT('total-df-e3', totals['df-e3'], 0);
    setT('total-bc-e2', totals['bc-e2'], 0); setT('total-bc-e3', totals['bc-e3'], 0);
}

document.getElementById('saveAllBtn').addEventListener('click', saveAllData);

let MAINTENANCE_CONFIG = { NOF: { EBT: 300, SHELL: 1200, EBT_STEPS: 3 }, EAF: { SHELL: 420 } };
let MAINTENANCE_HEATS = { NOF: { EBT: 24, SHELL: 22 }, EAF2: { SHELL: 22 }, EAF3: { SHELL: 22 } };
let INITIAL_MONTH_STATE = { nof: { cum: 0, ebtCount: 0 }, e2: { cum: 0 }, e3: { cum: 0 } };
let NORMAL_HEATS = { NOF: 0, EAF2: 0, EAF3: 0 };

async function updateMasterSettings() {
    const mSelect = document.getElementById('monthSelect');
    const ySelect = document.getElementById('finYearSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    const startYear = parseInt(ySelect.value);
    const monthIndex = parseInt(mSelect.value);
    const actualYear = (monthIndex <= 2) ? startYear + 1 : startYear;
    const targetMonth = `${monthName} ${actualYear}`;

    try {
        const response = await fetch('/get_steel_settings');
        const allSettings = await response.json();
        const setting = allSettings.find(s => s.month === targetMonth);

        if (setting) {
            document.getElementById('val-hsize-nof').textContent = setting.size[0] || 0;
            document.getElementById('val-hsize-e2').textContent  = setting.size[1] || 0;
            document.getElementById('val-hsize-e3').textContent  = setting.size[2] || 0;

            document.getElementById('val-hmheat-nof').textContent = setting.hm[0] || 0;
            document.getElementById('val-hmheat-e2').textContent  = setting.hm[1] || 0;
            document.getElementById('val-hmheat-e3').textContent  = setting.hm[2] || 0;

            document.getElementById('val-yield-nof').textContent = (setting.yield[0] || 0) + "%";
            document.getElementById('val-yield-e2').textContent  = (setting.yield[1] || 0) + "%";
            document.getElementById('val-yield-e3').textContent  = (setting.yield[2] || 0) + "%";

            MAINTENANCE_HEATS.NOF.EBT = setting.ebt[0] || 24;
            MAINTENANCE_HEATS.NOF.SHELL = setting.shell[0] || 22;
            MAINTENANCE_HEATS.EAF2.SHELL = setting.shell[1] || 22;
            MAINTENANCE_HEATS.EAF3.SHELL = setting.shell[2] || 22;

            NORMAL_HEATS.NOF = setting.planning[0] || 0;
            NORMAL_HEATS.EAF2 = setting.planning[1] || 0;
            NORMAL_HEATS.EAF3 = setting.planning[2] || 0;
            
            await renderTable();
            applyMaintenanceLogic();
        }
    } catch (err) { console.error("Fetch Error:", err); }
}

function applyMaintenanceLogic() {
    const rows = Array.from(document.querySelectorAll('#planningBody tr'));
    const mSelect = document.getElementById('monthSelect');
    const ySelect = document.getElementById('finYearSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    const startYear = ySelect.value;

    const liveDateNow = new Date(); 
    liveDateNow.setHours(0, 0, 0, 0);

    // Stop automated scheduling if viewing April 2026
    if (monthName === "April" && String(startYear) === "2026") {
        rows.forEach(row => {
            const selNof = row.querySelector('.sd-nof');
            const selE2 = row.querySelector('.sd-e2');
            const selE3 = row.querySelector('.sd-e3');
            const hNofCell = row.querySelector('.h-nof');
            const hE2Cell = row.querySelector('.h-e2');
            const hE3Cell = row.querySelector('.h-e3');

            // Force visual options to Normal unless manually locked via user edit panel (|M)
            if (selNof && !selNof.dataset.manual) selNof.value = "Normal";
            if (selE2 && !selE2.dataset.manual) selE2.value = "Normal";
            if (selE3 && !selE3.dataset.manual) selE3.value = "Normal";

            // Retain values without allowing automatic overrides
            if (hNofCell) hNofCell.value = hNofCell.value || NORMAL_HEATS.NOF || parseFloat(hNofCell.dataset.base) || 0;
            if (hE2Cell) hE2Cell.value = hE2Cell.value || NORMAL_HEATS.EAF2 || parseFloat(hE2Cell.dataset.base) || 0;
            if (hE3Cell) hE3Cell.value = hE3Cell.value || NORMAL_HEATS.EAF3 || parseFloat(hE3Cell.dataset.base) || 0;

            updateBadge(selNof); updateBadge(selE2); updateBadge(selE3);
        });
        
        updateGrandTotals();
        return; // Terminate execution here so downstream campaign loops don't touch April rows
    }

    // Standard tracking workflow logic executes seamlessly for May 2026 and onwards
    let state = JSON.parse(JSON.stringify(INITIAL_MONTH_STATE));

    if (!state.nof) state.nof = { cum: 0, ebtCount: 0 };
    if (typeof state.nof.cum === 'undefined') state.nof.cum = 0;
    if (typeof state.nof.ebtCount === 'undefined') state.nof.ebtCount = 0;
    if (!state.e2) state.e2 = { cum: 0 };
    if (typeof state.e2.cum === 'undefined') state.e2.cum = 0;
    if (!state.e3) state.e3 = { cum: 0 };
    if (typeof state.e3.cum === 'undefined') state.e3.cum = 0;

    let panelData = {
        nof: { ebtCount: 0, shellCount: 0, logs: [], lastChange: '—', nextChange: '—', lastDiff: -Infinity, nextDiff: Infinity },
        e2: { shellCount: 0, logs: [], lastChange: '—', nextChange: '—', lastDiff: -Infinity, nextDiff: Infinity },
        e3: { shellCount: 0, logs: [], lastChange: '—', nextChange: '—', lastDiff: -Infinity, nextDiff: Infinity }
    };

    const parseRowTimeline = (dateString, type, unitTracker) => {
        const parts = dateString.split('-');
        if (parts.length !== 3) return;
        const rowDate = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
        rowDate.setHours(0, 0, 0, 0);

        unitTracker.logs.push({ date: dateString, type: type });
        const timeDiff = rowDate.getTime() - liveDateNow.getTime();

        if (timeDiff <= 0) { 
            if (timeDiff > unitTracker.lastDiff) {
                unitTracker.lastDiff = timeDiff;
                unitTracker.lastChange = `${dateString} (${type})`;
            }
        } else { 
            if (timeDiff < unitTracker.nextDiff) {
                unitTracker.nextDiff = timeDiff;
                unitTracker.nextChange = `${dateString} (${type})`;
            }
        }
    };

    rows.forEach((row) => {
        const dateStr = row.cells[0].textContent.trim();
        const selNof = row.querySelector('.sd-nof');
        const selE2 = row.querySelector('.sd-e2');
        const selE3 = row.querySelector('.sd-e3');

        const hNofCell = row.querySelector('.h-nof');
        const hE2Cell = row.querySelector('.h-e2');
        const hE3Cell = row.querySelector('.h-e3');

        const baseNof = parseFloat(hNofCell.dataset.base) || 0;
        const baseE2 = parseFloat(hE2Cell.dataset.base) || 0;
        const baseE3 = parseFloat(hE3Cell.dataset.base) || 0;

        let plannedNof = parseFloat(hNofCell.dataset.plannedHeats);
        if (isNaN(plannedNof)) {
            plannedNof = (selNof.value.split('|')[0] === "Normal") ? (parseFloat(hNofCell.value) || NORMAL_HEATS.NOF || baseNof) : (NORMAL_HEATS.NOF || baseNof);
            hNofCell.dataset.plannedHeats = plannedNof;
        }

        let plannedE2 = parseFloat(hE2Cell.dataset.plannedHeats);
        if (isNaN(plannedE2)) {
            plannedE2 = (selE2.value.split('|')[0] === "Normal") ? (parseFloat(hE2Cell.value) || NORMAL_HEATS.EAF2 || baseE2) : (NORMAL_HEATS.EAF2 || baseE2);
            hE2Cell.dataset.plannedHeats = plannedE2;
        }

        let plannedE3 = parseFloat(hE3Cell.dataset.plannedHeats);
        if (isNaN(plannedE3)) {
            plannedE3 = (selE3.value.split('|')[0] === "Normal") ? (parseFloat(hE3Cell.value) || NORMAL_HEATS.EAF3 || baseE3) : (NORMAL_HEATS.EAF3 || baseE3);
            hE3Cell.dataset.plannedHeats = plannedE3;
        }

        // ==================== MANUAL CAMPAIGN TRACKING ONLY ====================
        
        // Process NOF: Keep existing input value if present, otherwise fallback to master target
        if (selNof.value === "Shell Change") {
            hNofCell.value = hNofCell.value !== '' ? hNofCell.value : MAINTENANCE_HEATS.NOF.SHELL;
            panelData.nof.shellCount++;
            parseRowTimeline(dateStr, 'Shell', panelData.nof);
        } else if (selNof.value === "EBT Change") {
            hNofCell.value = hNofCell.value !== '' ? hNofCell.value : MAINTENANCE_HEATS.NOF.EBT;
            panelData.nof.ebtCount++;
            parseRowTimeline(dateStr, 'EBT', panelData.nof);
        } else {
            hNofCell.value = hNofCell.value !== '' ? hNofCell.value : (NORMAL_HEATS.NOF || parseFloat(hNofCell.dataset.base) || baseNof);
        }

        // Process EAF 2: Keep existing input value if present, otherwise fallback to master target
        if (selE2.value === "Shell Change") {
            hE2Cell.value = hE2Cell.value !== '' ? hE2Cell.value : MAINTENANCE_HEATS.EAF2.SHELL;
            panelData.e2.shellCount++;
            parseRowTimeline(dateStr, 'Shell', panelData.e2);
        } else {
            hE2Cell.value = hE2Cell.value !== '' ? hE2Cell.value : (NORMAL_HEATS.EAF2 || parseFloat(hE2Cell.dataset.base) || baseE2);
        }

        // Process EAF 3: Keep existing input value if present, otherwise fallback to master target
        if (selE3.value === "Shell Change") {
            hE3Cell.value = hE3Cell.value !== '' ? hE3Cell.value : MAINTENANCE_HEATS.EAF3.SHELL;
            panelData.e3.shellCount++;
            parseRowTimeline(dateStr, 'Shell', panelData.e3);
        } else {
            hE3Cell.value = hE3Cell.value !== '' ? hE3Cell.value : (NORMAL_HEATS.EAF3 || parseFloat(hE3Cell.dataset.base) || baseE3);
        }

        updateBadge(selNof); updateBadge(selE2); updateBadge(selE3);

        const oldNof = hNofCell.dataset.lastValue || hNofCell.value;
        const oldE2 = hE2Cell.dataset.lastValue || hE2Cell.value;
        const oldE3 = hE3Cell.dataset.lastValue || hE3Cell.value;

        if (hNofCell.value !== oldNof || hE2Cell.value !== oldE2 || hE3Cell.value !== oldE3) {
            row.dataset.autoChanged = "true";
        }

        hNofCell.dataset.lastValue = hNofCell.value;
        hE2Cell.dataset.lastValue = hE2Cell.value;
        hE3Cell.dataset.lastValue = hE3Cell.value;
        
        selNof.dataset.lastCond = selNof.value;
        selE2.dataset.lastCond = selE2.value;
        selE3.dataset.lastCond = selE3.value;
    });

    const trySetText = (id, text) => { const el = document.getElementById(id); if(el) el.textContent = text; };
    trySetText('panel-count-nof-ebt', panelData.nof.ebtCount);
    trySetText('panel-count-nof-shl', panelData.nof.shellCount);
    trySetText('panel-count-e2-shl', panelData.e2.shellCount);
    trySetText('panel-count-e3-shl', panelData.e3.shellCount);
    trySetText('panel-last-nof', panelData.nof.lastChange);
    trySetText('panel-last-e2', panelData.e2.lastChange);
    trySetText('panel-last-e3', panelData.e3.lastChange);
    trySetText('panel-next-nof', panelData.nof.nextChange);
    trySetText('panel-next-e2', panelData.e2.nextChange);
    trySetText('panel-next-e3', panelData.e3.nextChange);

    const populateSequenceLog = (listId, logsArr) => {
        const container = document.getElementById(listId);
        if (!container) return;
        container.innerHTML = '';
        if (logsArr.length === 0) {
            container.innerHTML = `<div class="text-muted small ps-2 py-1" style="font-style: italic;">No shifts planned</div>`;
            return;
        }
        logsArr.forEach(item => {
            const rowDiv = document.createElement('div');
            rowDiv.className = 'log-item-row';
            const badgeClass = item.type === 'EBT' ? 'log-badge-ebt' : 'log-badge-shell';
            rowDiv.innerHTML = `<span class="log-item-date"><i class="fa-regular fa-calendar-check text-muted me-1"></i> ${item.date}</span><span class="${badgeClass}">${item.type} Change</span>`;
            container.appendChild(rowDiv);
        });
    };

    populateSequenceLog('log-list-nof', panelData.nof.logs);
    populateSequenceLog('log-list-e2', panelData.e2.logs);
    populateSequenceLog('log-list-e3', panelData.e3.logs);

    const rowsToUpdate = rows.filter(r => r.dataset.autoChanged === "true");
    if (rowsToUpdate.length > 0) {
        (async () => {
            for (let r of rowsToUpdate) {
                delete r.dataset.autoChanged;
                await fetchRowUpdate(r, null, null, null, true);
            }
        })();
    }

    updateGrandTotals();
}

async function handleConditionChange(selectElement, gN = null, g2 = null, g3 = null) {
    // Flag this row as a deliberate manual anchor point
    selectElement.dataset.manual = "true";
    
    applyMaintenanceLogic();
    const row = selectElement.closest('tr');
    await fetchRowUpdate(row, gN, g2, g3);
}

// --- UPDATE YOUR manualRecalculate FUNCTION TO ALLOW GRACEFUL TYPING ---
let calcTimeout;
function manualRecalculate(input) {
    const row = input.closest('tr');
    
    // FIX: Allow user to clear input or type a decimal point without triggering an aggressive recalculation loop
    if (input.value === '' || input.value.endsWith('.')) {
        return; 
    }

    if (input.classList.contains('hp-nof') || input.classList.contains('hp-e2') || input.classList.contains('hp-e3') ||
        input.classList.contains('y-nof') || input.classList.contains('y-e2') || input.classList.contains('y-e3')) {
        let val = parseFloat(input.value);
        let errorBox = input.parentElement.querySelector('.val-error');
        if (val > 100) {
            input.value = 100;
            if (!errorBox) {
                errorBox = document.createElement('div');
                errorBox.className = 'val-error text-white bg-danger rounded px-1 mt-1 shadow-sm';
                errorBox.style.cssText = 'position: absolute; font-size: 0.75rem; z-index: 100; white-space: nowrap;';
                errorBox.textContent = "Max 100%";
                input.parentElement.style.position = 'relative';
                input.parentElement.appendChild(errorBox);
                setTimeout(() => { if(errorBox) errorBox.remove(); }, 3000);
            }
            return; 
        } else if (errorBox) {
            errorBox.remove();
        }
    }

    Array.from(row.cells).forEach(cell => {
        cell.style.backgroundColor = '#e8f5e9'; 
        cell.style.transition = 'background-color 0.3s ease';
    });
    
    if (input.classList.contains('h-nof') || input.classList.contains('h-e2') || input.classList.contains('h-e3')) {
        input.dataset.plannedHeats = input.value;
    }

    clearTimeout(calcTimeout);
    calcTimeout = setTimeout(() => { fetchRowUpdate(row); }, 500); // Increased to 500ms for breathing room while typing
}

async function fetchRowUpdate(row, gN = null, g2 = null, g3 = null, isAuto = false) {
    const mSelect = document.getElementById('monthSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    const startYear = parseInt(document.getElementById('finYearSelect').value);
    const monthIndex = parseInt(mSelect.value);
    const actualYear = (monthIndex <= 2) ? startYear + 1 : startYear;

    const gpiN = gN !== null ? gN : row.querySelector('.gpi-nof').value || 0;
    const gpi2 = g2 !== null ? g2 : row.querySelector('.gpi-e2').value || 0;
    const gpi3 = g3 !== null ? g3 : row.querySelector('.gpi-e3').value || 0;
    
    const hpN = row.querySelector('.hp-nof').value || '';
    const hp2 = row.querySelector('.hp-e2').value || '';
    const hp3 = row.querySelector('.hp-e3').value || '';

    const b2 = row.querySelector('.b-e2').value || '';
    const b3 = row.querySelector('.b-e3').value || '';
    
    const yN = row.querySelector('.y-nof').value || '';
    const y2 = row.querySelector('.y-e2').value || '';
    const y3 = row.querySelector('.y-e3').value || '';

    const url = `/get_calculated_monthly_plan?month=${monthName}&year=${actualYear}` +
        `&cond_nof=${row.querySelector('.sd-nof').value}` +
        `&cond_e2=${row.querySelector('.sd-e2').value}` +
        `&cond_e3=${row.querySelector('.sd-e3').value}` +
        `&h_nof=${row.querySelector('.h-nof').value}` +
        `&h_e2=${row.querySelector('.h-e2').value}` +
        `&h_e3=${row.querySelector('.h-e3').value}` +
        `&gpi_nof=${gpiN}&gpi_e2=${gpi2}&gpi_e3=${gpi3}` +
        `&hp_nof=${hpN}&hp_e2=${hp2}&hp_e3=${hp3}` + 
        `&bk_e2=${b2}&bk_e3=${b3}` +
        `&y_nof=${yN}&y_e2=${y2}&y_e3=${y3}`+
        `&parsada_factor=${window.CURRENT_PARSADA_FACTOR || 5.0}`;

    try {
        const res = await fetch(url);
        const data = await res.json();
        const dateStr = row.cells[0].textContent.trim();
        const dayData = data.find(d => d.date === dateStr);

        if (dayData) {
           const setVal = (cls, val) => {
            const el = row.querySelector(`.${cls}`);
            if (el) {
               if (el.tagName === 'INPUT') {
            // FIX: If the user is currently focused on this input box, don't let the server wipe it out!
                   if (document.activeElement === el) return; 
                   el.value = val;
        } else {
            el.textContent = val;
        }
    }
            };

            setVal('h-tot', dayData.no_of_heats.total);
            setVal('s-nof', dayData.steel_production.nof);
            setVal('s-e2', dayData.steel_production.eaf2);
            setVal('s-e3', dayData.steel_production.eaf3);
            setVal('s-tot', dayData.steel_production.total);
            setVal('m-nof', Math.round(dayData.hm_requirement.nof));
            setVal('m-e2', Math.round(dayData.hm_requirement.eaf2));
            setVal('m-e3', Math.round(dayData.hm_requirement.eaf3));
            setVal('m-tot', Math.round(dayData.hm_requirement.total));
            setVal('d-nof', Math.round(dayData.dri_requirement.nof));
            setVal('d-e2', Math.round(dayData.dri_requirement.eaf2));
            setVal('d-e3', Math.round(dayData.dri_requirement.eaf3));
            setVal('d-tot', Math.round(dayData.dri_requirement.total));
            setVal('c-nof', Math.round(dayData.total_charge.nof));
            setVal('c-e2', Math.round(dayData.total_charge.eaf2));
            setVal('c-e3', Math.round(dayData.total_charge.eaf3));
            setVal('grand-total-cell', Math.round(dayData.total_charge.total));
            setVal('p-e2', dayData.parsada.eaf2);
            setVal('p-e3', dayData.parsada.eaf3);
            setVal('df-e2', dayData.dri_fines.eaf2); // Will render 0
            setVal('df-e3', dayData.dri_fines.eaf3); // Will render 0
            setVal('sc-e2', dayData.scrap.eaf2);     // Captures calculated residual space
            setVal('sc-e3', dayData.scrap.eaf3);
            setVal('bc-e2', dayData.bucket_charge.eaf2);
            setVal('bc-e3', dayData.bucket_charge.eaf3);
            setVal('y-nof', dayData.yield_pct.nof || 0);
            setVal('y-e2', dayData.yield_pct.eaf2 || 0);
            setVal('y-e3', dayData.yield_pct.eaf3 || 0);

            // Update baseline caches securely
            row.querySelector('.h-nof').dataset.base = dayData.no_of_heats.nof;
            row.querySelector('.h-e2').dataset.base = dayData.no_of_heats.eaf2;
            row.querySelector('.h-e3').dataset.base = dayData.no_of_heats.eaf3;

            row.querySelector('.h-nof').dataset.plannedHeats = dayData.no_of_heats.nof;
            row.querySelector('.h-e2').dataset.plannedHeats = dayData.no_of_heats.eaf2;
            row.querySelector('.h-e3').dataset.plannedHeats = dayData.no_of_heats.eaf3;

            // Only clear re-entry calculations if this update was triggered manually by a user click/drop action
            if (!isAuto) {
                applyMaintenanceLogic();
            }

            updateGrandTotals(); 
        }
    } catch (err) { console.error("Recalculation error:", err); }
}

function updateBadge(selectEl) {
    let parent = selectEl.parentElement;
    const existing = parent.querySelector('.m-badge');
    if (existing) existing.remove();

    const val = selectEl.value;
    if (val !== "Normal") {
        const badge = document.createElement('span');
        badge.className = `m-badge ${val === 'EBT Change' ? 'bg-ebt' : 'bg-shell'}`;
        badge.textContent = val;
        
        // --- MAKE BADGE DRAGGABLE ---
        badge.setAttribute('draggable', 'true');
        badge.style.cursor = 'grab';
        
        // Setup Drag Metadata Transfers
        badge.addEventListener('dragstart', (e) => {
            const row = selectEl.closest('tr');
            e.dataTransfer.setData('text/plain', JSON.stringify({
                sourceDate: row.cells[0].textContent.trim(),
                maintenanceType: val,
                furnaceClass: selectEl.classList.contains('sd-nof') ? 'sd-nof' : (selectEl.classList.contains('sd-e2') ? 'sd-e2' : 'sd-e3')
            }));
            badge.style.opacity = '0.4';
        });
        
        badge.addEventListener('dragend', () => {
            badge.style.opacity = '1';
        });

        parent.appendChild(badge);
    }
}

function saveThresholds() {
    MAINTENANCE_CONFIG.NOF.EBT = parseInt(document.getElementById('thr-nof-ebt').value);
    MAINTENANCE_CONFIG.NOF.SHELL = parseInt(document.getElementById('thr-nof-cycle').value) * MAINTENANCE_CONFIG.NOF.EBT;
    MAINTENANCE_CONFIG.EAF.SHELL = parseInt(document.getElementById('thr-eaf-shell').value);
    bootstrap.Modal.getInstance(document.getElementById('calcSettingsModal'))?.hide();
    applyMaintenanceLogic();
}

async function saveAllData() {
    const rows = document.querySelectorAll('#planningBody tr');
    const mSelect = document.getElementById('monthSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    const year = document.getElementById('finYearSelect').value;

    const payload = {
        month_year: `${monthName} ${year}`,
        days: []
    };

    rows.forEach(row => {
        const getVal = (cls) => {
            const el = row.querySelector(`.${cls}`);
            if (!el) return 0;
            if (el.tagName === 'INPUT') return parseFloat(el.value) || 0;
            return parseFloat(el.textContent.replace(/,/g, '').replace(/%/g, '')) || 0;
        };
        const getCond = (cls) => {
            const el = row.querySelector(`.${cls}`);
            return el.dataset.manual === "true" ? el.value + "|M" : el.value;
        };

        payload.days.push({
            date: row.cells[0].textContent,
            conds: [getCond('sd-nof'), getCond('sd-e2'), getCond('sd-e3')],
            heats: [getVal('h-nof'), getVal('h-e2'), getVal('h-e3'), getVal('h-tot')],
            steel: [getVal('s-nof'), getVal('s-e2'), getVal('s-e3'), getVal('s-tot')],
            hm: [getVal('m-nof'), getVal('m-e2'), getVal('m-e3'), getVal('m-tot')],
            dri: [getVal('d-nof'), getVal('d-e2'), getVal('d-e3'), getVal('d-tot')],
            charge: [getVal('c-nof'), getVal('c-e2'), getVal('c-e3'), getVal('grand-total-cell')],
            gpi: [getVal('gpi-nof'), getVal('gpi-e2'), getVal('gpi-e3')],
            buckets: [getVal('b-e2'), getVal('b-e3')],
            scrap: [getVal('sc-e2'), getVal('sc-e3')],
            parsada: [getVal('p-e2'), getVal('p-e3')],
            dri_fines: [getVal('df-e2'), getVal('df-e3')],
            bucket_charge: [getVal('bc-e2'), getVal('bc-e3')],
            yield_pct: [getVal('y-nof'), getVal('y-e2'), getVal('y-e3')]
        });
    });

    try {
        const response = await fetch('/save_monthly_planning_batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        if (result.success) alert("Monthly Planning saved successfully!");
        else alert("Error saving data: " + result.message);
    } catch (err) { alert("Failed to connect to the server."); }
}

function exportToExcel() {
    const mSelect = document.getElementById('monthSelect');
    const selectedMonth = mSelect.options[mSelect.selectedIndex].text;
    const rows = document.querySelectorAll('#planningBody tr');

    const textOf = (rowEl, selector) => {
        const el = rowEl.querySelector(selector);
        return el ? el.textContent.trim().replace(/%/g, '').replace(/,/g, '') : '0';
    };
    
    const valOf = (rowEl, selector) => {
        const el = rowEl.querySelector(selector);
        return el ? el.value.trim().replace(/%/g, '').replace(/,/g, '') : '0';
    };

    const formattedRows = Array.from(rows).map(row => {
        return [
            row.cells[0].textContent.trim(),
            valOf(row, '.sd-nof'), parseFloat(valOf(row, '.h-nof')) || 0,
            valOf(row, '.sd-e2'), parseFloat(valOf(row, '.h-e2')) || 0,
            valOf(row, '.sd-e3'), parseFloat(valOf(row, '.h-e3')) || 0,
            parseFloat(textOf(row, '.h-tot')) || 0,
            
            parseFloat(textOf(row, '.s-nof')) || 0, parseFloat(textOf(row, '.s-e2')) || 0,
            parseFloat(textOf(row, '.s-e3')) || 0, parseFloat(textOf(row, '.s-tot')) || 0,
            
            parseFloat(valOf(row, '.hp-nof')) || 0, parseFloat(valOf(row, '.hp-e2')) || 0, parseFloat(valOf(row, '.hp-e3')) || 0,
            
            parseFloat(textOf(row, '.m-nof')) || 0, parseFloat(textOf(row, '.m-e2')) || 0,
            parseFloat(textOf(row, '.m-e3')) || 0, parseFloat(textOf(row, '.m-tot')) || 0,
            
            parseFloat(textOf(row, '.d-nof')) || 0, parseFloat(textOf(row, '.d-e2')) || 0,
            parseFloat(textOf(row, '.d-e3')) || 0, parseFloat(textOf(row, '.d-tot')) || 0,
            
            parseFloat(textOf(row, '.c-nof')) || 0, parseFloat(textOf(row, '.c-e2')) || 0,
            parseFloat(textOf(row, '.c-e3')) || 0, parseFloat(textOf(row, '.grand-total-cell')) || 0,
            
            parseFloat(valOf(row, '.gpi-nof')) || 0, parseFloat(valOf(row, '.gpi-e2')) || 0,
            parseFloat(valOf(row, '.gpi-e3')) || 0,
            
            parseFloat(valOf(row, '.b-e2')) || 0, parseFloat(valOf(row, '.b-e3')) || 0,
            parseFloat(textOf(row, '.sc-e2')) || 0, parseFloat(textOf(row, '.sc-e3')) || 0,
            parseFloat(textOf(row, '.p-e2')) || 0, parseFloat(textOf(row, '.p-e3')) || 0,
            0, 0, // Hardcodes exported DRI fines columns directly to 0 in Excel array
            parseFloat(textOf(row, '.bc-e2')) || 0, parseFloat(textOf(row, '.bc-e3')) || 0,
            parseFloat(valOf(row, '.y-nof')) || 0, parseFloat(valOf(row, '.y-e2')) || 0, parseFloat(valOf(row, '.y-e3')) || 0
        ];
    });

    const getFooterVal = (id) => {
        const el = document.getElementById(id);
        return el ? el.textContent.trim().replace(/%/g, '').replace(/,/g, '') : '0';
    };

    formattedRows.push([
        "TOTAL",
        "-", parseFloat(getFooterVal('total-h-nof')) || 0, "-", parseFloat(getFooterVal('total-h-e2')) || 0, "-", parseFloat(getFooterVal('total-h-e3')) || 0, parseFloat(getFooterVal('total-h-tot')) || 0,
        parseFloat(getFooterVal('total-s-nof')) || 0, parseFloat(getFooterVal('total-s-e2')) || 0, parseFloat(getFooterVal('total-s-e3')) || 0, parseFloat(getFooterVal('total-s-tot')) || 0,
        "-", "-", "-",
        parseFloat(getFooterVal('total-m-nof')) || 0, parseFloat(getFooterVal('total-m-e2')) || 0, parseFloat(getFooterVal('total-m-e3')) || 0, parseFloat(getFooterVal('total-m-tot')) || 0,
        parseFloat(getFooterVal('total-d-nof')) || 0, parseFloat(getFooterVal('total-d-e2')) || 0, parseFloat(getFooterVal('total-d-e3')) || 0, parseFloat(getFooterVal('total-d-tot')) || 0,
        parseFloat(getFooterVal('total-c-nof')) || 0, parseFloat(getFooterVal('total-c-e2')) || 0, parseFloat(getFooterVal('total-c-e3')) || 0, parseFloat(getFooterVal('total-c-gt')) || 0,
        parseFloat(getFooterVal('total-gpi-nof')) || 0, parseFloat(getFooterVal('total-gpi-e2')) || 0, parseFloat(getFooterVal('total-gpi-e3')) || 0,
        parseFloat(getFooterVal('total-b-e2')) || 0, parseFloat(getFooterVal('total-b-e3')) || 0,
        parseFloat(getFooterVal('total-sc-e2')) || 0, parseFloat(getFooterVal('total-sc-e3')) || 0,
        parseFloat(getFooterVal('total-p-e2')) || 0, parseFloat(getFooterVal('total-p-e3')) || 0,
        parseFloat(getFooterVal('total-df-e2')) || 0, parseFloat(getFooterVal('total-df-e3')) || 0,
        parseFloat(getFooterVal('total-bc-e2')) || 0, parseFloat(getFooterVal('total-bc-e3')) || 0,
        "-", "-", "-"
    ]);

    const sheetData = [
        [
            "Date", "No. of Heats", "", "", "", "", "", "", 
            "Steel Production (MT)", "", "", "", 
            "HM %", "", "", 
            "HM Requirement", "", "", "", 
            "DRI (Lumps) Requirement", "", "", "", 
            "Total Charge", "", "", "", 
            "GPI Requirement", "", "", 
            "No. of Buckets", "", "Scrap", "", "Parsada", "", "DRI Fines (+1-3 mm)", "", "Bucket Charge", "", "Yield %", "", ""
        ],
        [
            "", "SD NOF", "NOF", "SD EAF-II", "EAF-II", "SD EAF-III", "EAF-III", "TOTAL",
            "NOF", "EAF-II", "EAF-III", "TOTAL",
            "NOF", "EAF-II", "EAF-III",
            "NOF", "EAF-II", "EAF-III", "TOTAL",
            "NOF", "EAF-II", "EAF-III", "TOTAL",
            "NOF", "EAF-II", "EAF-III", "TOTAL",
            "NOF", "EAF-II", "EAF-III",
            "EAF-II", "EAF-III", "EAF-II", "EAF-III", "EAF-II", "EAF-III", "EAF-II", "EAF-III", "EAF-II", "EAF-III", "NOF (%)", "EAF-II (%)", "EAF-III (%)"
        ],
        ...formattedRows
    ];

    const ws = XLSX.utils.aoa_to_sheet(sheetData);

    ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } }, 
        { s: { r: 0, c: 1 }, e: { r: 0, c: 7 } }, 
        { s: { r: 0, c: 8 }, e: { r: 0, c: 11 } }, 
        { s: { r: 0, c: 12 }, e: { r: 0, c: 14 } }, 
        { s: { r: 0, c: 15 }, e: { r: 0, c: 18 } }, 
        { s: { r: 0, c: 19 }, e: { r: 0, c: 22 } }, 
        { s: { r: 0, c: 23 }, e: { r: 0, c: 26 } }, 
        { s: { r: 0, c: 27 }, e: { r: 0, c: 29 } }, 
        { s: { r: 0, c: 30 }, e: { r: 0, c: 31 } }, 
        { s: { r: 0, c: 32 }, e: { r: 0, c: 33 } }, 
        { s: { r: 0, c: 34 }, e: { r: 0, c: 35 } }, 
        { s: { r: 0, c: 36 }, e: { r: 0, c: 37 } }, 
        { s: { r: 0, c: 38 }, e: { r: 0, c: 39 } }, 
        { s: { r: 0, c: 40 }, e: { r: 0, c: 42 } }  
    ];

    ws["!cols"] = Array(43).fill({ wch: 12 });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Steel Monthly");
    const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    
    saveAs(blob, `ABP_Monthly_${selectedMonth}.xlsx`);
}

// Recalculates grid when user applies a new multiplying factor from the UI calculator popup
// Captures parsada multiplier factor modal inputs and immediately triggers recalculations
function updateParsadaMultiplierFactor() {
    const inputElement = document.getElementById('ui-parsada-multiplier');
    if (inputElement) {
        window.CURRENT_PARSADA_FACTOR = parseFloat(inputElement.value) || 5.0;
    }
    
    // Hide the isolated small Parsada modal layout cleanly
    const modalEl = document.getElementById('parsadaFactorModal');
    if (modalEl) {
        const instance = bootstrap.Modal.getInstance(modalEl);
        if (instance) {
            instance.hide();
        }
    }
    
    // Refresh table layout columns to request recalculations matching the new factor
    renderTable();
}
