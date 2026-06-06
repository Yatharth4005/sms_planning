let currentTargetType = 'OSP';

document.addEventListener('DOMContentLoaded', () => {
    // Initial setup
    renderKilnFleetStatus();
    const table = document.getElementById('productionTable');
    if(table) table.addEventListener('input', calculateTotal);
    
    setTarget('OSP'); // Fetch data automatically on load
});

// --- RENDER KILN FLEET STATUS ---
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

    const yearSelect = document.getElementById('year-select');
    if (yearSelect) {
        document.getElementById('fleet-year-display').innerText = `${yearSelect.value} - ANNUAL PLAN`;
    }
}

// --- TARGET SWITCHER (ABP / OSP) ---
function setTarget(type) {
    currentTargetType = type;
    
    document.getElementById('btn-abp').classList.toggle('active', type === 'ABP');
    document.getElementById('btn-osp').classList.toggle('active', type === 'OSP');
    
    const mainTitle = document.getElementById('main-table-title');
    if (type === 'ABP') {
        mainTitle.innerText = 'YEARLY ABP PLAN (Planner Editable)';
        mainTitle.className = 'table-main-title theme-abp';
    } else {
        mainTitle.innerText = 'YEARLY OSP PLAN (Planner Editable)';
        mainTitle.className = 'table-main-title theme-osp';
    }

    fetchData(); // Load data from DB when target changes
}

// --- MODE SWITCHER (VIEW / EDIT) ---
function setMode(mode) {
    const isEdit = (mode === 'edit');
    document.getElementById('btn-view').classList.toggle('active', !isEdit);
    document.getElementById('btn-edit').classList.toggle('active', isEdit);
    
    const inputs = document.querySelectorAll('tbody .prod-input');
    inputs.forEach(el => {
        // Jo data Daily se calculate hoke aaya hai, use edit mode mein bhi block rakhte hain
        // Taaki manual edit save hone par next refresh me over-write na ho jaaye.
        if (el.getAttribute('data-auto') === 'true') {
            el.disabled = true;
            el.style.backgroundColor = '#f1f5f9';
        } else {
            el.disabled = !isEdit;
            el.style.backgroundColor = '';
        }
    });
}

// --- FETCH DATA FROM DATABASE ---
async function fetchData() {
    const fy = document.getElementById('year-select').value;
    
    // Update Fleet Year Label
    document.getElementById('fleet-year-display').innerText = `${fy} - ANNUAL PLAN`;

    try {
        // 1. Fetch saved monthly plan from DB (Fallback ke liye)
        const monthRes = await fetch(`/get_dri_prod_month_plan?financial_year=${fy}&target_type=${currentTargetType}`);
        let dbMonthData = [];
        if(monthRes.ok) {
            dbMonthData = await monthRes.json();
        }

        // 2. Fetch daily data for the whole financial year to aggregate
        const startYear = parseInt(fy.split(' ')[0]);
        const endYear = startYear + 1;
        const fromDateStr = `${startYear}-04-01`;
        const toDateStr = `${endYear}-03-31`;

        const dailyRes = await fetch(`/get_dri_prod_daily?target_type=${currentTargetType}&from=${fromDateStr}&to=${toDateStr}`);
        let dailyData = [];
        if (dailyRes.ok) {
            dailyData = await dailyRes.json();
        }

        // Reset all inputs to 0 initially
        document.querySelectorAll('tbody .prod-input').forEach(i => {
            i.value = 0;
            i.removeAttribute('data-auto');
            i.title = "";
        });
        
        // Aggregate daily data into month-wise chunks
        let dailySums = {};
        let monthHasRecord = Array(12).fill(false);
        for (let i = 1; i <= 10; i++) {
            dailySums[`k${i}`] = Array(12).fill(0);
        }

        if (Array.isArray(dailyData) && dailyData.length > 0) {
            dailyData.forEach(row => {
                if (!row.date) return;
                const parts = row.date.split('-'); // e.g. ["2026", "06", "01"]
                if (parts.length !== 3) return;
                
                const monthRaw = parseInt(parts[1], 10) - 1; // 0=Jan, 5=Jun ... 11=Dec
                
                // Align to Financial Year (April is index 0, March is index 11)
                const monthIndex = monthRaw >= 3 ? monthRaw - 3 : monthRaw + 9; 
                
                monthHasRecord[monthIndex] = true; // Mark this month as having daily entries

                for (let i = 1; i <= 10; i++) {
                    dailySums[`k${i}`][monthIndex] += (parseFloat(row[`k${i}`]) || 0);
                }
            });
        }

        // Overwrite inputs: Apply calculated daily sum if available, else apply saved monthly
        for (let i = 1; i <= 10; i++) {
            const tr = document.querySelector(`tr[data-kiln="${i}"]`);
            if (!tr) continue;

            let savedRow = dbMonthData.find(r => r.kiln_no === i);

            for(let mIndex = 0; mIndex < 12; mIndex++) {
                const inputEl = tr.querySelector(`input[data-month="${mIndex}"]`);
                if (monthHasRecord[mIndex]) {
                    // Daily data override
                    inputEl.value = dailySums[`k${i}`][mIndex];
                    inputEl.setAttribute('data-auto', 'true');
                    inputEl.title = "Auto-calculated from Daily Plan";
                } else if (savedRow && savedRow.data && savedRow.data[mIndex] !== undefined) {
                    // Monthly saved fallback
                    inputEl.value = savedRow.data[mIndex];
                    inputEl.removeAttribute('data-auto');
                    inputEl.title = "Manual Entry";
                }
            }
        }
        
        calculateTotal();
        setMode(document.getElementById('btn-edit').classList.contains('active') ? 'edit' : 'view');

    } catch (err) {
        console.error("Database Connection Error:", err);
    }
}

// --- SAVE DATA TO DATABASE ---
async function saveData() {
    const fy = document.getElementById('year-select').value;
    let dataToSave = [];

    document.querySelectorAll('tbody tr').forEach(row => {
        const kilnNo = parseInt(row.getAttribute('data-kiln'));
        if (!kilnNo) return;

        let monthData = [];
        for(let m = 0; m < 12; m++) {
            monthData.push(parseFloat(row.querySelector(`input[data-month="${m}"]`).value) || 0);
        }

        dataToSave.push({
            kiln_no: kilnNo,
            data: monthData
        });
    });

    try {
        const response = await fetch('/save_dri_prod_month_plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                financialYear: fy,
                targetType: currentTargetType,
                rows: dataToSave
            })
        });

        const result = await response.json();
        alert(result.message);
        
    } catch (err) {
        alert("Error sending data to server: " + err.message);
    }
}

// --- CALCULATION LOGIC ---
function calculateTotal() {
    // Rows (H1, H2, Annual)
    document.querySelectorAll('tbody tr').forEach(row => {
        let h1Sum = 0, h2Sum = 0;
        
        for (let m = 0; m < 12; m++) {
            let val = parseFloat(row.querySelector(`input[data-month="${m}"]`).value) || 0;
            if (m < 6) h1Sum += val; // Apr to Sep
            else h2Sum += val;       // Oct to Mar
        }
        
        const annualTotal = h1Sum + h2Sum;
        row.querySelector('.h1-total').textContent = h1Sum;
        row.querySelector('.h2-total').textContent = h2Sum;
        row.querySelector('.row-total').textContent = annualTotal;

        // Update Fleet Grid cards
        const kilnNo = parseInt(row.getAttribute('data-kiln'));
        const kCard = document.getElementById(`sc-k${kilnNo}`);
        if(kCard) kCard.innerText = annualTotal;
    });

    // Columns (DRI-1, DRI-2, Grand Total)
    let grandH1 = 0, grandH2 = 0;
    
    for (let m = 0; m < 12; m++) {
        let d1 = 0, d2 = 0;
        document.querySelectorAll('tbody tr').forEach(row => {
            const kilnNo = parseInt(row.getAttribute('data-kiln'));
            const val = parseFloat(row.querySelector(`input[data-month="${m}"]`).value) || 0;
            
            if (kilnNo <= 6) d1 += val;
            else d2 += val;
        });
        
        document.getElementById(`dri1-${m}`).textContent = d1;
        document.getElementById(`dri2-${m}`).textContent = d2;
        document.getElementById(`grand-${m}`).textContent = d1 + d2;
    }

    // Summarize H1, H2, Annual for Footer
    let d1H1 = 0, d1H2 = 0, d2H1 = 0, d2H2 = 0;
    document.querySelectorAll('tbody tr').forEach(row => {
        const kilnNo = parseInt(row.getAttribute('data-kiln'));
        const h1 = parseFloat(row.querySelector('.h1-total').textContent) || 0;
        const h2 = parseFloat(row.querySelector('.h2-total').textContent) || 0;

        if (kilnNo <= 6) { d1H1 += h1; d1H2 += h2; } 
        else { d2H1 += h1; d2H2 += h2; }
    });

    document.getElementById('dri1-h1').textContent = d1H1;
    document.getElementById('dri1-h2').textContent = d1H2;
    document.getElementById('dri1-annual').textContent = d1H1 + d1H2;

    document.getElementById('dri2-h1').textContent = d2H1;
    document.getElementById('dri2-h2').textContent = d2H2;
    document.getElementById('dri2-annual').textContent = d2H1 + d2H2;

    document.getElementById('grand-h1').textContent = d1H1 + d2H1;
    document.getElementById('grand-h2').textContent = d1H2 + d2H2;
    document.getElementById('grand-annual').textContent = (d1H1 + d1H2) + (d2H1 + d2H2);

    // Update Top Scorecards
    const scDri1 = document.getElementById('sc-dri1');
    const scDri2 = document.getElementById('sc-dri2');
    const scDric = document.getElementById('sc-dric');
    
    if(scDri1) scDri1.innerText = d1H1 + d1H2;
    if(scDri2) scDri2.innerText = d2H1 + d2H2;
    if(scDric) scDric.innerText = (d1H1 + d1H2) + (d2H1 + d2H2);
}

// --- EXPORT ---
function exportToExcel() {
    const table = document.getElementById('productionTable');
    if (!table) return;

    const clonedTable = table.cloneNode(true);
    const inputs = clonedTable.querySelectorAll('input');
    inputs.forEach(input => {
        const cell = input.parentElement;
        cell.textContent = input.value; 
    });

    const wb = XLSX.utils.table_to_book(clonedTable, { sheet: "Monthly Plan" });
    XLSX.writeFile(wb, `DRI_Monthly_${currentTargetType}_Plan.xlsx`);
}