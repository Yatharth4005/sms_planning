// 1. Global State Management
let currentPlan = {
    sms2: { billet: [], combi: [], slab: [] },
    sms3: { billet: [], combi: [], slab: [] }
};

let activeTab = { sms2: 'billet', sms3: 'billet' };
const CUSTOMERS = ['Plate Mill', 'Rail Mill', 'SPM', 'Market', 'Angul'];

// 2. Initialize Page
document.addEventListener('DOMContentLoaded', () => {
    initializeSelectors();

    
    document.getElementById('month-select').addEventListener('change', loadPlan);
    document.getElementById('fy-select').addEventListener('change', loadPlan);
    loadPlan(); // This triggers the load immediately when the page opens
    

    // Generate 4 initial empty rows for every caster type
    ['sms2', 'sms3'].forEach(sms => {
        ['billet', 'combi', 'slab'].forEach(type => {
            for(let i=1; i<=4; i++) {
                currentPlan[sms][type].push({
                    section: "", 
                    grade: "", 
                    customer: "", 
                    plan: 0, 
                    isEditing: true 
                });
            }
        });
    });
    renderAll();
});

// 3. Core Rendering Logic (Asynchronous)
// IMPROVED Row Actions: Ensure it doesn't get stuck
function addRow(sms) {
    const type = activeTab[sms];
    console.log(`Adding row to ${sms} - ${type}`); // Debug log
    
    currentPlan[sms][type].push({ 
        section: "", 
        grade: "", 
        customer: "", 
        plan: 0, 
        isEditing: true 
    });
    
    renderTable(sms);
}

// IMPROVED Rendering: Added error handling and empty states
// ... (State Management and DOMContentLoaded remain the same)

async function renderTable(sms) {
    const type = activeTab[sms];
    const tbody = document.getElementById(`tbody-${sms}`);
    if (!tbody) return;

    const data = currentPlan[sms][type];
    
    try {
        // Fetch sections (will now return Mock Data if DB is missing)
        const sectionRes = await fetch(`/api/get_plan_sections?sms=${sms}&type=${type}`);
        const sections = await sectionRes.json();

        let html = '';
        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            
            // Fetch grades
            let grades = [];
            if (row.section) {
                // encodeURIComponent is vital for sizes like "150 x 150"
                const gradeRes = await fetch(`/api/get_plan_grades?sms=${sms}&type=${type}&section=${encodeURIComponent(row.section)}`);
                grades = await gradeRes.json();
            }

            html += `
                <tr>
                    <td>${i + 1}</td>
                    <td>${renderDropdown(sms, type, i, 'section', row.section, sections)}</td>
                    <td>${renderDropdown(sms, type, i, 'grade', row.grade, grades)}</td>
                    <td>${renderDropdown(sms, type, i, 'customer', row.customer, CUSTOMERS)}</td>
                    <td>
                        <input type="number" class="form-control form-control-sm" value="${row.plan || 0}" 
                            ${row.isEditing ? '' : 'disabled'} 
                            onchange="updateValue('${sms}','${type}',${i},'plan',this.value)">
                    </td>
                    <td>
                        <div class="d-flex gap-2">
                            <button class="btn btn-sm text-primary" onclick="toggleEdit('${sms}','${type}',${i})">
                                <i class="fas ${row.isEditing ? 'fa-save' : 'fa-edit'}"></i>
                            </button>
                            <button class="btn btn-sm text-danger" onclick="deleteRow('${sms}','${type}',${i})">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>`;
        }
        tbody.innerHTML = html;
        updateTotals();
    } catch (error) {
        console.error("Fetch Error:", error);
    }
}

// 4. Input & Dropdown Handling
function renderDropdown(sms, type, index, field, value, options) {
    const isEditing = currentPlan[sms][type][index].isEditing;
    if (!isEditing) return `<span class="fw-bold">${value || '---'}</span>`;
    
    let html = `<select class="form-select form-select-sm" onchange="updateValue('${sms}','${type}',${index},'${field}',this.value)">`;
    html += `<option value="">Select...</option>`;
    options.forEach(opt => {
        html += `<option value="${opt}" ${opt === value ? 'selected' : ''}>${opt}</option>`;
    });
    return html + `</select>`;
}

async function updateValue(sms, type, index, field, val) {
    currentPlan[sms][type][index][field] = field === 'plan' ? (parseFloat(val) || 0) : val;
    
    // Logic from your daily page: Reset grade when section changes
    if (field === 'section') {
        currentPlan[sms][type][index]['grade'] = ""; 
        await renderTable(sms); // Re-renders to populate the new Grade dropdown
    } else if (field === 'plan') {
        updateTotals();
    }
}



function deleteRow(sms, type, index) {
    currentPlan[sms][type].splice(index, 1);
    renderTable(sms);
}

function toggleEdit(sms, type, index) {
    currentPlan[sms][type][index].isEditing = !currentPlan[sms][type][index].isEditing;
    renderTable(sms);
}

// 6. Navigation & Filtering
function switchCaster(sms, type, btn) {
    activeTab[sms] = type;
    const parent = btn.parentElement;
    parent.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderTable(sms);
}

function filterSMS(view, btn) {
    const p2 = document.getElementById('panel-sms2');
    const p3 = document.getElementById('panel-sms3');
    const btns = btn.parentElement.querySelectorAll('.tgl-btn');
    btns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    p2.style.display = (view === 'both' || view === 'sms2') ? 'flex' : 'none';
    p3.style.display = (view === 'both' || view === 'sms3') ? 'flex' : 'none';

    updateTotals();
}

// 7. Totals Calculation
function updateTotals() {
    let s2Total = 0, s3Total = 0;
    
    // Determine which panels are currently visible (for Top KPI calculation)
    const p2Visible = document.getElementById('panel-sms2').style.display !== 'none';
    const p3Visible = document.getElementById('panel-sms3').style.display !== 'none';

    // Sets to store unique values across all casters
    let displaySections = new Set();
    let displayGrades = new Set();
    let displayCustomers = new Set();
    let displayTotalMT = 0;

    const processStats = (smsKey, isVisible) => {
        let shopTotal = 0;
        ['billet', 'combi', 'slab'].forEach(type => {
            currentPlan[smsKey][type].forEach(row => {
                const planVal = parseFloat(row.plan) || 0;
                shopTotal += planVal;

                // Only add to KPI sets if the shop is currently toggled "on"
                if (isVisible) {
                    displayTotalMT += planVal;
                    if (row.section) displaySections.add(`${smsKey}-${row.section}`);
                    if (row.grade) displayGrades.add(`${smsKey}-${row.grade}`);
                    if (row.customer) displayCustomers.add(row.customer);
                }
            });
        });
        return shopTotal;
    };

    // Calculate totals for both shops
    s2Total = processStats('sms2', p2Visible);
    s3Total = processStats('sms3', p3Visible);

    // 1. Update Shop-Specific Footers (Always shows total for that shop)
    document.getElementById('total-sms2').innerText = s2Total.toLocaleString();
    document.getElementById('total-sms3').innerText = s3Total.toLocaleString();

    // 2. Update Top KPI Cards (Based on selection: Both, SMS-2, or SMS-3)
    document.getElementById('total-mt').innerText = displayTotalMT.toLocaleString() + ' MT';
    document.getElementById('kpi-sections').innerText = displaySections.size;
    document.getElementById('kpi-customers').innerText = displayCustomers.size;
    document.getElementById('kpi-grades').innerText = displayGrades.size;
    
    // Daily Avg (Total / 30 days)
    const dailyAvg = displayTotalMT > 0 ? (displayTotalMT / 30).toFixed(0) : 0;
    document.getElementById('kpi-avg').innerText = Number(dailyAvg).toLocaleString() + ' MT';

    // 3. Update Bottom Grand Total (Always absolute sum of everything)
    // Re-calculating full totals without visibility filters for the final footer
    let absoluteTotal = 0;
    ['sms2', 'sms3'].forEach(s => {
        ['billet', 'combi', 'slab'].forEach(t => {
            currentPlan[s][t].forEach(r => absoluteTotal += (parseFloat(r.plan) || 0));
        });
    });
    document.getElementById('grand-total').innerText = absoluteTotal.toLocaleString() + ' MT';
}


function renderAll() {
    renderTable('sms2');
    renderTable('sms3');
}

function initializeSelectors() {
    const fySelect = document.getElementById('fy-select');
    const monthSelect = document.getElementById('month-select');
    
    // 1. Set Default Financial Year
    fySelect.value = "2026-2027";

    // 2. Set Current Month
    const now = new Date();
    const currentMonthIndex = now.getMonth(); // 0 = Jan, 3 = April, 4 = May...

    // Mapping standard JS months to your April-March dropdown indices
    // JS: 0(Jan), 1(Feb), 2(Mar), 3(Apr), 4(May)...
    // Your UI Index: 0(Apr) -> 11(Mar)
    let uiMonthIndex;
    if (currentMonthIndex >= 3) {
        uiMonthIndex = currentMonthIndex - 3; // April(3) becomes 0
    } else {
        uiMonthIndex = currentMonthIndex + 9; // Jan(0) becomes 9
    }

    monthSelect.value = uiMonthIndex;
}

// Add this function to your JS file
async function savePlan() {
    const fy = document.getElementById('fy-select').value;
    const monthText = document.getElementById('month-select').options[document.getElementById('month-select').selectedIndex].text;

    const payload = {
        fy_year: fy,
        plan_month: monthText,
        plan_data: currentPlan
    };

    try {
        const response = await fetch('/api/save_caster_plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await response.json();
        if (result.status === "success") {
            alert("Plan saved successfully!");
        } else {
            alert("Error: " + result.message);
        }
    } catch (error) {
        console.error("Save Error:", error);
    }
}


async function loadPlan() {
    const fy = document.getElementById('fy-select').value;
    const monthSelect = document.getElementById('month-select');
    const monthText = monthSelect.options[monthSelect.selectedIndex].text;

    try {
        const res = await fetch(`/api/load_caster_plan?fy=${fy}&month=${monthText}`);
        const data = await res.json();

        // If data exists in DB, use it. Otherwise, keep the default empty rows.
        if (Object.keys(data).length > 0 && (data.sms2.billet.length > 0 || data.sms3.billet.length > 0)) {
            currentPlan = data;
        } else {
            // Reset to empty state if no data found for the selected month
            resetPlanToEmpty(); 
        }
        renderAll();
    } catch (error) {
        console.error("Load Error:", error);
    }
}

// Helper to reset the grid
function resetPlanToEmpty() {
    currentPlan = { sms2: { billet: [], combi: [], slab: [] }, sms3: { billet: [], combi: [], slab: [] } };
    ['sms2', 'sms3'].forEach(sms => {
        ['billet', 'combi', 'slab'].forEach(type => {
            for(let i=1; i<=4; i++) {
                currentPlan[sms][type].push({ section: "", grade: "", customer: "", plan: 0, isEditing: true });
            }
        });
    });
}