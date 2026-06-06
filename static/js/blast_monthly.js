

// Add this function to handle the new button group
function setMode(mode) {
    const isEdit = (mode === 'edit');
    
    // Update UI buttons
    document.getElementById('btn-view').classList.toggle('active', !isEdit);
    document.getElementById('btn-edit').classList.toggle('active', isEdit);
    
    // Toggle inputs
    const inputs = document.querySelectorAll('input, select.status-dropdown');
    inputs.forEach(el => el.disabled = !isEdit);
}

// Remove any duplicate DOMContentLoaded listeners and use this single block
document.addEventListener('DOMContentLoaded', () => {
    const now = new Date();
    const currentYear = now.getFullYear(); 
    const currentMonthIndex = now.getMonth(); // 0 for Jan, 4 for May, 11 for Dec

    // Map standard JS month (0-11) to your Financial Year dropdown (April = 0, March = 11)
    // If month is April (3) or later, subtract 3. If Jan-Mar (0-2), add 9.
    const financialMonthIndex = (currentMonthIndex >= 3) ? (currentMonthIndex - 3) : (currentMonthIndex + 9);
    
    // Adjust financial year backward if we are in Jan, Feb, or Mar
    const financialYear = (currentMonthIndex < 3) ? (currentYear - 1).toString() : currentYear.toString();

    // Set Year dynamically
    const yearSelect = document.getElementById('year-select');
    if (yearSelect) {
        for (let i = 0; i < yearSelect.options.length; i++) {
            if (yearSelect.options[i].value === financialYear) {
                yearSelect.selectedIndex = i;
                break;
            }
        }
    }

    // Set Month dynamically to match the dropdown layout
    const monthSelect = document.getElementById('month-select');
    if (monthSelect) {
        monthSelect.selectedIndex = financialMonthIndex;
    }

    // Initialize calendar and default mode
    generateCalendar();
    setMode('view');
});

async function generateCalendar() {
    const yearEl = document.getElementById('year-select');
    const monthEl = document.getElementById('month-select');

    // Check if elements exist before reading values to prevent errors
    if (!yearEl || !monthEl) return; 

    const year = yearEl.value;
    const monthName = monthEl.options[monthEl.selectedIndex].text;
    const tbody = document.getElementById('planning-body');
    
    // Show loading state

    tbody.innerHTML = '<tr><td colspan="13" class="text-center">Fetching data from Steel Planning...</td></tr>';

    try {
        // Fetch data from the new separate route
        const response = await fetch(`/get_blast_monthly_plan?month=${monthName}&year=${year}`);
        const data = await response.json();
        
        if (data.error) {
            tbody.innerHTML = `<tr><td colspan="13" class="text-danger">${data.error}</td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        data.forEach(row => {
    const tr = document.createElement('tr');

    
    // Calculations for new columns
   const bfTotal = row.bf1_cap + row.bf2_cap; 
    const pigTotal = row.bf1_pig + row.bf2_pig;
    const grandTotalRow = bfTotal + pigTotal;

    // Calculate initial value
    const bfCombined = row.bf1_cap + row.bf2_cap; 
    const pigIron = bfCombined - row.hm_total;

    tr.innerHTML = `
    <td class="sticky-col-left"><strong>${row.date}</strong></td>
    <td>
        <select class="status-dropdown status-${row.bf1_status.toLowerCase()}" onchange="handleStatusChange(this)">
            <option value="Normal" ${row.bf1_status === 'Normal' ? 'selected' : ''}>Normal</option>
            <option value="Shutdown" ${row.bf1_status === 'Shutdown' ? 'selected' : ''}>Shutdown</option>
            <option value="Breakdown" ${row.bf1_status === 'Breakdown' ? 'selected' : ''}>Breakdown</option>
        </select>
    </td>
    <td><input type="number" class="cap-in" value="${row.bf1_cap}" oninput="calculateTotal()"></td>
    <td><input type="number" class="pig-in" value="${row.bf1_pig ?? 0}" oninput="calculateTotal()"></td>
    <td><input type="number" class="sms-transfer-in" value="${row.sms2_transfer ?? 0}" oninput="calculateTotal()"></td>
    <td>
        <select class="status-dropdown status-${row.bf2_status.toLowerCase()}" onchange="handleStatusChange(this)">
            <option value="Normal" ${row.bf2_status === 'Normal' ? 'selected' : ''}>Normal</option>
            <option value="Shutdown" ${row.bf2_status === 'Shutdown' ? 'selected' : ''}>Shutdown</option>
            <option value="Breakdown" ${row.bf2_status === 'Breakdown' ? 'selected' : ''}>Breakdown</option>
        </select>
    </td>
    <td><input type="number" class="cap-in" value="${row.bf2_cap}" oninput="calculateTotal()"></td>
    <td><input type="number" class="pig-in" value="${row.bf2_pig ?? 0}" oninput="calculateTotal()"></td>
    <td><input type="number" class="sms-transfer-in" value="${row.sms3_transfer ?? 0}" oninput="calculateTotal()"></td>
    <td class="bf-combined-total">${bfTotal}</td>
    <td class="pig-combined-total">${pigTotal}</td>
    
    <td class="row-result">${grandTotalRow}</td>
    
    <td class="hm-nof-cell">${row.hm_nof}</td>
    <td class="hm-eaf2-cell">${row.hm_eaf2}</td>
    <td class="hm-eaf3-cell">${row.hm_eaf3}</td>
    <td class="hm-row-total fw-bold">${row.hm_total}</td>

    <td class="pig-iron-cell">${pigIron}</td>
    
    <td class="sticky-col-right"><i class="fas fa-edit edit-icon"></i></td>
    `;
    tbody.appendChild(tr);
});


        // Update the summary cards and bottom totals immediately after loading
        calculateTotal();
        
        // Re-apply "View" mode restrictions if the page is currently in View mode
        if (typeof setMode === 'function') {
            const currentMode = document.getElementById('btn-edit').classList.contains('active') ? 'edit' : 'view';
            setMode(currentMode);
        }

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="13" class="text-danger">System Error: ${err.message}</td></tr>`;
    }
}


function handleStatusChange(select) {
    select.className = `status-dropdown status-${select.value}`;
    const row = select.closest('tr');
    // If status isn't normal, zero out the capacity input for that BF
    if (select.value !== 'normal') {
        const capacityInput = select.parentElement.nextElementSibling.querySelector('input');
        capacityInput.value = 0;
    }
    calculateTotal();
}

function calculateTotal() {
    // ... existing calculation variables ...
    let grandTotal = 0;
    let bf1CapSum = 0, bf1PigSum = 0;
    let bf2CapSum = 0, bf2PigSum = 0;
    let nofSum = 0, eaf2Sum = 0, eaf3Sum = 0;
    let bfCombinedSum = 0, pigCombinedSum = 0;
    let pigIronGrandSum = 0;

    const rows = document.querySelectorAll('#planning-body tr');

    rows.forEach(row => {
        // PRODUCTION: Get input values
        const caps = row.querySelectorAll('.cap-in');
        const pigs = row.querySelectorAll('.pig-in');
        
        const c1 = parseFloat(row.querySelectorAll('.cap-in')[0]?.value) || 0;
        const p1 = parseFloat(row.querySelectorAll('.pig-in')[0]?.value) || 0;
        const c2 = parseFloat(row.querySelectorAll('.cap-in')[1]?.value) || 0;
        const p2 = parseFloat(row.querySelectorAll('.pig-in')[1]?.value) || 0;

        bf1CapSum += c1; bf1PigSum += p1;
        bf2CapSum += c2; bf2PigSum += p2;
        
        // Summing columns
        bfCombinedSum += (c1 + c2);
        pigCombinedSum += (p1 + p2);
        
        const rowTotal = c1 + p1 + c2 + p2;
        grandTotal += rowTotal;
        
        // REQUIREMENTS: Get current text values
         nofSum += parseFloat(row.querySelector('.hm-nof-cell')?.textContent) || 0;
        eaf2Sum += parseFloat(row.querySelector('.hm-eaf2-cell')?.textContent) || 0;
        eaf3Sum += parseFloat(row.querySelector('.hm-eaf3-cell')?.textContent) || 0;
        pigIronGrandSum += parseFloat(row.querySelector('.pig-iron-cell')?.textContent) || 0;
    
        
        // --- START NEW LOGIC ---
        // 1. Calculate BF Combined Total (c1 + c2)
        const bfCombined = c1 + c2;
        
        // 2. Get current HM Row Total (assuming this class exists in your HTML)
        const hmRowTotal = parseFloat(row.querySelector('.hm-row-total')?.textContent) || 0;
        
        // 3. Calculate Pig Iron
        const pigIronVal = bfCombined - hmRowTotal;
        
        // 4. Update the UI for this specific row
      
        const pigIronCell = row.querySelector('.pig-iron-cell'); // Ensure this matches your HTML class
if (pigIronCell) {
    pigIronCell.innerText = pigIronVal;
    
    // RED for negative, GREEN for positive
    pigIronCell.style.color = pigIronVal < 0 ? 'var(--danger)' : 'var(--success)';
    pigIronCell.style.fontWeight = '700'; // Makes it stand out
}
        // --- END NEW LOGIC ---

        const total = c1 + p1 + c2 + p2;
        const rowResult = row.querySelector('.row-result');
        if (rowResult) rowResult.innerText = total;
        grandTotal += total;
    });

    // Update the final display section
    

    // ... existing footer updates ...
    document.getElementById('ft-hm-total').innerText = (nofSum + eaf2Sum + eaf3Sum).toLocaleString();
    document.getElementById('ft-pig-iron').innerText = pigIronGrandSum.toLocaleString();

    // --- ADD THIS TO UPDATE SUMMARY CARDS ---
    document.getElementById('bf1-cap-total').innerText = bf1CapSum.toLocaleString();
    document.getElementById('bf1-pig-total').innerText = bf1PigSum.toLocaleString();
    document.getElementById('bf2-cap-total').innerText = bf2CapSum.toLocaleString();
    document.getElementById('bf2-pig-total').innerText = bf2PigSum.toLocaleString();
    
    // HM Totals
    document.getElementById('hm-nof-total').innerText = nofSum.toLocaleString();
    document.getElementById('hm-eaf2-total').innerText = eaf2Sum.toLocaleString();
    document.getElementById('hm-eaf3-total').innerText = eaf3Sum.toLocaleString();
    document.getElementById('hm-grand-total').innerText = (nofSum + eaf2Sum + eaf3Sum).toLocaleString();
}



function toggleEditMode() {
    const isEdit = document.getElementById('edit-toggle').checked;
    const inputs = document.querySelectorAll('input, select.status-dropdown');
    inputs.forEach(el => el.disabled = !isEdit);
}

function editRow(icon) {
    const row = icon.closest('tr');
    row.style.backgroundColor = '#f0f9ff';
    setTimeout(() => row.style.backgroundColor = 'transparent', 1000);
}

async function saveData() {
    const rows = document.querySelectorAll('#planning-body tr');
    const payload = [];

    rows.forEach(row => {
        payload.push({
            date: row.querySelector('.sticky-col-left').innerText,
            bf1_status: row.querySelectorAll('select')[0].value,
            bf1_cap: row.querySelectorAll('.cap-in')[0].value,
            bf1_pig: row.querySelectorAll('.pig-in')[0].value,
            sms2_transfer: row.querySelectorAll('.sms-transfer-in')[0].value,
            bf2_status: row.querySelectorAll('select')[1].value,
            bf2_cap: row.querySelectorAll('.cap-in')[1].value,
            bf2_pig: row.querySelectorAll('.pig-in')[1].value,
            sms3_transfer: row.querySelectorAll('.sms-transfer-in')[1].value,
            // Ensure this total matches what the backend logic might expect 
            // or calculate it on the backend.
            total_prod: parseFloat(row.querySelector('.row-result').innerText) || 0,

            bf_combined: parseFloat(row.querySelector('.bf-combined-total').innerText) || 0,
            pig_combined: parseFloat(row.querySelector('.pig-combined-total').innerText) || 0
        });
    });

    try {
        // Corrected Route URL:
        const response = await fetch('/save_blast_monthly_batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // Corrected Key 'days' to match Python .get('days')
            body: JSON.stringify({ days: payload }) 
        });

        const result = await response.json();
        if (result.success) {
            alert("Data saved successfully!");
            generateCalendar(); 
        } else {
            alert("Error saving data: " + result.message);
        }
    } catch (error) {
        console.error("Error:", error);
    }
}

function calculateHMRow(input) {
    const row = input.closest('tr');
    const nof = parseFloat(row.querySelector('.nof-val').value) || 0;
    const eaf2 = parseFloat(row.querySelector('.eaf2-val').value) || 0;
    const eaf3 = parseFloat(row.querySelector('.eaf3-val').value) || 0;
    
    const rowTotal = nof + eaf2 + eaf3;
    row.querySelector('.hm-row-total').innerText = rowTotal;

    calculateTotal(); // Refresh summary cards
}