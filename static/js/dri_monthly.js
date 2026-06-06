document.addEventListener('DOMContentLoaded', function() {
    loadTable();

    const mSelect = document.getElementById('monthSelect');
    const ySelect = document.getElementById('yearSelect'); // Updated ID

    if (mSelect) mSelect.addEventListener('change', loadTable);
    if (ySelect) ySelect.addEventListener('change', loadTable);
});


/* --- Add/Replace these functions in dri_monthly.js --- */

/* --- Replace setGlobalMode and update loadTable in dri_monthly.js --- */

window.setGlobalMode = function(mode) {
    const viewBtn = document.getElementById('viewModeBtn');
    const editBtn = document.getElementById('editModeBtn');
    const tableCard = document.querySelector('.table-card');

    if (mode === 'edit') {
        viewBtn.classList.remove('active');
        editBtn.classList.add('active');
        // This class enables pointer-events in CSS
        tableCard.classList.add('edit-mode-active');
    } else {
        viewBtn.classList.add('active');
        editBtn.classList.remove('active');
        tableCard.classList.remove('edit-mode-active');
        
        // Safety: If switching back to View, force-close any open edits
        document.querySelectorAll('.editing-row').forEach(row => {
            const btn = row.querySelector('.edit-btn');
            if (btn) toggleEdit(btn);
        });
    }
};



// 3. Fix loadTable variable selection
async function loadTable() {
    const tableBody = document.getElementById('driTableBody');
    const mSelect = document.getElementById('monthSelect');
    const ySelect = document.getElementById('yearSelect');

    if (!tableBody || !mSelect || !ySelect) return;

    const month = mSelect.options[mSelect.selectedIndex].text;
    const year = ySelect.value; 

    // Updated colspan to 21 to match the new column count
    tableBody.innerHTML = `<tr><td colspan="21" style="text-align:center; padding: 20px;">
        <i class="fa-solid fa-spinner fa-spin"></i> Loading Planning Data...</td></tr>`;

    try {
        const response = await fetch(`/get_dri_monthly_plan?month=${month}&year=${year}`);
        const data = await response.json();
        tableBody.innerHTML = '';

        data.forEach(day => {
            const row = document.createElement('tr');
            // This handles null, undefined, or empty strings correctly
        // Replace your existing u1SD/u2SD lines with this:

        const u1SD = (day.u1.shutdown && day.u1.shutdown.toString().trim() !== "") 
             ? String(day.u1.shutdown).split(',').map(s => s.trim()) 
             : [];

        const u2SD = (day.u2.shutdown && day.u2.shutdown.toString().trim() !== "") 
             ? String(day.u2.shutdown).split(',').map(s => s.trim()) 
             : [];

        // Calculate combined total
            const u1Val = parseFloat(day.u1.total) || 0;
            const u2Val = parseFloat(day.u2.total) || 0;
            const combinedTotal = (u1Val + u2Val).toFixed(2);

            row.innerHTML = `
                <td class="sticky-col date-head">${day.date}</td>
                <td class="col-shutdown-1">
                    <select disabled multiple onchange="handleShutdownChange(this, 1)">
                        <option value="K-01" ${u1SD.includes('K-01') ? 'selected' : ''}>K-01</option>
                        <option value="K-02" ${u1SD.includes('K-02') ? 'selected' : ''}>K-02</option>
                        <option value="K-03" ${u1SD.includes('K-03') ? 'selected' : ''}>K-03</option>
                        <option value="K-04" ${u1SD.includes('K-04') ? 'selected' : ''}>K-04</option>
                        <option value="K-05" ${u1SD.includes('K-05') ? 'selected' : ''}>K-05</option>
                        <option value="K-06" ${u1SD.includes('K-06') ? 'selected' : ''}>K-06</option>
                    </select>
                </td>
                <td class="u1-k-1"><input type="number" value="${day.u1.k1}" disabled></td>
                <td class="u1-k-2"><input type="number" value="${day.u1.k2}" disabled></td>
                <td class="u1-k-3"><input type="number" value="${day.u1.k3}" disabled></td>
                <td class="u1-k-4"><input type="number" value="${day.u1.k4}" disabled></td>
                <td class="u1-k-5"><input type="number" value="${day.u1.k5}" disabled></td>
                <td class="u1-k-6"><input type="number" value="${day.u1.k6}" disabled></td>
                <td class="total-td u1-total-cell">${day.u1.total}</td>
                
                <td style="border-left: 3px solid #002b5b;" class="col-shutdown-2">
                    <select disabled multiple onchange="handleShutdownChange(this, 2)">
                        <option value="K-07" ${u2SD.includes('K-07') ? 'selected' : ''}>K-07</option>
                        <option value="K-08" ${u2SD.includes('K-08') ? 'selected' : ''}>K-08</option>
                        <option value="K-09" ${u2SD.includes('K-09') ? 'selected' : ''}>K-09</option>
                        <option value="K-10" ${u2SD.includes('K-10') ? 'selected' : ''}>K-10</option>
                    </select>
                </td>
                <td class="u2-k-7"><input type="number" value="${day.u2.k7}" disabled></td>
                <td class="u2-k-8"><input type="number" value="${day.u2.k8}" disabled></td>
                <td class="u2-k-9"><input type="number" value="${day.u2.k9}" disabled></td>
                <td class="u2-k-10"><input type="number" value="${day.u2.k10}" disabled></td>
                <td class="total-td u2-total-cell">${day.u2.total}</td>
                
                <td class="total-td u12-combined-cell">${combinedTotal}</td>
                
                <td class="lumps-nof-cell lumps-nof-val">${day.lumps.nof}</td>
                <td class="lumps-eaf2-cell lumps-eaf2-val">${day.lumps.eaf2}</td>
                <td class="lumps-eaf3-cell lumps-eaf3-val">${day.lumps.eaf3}</td>
                <td class="total-td lumps-total-cell">${day.lumps.total}</td>

                <td class="sticky-col action-head">
                   <button class="edit-btn" onclick="toggleEdit(this)">
                        <i class="fa-solid fa-pen"></i> 
                   </button>
                </td>
            `;
            tableBody.appendChild(row);
            
            const s1 = row.querySelector('.col-shutdown-1 select');
const s2 = row.querySelector('.col-shutdown-2 select');

// Loop through options and set selected state programmatically
if (s1) {
    Array.from(s1.options).forEach(opt => {
        if (u1SD.includes(opt.value)) opt.selected = true;
    });
    handleShutdownChange(s1, 1); // Trigger style update
}

if (s2) {
    Array.from(s2.options).forEach(opt => {
        if (u2SD.includes(opt.value)) opt.selected = true;
    });
    handleShutdownChange(s2, 2); // Trigger style update
}
        });

        updateDashboardCards();
        setGlobalMode('view');

    } catch (error) {
        tableBody.innerHTML = `<tr><td colspan="21" style="text-align:center; color:red;">Error loading data.</td></tr>`;
    }
}





window.handleShutdownChange = function(selectElement, unit) {
    const row = selectElement.closest('tr');
    const selectedValues = Array.from(selectElement.selectedOptions).map(option => option.value);
    const range = unit === 1 ? [1,2,3,4,5,6] : [7,8,9,10];
    
    range.forEach(kilnNum => {
        const cell = row.querySelector(`.u${unit}-k-${kilnNum}`);
        if (!cell) return;
        const input = cell.querySelector('input');
        
        const existingLabel = cell.querySelector('.sd-label');
        if (existingLabel) existingLabel.remove();

        // Match based on text value (e.g., "K-01")
        const kilnID = kilnNum < 10 ? `K-0${kilnNum}` : `K-${kilnNum}`;

        if (selectedValues.includes(kilnID)) {
            input.classList.add('shutdown-input-highlight');
            cell.classList.add('has-shutdown');
            const sdLabel = document.createElement('span');
            sdLabel.className = 'sd-label';
            sdLabel.innerText = 'SD';
            cell.appendChild(sdLabel);
        } else {
            input.classList.remove('shutdown-input-highlight');
            cell.classList.remove('has-shutdown');
        }
    });
}

window.toggleEdit = function(btn) {
    const row = btn.closest('tr');
    const fields = row.querySelectorAll('input, select');
    const isEditing = row.classList.toggle('editing-row');
    
    btn.classList.toggle('active-save', isEditing);
    fields.forEach(el => el.disabled = !isEditing);
    
    const icon = btn.querySelector('i');
    
    if (isEditing) {
        icon.className = 'fa-solid fa-check';
    } else {
        icon.className = 'fa-solid fa-pen';
        
        // --- ADD THIS LOGIC TO SAVE DATA TO DATABASE ---
        console.log("Saving row data...");
        // You can either save the whole table or just this row.
        // Calling saveAll() ensures the backend gets the latest state of everything.
        saveAll(false); // Pass false to prevent the "Success" alert every single time
    }
}



// Add 'showAlert' parameter with default true
async function saveAll(showAlert = true) {
    const mSelect = document.getElementById('monthSelect');
    // Updated selector to use the specific ID we added
    const ySelect = document.getElementById('yearSelect'); 
    
    const month = mSelect.options[mSelect.selectedIndex].text;
    const year = ySelect.value;

    const rows = document.querySelectorAll('#driTableBody tr');
    const daysData = Array.from(rows).map(row => {
        // Safety check to ensure the row has data
        const dateEl = row.querySelector('.date-head');
        if(!dateEl) return null;

        return {
            date: dateEl.innerText,
            u1: {
                shutdown: Array.from(row.querySelector('.col-shutdown-1 select').selectedOptions).map(o => o.value).join(','),
                k1: row.querySelector('.u1-k-1 input').value,
                k2: row.querySelector('.u1-k-2 input').value,
                k3: row.querySelector('.u1-k-3 input').value,
                k4: row.querySelector('.u1-k-4 input').value,
                k5: row.querySelector('.u1-k-5 input').value,
                k6: row.querySelector('.u1-k-6 input').value,
                total: row.querySelector('.u1-total-cell').innerText
            },
            u2: {
                shutdown: Array.from(row.querySelector('.col-shutdown-2 select').selectedOptions).map(o => o.value).join(','),
                k7: row.querySelector('.u2-k-7 input').value,
                k8: row.querySelector('.u2-k-8 input').value,
                k9: row.querySelector('.u2-k-9 input').value,
                k10: row.querySelector('.u2-k-10 input').value,
                total: row.querySelector('.u2-total-cell').innerText
            },
            lumps: {
                nof: row.querySelector('.lumps-nof-val').innerText,
                eaf2: row.querySelector('.lumps-eaf2-val').innerText,
                eaf3: row.querySelector('.lumps-eaf3-val').innerText,
                total: row.querySelector('.lumps-total-cell').innerText
            }
        };
    }).filter(day => day !== null);

    try {
        const response = await fetch('/save_dri_monthly_batch', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                financial_year: year,
                month_name: month,
                days: daysData
            })
        });
        const res = await response.json();
        if (showAlert) alert(res.message);
    } catch (error) {
        console.error("Save failed:", error);
        if (showAlert) alert("Failed to save data to database.");
    }
}


/* Inside generateTable function in dri_monthly.js */
function generateTable() {
    // ... existing table generation loop ...
    for (let d = 1; d <= daysInMonth; d++) {
        // ... innerHTML generation ...
        tableBody.appendChild(row);
    }
    attachCalcListeners(); // existing

    // --- ADD THIS LINE BELOW attachCalcListeners ---
    updateDashboardCards(); 
}


/* --- Add this entire function anywhere in dri_monthly.js --- */
function updateDashboardCards() {
    // Helper to sum a specific column class
    const sumColumn = (selector) => {
        const cells = document.querySelectorAll(`#driTableBody tr ${selector}`);
        let total = 0;
        cells.forEach(cell => {
            // Check for input first (editing mode), otherwise read text content
            const input = cell.querySelector('input');
            const valStr = input ? input.value : cell.innerText;
            
            // Clean the string (remove commas) and convert to number
            const num = parseFloat(String(valStr).replace(/,/g, '')) || 0;
            total += num;
        });
        return total;
    };

    // --- Calculate Totals ---
    // Unit 01
    const totalU1 = sumColumn('td.u1-total-cell');
    const u1k1 = sumColumn('td.u1-k-1');
    const u1k2 = sumColumn('td.u1-k-2');
    const u1k3 = sumColumn('td.u1-k-3');
    const u1k4 = sumColumn('td.u1-k-4');
    const u1k5 = sumColumn('td.u1-k-5');
    const u1k6 = sumColumn('td.u1-k-6');

    // Unit 02
    const totalU2 = sumColumn('td.u2-total-cell');
    const u2k7 = sumColumn('td.u2-k-7');
    const u2k8 = sumColumn('td.u2-k-8');
    const u2k9 = sumColumn('td.u2-k-9');
    const u2k10 = sumColumn('td.u2-k-10');

    // Requirement (Lumps)
    const totalReq = sumColumn('td.lumps-total-cell');
    const reqNof = sumColumn('td.lumps-nof-val');
    const reqEaf2 = sumColumn('td.lumps-eaf2-val');
    const reqEaf3 = sumColumn('td.lumps-eaf3-val');

    // --- Helper to update UI ---
    const updateEl = (id, value) => {
        const el = document.getElementById(id);
        if (el) {
            // Use toLocaleString for the main large totals to match your image
            el.innerText = Math.round(value).toLocaleString('en-US');
        }
    };

    // Update Unit 1 Card
    updateEl('dash-u1-total', totalU1);
    updateEl('val-u1-k1', u1k1); updateEl('val-u1-k2', u1k2); updateEl('val-u1-k3', u1k3);
    updateEl('val-u1-k4', u1k4); updateEl('val-u1-k5', u1k5); updateEl('val-u1-k6', u1k6);

    // Update Unit 2 Card
    updateEl('dash-u2-total', totalU2);
    updateEl('val-u2-k7', u2k7); updateEl('val-u2-k8', u2k8);
    updateEl('val-u2-k9', u2k9); updateEl('val-u2-k10', u2k10);

    // Update Lumps Card
    updateEl('dash-lumps-total', totalReq);
    updateEl('val-lumps-nof', reqNof);
    updateEl('val-lumps-eaf2', reqEaf2);
    updateEl('val-lumps-eaf3', reqEaf3);
}