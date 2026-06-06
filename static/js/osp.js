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

    // Drag and Drop Event Listeners for the entire Table Body
    const tbody = document.getElementById('planningBody');
    
    tbody.addEventListener('dragover', (e) => {
        const cell = e.target.closest('td');
        if (cell && cell.querySelector('select')) {
            e.preventDefault(); 
            cell.style.backgroundColor = '#e0f2fe'; 
        }
    });

    tbody.addEventListener('dragleave', (e) => {
        const cell = e.target.closest('td');
        if (cell && cell.querySelector('select')) {
            cell.style.backgroundColor = ''; 
        }
    });

    tbody.addEventListener('drop', async (e) => {
        e.preventDefault();
        const cell = e.target.closest('td');
        if (!cell) return;
        cell.style.backgroundColor = ''; 
        
        const targetSelect = cell.querySelector('select');
        if (!targetSelect) return;
        
        try {
            const data = JSON.parse(e.dataTransfer.getData('text/plain'));
            
            let targetFurnace = 'nof';
            if (targetSelect.classList.contains('sd-e2')) targetFurnace = 'e2';
            else if (targetSelect.classList.contains('sd-e3')) targetFurnace = 'e3';
            
            if (data.furnace !== targetFurnace) {
                alert("You can only move this maintenance badge within the same furnace column!");
                return;
            }
            
            const targetRow = targetSelect.closest('tr');
            if (targetRow.cells[0].textContent.trim() === data.date) return; 
            
            const rows = Array.from(tbody.querySelectorAll('tr'));
            const sourceRow = rows.find(r => r.cells[0].textContent.trim() === data.date);
            if (!sourceRow) return;
            
            const sourceSelect = sourceRow.querySelector(`.sd-${data.furnace}`);
            
            sourceSelect.value = 'Normal';
            await handleConditionChange(sourceSelect); 
            
            targetSelect.value = data.condition;
            await handleConditionChange(targetSelect); 
            
        } catch(err) {
            console.error("Drag and drop failed:", err);
        }
    });
});

async function renderTable() {
    const mSelect = document.getElementById('monthSelect');
    const ySelect = document.getElementById('finYearSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    
    const startYear = parseInt(ySelect.value);
    const monthIndex = parseInt(mSelect.value);
    const actualYear = (monthIndex <= 2) ? startYear + 1 : startYear;

    const tbody = document.getElementById('planningBody');
    tbody.innerHTML = '<tr><td colspan="44" class="text-center"><div class="spinner-border spinner-border-sm text-teal"></div> Loading OSP Environment Data...</td></tr>';

    try {
        try {
            const stateRes = await fetch(`/get_previous_month_state_osp?month=${monthName}&year=${actualYear}`);
            if (stateRes.ok) {
                INITIAL_MONTH_STATE = await stateRes.json();
            } else {
                INITIAL_MONTH_STATE = { nof: { cum: 0, ebtCount: 0 }, e2: { cum: 0 }, e3: { cum: 0 } };
            }
        } catch (e) {
            console.error("Error fetching previous OSP state:", e);
        }

        const response = await fetch(`/get_calculated_osp_plan?month=${monthName}&year=${actualYear}`);
        if (!response.ok) throw new Error("Settings not configured for this operations milestone window.");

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
                <td><input type="number" class="form-control form-control-sm edit-input h-nof bg-transparent border-0 text-center" style="min-width: 65px;" data-base="${row.no_of_heats.nof}" value="${row.no_of_heats.nof}" disabled oninput="manualRecalculate(this)"></td>
                
                <td>${getDropdown(row.conditions.eaf2, 'sd-e2')}</td>
                <td><input type="number" class="form-control form-control-sm edit-input h-e2 bg-transparent border-0 text-center" style="min-width: 65px;" data-base="${row.no_of_heats.eaf2}" value="${row.no_of_heats.eaf2}" disabled oninput="manualRecalculate(this)"></td>
                
                <td>${getDropdown(row.conditions.eaf3, 'sd-e3')}</td>
                <td><input type="number" class="form-control form-control-sm edit-input h-e3 bg-transparent border-0 text-center" style="min-width: 65px;" data-base="${row.no_of_heats.eaf3}" value="${row.no_of_heats.eaf3}" disabled oninput="manualRecalculate(this)"></td>
                
                <td class="h-tot fw-bold">${row.no_of_heats.total}</td>

                <td class="s-nof">${row.steel_production.nof}</td>
                <td class="s-e2">${row.steel_production.eaf2}</td>
                <td class="s-e3">${row.steel_production.eaf3}</td>
                <td class="s-tot fw-bold text-teal">${row.steel_production.total}</td>
                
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
                <td class="grand-total-cell fw-bold text-teal">${row.total_charge.total}</td>

                <td><input type="number" class="form-control form-control-sm edit-input gpi-nof bg-transparent border-0 text-center" value="${row.gpi?.nof || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input gpi-e2 bg-transparent border-0 text-center" value="${row.gpi?.eaf2 || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input gpi-e3 bg-transparent border-0 text-center" value="${row.gpi?.eaf3 || 0}" disabled oninput="manualRecalculate(this)"></td>
                
               <td><input type="number" class="form-control form-control-sm edit-input b-e2 bg-transparent border-0 text-center" value="${row.buckets?.eaf2 || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td><input type="number" class="form-control form-control-sm edit-input b-e3 bg-transparent border-0 text-center" value="${row.buckets?.eaf3 || 0}" disabled oninput="manualRecalculate(this)"></td>
                <td class="sc-e2">${row.scrap?.eaf2 || 0}</td><td class="sc-e3">${row.scrap?.eaf3 || 0}</td>
                <td class="p-e2">${row.parsada?.eaf2 || 0}</td><td class="p-e3">${row.parsada?.eaf3 || 0}</td>
                <td class="df-e2">${row.dri_fines?.eaf2 || 0}</td><td class="df-e3">${row.dri_fines?.eaf3 || 0}</td>
                
               <td class="bc-e2">${row.bucket_charge?.eaf2 || 0}</td>
               <td class="bc-e3">${row.bucket_charge?.eaf3 || 0}</td>

               <td><input type="number" class="form-control form-control-sm edit-input y-nof bg-transparent border-0 text-center" style="min-width: 65px;" value="${row.yield_pct?.nof || 0}" disabled oninput="manualRecalculate(this)"></td>
               <td><input type="number" class="form-control form-control-sm edit-input y-e2 bg-transparent border-0 text-center" style="min-width: 65px;" value="${row.yield_pct?.eaf2 || 0}" disabled oninput="manualRecalculate(this)"></td>
               <td><input type="number" class="form-control form-control-sm edit-input y-e3 bg-transparent border-0 text-center" style="min-width: 65px;" value="${row.yield_pct?.eaf3 || 0}" disabled oninput="manualRecalculate(this)"></td>

                <td><button class="btn btn-outline-teal btn-sm" onclick="toggleEdit(this)"><i class="fa-solid fa-pen"></i></button></td>
            `;
            tbody.appendChild(tr);
        });

        applyMaintenanceLogic();
        updateGrandTotals();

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
        tbody.innerHTML = `<tr><td colspan="44" class="text-danger fw-bold">Configuration Alert: ${err.message} <br> <small>Please confirm Master settings are populated in settings schema database for ${monthName} ${actualYear}</small></td></tr>`;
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
                let val = 0;
                if (el.tagName === 'INPUT') {
                    val = parseFloat(el.value) || 0;
                } else {
                    val = parseFloat(el.textContent.replace(/,/g, '')) || 0;
                }
                totals[t] += val;
            }
        });
    });

    const fmt = (val, dec = 0) => val.toLocaleString(undefined, {
        minimumFractionDigits: dec, maximumFractionDigits: dec
    });

    const setT = (id, val, dec = 0) => {
        const el = document.getElementById(id);
        if (el) el.textContent = fmt(val, dec);
    };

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

    setT('total-h-nof', totals['h-nof'], 0);
    setT('total-h-e2', totals['h-e2'], 0);
    setT('total-h-e3', totals['h-e3'], 0);
    setT('total-h-tot', totals['h-tot'], 0);

    setT('total-s-nof', totals['s-nof'], 0);
    setT('total-s-e2', totals['s-e2'], 0);
    setT('total-s-e3', totals['s-e3'], 0);
    setT('total-s-tot', totals['s-tot'], 0);

    setT('total-m-nof', totals['m-nof'], 0);
    setT('total-m-e2', totals['m-e2'], 0);
    setT('total-m-e3', totals['m-e3'], 0);
    setT('total-m-tot', totals['m-tot'], 0);

    setT('total-d-nof', totals['d-nof'], 0);
    setT('total-d-e2', totals['d-e2'], 0);
    setT('total-d-e3', totals['d-e3'], 0);
    setT('total-d-tot', totals['d-tot'], 0);

    setT('total-c-nof', totals['c-nof'], 0);
    setT('total-c-e2', totals['c-e2'], 0);
    setT('total-c-e3', totals['c-e3'], 0);
    setT('total-c-gt', totals['grand-total-cell'], 0);

    setT('total-gpi-nof', totals['gpi-nof'], 0);
    setT('total-gpi-e2', totals['gpi-e2'], 0);
    setT('total-gpi-e3', totals['gpi-e3'], 0);

    setT('total-b-e2', totals['b-e2'], 0); setT('total-b-e3', totals['b-e3'], 0);
    setT('total-sc-e2', totals['sc-e2'], 0); setT('total-sc-e3', totals['sc-e3'], 0);
    setT('total-p-e2', totals['p-e2'], 0); setT('total-p-e3', totals['p-e3'], 0);
    setT('total-df-e2', totals['df-e2'], 0); setT('total-df-e3', totals['df-e3'], 0);
    setT('total-bc-e2', totals['bc-e2'], 0); setT('total-bc-e3', totals['bc-e3'], 0);
}

document.getElementById('saveAllBtn').addEventListener('click', saveAllData);

let MAINTENANCE_CONFIG = {
    NOF: { EBT: 300, SHELL: 1200, EBT_STEPS: 3 },
    EAF: { SHELL: 420 }
};

let MAINTENANCE_HEATS = {
    NOF: { EBT: 24, SHELL: 22 },
    EAF2: { SHELL: 22 },
    EAF3: {SHELL: 22 }
};

let INITIAL_MONTH_STATE = {
    nof: { cum: 0, ebtCount: 0 }, e2: { cum: 0 }, e3: { cum: 0 }
};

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

            applyMaintenanceLogic();
        }
    } catch (err) {
        console.error("Fetch Settings Matrix Error:", err);
    }
}

function applyMaintenanceLogic() {
    const rows = Array.from(document.querySelectorAll('#planningBody tr'));
    const liveDateNow = new Date();
    liveDateNow.setHours(0, 0, 0, 0);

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

        if (selNof.value === "Shell Change") {
            panelData.nof.shellCount++;
            parseRowTimeline(dateStr, 'Shell', panelData.nof);
        } else if (selNof.value === "EBT Change") {
            panelData.nof.ebtCount++;
            parseRowTimeline(dateStr, 'EBT', panelData.nof);
        }

        if (selE2.value === "Shell Change") {
            panelData.e2.shellCount++;
            parseRowTimeline(dateStr, 'Shell', panelData.e2);
        }

        if (selE3.value === "Shell Change") {
            panelData.e3.shellCount++;
            parseRowTimeline(dateStr, 'Shell', panelData.e3);
        }

        updateBadge(selNof); updateBadge(selE2); updateBadge(selE3);
    });

    document.getElementById('panel-count-nof-ebt').textContent = panelData.nof.ebtCount;
    document.getElementById('panel-count-nof-shl').textContent = panelData.nof.shellCount;
    document.getElementById('panel-count-e2-shl').textContent = panelData.e2.shellCount;
    document.getElementById('panel-count-e3-shl').textContent = panelData.e3.shellCount;

    document.getElementById('panel-last-nof').textContent = panelData.nof.lastChange;
    document.getElementById('panel-last-e2').textContent = panelData.e2.lastChange;
    document.getElementById('panel-last-e3').textContent = panelData.e3.lastChange;

    document.getElementById('panel-next-nof').textContent = panelData.nof.nextChange;
    document.getElementById('panel-next-e2').textContent = panelData.e2.nextChange;
    document.getElementById('panel-next-e3').textContent = panelData.e3.nextChange;

    const populateSequenceLog = (listId, logsArr) => {
        const container = document.getElementById(listId);
        container.innerHTML = '';
        if (logsArr.length === 0) {
            container.innerHTML = `<div class="text-muted small ps-2 py-1" style="font-style: italic;">No sequence alterations</div>`;
            return;
        }
        logsArr.forEach(item => {
            const rowDiv = document.createElement('div');
            rowDiv.className = 'log-item-row';
            const badgeClass = item.type === 'EBT' ? 'log-badge-ebt' : 'log-badge-shell';
            rowDiv.innerHTML = `<span><i class="fa-regular fa-calendar-check text-muted me-1"></i> ${item.date}</span><span class="${badgeClass}">${item.type} Change</span>`;
            container.appendChild(rowDiv);
        });
    };

    populateSequenceLog('log-list-nof', panelData.nof.logs);
    populateSequenceLog('log-list-e2', panelData.e2.logs);
    populateSequenceLog('log-list-e3', panelData.e3.logs);

    updateGrandTotals();
}

async function handleConditionChange(selectElement) {
    const row = selectElement.closest('tr');
    
    if (selectElement.value === "EBT Change" && selectElement.classList.contains('sd-nof')) {
        row.querySelector('.h-nof').value = MAINTENANCE_HEATS.NOF.EBT;
    } else if (selectElement.value === "Shell Change") {
        if (selectElement.classList.contains('sd-nof')) row.querySelector('.h-nof').value = MAINTENANCE_HEATS.NOF.SHELL;
        if (selectElement.classList.contains('sd-e2')) row.querySelector('.h-e2').value = MAINTENANCE_HEATS.EAF2.SHELL;
        if (selectElement.classList.contains('sd-e3')) row.querySelector('.h-e3').value = MAINTENANCE_HEATS.EAF3.SHELL;
    } else if (selectElement.value === "Normal") {
        if (selectElement.classList.contains('sd-nof')) row.querySelector('.h-nof').value = NORMAL_HEATS.NOF;
        if (selectElement.classList.contains('sd-e2')) row.querySelector('.h-e2').value = NORMAL_HEATS.EAF2;
        if (selectElement.classList.contains('sd-e3')) row.querySelector('.h-e3').value = NORMAL_HEATS.EAF3;
    }

    applyMaintenanceLogic();
    
    Array.from(row.cells).forEach(cell => {
        cell.style.backgroundColor = '#e8f5e9'; 
        cell.style.transition = 'background-color 0.3s ease';
    });

    await fetchRowUpdate(row);
}

let calcTimeout;

function manualRecalculate(input) {
    const row = input.closest('tr');
    
    // VALIDATION: Prevent HM% and Yield% from going over 100%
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
    calcTimeout = setTimeout(() => {
        fetchRowUpdate(row);
    }, 300);
}

async function fetchRowUpdate(row) {
    const mSelect = document.getElementById('monthSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    
    const startYear = parseInt(document.getElementById('finYearSelect').value);
    const monthIndex = parseInt(mSelect.value);
    const actualYear = (monthIndex <= 2) ? startYear + 1 : startYear;

    const gpiN = row.querySelector('.gpi-nof').value || 0;
    const gpi2 = row.querySelector('.gpi-e2').value || 0;
    const gpi3 = row.querySelector('.gpi-e3').value || 0;
    
    const hpN = row.querySelector('.hp-nof').value || '';
    const hp2 = row.querySelector('.hp-e2').value || '';
    const hp3 = row.querySelector('.hp-e3').value || '';

    const b2 = row.querySelector('.b-e2').value || '';
    const b3 = row.querySelector('.b-e3').value || '';
    
    const yN = row.querySelector('.y-nof').value || '';
    const y2 = row.querySelector('.y-e2').value || '';
    const y3 = row.querySelector('.y-e3').value || '';

    const url = `/get_calculated_osp_plan?month=${monthName}&year=${actualYear}` +
        `&cond_nof=${row.querySelector('.sd-nof').value}` +
        `&cond_e2=${row.querySelector('.sd-e2').value}` +
        `&cond_e3=${row.querySelector('.sd-e3').value}` +
        `&h_nof=${row.querySelector('.h-nof').value}` +
        `&h_e2=${row.querySelector('.h-e2').value}` +
        `&h_e3=${row.querySelector('.h-e3').value}` +
        `&gpi_nof=${gpiN}&gpi_e2=${gpi2}&gpi_e3=${gpi3}` +
        `&hp_nof=${hpN}&hp_e2=${hp2}&hp_e3=${hp3}` + 
        `&bk_e2=${b2}&bk_e3=${b3}` +
        `&y_nof=${yN}&y_e2=${y2}&y_e3=${y3}`;

    try {
        const res = await fetch(url);
        const data = await res.json();
        const dateStr = row.cells[0].textContent;
        const dayData = data.find(d => d.date === dateStr);

        if (dayData) {
            const setVal = (cls, val) => {
                const el = row.querySelector(`.${cls}`);
                if (el) {
                    if (el.tagName === 'INPUT') el.value = val;
                    else el.textContent = val;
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

            setVal('sc-e2', dayData.scrap.eaf2);
            setVal('sc-e3', dayData.scrap.eaf3);
            
            setVal('p-e2', dayData.parsada.eaf2);
            setVal('p-e3', dayData.parsada.eaf3);
            
            setVal('df-e2', dayData.dri_fines.eaf2);
            setVal('df-e3', dayData.dri_fines.eaf3);

            setVal('bc-e2', dayData.bucket_charge.eaf2);
            setVal('bc-e3', dayData.bucket_charge.eaf3);
            
            setVal('y-nof', dayData.yield_pct.nof || 0);
            setVal('y-e2', dayData.yield_pct.eaf2 || 0);
            setVal('y-e3', dayData.yield_pct.eaf3 || 0);

            updateGrandTotals();
        }
    } catch (err) { console.error("OSP Row update error:", err); }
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
        
        badge.draggable = true;
        badge.style.cursor = 'grab';
        
        let furnace = 'nof';
        if (selectEl.classList.contains('sd-e2')) furnace = 'e2';
        else if (selectEl.classList.contains('sd-e3')) furnace = 'e3';
        
        const dateStr = selectEl.closest('tr').cells[0].textContent.trim();
        
        badge.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', JSON.stringify({
                date: dateStr,
                furnace: furnace,
                condition: val
            }));
            badge.style.opacity = '0.5';
        });
        
        badge.addEventListener('dragend', (e) => {
            badge.style.opacity = '1';
        });

        parent.appendChild(badge);
    }
}

function saveThresholds() {
    MAINTENANCE_CONFIG.NOF.EBT = parseInt(document.getElementById('thr-nof-ebt').value);
    MAINTENANCE_CONFIG.EAF.SHELL = parseInt(document.getElementById('thr-eaf-shell').value);
    bootstrap.Modal.getInstance(document.getElementById('calcSettingsModal'))?.hide();
    applyMaintenanceLogic();
}

function exportToExcel() {
    const mSelect = document.getElementById('monthSelect');
    const selectedMonth = mSelect.options[mSelect.selectedIndex].text;
    alert(`Generating OSP Operational Log Sheet for ${selectedMonth}...`);
}

async function saveAllData() {
    const rows = document.querySelectorAll('#planningBody tr');
    const mSelect = document.getElementById('monthSelect');
    const monthName = mSelect.options[mSelect.selectedIndex].text;
    
    const startYear = parseInt(document.getElementById('finYearSelect').value);
    const monthIndex = parseInt(mSelect.value);
    const actualYear = (monthIndex <= 2) ? startYear + 1 : startYear;

    const payload = {
        month_year: `OSP ${monthName} ${actualYear}`,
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
            return el ? el.value : 'Normal';
        };

        payload.days.push({
            date: row.cells[0].textContent.trim(),
            cond_nof: getCond('sd-nof'), cond_eaf2: getCond('sd-e2'), cond_eaf3: getCond('sd-e3'),
            h_nof: getVal('h-nof'), h_e2: getVal('h-e2'), h_e3: getVal('h-e3'), h_tot: getVal('h-tot'),
            s_nof: getVal('s-nof'), s_e2: getVal('s-e2'), s_e3: getVal('s-e3'), s_tot: getVal('s-tot'),
            hm_pct_nof: getVal('hp-nof'), hm_pct_eaf2: getVal('hp-e2'), hm_pct_eaf3: getVal('hp-e3'),
            hm_req_nof: getVal('m-nof'), hm_req_eaf2: getVal('m-e2'), hm_req_eaf3: getVal('m-e3'), hm_req_tot: getVal('m-tot'),
            dri_req_nof: getVal('d-nof'), dri_req_eaf2: getVal('d-e2'), dri_req_eaf3: getVal('d-e3'), dri_req_tot: getVal('d-tot'),
            c_nof: getVal('c-nof'), c_e2: getVal('c-e2'), c_e3: getVal('c-e3'), c_tot: getVal('grand-total-cell'),
            gpi_nof: getVal('gpi-nof'), gpi_e2: getVal('gpi-e2'), gpi_e3: getVal('gpi-e3'),
            b_e2: getVal('b-e2'), b_e3: getVal('b-e3'),
            sc_e2: getVal('sc-e2'), sc_e3: getVal('sc-e3'),
            p_e2: getVal('p-e2'), p_e3: getVal('p-e3'),
            df_e2: getVal('df-e2'), df_e3: getVal('df-e3'),
            bc_e2: getVal('bc-e2'), bc_e3: getVal('bc-e3'),
            y_nof: getVal('y-nof'), y_e2: getVal('y-e2'), y_e3: getVal('y-e3')
        });
    });

    try {
        const response = await fetch('/save_osp_planning_batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        if (result.success) {
            alert("OSP Operational Data successfully saved to the Master Database!");
        } else {
            alert("Error saving data: " + result.message);
        }
    } catch (err) {
        console.error("Save Error:", err);
        alert("Failed to connect to the database server.");
    }
}