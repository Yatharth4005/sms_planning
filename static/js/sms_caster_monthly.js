/* sms_caster_monthly.js - Optimized for Full Month View */

function getDaysInMonth(month, year) {
    return new Date(year, parseInt(month) + 1, 0).getDate();
}

/* Updated logic for Card Toggles and April default */

let currentViewMode = 'sms2'; // Global tracker for view

function handleCardToggle(element, mode) {
    // Remove active class from all cards
    document.querySelectorAll('.nav-card').forEach(card => card.classList.remove('active'));
    // Add active class to clicked card
    element.classList.add('active');
    
    currentViewMode = mode;
    switchViewMode();
}

/* sms_caster_monthly.js - Updated with Section Analysis Table Structure */

/* sms_caster_monthly.js - Updated Logic */

function switchViewMode() {
    const container = document.getElementById('dynamic-view-container');
    const monthWrapper = document.getElementById('month-wrapper');
    const footerSummary = document.getElementById('monthly-summary-bar'); // Get the footer
    const year = document.getElementById('year-range').value;
    
    container.innerHTML = '';

    if (currentViewMode === 'section_wise') {
        // 1. HIDE THE FOOTER for Section Analysis
        if (footerSummary) footerSummary.style.display = 'none';
        
        monthWrapper.classList.add('d-none'); 
        document.getElementById('schedule-label').innerText = `Section Wise Production FY ${year}-${parseInt(year)+1}`;
        renderSectionAnalysis(container, year);
    } else {
        // 2. SHOW THE FOOTER for SMS-II and SMS-III
        if (footerSummary) footerSummary.style.display = 'flex';
        
        monthWrapper.classList.remove('d-none'); 
        const monthName = document.getElementById('month-select').options[document.getElementById('month-select').selectedIndex].text;
        document.getElementById('schedule-label').innerText = `${monthName} ${year}`;
        renderFullMonthTable(currentViewMode, container, document.getElementById('month-select').value, year);
    }
}


/**
 * Renders the Section Analysis Table
 * Fixed: Added genBlank helper and proper alignment for presentation
 */
/**
 * Renders the Section Analysis Table with group-wise total rows
 * Fixed: Added genBlank helper and proper alignment for presentation
 */
async function renderSectionAnalysis(container, year) {
    try {
        const dataRes = await fetch(`/api/get_section_analysis_data?year=${year}`);
        const data = await dataRes.json();
        
        const wrapper = document.createElement('div');
        // Ensure the wrapper fills the available height
        wrapper.className = 'table-card-rounded analysis-scroll-container';

        const fiscalMonths = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
        
        const units = [
            { id: "sms-2", label: "SMS II", casters: ["Billet", "Combi", "Slab"] },
            { id: "sms-3", label: "SMS III", casters: ["Combi", "Billet"] }
        ];

        // Added 'h-100' logic or style to ensure table spans the height
        let tableHTML = `
        <table class="modern-table analysis-table poppins-font" style="min-height: 100%;">
            <thead>
                <tr class="analysis-main-header">
                    <th colspan="14"><div class="sticky-center-content">PRODUCT SECTION WISE PRODUCTION ANALYSIS</div></th>
                </tr>
                <tr class="sub-header-row">
                    <th class="sticky-col">CASTER UNIT</th>
                    <th class="sticky-col-2">SECTION</th>
                    ${fiscalMonths.map(m => `<th>${new Date(2000, m-1).toLocaleString('en-us', {month:'short'}).toUpperCase()}</th>`).join('')}
                </tr>
            </thead>
            <tbody>`;

        for (const unit of units) {
            const unitKeyLabel = unit.id === 'sms-2' ? 'SMS-2' : 'SMS-3';
            tableHTML += `<tr class="group-label"><td colspan="14"><div class="sticky-center-content">${unit.label} PRODUCTION</div></td></tr>`;

            for (const caster of unit.casters) {
                const sectionRes = await fetch(`/api/get_filtered_sections?shop=${encodeURIComponent(unit.label)}&caster=${encodeURIComponent(caster)}`);
                const allSections = await sectionRes.json();
                const displaySections = allSections.length > 0 ? allSections.sort() : ["No Sections Found"];
                const themeClass = `row-theme-${caster.toLowerCase()}`;

                // --- Track totals for the current Caster Group ---
                const casterMonthlyTotals = {};
                fiscalMonths.forEach(m => { casterMonthlyTotals[m] = 0; });

                displaySections.forEach((secName, index) => {
                    const monthlyValues = (data[unitKeyLabel] && data[unitKeyLabel][caster] && data[unitKeyLabel][caster][secName]) ? data[unitKeyLabel][caster][secName] : {};

                    tableHTML += `<tr class="${themeClass}">`;

                    // Increment the rowspan of the caster column by +1 to account for the total row
                    if (index === 0) {
                        tableHTML += `<td rowspan="${displaySections.length + 1}" class="sticky-col caster-name-cell">${caster.toUpperCase()}</td>`;
                    }

                    tableHTML += `<td class="sticky-col-2 section-name-cell">${secName}</td>`;

                    fiscalMonths.forEach(m => {
                        const val = parseFloat(monthlyValues[m]) || 0;
                        // Add to running group total
                        casterMonthlyTotals[m] += val;

                        tableHTML += `<td>${val > 0 ? Math.round(val).toLocaleString() : '-'}</td>`;
                    });

                    tableHTML += `</tr>`;
                });

                // --- Inject Highlighted Total Row for the Caster Group ---
                tableHTML += `<tr class="${themeClass} total-row-highlight" style="font-weight: 700; background-color: #fef08a !important; border-top: 2px solid #e2e8f0;">`;
                tableHTML += `<td class="sticky-col-2 section-name-cell" style="font-weight: 700; text-transform: uppercase; background-color: #fef08a !important;">TOTAL (${caster.toUpperCase()})</td>`;
                
                fiscalMonths.forEach(m => {
                    const totalVal = casterMonthlyTotals[m];
                    tableHTML += `<td style="color: #1e293b;">${totalVal > 0 ? Math.round(totalVal).toLocaleString() : '-'}</td>`;
                });
                tableHTML += `</tr>`;
            }
        }
        tableHTML += `</tbody></table>`;
        wrapper.innerHTML = tableHTML;
        container.appendChild(wrapper);
    } catch (e) { console.error("Error rendering section analysis:", e); }
}

/**
 * Renders the Full Month Table with individual row entries and vertical dividers.
 * @param {string} mode - 'sms2' or 'sms3'
 * @param {HTMLElement} container - The div where the table will be rendered
 * @param {string} month - 0-indexed month (0 = Jan)
 * @param {string} year - Selected year
 */
async function renderFullMonthTable(mode, container, month, year) {
    const units = mode === 'sms2' ? ['billet', 'combi', 'slab'] : ['billet', 'combi'];
    const apiMonth = parseInt(month) + 1;
    const daysInMonth = getDaysInMonth(month, year);
    
    let monthlyData = [];
    try {
        const response = await fetch(`/api/get_monthly_aggregated_data?month=${apiMonth}&year=${year}`);
        monthlyData = await response.json();
    } catch (e) { console.error(e); }

    const wrapper = document.createElement('div');
    wrapper.className = 'table-card-rounded';

    let tableHTML = `<table class="modern-table individual-rows-table">
        <thead>
            <tr>
                <th style="width: 80px; background:#f8fafc; color:#64748b; font-weight:700;">DATE</th>`;
    
    units.forEach((unit, index) => {
        const dividerClass = index > 0 ? 'caster-divider' : '';
        tableHTML += `<th colspan="4" class="h-past-${unit} ${dividerClass}">${mode.toUpperCase()} ${unit.toUpperCase()}</th>`;
    });
    
    tableHTML += `</tr><tr class="sub-header-row"><th></th>`;
    units.forEach((unit, index) => {
        const dividerClass = index > 0 ? 'caster-divider' : '';
        tableHTML += `<th class="${dividerClass}">SECTION</th><th>GRADE</th><th>PLAN</th><th>ACTUAL</th>`;
    });
    tableHTML += `</tr></thead><tbody>`;

    let totalPlanSums = { billet: 0, combi: 0, slab: 0 };
    let totalActualSums = { billet: 0, combi: 0, slab: 0 };

    for (let d = 1; d <= daysInMonth; d++) {
        const currentFullDate = `${year}-${apiMonth.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
        const displayDate = `${d.toString().padStart(2, '0')}/${apiMonth.toString().padStart(2, '0')}`;
        
        const dayEntry = monthlyData.find(item => item.date === currentFullDate);
        const rawRows = dayEntry ? dayEntry.rows.filter(r => r.unit.toLowerCase().replace('-', '') === mode) : [];

        const billetRows = rawRows.filter(r => r.type === 'billet');
        const combiRows = rawRows.filter(r => r.type === 'combi');
        const slabRows = rawRows.filter(r => r.type === 'slab');
        const maxRowsForDay = Math.max(1, billetRows.length, combiRows.length, slabRows.length);

        for (let i = 0; i < maxRowsForDay; i++) {
            tableHTML += `<tr>`;
            if (i === 0) {
                tableHTML += `<td class="date-col" rowspan="${maxRowsForDay}">${displayDate}</td>`;
            }

            units.forEach((u, index) => {
                const specificUnitRows = rawRows.filter(r => r.type === u);
                const rowData = specificUnitRows[i] || null;
                const dividerClass = index > 0 ? 'caster-divider' : '';
                const colorClass = `col-${u}`; // e.g., col-billet

                if (rowData) {
                    totalPlanSums[u] += rowData.plan;
                    totalActualSums[u] += rowData.actual;
                    tableHTML += `
                        <td class="${dividerClass} ${colorClass}">${rowData.section}</td>
                        <td class="${colorClass}">${rowData.grade}</td>
                        <td class="${colorClass}">${rowData.plan > 0 ? rowData.plan : '-'}</td>
                        <td class="${colorClass} text-actual-val">${rowData.actual > 0 ? rowData.actual : '-'}</td>
                    `;
                } else {
                    tableHTML += `
                        <td class="${dividerClass} ${colorClass}">-</td>
                        <td class="${colorClass}">-</td>
                        <td class="${colorClass}">-</td>
                        <td class="${colorClass} text-actual-val">-</td>
                    `;
                }
            });
            tableHTML += `</tr>`;
        }
    }

    tableHTML += `</tbody></table>`;
    wrapper.innerHTML = tableHTML;
    container.appendChild(wrapper);
  
updateFooterSummary(mode, totalPlanSums, totalActualSums, monthlyData);
} // This closing bracket belongs to renderFullMonthTable


/**
 * Updated to include Section Change Logic
 */
function updateFooterSummary(mode, plan, actual, rawMonthlyData) {
    const summaryContainer = document.getElementById('monthly-summary-bar');
    if (!summaryContainer) return;

    // --- LOGIC: Calculate Section Changes ---
    const calculateChanges = (unitType) => {
        let changeCount = 0;
        let lastSection = null;

        // Flatten all rows for this specific unit type across the month in date order
        const sortedRows = rawMonthlyData
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .flatMap(day => day.rows.filter(r => 
                r.unit.toLowerCase().replace('-', '') === mode && 
                r.type === unitType && 
                r.section && r.section !== '-'
            ));

        sortedRows.forEach(row => {
            if (lastSection !== null && row.section !== lastSection) {
                changeCount++;
            }
            lastSection = row.section;
        });
        return changeCount;
    };

    const sectionChanges = {
        billet: calculateChanges('billet'),
        combi: calculateChanges('combi'),
        slab: mode === 'sms2' ? calculateChanges('slab') : 0
    };

    // --- UI: Helper for Standard Cards ---
    const calculatePercent = (p, a) => (p > 0) ? ((a / p) * 100).toFixed(1) : "0.0";
    const getCard = (label, pVal, aVal, themeClass) => {
        const percent = calculatePercent(pVal, aVal);
        return `
        <div class="stat-card ${themeClass}">
            <div class="stat-header">
                <span class="stat-label">${label}</span>
                <span class="stat-percent">${percent}%</span>
            </div>
            <div class="stat-body">
                <div class="stat-col"><span class="stat-tiny">PLANNED</span><span class="stat-val">${Math.round(pVal).toLocaleString()}</span></div>
                <div class="stat-divider"></div>
                <div class="stat-col" style="text-align: right;"><span class="stat-tiny">ACTUAL</span><span class="stat-val-actual">${Math.round(aVal).toLocaleString()}</span></div>
            </div>
            <div class="stat-progress-bg"><div class="stat-progress-bar" style="width: ${Math.min(percent, 100)}%"></div></div>
        </div>`;
    };

    // --- UI: New Section Change Card ---
    const getChangeCard = () => {
        let rowsHtml = `
            <div class="change-row"><span>BILLET</span><strong>${sectionChanges.billet} <small>times</small></strong></div>
            <div class="change-row"><span>COMBI</span><strong>${sectionChanges.combi} <small>times</small></strong></div>`;
        
        if (mode === 'sms2') {
            rowsHtml += `<div class="change-row"><span>SLAB</span><strong>${sectionChanges.slab} <small>times</small></strong></div>`;
        }

        return `
        <div class="stat-card theme-changes">
            <div class="stat-header">
                <span class="stat-label"><i class="fa-solid fa-arrows-rotate"></i> SECTION CHANGES</span>
            </div>
            <div class="stat-body" style="display: block;">
                <div class="change-list-body">
                    ${rowsHtml}
                </div>
            </div>
        </div>`;
    };

    // --- Render Final View ---
    let html = getCard("BILLET CASTER", plan.billet, actual.billet, "theme-billet");
    html += getCard("COMBI CASTER", plan.combi, actual.combi, "theme-combi");
    if (mode === 'sms2') html += getCard("SLAB CASTER", plan.slab, actual.slab, "theme-slab");
    
    const grandPlan = plan.billet + plan.combi + (mode === 'sms2' ? plan.slab : 0);
    const grandActual = actual.billet + actual.combi + (mode === 'sms2' ? actual.slab : 0);
    
    html += getCard("MONTHLY AGGREGATE", grandPlan, grandActual, "theme-aggregate");
    html += getChangeCard(); // Add the new card at the end
    
    summaryContainer.innerHTML = html;
}


// --- PASTE THE NEW INITIALIZATION BLOCK HERE ---
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date();
    const currentMonth = today.getMonth(); // 0-indexed (0 = Jan, 1 = Feb, etc.)
    const currentYear = today.getFullYear();

    const monthSelect = document.getElementById('month-select');
    const yearSelect = document.getElementById('year-range');

    // 1. Automatically set dropdown to the current month
    if (monthSelect) {
        monthSelect.value = currentMonth;
    }

    // 2. Automatically set dropdown to the current year if it exists in options
    if (yearSelect) {
        if (yearSelect.querySelector(`option[value="${currentYear}"]`)) {
            yearSelect.value = currentYear;
        }
    }

    // 3. Fire initial view render
    switchViewMode();
});

