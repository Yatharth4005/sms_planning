/**
 * steel_plan.js
 * Consolidated and Fixed Version - Automated Total Charge Computation
 */
document.addEventListener("DOMContentLoaded", function() {
    // --- 1. SELECTIONS & CONSTANTS ---
    const tableBody = document.getElementById('pTableBody');
    const yearSelect = document.getElementById('yearSelect');
    const monthHighlight = document.getElementById('monthHighlight');
    const saveEditBtn = document.getElementById('saveEditBtn');
    
    const monthNames = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];

    // REMOVED static 'dri' defaults array to let total charge calculate dynamically on the fly
    const defaults = {
        shop: "SMS",
        planning: [33, 33, 35],
        ebt: [24, 33, 35],
        shell: [22, 22, 22],
        size: [102, 102, 102],
        hm: [97, 61, 58.5],
        yield: [88.20, 83.40, 83.0],
        buckets: [0, 18, 15]
    };

    // --- 2. INITIALIZATION ---

    // Populate Highlight Dropdown
    monthNames.forEach(m => {
        let opt = document.createElement('option');
        opt.value = m; opt.innerText = m;
        monthHighlight.appendChild(opt);
    });

    // Standalone Calculation Function for Total Charge Engine Formula
    function calcChargeFormula(size, yld) {
        const yVal = parseFloat(yld) / 100;
        return yVal > 0 ? (parseFloat(size) / yVal).toFixed(2) : "0.00";
    }

    // Helper: Function to Update Row UI with Data
    window.updateRowInTable = function(row, data, dbId = null) {
        if (dbId) row.dataset.dbId = dbId;

        row.querySelector('.col-shop').innerText = data.shop || defaults.shop;
        
        const p = data.planning || [data.norm_plan_nof, data.norm_plan_eaf2, data.norm_plan_eaf3];
        row.querySelector('.col-p-nof').innerText = p[0] ?? 0;
        row.querySelector('.col-p-e2').innerText = p[1] ?? 0;
        row.querySelector('.col-p-e3').innerText = p[2] ?? 0;

        const calcTotal = (parseInt(p[0]) || 0) + (parseInt(p[1]) || 0) + (parseInt(p[2]) || 0);
        row.querySelector('.col-total').innerText = data.norm_plan_total || calcTotal;

        const e = data.ebt || [data.ebt_nof, data.ebt_eaf2, data.ebt_eaf3];
        row.querySelector('.col-ebt-nof').innerText = e[0] ?? 0;
        row.querySelector('.col-ebt-e2').innerText = e[1] ?? 0;
        row.querySelector('.col-ebt-e3').innerText = e[2] ?? 0;

        const s = data.shell || [data.shl_nof, data.shl_eaf2, data.shl_eaf3];
        row.querySelector('.col-shl-nof').innerText = s[0] ?? 0;
        row.querySelector('.col-shl-e2').innerText = s[1] ?? 0;
        row.querySelector('.col-shl-e3').innerText = s[2] ?? 0;

        const sz = data.size || [data.h_size_nof, data.h_size_eaf2, data.h_size_eaf3];
        const y = data.yield || [data.yield_nof, data.yield_eaf2, data.yield_eaf3];

        row.querySelector('.col-h-nof').innerText = sz[0];
        row.querySelector('.col-h-e2').innerText = sz[1];
        row.querySelector('.col-h-e3').innerText = sz[2];

        row.querySelector('.col-y-nof').innerText = parseFloat(y[0]).toFixed(1) + '%';
        row.querySelector('.col-y-e2').innerText = parseFloat(y[1]).toFixed(1) + '%';
        row.querySelector('.col-y-e3').innerText = parseFloat(y[2]).toFixed(1) + '%';

        const hm = data.hm || [data.hm_nof, data.hm_eaf2, data.hm_eaf3];
        row.querySelector('.col-hm-nof').innerText = hm[0] || 0;
        row.querySelector('.col-hm-e2').innerText = hm[1] || 0;
        row.querySelector('.col-hm-e3').innerText = hm[2] || 0;

        // Dynamically track and populate table cells on the template view layout
        row.querySelector('.col-dri-nof').innerText = calcChargeFormula(sz[0], y[0]) + '%';
        row.querySelector('.col-dri-e2').innerText = calcChargeFormula(sz[1], y[1]) + '%';
        row.querySelector('.col-dri-e3').innerText = calcChargeFormula(sz[2], y[2]) + '%';

        const b = data.buckets || [data.buckets_nof ?? 0, data.buckets_eaf2 ?? 18, data.buckets_eaf3 ?? 15];
        row.querySelector('.col-b-nof').innerText = b[0];
        row.querySelector('.col-b-e2').innerText = b[1];
        row.querySelector('.col-b-e3').innerText = b[2];
    };

    function createFinancialRow(month, year) {
        const row = document.createElement('tr');
        row.id = `row-${month}-${year}`;
        row.dataset.month = month;
        row.dataset.year = year;
        
        row.innerHTML = `
            <td class="col-shop"></td><td class="col-month fw-bold text-primary">${month} ${year}</td>
            <td class="col-p-nof"></td><td class="col-p-e2"></td><td class="col-p-e3"></td>
            <td class="col-total fw-bold text-info text-center"></td>
            <td class="col-ebt-nof"></td><td class="col-ebt-e2"></td><td class="col-ebt-e3"></td>
            <td class="col-shl-nof"></td><td class="col-shl-e2"></td><td class="col-shl-e3"></td>
            <td class="col-h-nof"></td><td class="col-h-e2"></td><td class="col-h-e3"></td>
            <td class="col-hm-nof text-success fw-bold"></td><td class="col-hm-e2 text-success fw-bold"></td><td class="col-hm-e3 text-success fw-bold"></td>
            <td class="col-dri-nof text-success fw-bold"></td><td class="col-dri-e2 text-success fw-bold"></td><td class="col-dri-e3 text-success fw-bold"></td> 
            <td class="col-y-nof text-success fw-bold"></td><td class="col-y-e2 text-success fw-bold"></td><td class="col-y-e3 text-success fw-bold"></td>
            <td class="col-b-nof"></td><td class="col-b-e2"></td><td class="col-b-e3"></td>
            <td class="text-center">
                <button class="btn-action edit" onclick="openEditModal(this)"><i class="fa-solid fa-pen-to-square"></i></button>
            </td>
        `;
        
        updateRowInTable(row, defaults);
        return row;
    }

    function loadFinancialYear(startYear) {
        tableBody.innerHTML = '';
        const yr = parseInt(startYear);

        monthNames.forEach((month, index) => {
            const currentYear = (index > 8) ? yr + 1 : yr;
            const row = createFinancialRow(month, currentYear);
            tableBody.appendChild(row);
        });
        
        fetch('/get_steel_settings')
            .then(res => res.json())
            .then(data => {
                data.forEach(dbItem => {
                    const targetRow = document.getElementById(`row-${dbItem.month.replace(' ', '-')}`);
                    if (targetRow) {
                        updateRowInTable(targetRow, dbItem, dbItem.db_id);
                    }
                });
            })
            .catch(err => console.error("Load Error:", err));
    }

    // Interactive Modal Calculation Listeners (Fires recalculations in modal input boxes on key inputs)
    function initializeLiveRecalculations() {
        const trackingInputs = ['in_h_nof', 'in_h_e2', 'in_h_e3', 'in_y_nof', 'in_y_e2', 'in_y_e3'];
        trackingInputs.forEach(id => {
            const field = document.getElementById(id);
            if (field) {
                field.addEventListener('input', () => {
                    document.getElementById('in_tc_nof').value = calcChargeFormula(document.getElementById('in_h_nof').value, document.getElementById('in_y_nof').value);
                    document.getElementById('in_tc_e2').value = calcChargeFormula(document.getElementById('in_h_e2').value, document.getElementById('in_y_e2').value);
                    document.getElementById('in_tc_e3').value = calcChargeFormula(document.getElementById('in_h_e3').value, document.getElementById('in_y_e3').value);
                });
            }
        });
    }

    // --- 3. MODAL LOGIC ---
    window.openEditModal = function(btnElement) {
        const row = btnElement.closest('tr');
        const mappings = {
            'col-shop': 'in_shop', 'col-month': 'in_month',
            'col-p-nof': 'in_p_nof', 'col-p-e2': 'in_p_e2', 'col-p-e3': 'in_p_e3',
            'col-ebt-nof': 'in_ebt_nof', 'col-ebt-e2': 'in_ebt_e2', 'col-ebt-e3': 'in_ebt_e3',
            'col-shl-nof': 'in_shl_nof', 'col-shl-e2': 'in_shl_e2', 'col-shl-e3': 'in_shl_e3',
            'col-h-nof': 'in_h_nof', 'col-h-e2': 'in_h_e2', 'col-h-e3': 'in_h_e3',
            'col-hm-nof': 'in_hm_nof', 'col-hm-e2': 'in_hm_e2', 'col-hm-e3': 'in_hm_e3',
            
            // CHANGED: Direct table mapping arrays to target calculated HTML modal elements (in_tc_*)
            'col-dri-nof': 'in_tc_nof',  'col-dri-e2': 'in_tc_e2', 'col-dri-e3': 'in_tc_e3',
            
            'col-y-nof': 'in_y_nof', 'col-y-e2': 'in_y_e2', 'col-y-e3': 'in_y_e3',
            'col-b-nof': 'in_b_nof', 'col-b-e2': 'in_b_e2', 'col-b-e3': 'in_b_e3'
        };

        for (let [cls, id] of Object.entries(mappings)) {
            const cell = row.querySelector(`.${cls}`);
            const input = document.getElementById(id);
            if (cell && input) {
                input.value = cell.innerText.replace('%', '').trim();
            }
        }

        saveEditBtn.dataset.editingRowId = row.id;
        new bootstrap.Modal(document.getElementById('editModal')).show();
    };

    if (saveEditBtn) {
        saveEditBtn.addEventListener('click', () => {
            const rowId = saveEditBtn.dataset.editingRowId;
            const targetRow = document.getElementById(rowId);

            if (targetRow) {
                // Run an automated tracking evaluation calculation block
                const chargeNof = calcChargeFormula(document.getElementById('in_h_nof').value, document.getElementById('in_y_nof').value);
                const chargeE2 = calcChargeFormula(document.getElementById('in_h_e2').value, document.getElementById('in_y_e2').value);
                const chargeE3 = calcChargeFormula(document.getElementById('in_h_e3').value, document.getElementById('in_y_e3').value);

                const rowData = {
                    db_id: targetRow.dataset.dbId || null,
                    shop: document.getElementById('in_shop').value,
                    month: document.getElementById('in_month').value,
                    planning: [
                        parseInt(document.getElementById('in_p_nof').value) || 0,
                        parseInt(document.getElementById('in_p_e2').value) || 0,
                        parseInt(document.getElementById('in_p_e3').value) || 0,
                        (parseInt(document.getElementById('in_p_nof').value) || 0) + 
                        (parseInt(document.getElementById('in_p_e2').value) || 0) + 
                        (parseInt(document.getElementById('in_p_e3').value) || 0)
                    ],
                    ebt: [
                        parseInt(document.getElementById('in_ebt_nof').value) || 0,
                        parseInt(document.getElementById('in_ebt_e2').value) || 0,
                        parseInt(document.getElementById('in_ebt_e3').value) || 0
                    ],
                    shell: [
                        parseInt(document.getElementById('in_shl_nof').value) || 0,
                        parseInt(document.getElementById('in_shl_e2').value) || 0,
                        parseInt(document.getElementById('in_shl_e3').value) || 0
                    ],
                    size: [
                        parseFloat(document.getElementById('in_h_nof').value) || 0,
                        parseFloat(document.getElementById('in_h_e2').value) || 0,
                        parseFloat(document.getElementById('in_h_e3').value) || 0
                    ],
                    hm: [
                        parseFloat(document.getElementById('in_hm_nof').value) || 0,
                        parseFloat(document.getElementById('in_hm_e2').value) || 0,
                        parseFloat(document.getElementById('in_hm_e3').value) || 0
                    ],

                    // CHANGED: Swap out 'dri' key payload name for the new 'total_charge' tracking parameter matrix
                    total_charge: [
                        parseFloat(chargeNof),
                        parseFloat(chargeE2),
                        parseFloat(chargeE3)
                    ],

                    yield: [
                        parseFloat(document.getElementById('in_y_nof').value) || 0,
                        parseFloat(document.getElementById('in_y_e2').value) || 0,
                        parseFloat(document.getElementById('in_y_e3').value) || 0
                    ],
                    buckets: [
                        parseInt(document.getElementById('in_b_nof').value) || 0,
                        parseInt(document.getElementById('in_b_e2').value) || 0,
                        parseInt(document.getElementById('in_b_e3').value) || 0
                    ]
                };

                fetch('/save_steel_setting', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(rowData)
                })
                .then(res => res.json())
                .then(result => {
                    if (result.success) {
                        updateRowInTable(targetRow, rowData, result.db_id);
                        bootstrap.Modal.getInstance(document.getElementById('editModal')).hide();
                        alert("Data saved successfully!");
                    }
                })
                .catch(err => alert("Error saving to DB: " + err));
            }
        });
    }

    // --- 4. EVENTS ---
    monthHighlight.addEventListener('change', function() {
        document.querySelectorAll('#pTableBody tr').forEach(tr => {
            tr.classList.remove('row-highlight');
            if (tr.id.includes(this.value)) {
                tr.classList.add('row-highlight');
                tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
    });

    yearSelect.addEventListener('change', (e) => loadFinancialYear(e.target.value));
    
    // --- Auto-Highlight Current Month on Load ---
    const currentMonthName = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(new Date());
    if (monthHighlight) {
        monthHighlight.value = currentMonthName;
    }

    setTimeout(() => {
        document.querySelectorAll('#pTableBody tr').forEach(tr => {
            if (tr.id.includes(currentMonthName)) {
                tr.classList.add('row-highlight');
                tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
    }, 100);

    initializeLiveRecalculations();
    loadFinancialYear(yearSelect.value);
});