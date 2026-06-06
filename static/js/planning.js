/* planning.js - Consolidated and Fixed */


// Global runtime cache for OSP HM settings fetched from DB
let fetchedOSPData = {};


function safeDateParse(dateString) {
    if (!dateString) return null;
    const parts = dateString.split('-');
    if (parts.length !== 3) return null;
    
    const yearValue = parts[0];
    const monthNumStr = parts[1];
    const dayStr = parts[2];
    
    // Create safe local date object to extract month name safely
    const dateObj = new Date(parseInt(yearValue), parseInt(monthNumStr) - 1, parseInt(dayStr));
    const monthName = dateObj.toLocaleString('en-US', { month: 'long' });
    
    return {
        targetDate: `${dayStr}-${monthNumStr}-${yearValue}`, // DD-MM-YYYY for OSP Array Match
        cacheKey: `${monthName}-${yearValue}`,
        localKey: `OSP_DATA_${monthName}_${yearValue}`
    };
}
// Fetches OSP plan for a specific month from Local Storage (or fallback to DB)
// Fetches OSP plan for a specific month strictly from the DB API
async function loadOSPDataForMonth(dateString) {
    const dObj = safeDateParse(dateString);
    if (!dObj || fetchedOSPData[dObj.cacheKey]) return; // Already loaded or invalid

    try {
        // Fetch strictly from API to guarantee we get fresh Steel Production data
        const res = await fetch(`/get_calculated_osp_plan?month=${dObj.cacheKey.split('-')[0]}&year=${dObj.cacheKey.split('-')[1]}`);
        if (res.ok) {
            fetchedOSPData[dObj.cacheKey] = await res.json();
        } else {
            fetchedOSPData[dObj.cacheKey] = [];
        }
    } catch (e) {
        console.error("Critical Error: Failed to fetch OSP data:", e);
        fetchedOSPData[dObj.cacheKey] = [];
    }
}

// Extracts HM/DRI ratios for a specific daily block
function getOSPRatiosForDate(dateString) {
    const dObj = safeDateParse(dateString);
    if (!dObj) return null;

    const monthData = fetchedOSPData[dObj.cacheKey];
    if (!monthData || monthData.length === 0) return null;

    const dayData = monthData.find(d => d.date === dObj.targetDate);
    if (dayData && dayData.hm_pct) {
        return {
            nof: { hm: dayData.hm_pct.nof / 100, dri: (100 - dayData.hm_pct.nof) / 100 },
            eaf2: { hm: dayData.hm_pct.eaf2 / 100, dri: (100 - dayData.hm_pct.eaf2) / 100 },
            eaf3: { hm: dayData.hm_pct.eaf3 / 100, dri: (100 - dayData.hm_pct.eaf3) / 100 }
        };
    }
    return null;
}

// Extracts Yield percentages for a specific daily block directly from OSP Data
function getOSPYieldForDate(dateString) {
    const dObj = safeDateParse(dateString);
    if (!dObj) return null;

    const monthData = fetchedOSPData[dObj.cacheKey];
    if (!monthData || monthData.length === 0) return null;

    const dayData = monthData.find(d => d.date === dObj.targetDate);
    if (dayData && dayData.yield_pct) {
        return {
            nof: parseFloat(dayData.yield_pct.nof) / 100,
            eaf2: parseFloat(dayData.yield_pct.eaf2) / 100,
            eaf3: parseFloat(dayData.yield_pct.eaf3) / 100
        };
    }
    return null;
}


// Global runtime cache for steel settings fetched from DB
let fetchedYieldSettings = [];

// API Fetch Engine
async function loadYieldSettingsFromDB() {
    try {
        const res = await fetch('/get_steel_settings');
        if (res.ok) {
            fetchedYieldSettings = await res.json();
        }
    } catch (e) {
        console.error("Critical Error: Failed to fetch steel settings data from DB:", e);
    }
}



// Resolution Helper: Decodes active date block down to matching month yield factors
function getYieldForDate(dateString) {
    if (!dateString || fetchedYieldSettings.length === 0) {
        return { nof: 0, eaf2: 0, eaf3: 0 }; // Strictly zero default if data hasn't loaded
    }
    
    const dateObj = new Date(dateString);
    // Formats into exactly "Month YYYY" structure (e.g., "April 2026") matching s.planning_month_year in DB
    const monthName = dateObj.toLocaleString('en-US', { month: 'long' });
    const yearValue = dateObj.getFullYear();
    const targetKey = `${monthName} ${yearValue}`;

    const match = fetchedYieldSettings.find(item => item.month === targetKey);
    if (match && match.yield && match.yield.length >= 3) {
        return {
            nof:  parseFloat(match.yield[0]) / 100,  // converts yield % to decimal ratio
            eaf2: parseFloat(match.yield[1]) / 100,
            eaf3: parseFloat(match.yield[2]) / 100
        };
    }
    return { nof: 0, eaf2: 0, eaf3: 0 }; // Fallback to 0 if no record exists for that month
}

// Dropdown options
const sectionOptions = `<option value=""></option><option value="130 SQ">130 SQ</option><option value="165 SQ">165 SQ</option><option value="200 SQ">200 SQ</option><option value="RD 162">RD 162</option><option value="RD 180">RD 180</option><option value="RD 200">RD 200</option><option value="RD 220">RD 220</option>`;
const customerOptions = `<option value=""></option><option value="Plate Mill">Plate Mill</option><option value="Rail Mill">Rail Mill</option><option value="SPM">SPM</option><option value="Market">Market</option><option value="Angul">Angul</option>`;
const gradesS2Billet = `<option value=""></option><option value="HC88BX">HC88BX</option><option value="JSAW6">JSAW6</option><option value="EN8D">EN8D</option>`; 
const combiOptions = `<option value=""></option><option value="250 SQ">250 SQ</option><option value="285*390">285*390</option>`;
const slabOptions = `<option value=""></option><option value="1500-1800">1500-1800</option><option value="1800-2200">1800-2200</option>`;
const combiSMS3Options = `<option value=""></option><option value="RD 220">RD 220</option><option value="RD 350">RD 350</option>`;
const billetSMS3Options = `<option value=""></option><option value="130 SQ">130 SQ</option><option value="165 SQ">165 SQ</option>`;
const gradesS2Combi = `<option value=""></option><option value="JSAW2">JSAW2</option>`;
const gradesS2Slab = `<option value=""></option><option value="JS42A32">JS42A32</option>`;
const gradesS3Combi = `<option value=""></option><option value="RD 350">RD 350</option>`;
const gradesS3Billet = `<option value=""></option><option value="130 SQ">130 SQ</option>`;

// FIXED: Added async keyword right here
document.addEventListener("DOMContentLoaded", async function() {

    await loadYieldSettingsFromDB();
    
    const pageTitle = document.querySelector('.page-title');
    if (pageTitle) pageTitle.innerText = "Caster Planning";

    const dateInput = document.getElementById('baseDate');
    if (dateInput && !dateInput.value) dateInput.valueAsDate = new Date();

    toggleMode('view');

    const genBtn = document.querySelector('.btn-generate');
    if (genBtn) genBtn.onclick = generateBlocks;

    const saveBtn = document.querySelector('.btn-save');
    if (saveBtn) saveBtn.onclick = saveCasterPlanning;

    document.querySelectorAll('.tgl-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.tgl-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });

    const container = document.getElementById('blocksContainer');
    if (container) {
        container.addEventListener('change', function(e) {
            if (e.target.classList.contains('db-section')) {
                console.log("Triggered: Section change detected");
                updateGradesBySection(e.target).then(() => {
                    const tbody = e.target.closest('tbody');
                    if (tbody) {
                        const blockId = tbody.id.replace('tbody-', '');
                        handleAllCalculations(blockId); 
                    }
                });
            }
            if (e.target.classList.contains('grade-select')) {
                const tbody = e.target.closest('tbody');
                if (tbody) {
                    const blockId = tbody.id.replace('tbody-', '');
                    handleAllCalculations(blockId);
                }
            }
        });
    }
    generateBlocks(); 
});

// --- 1. POPUP / MODAL LOGIC ---
window.openCalcSettings = function() {
    const modalElement = document.getElementById('calcSettingsModal');
    if (!modalElement) return;

    const baseInput = document.getElementById('baseDate');
    const targetDate = baseInput && baseInput.value ? new Date(baseInput.value) : new Date();
    const dateString = targetDate.toISOString().split('T')[0];
    
    const ratios = getOSPRatiosForDate(dateString);
    const viewBody = document.getElementById('view-logic-content');

    if (viewBody) {
        if (!ratios) {
            viewBody.innerHTML = `
                <div class="alert alert-warning mb-0 p-2">
                    <i class="fas fa-exclamation-triangle me-1"></i> <strong>OSP data not available</strong> for selected date (${dateString}). 
                    Please ensure the OSP schedule is populated.
                </div>`;
        } else {
            viewBody.innerHTML = `
                <div class="mb-2 text-dark"><strong>Current Active Ratios (Fetched from OSP for ${dateString}):</strong></div>
               <ul class="list-unstyled mb-0 ms-2">
                    <li class="mb-1">• <b>EAF-2:</b> HM <span class="text-primary">${parseFloat((ratios.eaf2.hm * 100).toFixed(2))}%</span> | DRI/Scrap <span class="text-secondary">${parseFloat((ratios.eaf2.dri * 100).toFixed(2))}%</span></li>
                    <li class="mb-1">• <b>NOF:</b> HM <span class="text-primary">${parseFloat((ratios.nof.hm * 100).toFixed(2))}%</span> | DRI/Scrap <span class="text-secondary">${parseFloat((ratios.nof.dri * 100).toFixed(2))}%</span></li>
                    <li class="mb-1">• <b>EAF-3:</b> HM <span class="text-primary">${parseFloat((ratios.eaf3.hm * 100).toFixed(2))}%</span> | DRI/Scrap <span class="text-secondary">${parseFloat((ratios.eaf3.dri * 100).toFixed(2))}%</span></li>
                </ul>
                <div class="mt-3 p-2 bg-white border border-info rounded text-info" style="font-size: 0.75rem;">
                    <i class="fas fa-info-circle me-1"></i> <strong>Note:</strong> Ratios are dynamically fetched from the OSP Page based on the selected date. SMS planning outputs are calculated using these active daily ratios.
                </div>`;
        }
    }

    
    const editBody = document.getElementById('edit-config-body');
    if(editBody) {
        editBody.innerHTML = ''; 
        const keys = { "eaf2": "EAF-2", "nof": "NOF", "eaf3": "EAF-3" };
        
        for (const [key, label] of Object.entries(keys)) {
            const row = `
                <tr>
                    <td class="fw-bold">${label}</td>
                    <td>
                        <input type="number" class="form-control form-control-sm cfg-hm text-center" 
                            value="${Math.round(hmConfig[key].hm * 100)}" 
                            data-key="${key}" 
                            oninput="syncDri(this)">
                    </td>
                    <td>
                        <input type="number" class="form-control form-control-sm cfg-dri text-center" 
                            value="${Math.round(hmConfig[key].dri * 100)}" 
                            data-key="${key}" 
                            oninput="syncHm(this)"> </td>
                    <td class="text-center small fw-bold">100%</td>
                </tr>`;
            editBody.insertAdjacentHTML('beforeend', row);
        }
    }
    const modalInstance = bootstrap.Modal.getOrCreateInstance(modalElement);
    modalInstance.show();
};





// --- 2. BLOCK GENERATION ---
// --- 2. BLOCK GENERATION ---
async function generateBlocks() {
    const container = document.getElementById('blocksContainer');
    const baseInput = document.getElementById('baseDate');
    if (!container || !baseInput || !baseInput.value) return;

    const activeModeBtn = document.querySelector('.tgl-btn.active');
    const activeMode = activeModeBtn ? activeModeBtn.innerText.trim().toUpperCase() : 'DAILY';
    
    container.innerHTML = '';
    let datesToGenerate = [];
    let baseDate = new Date(baseInput.value);

    if (activeMode === 'DAILY') {
        datesToGenerate.push(new Date(baseDate));
    } else if (activeMode === 'WEEKLY') {
        for (let i = 0; i < 7; i++) {
            let d = new Date(baseDate);
            d.setDate(baseDate.getDate() + i);
            datesToGenerate.push(d);
        }
    } else if (activeMode === 'MONTHLY') {
        let y = baseDate.getFullYear(), m = baseDate.getMonth();
        let daysInMonth = new Date(y, m + 1, 0).getDate();
        for (let i = 1; i <= daysInMonth; i++) {
            datesToGenerate.push(new Date(y, m, i));
        }
    }

    // AWAIT OSP DATA FETCH COMPLETION
    const uniqueMonths = new Set(datesToGenerate.map(d => d.toISOString().split('T')[0]));
    for (const dStr of uniqueMonths) {
        await loadOSPDataForMonth(dStr);
    }

    // NOW build the UI, knowing data is ready in memory
    for (const d of datesToGenerate) {
        const formattedDate = d.toISOString().split('T')[0]; 
        const blockId = `date_${formattedDate.replace(/-/g, '_')}`; 
        
        let label = d.toLocaleDateString('en-GB', { 
            weekday: 'long', 
            day: '2-digit', 
            month: 'short', 
            year: 'numeric' 
        });
        
        createBlock(container, label, blockId);
        
        const blockElem = container.lastElementChild;
        blockElem.setAttribute('data-block-date', formattedDate);
        
        // Wait for saved database rows to populate the table inputs
        await loadSavedData(formattedDate, blockId);
    }

    const currentModeBtn = document.querySelector('.switch-btn.active');
    const currentMode = currentModeBtn ? currentModeBtn.innerText.trim().toLowerCase() : 'view';
    toggleMode(currentMode);

    // FINALLY, trigger a global card update across all blocks
    updateSummaryCards();
}

// --- 3. UI & CALCULATIONS ---
window.toggleMode = function(mode) {
    const container = document.getElementById('blocksContainer');
    if (!container) return;
    document.querySelectorAll('.switch-btn').forEach(btn => {
        btn.classList.remove('active');
        if(btn.innerText.trim().toLowerCase() === mode.toLowerCase()) btn.classList.add('active');
    });
    if (mode === 'view') {
        container.classList.add('view-only-mode');
        container.querySelectorAll('input, select').forEach(el => el.disabled = true);
    } else {
        container.classList.remove('view-only-mode');
        container.querySelectorAll('input, select').forEach(el => el.disabled = false);
    }
};

window.updateCalculations = function(blockId) {
    const root = document.getElementById(`tbody-${blockId}`);
    if (!root) return;
    const sum = (cls) => Array.from(root.querySelectorAll('.' + cls)).reduce((a, b) => a + (Number(b.value) || 0), 0);
   
    const s2bp = sum('s2-billet-p'), s2cp = sum('s2-combi-p'), s2sp = sum('s2-slab-p'), s3cp = sum('s3-combi-p'), s3bp = sum('s3-billet-p');
    const s2ba = sum('s2-billet-a'), s2ca = sum('s2-combi-a'), s2sa = sum('s2-slab-a'), s3ca = sum('s3-combi-a'), s3ba = sum('s3-billet-a');

    const sms2Plan = s2bp + s2cp + s2sp, sms3Plan = s3bp + s3cp, steelTotal = Math.round(sms2Plan + sms3Plan);
    
    const eaf2Input = document.getElementById(`hm-steel-EAF-II-${blockId}`);
    const eaf2Steel = eaf2Input ? Math.round(Number(eaf2Input.value) || 0) : 0;
    
    const eaf3Val = Math.round(sms3Plan); 
    const nofSteel = Math.round(steelTotal - (eaf2Steel + eaf3Val)); 
    const sms2RowSteel = eaf2Steel + nofSteel; 

    const targetMap = {  
        'NOF': nofSteel, 
        'EAF-III': eaf3Val, 
        'SMS2': sms2RowSteel, 
        'SMS-3': eaf3Val,   
        'Total': steelTotal 
    };

    Object.entries(targetMap).forEach(([lbl, val]) => {
        const el = document.getElementById(`hm-steel-${lbl}-${blockId}`);
        if(el) el.value = val;
    });


    const parentBlock = root.closest('.date-block');
    const dateString = parentBlock ? parentBlock.getAttribute('data-block-date') : '';
    
    // FETCH YIELD STRICTLY FROM OSP PAGE (Fallback to 0 if OSP not planned)
    const ospYield = getOSPYieldForDate(dateString);
    const dynamicYield = ospYield ? ospYield : { nof: 0, eaf2: 0, eaf3: 0 }; 
    
    const dynamicRatios = getOSPRatiosForDate(dateString); // Fetch dynamic OSP ratios

    const applyMult = (id, stl, cfg, yieldVal) => {
        const h = document.getElementById(`hm-hm-${id}-${blockId}`);
        const d = document.getElementById(`hm-dri-${id}-${blockId}`);
        
        // Edge Case Handling: Missing OSP Data
        if (!cfg) {
            if(h) { h.value = 0; h.title = "OSP data missing"; h.style.border = "1px solid red"; }
            if(d) { d.value = 0; d.title = "OSP data missing"; d.style.border = "1px solid red"; }
            return { hm: 0, dri: 0 };
        }

        if(h) { h.title = `Calculated using OSP HM%: ${parseFloat((cfg.hm * 100).toFixed(2))}%`; h.style.border = ""; }
        if(d) { d.title = `Calculated using OSP DRI/Scrap%: ${parseFloat((cfg.dri * 100).toFixed(2))}%`; d.style.border = ""; }


        if (stl !== 0 && yieldVal > 0) {
            const totalMetal = Math.abs(stl / yieldVal);
            const rawHm = Math.abs(totalMetal * cfg.hm);
            const rawDri = Math.abs(totalMetal * cfg.dri);
            
            if(h) h.value = Math.round(rawHm);
            if(d) d.value = Math.round(rawDri);
            
            return { hm: rawHm, dri: rawDri };
        } else {
            if(h) h.value = 0;
            if(d) d.value = 0;
            return { hm: 0, dri: 0 };
        }
    };

    // Pass the dynamic ratios mapped to the respective furnaces
    const eaf2Res = applyMult('EAF-II', eaf2Steel, dynamicRatios?.eaf2, dynamicYield.eaf2);
    const nofRes  = applyMult('NOF', nofSteel, dynamicRatios?.nof, dynamicYield.nof);
    const eaf3Res = applyMult('EAF-III', eaf3Val, dynamicRatios?.eaf3, dynamicYield.eaf3);
    applyMult('SMS-3', eaf3Val, dynamicRatios?.eaf3, dynamicYield.eaf3);


    const res = {
        'hm-hm-SMS2': Math.round(eaf2Res.hm + nofRes.hm),
        'hm-dri-SMS2': Math.round(eaf2Res.dri + nofRes.dri),
        'hm-hm-SMS-3': Math.round(eaf3Res.hm),
        'hm-dri-SMS-3': Math.round(eaf3Res.dri),
        'hm-hm-Total': Math.round(eaf2Res.hm + nofRes.hm + eaf3Res.hm),
        'hm-dri-Total': Math.round(eaf2Res.dri + nofRes.dri + eaf3Res.dri)
    };

    Object.entries(res).forEach(([id, val]) => {
        const el = document.getElementById(`${id}-${blockId}`);
        if(el) el.value = val;
    });

    const totalsMapping = {
        's2-billet-p-total': s2bp, 's2-billet-a-total': s2ba, 's2-combi-p-total': s2cp, 's2-combi-a-total': s2ca,
        's2-slab-p-total': s2sp, 's2-slab-a-total': s2sa, 's3-combi-p-total': s3cp, 's3-combi-a-total': s3ca,
        's3-billet-p-total': s3bp, 's3-billet-a-total': s3ba
    };
    Object.entries(totalsMapping).forEach(([id, val]) => {
        const el = document.getElementById(`${id}-${blockId}`);
        if(el) el.innerText = val;
    });

    const grandMapping = { 'sms2-grand-p': sms2Plan, 'sms2-grand-a': (s2ba + s2ca + s2sa), 'sms3-grand-p': sms3Plan, 'sms3-grand-a': (s3ca + s3ba) };
    Object.entries(grandMapping).forEach(([id, val]) => {
        const el = document.getElementById(`${id}-${blockId}`);
        if(el) el.innerText = val;
    });
};

window.toggleUnitStatus = function(btn, unitKey, blockId) {
    // Check if it is currently in shutdown mode
    const isShutdown = btn.classList.contains('status-shutdown');
    const statsContainer = document.getElementById(`stats-${unitKey}-${blockId}`);
    
    // Retrieve the original text (EBT CHANGED, SHELL CHANGED, or default Active)
    const originalStatusText = btn.dataset.originalStatus || 'Active';
    
    if (!isShutdown) {
        // If it is Active OR Alerting (EBT Changed), prompt for shutdown time
        const hours = prompt("Enter shutdown duration in hours (0-24):", "8");
        if (hours === null) return; 
        const num = parseFloat(hours);
        if (isNaN(num) || num < 0 || num > 24) return;
        
        // Determine the text to show before the time badge
        const displayPrefix = (originalStatusText === 'Active') ? 'Shutdown' : originalStatusText;

        // Set classes for shutdown state and apply the dynamic prefix
        btn.className = "btn-status status-shutdown";
        btn.innerHTML = `${displayPrefix} <span class="shutdown-time-badge">${num}h</span>`;
        
        if(statsContainer) {
            statsContainer.innerHTML = `<span>Avail: ${Math.round(24 - num)}h</span>`;
        }
    } else {
        // Revert back to the exact original status
        btn.className = (originalStatusText === 'Active') ? "btn-status status-active" : "btn-status maint-alert-active";
        btn.innerText = originalStatusText;
        
        if(statsContainer) {
            statsContainer.innerHTML = `<span>Avail: 24h</span>`;
        }
    }
    handleAllCalculations(blockId); 
};

function createBlock(parent, dateLabel, blockId) {
    const div = document.createElement('div');
    div.className = 'date-block';
    
    // Extract raw YYYY-MM-DD from blockId (e.g., date_2026_05_22 -> 2026-05-22)
    const rawDateStr = blockId.replace('date_', '').replace(/_/g, '-');

    div.innerHTML = `
        <div class="date-header">
            <span><i class="far fa-calendar-alt me-2 text-primary"></i> ${dateLabel}</span>
            <button class="btn-add-row" onclick="addRow('${blockId}')"><i class="fas fa-plus me-1"></i> Add Row</button>
        </div>
        
        <div id="plan-alert-${blockId}" class="mx-3 mt-2 px-3 py-2 rounded d-none" style="font-size: 0.85rem; display: flex; align-items: center; transition: all 0.3s ease;">
        </div>

        <div class="container-fluid my-3 px-2">
           <div class="row g-3">
                
                <div class="col-xl-3 col-lg-3 col-md-6">
                    <div class="kpi-light-card border-indicator-purple tint-bg-purple">
                        <div class="kpi-light-header">
                            <span class="kpi-light-title"><i class="fas fa-fire-alt text-purple me-2"></i>No. of Heats</span>
                            <span class="badge-system-live">Live System</span>
                        </div>
                        <div class="kpi-light-body">
                            <div class="kpi-furnace-grid flex-grow-1">
                                <div class="furnace-row-item">
                                    <span class="furnace-name">NOF</span>
                                    <span class="furnace-val" id="kpi-heats-nof-${blockId}">0</span>
                                    <div class="maint-pill-group">
                                        <span class="maint-badge badge-normal" id="maint-nof-ebt-${blockId}">EBT: Normal</span>
                                        <span class="maint-badge badge-normal" id="maint-nof-shell-${blockId}">Shell: Normal</span>
                                    </div>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-2</span>
                                    <span class="furnace-val" id="kpi-heats-eaf2-${blockId}">0</span>
                                    <div class="maint-pill-group">
                                      <span class="maint-badge badge-normal" id="maint-eaf2-shell-${blockId}">Shell: Normal</span>
                                    </div>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-3</span>
                                    <span class="furnace-val" id="kpi-heats-eaf3-${blockId}">0</span>
                                    <div class="maint-pill-group">
                                        <span class="maint-badge badge-normal" id="maint-eaf3-shell-${blockId}">Shell: Normal</span>
                                    </div>
                                </div>
                            </div>
                            <div class="kpi-light-total-box mt-2">
                                <span class="total-box-lbl">TOTAL HEATS:</span>
                                <span class="total-box-val text-purple ms-2" id="kpi-heats-total-${blockId}">0</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-xl-3 col-lg-3 col-md-6">
                    <div class="kpi-light-card border-indicator-blue tint-bg-blue">
                        <div class="kpi-light-header">
                            <span class="kpi-light-title"><i class="fas fa-cubes text-blue me-2"></i>Steel Prod Plan</span>
                            <span class="badge-system-caption">OSP Fetched</span>
                        </div>
                        <div class="kpi-light-body">
                            <div class="kpi-furnace-grid flex-grow-1">
                                <div class="furnace-row-item">
                                    <span class="furnace-name">NOF</span>
                                    <span class="furnace-val text-blue" id="kpi-steel-nof-${blockId}">0 T</span>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-2</span>
                                    <span class="furnace-val text-blue" id="kpi-steel-eaf2-${blockId}">0 T</span>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-3</span>
                                    <span class="furnace-val text-blue" id="kpi-steel-eaf3-${blockId}">0 T</span>
                                </div>
                            </div>
                            <div class="kpi-light-total-box mt-2">
                                <span class="total-box-lbl">TOTAL STEEL:</span>
                                <span class="total-box-val text-blue ms-2" id="kpi-steel-total-${blockId}">0 T</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-xl-3 col-lg-3 col-md-6">
                    <div class="kpi-light-card border-indicator-rose tint-bg-rose">
                        <div class="kpi-light-header">
                            <span class="kpi-light-title"><i class="fas fa-fire text-rose me-2"></i>HM Req Plan</span>
                            <span class="badge-system-caption">OSP Fetched</span>
                        </div>
                        <div class="kpi-light-body">
                            <div class="kpi-furnace-grid flex-grow-1">
                                <div class="furnace-row-item">
                                    <span class="furnace-name">NOF</span>
                                    <span class="furnace-val text-rose" id="kpi-hm-nof-${blockId}">0 T</span>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-2</span>
                                    <span class="furnace-val text-rose" id="kpi-hm-eaf2-${blockId}">0 T</span>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-3</span>
                                    <span class="furnace-val text-rose" id="kpi-hm-eaf3-${blockId}">0 T</span>
                                </div>
                            </div>
                            <div class="kpi-light-total-box mt-2 border-rose-thin">
                                <span class="total-box-lbl">TOTAL HM REQ:</span>
                                <span class="total-box-val text-rose ms-2" id="kpi-hm-total-${blockId}">0 T</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-xl-3 col-lg-3 col-md-6">
                    <div class="kpi-light-card border-indicator-cyan tint-bg-cyan">
                        <div class="kpi-light-header">
                            <span class="kpi-light-title"><i class="fas fa-box text-cyan me-2"></i>DRI Req Plan</span>
                            <span class="badge-system-caption">OSP Fetched</span>
                        </div>
                        <div class="kpi-light-body">
                            <div class="kpi-furnace-grid flex-grow-1">
                                <div class="furnace-row-item">
                                    <span class="furnace-name">NOF</span>
                                    <span class="furnace-val text-cyan" id="kpi-drir-nof-${blockId}">0 T</span>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-2</span>
                                    <span class="furnace-val text-cyan" id="kpi-drir-eaf2-${blockId}">0 T</span>
                                </div>
                                <div class="furnace-row-item">
                                    <span class="furnace-name">EAF-3</span>
                                    <span class="furnace-val text-cyan" id="kpi-drir-eaf3-${blockId}">0 T</span>
                                </div>
                            </div>
                            <div class="kpi-light-total-box mt-2 border-cyan-thin">
                                <span class="total-box-lbl">TOTAL DRI REQ:</span>
                                <span class="total-box-val text-cyan ms-2" id="kpi-drir-total-${blockId}">0 T</span>
                            </div>
                        </div>
                    </div>
                </div>

               

            </div>
            </div>
            
            </div>
        </div>

        <div class="table-responsive-container">
            <table class="excel-table">
                <thead>
                    <tr>
                        <th colspan="15" style="background:var(--sms2-blue); color:white;">SMS - 2 PRODUCTION UNIT</th>
                        <th colspan="10" style="background:var(--sms3-green); color:white;" class="unit-sep">SMS - 3 PRODUCTION UNIT</th>
                        <th colspan="4" style="background:#deeaf6; font-weight:bold;" class="unit-sep">
                            SMS Planning <button class="btn btn-sm p-0 ms-2" onclick="openCalcSettings()"><i class="fas fa-calculator text-primary"></i></button>
                        </th>
                    </tr>
                    <tr style="font-weight:bold;">
                        <th colspan="5" style="background:#e0f2fe">Billet Caster <button class="btn-status status-active" onclick="toggleUnitStatus(this, 's2-billet', '${blockId}')">Active</button><div class="caster-stats-container" id="stats-s2-billet-${blockId}"><span>Avail: 24h</span></div></th>
                        <th colspan="5" style="background:#dcfce7">Combi Caster <button class="btn-status status-active" onclick="toggleUnitStatus(this, 's2-combi', '${blockId}')">Active</button><div class="caster-stats-container" id="stats-s2-combi-${blockId}"><span>Avail: 24h</span></div></th>
                        <th colspan="5" style="background:#fee2e2">Slab Caster <button class="btn-status status-active" onclick="toggleUnitStatus(this, 's2-slab', '${blockId}')">Active</button><div class="caster-stats-container" id="stats-s2-slab-${blockId}"><span>Avail: 24h</span></div></th>
                        <th colspan="5" style="background:#dcfce7" class="unit-sep">Combi Caster <button class="btn-status status-active" onclick="toggleUnitStatus(this, 's3-combi', '${blockId}')">Active</button><div class="caster-stats-container" id="stats-s3-combi-${blockId}"><span>Avail: 24h</span></div></th>
                        <th colspan="5" style="background:#e0f2fe">Billet Caster <button class="btn-status status-active" onclick="toggleUnitStatus(this, 's3-billet', '${blockId}')">Active</button><div class="caster-stats-container" id="stats-s3-billet-${blockId}"><span>Avail: 24h</span></div></th>
                        <th colspan="4" style="background:#deeaf6" class="unit-sep">
                            <div style="display: flex; justify-content: space-around; align-items: center; gap: 5px;">
                                <div class="text-center">
                                    <div style="font-size: 10px;">NOF</div>
                                    <button class="btn-status status-active" onclick="toggleUnitStatus(this, 'nof-status', '${blockId}')">Active</button>
                                    <div class="caster-stats-container" id="stats-nof-status-${blockId}"><span>Avail: 24h</span></div>
                                </div>
                                <div class="text-center">
                                    <div style="font-size: 10px;">EAF-2</div>
                                    <button class="btn-status status-active" onclick="toggleUnitStatus(this, 'eaf2-status', '${blockId}')">Active</button>
                                    <div class="caster-stats-container" id="stats-eaf2-status-${blockId}"><span>Avail: 24h</span></div>
                                </div>
                                <div class="text-center">
                                    <div style="font-size: 10px;">EAF-3</div>
                                    <button class="btn-status status-active" onclick="toggleUnitStatus(this, 'eaf3-status', '${blockId}')">Active</button>
                                    <div class="caster-stats-container" id="stats-eaf3-status-${blockId}"><span>Avail: 24h</span></div>
                                </div>
                            </div>
                        </th>
                    </tr>
                    <tr style="background: #f8fafc; font-weight: bold;">
                        <td>Section</td><td>Grade</td><td>Customer</td><th class="plan-col">Plan</th><td>Actual</td>
                        <td>Section</td><td>Grade</td><td>Customer</td><th class="plan-col">Plan</th><td>Actual</td>
                        <td>Section</td><td>Grade</td><td>Customer</td><th class="plan-col">Plan</th><td>Actual</td>
                        <td class="unit-sep">Section</td><td>Grade</td><td>Customer</td><th class="plan-col">Plan</th><td>Actual</td>
                        <td>Section</td><td>Grade</td><td>Customer</td><th class="plan-col">Plan</th><td>Actual</td>
                        <td class="unit-sep hm-sub-orange">F/C</td><td class="hm-sub-orange">Steel</td><td class="hm-sub-orange">HM</td><td class="hm-sub-orange">DRI/Scrap</td>
                    </tr>
                </thead>
                <tbody id="tbody-${blockId}" oninput="handleAllCalculations('${blockId}')">
                    ${renderInitialRows(blockId)}
                </tbody>
            </table>
        </div>`;
    parent.appendChild(div);
    loadDynamicSections(div);
    updateCalculations(blockId);

    // Trigger validation after table math finishes
    if (typeof validatePlanningMatch === 'function') validatePlanningMatch(blockId);
};


function renderInitialRows(blockId) {
    let rows = "";
    const hmLabels = ["NOF", "EAF-II", "EAF-III", "SMS2", "SMS-3"];
    
    for (let i = 0; i < 5; i++) {
        const label = hmLabels[i];
        const isAuto = (label === "SMS2" || label === "SMS-3" || label === "EAF-III");
        
        rows += `<tr class="data-row ${label.includes('SMS') ? 'bg-light fw-bold' : 'fixed-row'}">
            <td><select class="section-dropdown db-section" data-shop="SMS II" data-caster="Billet"><option></option></select></td>
            <td><select class="section-dropdown grade-select" data-shop="SMS II" data-caster="Billet"><option value=""></option></select></td>
            <td><select class="section-dropdown text-primary">${customerOptions}</select></td>
           <td class="plan-col"><input type="number" class="s2-billet-p"></td><td><input type="number" class="s2-billet-a"></td>
            
            <td><select class="section-dropdown db-section" data-shop="SMS II" data-caster="Combi"><option></option></select></td>
            <td><select class="section-dropdown grade-select" data-shop="SMS II" data-caster="Combi"><option value=""></option></select></td>
            <td><select class="section-dropdown text-primary">${customerOptions}</select></td>
            <td class="plan-col"><input type="number" class="s2-combi-p"></td><td><input type="number" class="s2-combi-a"></td>
            
            <td><select class="section-dropdown db-section" data-shop="SMS II" data-caster="Slab"><option></option></select></td>
            <td><select class="section-dropdown grade-select" data-shop="SMS II" data-caster="Slab"><option value=""></option></select></td>
            <td><select class="section-dropdown text-primary">${customerOptions}</select></td>
           <td class="plan-col"><input type="number" class="s2-slab-p"></td><td><input type="number" class="s2-slab-a"></td>
            
            <td class="unit-sep"><select class="section-dropdown db-section" data-shop="SMS III" data-caster="Combi"><option></option></select></td>
            <td><select class="section-dropdown grade-select" data-shop="SMS III" data-caster="Combi"><option value=""></option></select></td>
            <td><select class="section-dropdown text-primary">${customerOptions}</select></td>
           <td class="plan-col"><input type="number" class="s3-combi-p"></td><td><input type="number" class="s3-combi-a"></td>
            
            <td><select class="section-dropdown db-section" data-shop="SMS III" data-caster="Billet"><option></option></select></td>
            <td><select class="section-dropdown grade-select" data-shop="SMS III" data-caster="Billet"><option value=""></option></select></td>
            <td><select class="section-dropdown text-primary">${customerOptions}</select></td>
            <td class="plan-col"><input type="number" class="s3-billet-p"></td><td><input type="number" class="s3-billet-a"></td>
            
            <td class="unit-sep">${label}</td>
            <td><input type="number" class="hm-heat" id="hm-steel-${label}-${blockId}" ${isAuto ? 'readonly' : ''} value="0"></td>
            <td><input type="number" class="hm-qty" id="hm-hm-${label}-${blockId}" readonly value="0"></td>
            <td><input type="number" class="hm-dri" id="hm-dri-${label}-${blockId}" readonly value="0"></td>
        </tr>`;
    }

    rows += `<tr class="section-totals" style="background: #f1f5f9; font-weight: bold;">
        <td colspan="3">Total</td><td id="s2-billet-p-total-${blockId}">0</td><td id="s2-billet-a-total-${blockId}">0</td>
        <td colspan="3">Total</td><td id="s2-combi-p-total-${blockId}">0</td><td id="s2-combi-a-total-${blockId}">0</td>
        <td colspan="3">Total</td><td id="s2-slab-p-total-${blockId}">0</td><td id="s2-slab-a-total-${blockId}">0</td>
        <td colspan="3" class="unit-sep">Total</td><td id="s3-combi-p-total-${blockId}">0</td><td id="s3-combi-a-total-${blockId}">0</td>
        <td colspan="3">Total</td><td id="s3-billet-p-total-${blockId}">0</td><td id="s3-billet-a-total-${blockId}">0</td>
        
        <td class="unit-sep">Total</td>
        <td><input type="number" id="hm-steel-Total-${blockId}" readonly value="0"></td>
        <td><input type="number" id="hm-hm-Total-${blockId}" readonly value="0"></td>
        <td><input type="number" id="hm-dri-Total-${blockId}" readonly value="0"></td>
    </tr>`;
    
    rows += `<tr class="grand-total-row" style="border-top: 2px solid #475569;">
        <td colspan="13" class="text-end px-3" style="background: #eef2ff;">SMS-2 GRAND TOTAL</td>
        <td id="sms2-grand-p-${blockId}" style="background: #eef2ff; color: #2563eb;">0</td>
        <td id="sms2-grand-a-${blockId}" style="background: #eef2ff; color: #059669;">0</td>
        
        <td colspan="8" class="unit-sep text-end px-3" style="background: #f0fdf4;">SMS-3 GRAND TOTAL</td>
        <td id="sms3-grand-p-${blockId}" style="background: #f0fdf4; color: #2563eb;">0</td>
        <td id="sms3-grand-a-${blockId}" style="background: #f0fdf4; color: #059669;">0</td>

        <td colspan="4" class="unit-sep" style="background: #ffffff;"></td>
    </tr>`;
    
    return rows;
}
    
   

function addRow(blockId) {
    const tbody = document.getElementById(`tbody-${blockId}`);
    const totalRow = tbody.querySelector('.section-totals');
    const tr = document.createElement('tr');
    tr.className = "dynamic-row";
    
    tr.innerHTML = `
        <td><button class="btn-del" onclick="deleteRow(this, '${blockId}')"><i class="fas fa-minus"></i></button>
            <select class="section-dropdown db-section" data-shop="SMS II" data-caster="Billet"><option>Loading...</option></select></td>
        <td><select class="section-dropdown grade-select" data-shop="SMS II" data-caster="Billet"><option value=""></option></select></td>
        <td><select class="section-dropdown">${customerOptions}</select></td>
        <td><input type="number" class="s2-billet-p"></td><td><input type="number" class="s2-billet-a"></td>
        
        <td><select class="section-dropdown db-section" data-shop="SMS II" data-caster="Combi"><option>Loading...</option></select></td>
        <td><select class="section-dropdown grade-select" data-shop="SMS II" data-caster="Combi"><option value=""></option></select></td>
        <td><select class="section-dropdown">${customerOptions}</select></td>
        <td><input type="number" class="s2-combi-p"></td><td><input type="number" class="s2-combi-a"></td>
        
        <td><select class="section-dropdown db-section" data-shop="SMS II" data-caster="Slab"><option>Loading...</option></select></td>
        <td><select class="section-dropdown grade-select" data-shop="SMS II" data-caster="Slab"><option value=""></option></select></td>
        <td><select class="section-dropdown">${customerOptions}</select></td>
        <td><input type="number" class="s2-slab-p"></td><td><input type="number" class="s2-slab-a"></td>
        
        <td class="unit-sep"><select class="section-dropdown db-section" data-shop="SMS III" data-caster="Combi"><option>Loading...</option></select></td>
        <td><select class="section-dropdown grade-select" data-shop="SMS III" data-caster="Combi"><option value=""></option></select></td>
        <td><select class="section-dropdown text-primary">${customerOptions}</select></td>
        <td><input type="number" class="s3-combi-p"></td><td><input type="number" class="s3-combi-a"></td>
        
        <td><select class="section-dropdown db-section" data-shop="SMS III" data-caster="Billet"><option>Loading...</option></select></td>
        <td><select class="section-dropdown grade-select" data-shop="SMS III" data-caster="Billet"><option value=""></option></select></td>
        <td><select class="section-dropdown text-primary">${customerOptions}</select></td>
        <td><input type="number" class="s3-billet-p"></td><td><input type="number" class="s3-billet-a"></td>
        
        <td class="unit-sep white-area"></td><td class="white-area"></td><td class="white-area"></td><td class="white-area"></td>`;
    
    totalRow.insertAdjacentElement('beforebegin', tr);
    loadDynamicSections(tr);
}

function deleteRow(btn, blockId) { btn.closest('tr').remove(); updateCalculations(blockId); }

async function saveCasterPlanning() {
    const blocks = document.querySelectorAll('.date-block');
    if (blocks.length === 0) return;

    for (let block of blocks) {
        const tbody = block.querySelector('tbody');
        const blockId = tbody.id.replace('tbody-', '');
        const formattedDate = block.getAttribute('data-block-date'); 
        
        if (!formattedDate) continue;

        const rows = [];
        const smsPlanningRows = [];

        const units = [
            { unit: 'SMS-2', type: 'Billet', key: 's2-billet', pClass: '.s2-billet-p', offset: 0 },
            { unit: 'SMS-2', type: 'Combi',  key: 's2-combi',  pClass: '.s2-combi-p',  offset: 3 },
            { unit: 'SMS-2', type: 'Slab',   key: 's2-slab',   pClass: '.s2-slab-p',   offset: 6 },
            { unit: 'SMS-3', type: 'Combi',  key: 's3-combi',  pClass: '.s3-combi-p',  offset: 9 },
            { unit: 'SMS-3', type: 'Billet', key: 's3-billet', pClass: '.s3-billet-p', offset: 12 },
            { unit: 'SMS-Planning', type: 'EAF2', key: 'eaf2-status' },
            { unit: 'SMS-Planning', type: 'NOF',  key: 'nof-status' },
            { unit: 'SMS-Planning', type: 'EAF3', key: 'eaf3-status' }
        ];

        units.forEach(u => {
            const btn = block.querySelector(`[onclick*="toggleUnitStatus(this, '${u.key}', '${blockId}')"]`);
            const sdHrs = (btn && btn.classList.contains('status-shutdown')) ? 
                          parseFloat(btn.querySelector('.shutdown-time-badge').innerText) : 0;

            if (u.unit !== 'SMS-Planning') {
                tbody.querySelectorAll('tr.data-row, tr.dynamic-row').forEach(row => {
                    const planVal = parseFloat(row.querySelector(u.pClass)?.value) || 0;
                    const actualInp = row.querySelector(u.pClass.replace('-p', '-a'));
                    const actualVal = actualInp ? parseFloat(actualInp.value) || 0 : 0;
                    const selects = row.querySelectorAll('.section-dropdown');

                    if (planVal > 0 || actualVal > 0) {
                        rows.push({
                            production_unit: u.unit, caster_type: u.type,
                            section: selects[u.offset]?.value || '', 
                            grade: selects[u.offset + 1]?.value || '',
                            customer_type: selects[u.offset + 2]?.value || '',
                            plan: planVal, actual: actualVal, shutdown_hrs: sdHrs 
                        });
                    } else if (sdHrs > 0 && row === tbody.querySelector('tr.data-row')) {
                        rows.push({ production_unit: u.unit, caster_type: u.type, plan: 0, actual: 0, shutdown_hrs: sdHrs });
                    }
                });
            } else if (sdHrs > 0) {
                rows.push({ production_unit: u.unit, caster_type: u.type, plan: 0, actual: 0, shutdown_hrs: sdHrs });
            }
        });

        ["NOF", "EAF-II", "EAF-III", "SMS2","SMS-3", "Total"].forEach(code => {
            smsPlanningRows.push({
                furnace_code: code,
                steel: document.getElementById(`hm-steel-${code}-${blockId}`)?.value || 0,
                hm: document.getElementById(`hm-hm-${code}-${blockId}`)?.value || 0,
                dri: document.getElementById(`hm-dri-${code}-${blockId}`)?.value || 0
            });
        });

        await fetch('/api/save_caster', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                date: formattedDate, 
                rows: rows, 
                sms_rows: smsPlanningRows 
            })
        });
    }
    alert("All visible dates saved successfully!");
}

async function loadSavedData(date, blockId) {
    const res = await fetch(`/api/get_caster_data/${date}`);
    const data = await res.json();
    if (!data || data.length === 0) return;

    const root = document.getElementById(`tbody-${blockId}`);
    await loadDynamicSections(root);

    for (const item of data) {
        const unitKeyMap = {
            'SMS-2_Billet': 's2-billet', 'SMS-2_Combi': 's2-combi', 'SMS-2_Slab': 's2-slab',
            'SMS-3_Combi': 's3-combi', 'SMS-3_Billet': 's3-billet',
            'SMS-Planning_EAF2': 'eaf2-status', 'SMS-Planning_NOF': 'nof-status', 'SMS-Planning_EAF3': 'eaf3-status'
        };
        
        if (item.shutdown_hrs > 0) {
            const key = unitKeyMap[`${item.production_unit}_${item.caster_type}`];
            const btn = document.querySelector(`[onclick*="toggleUnitStatus(this, '${key}', '${blockId}')"]`);
            if (btn && !btn.classList.contains('status-shutdown')) {
                btn.classList.replace('status-active', 'status-shutdown');
                btn.innerHTML = `Shutdown <span class="shutdown-time-badge">${item.shutdown_hrs}h</span>`;
            }
        }

        if (item.production_unit !== 'SMS-Planning') {
            const offsetMap = { '.s2-billet-p': 0, '.s2-combi-p': 3, '.s2-slab-p': 6, '.s3-combi-p': 9, '.s3-billet-p': 12 };
            let selector = (item.production_unit === 'SMS-2') ? 
                (item.caster_type === 'Billet' ? '.s2-billet-p' : item.caster_type === 'Combi' ? '.s2-combi-p' : '.s2-slab-p') :
                (item.caster_type === 'Combi' ? '.s3-combi-p' : '.s3-billet-p');

            const inputs = root.querySelectorAll(selector);
            const offset = offsetMap[selector];

            for (let input of inputs) {
                if (!input.value || input.value == "0") {
                    input.value = item.plan; 
                    
                    const row = input.closest('tr');
                    const actualInp = row.querySelector(selector.replace('-p', '-a'));
                    if (actualInp) actualInp.value = item.actual || 0;

                    const selects = row.querySelectorAll('.section-dropdown');
                    if (selects[offset]) {
                        selects[offset].value = item.section;
                        await updateGradesBySection(selects[offset]);
                        if (selects[offset + 1]) selects[offset + 1].value = item.grade;
                        if (selects[offset + 2]) selects[offset + 2].value = item.customer_type;
                    }
                    break;
                }
            }
        }
    }

    const smsRes = await fetch(`/api/get_sms/${date}`);
    const smsData = await smsRes.json();
    smsData.forEach(item => {
        const furnace = item.furnace;
        const s = document.getElementById(`hm-steel-${furnace}-${blockId}`);
        const h = document.getElementById(`hm-hm-${furnace}-${blockId}`);
        const d = document.getElementById(`hm-dri-${furnace}-${blockId}`);
        if(s) s.value = Math.round(item.steel);
        if(h) h.value = Math.round(item.hm);
        if(d) d.value = Math.round(item.dri);
    });

    handleAllCalculations(blockId);
}

async function loadDynamicSections(container) {
    const dropdowns = container.querySelectorAll('.db-section');
    const promises = Array.from(dropdowns).map(async (select) => {
        const shop = select.getAttribute('data-shop');
        const caster = select.getAttribute('data-caster');
        
        try {
            const res = await fetch(`/api/get_filtered_sections?shop=${encodeURIComponent(shop)}&caster=${encodeURIComponent(caster)}`);
            const sizes = await res.json();
            
            select.innerHTML = '<option value=""></option>';
            sizes.sort().forEach(size => {
                const opt = document.createElement('option');
                opt.value = size;
                opt.textContent = size;
                select.appendChild(opt);
            });
        } catch (e) {
            console.error("Section load failed", e);
        }
    });
    await Promise.all(promises);
}

async function updateGradesBySection(selectElement) {
    const sectionValue = selectElement.value;
    const shop = selectElement.getAttribute('data-shop');
    const caster = selectElement.getAttribute('data-caster');
    
    const gradeSelect = selectElement.closest('td').nextElementSibling.querySelector('.grade-select');

    if (!sectionValue || !gradeSelect) return;

    try {
        const url = `/api/get_filtered_grades?shop=${encodeURIComponent(shop)}&caster=${encodeURIComponent(caster)}&section=${encodeURIComponent(sectionValue)}`;
        const res = await fetch(url);
        const grades = await res.json();

        gradeSelect.innerHTML = '<option value=""></option>';
        if (grades.length === 0) {
            gradeSelect.innerHTML = '<option value="">No Data</option>';
        } else {
            grades.sort().forEach(g => {
                const opt = document.createElement('option');
                opt.value = g;
                opt.textContent = g;
                gradeSelect.appendChild(opt);
            });
        }
    } catch (e) {
        console.error("Grade fetch failed:", e);
    }
}

async function getThroughputValue(shop, caster, section, grade) {
    if (!section || !grade) return 0;
    try {
        const res = await fetch(`/api/get_throughput?shop=${encodeURIComponent(shop)}&caster=${encodeURIComponent(caster)}&section=${encodeURIComponent(section)}&grade=${encodeURIComponent(grade)}`);
        const data = await res.json();
        return parseFloat(data.throughput) || 0;
    } catch (e) {
        console.error("Throughput fetch error:", e);
        return 0;
    }
}

async function updateUnitTimePlanning(blockId, unitSelector, shop, casterType) {
    const root = document.getElementById(`tbody-${blockId}`);
    if (!root) return;
    
    const unitKey = unitSelector.replace('.', '').replace('-p', '');
    const statusBtn = document.querySelector(`[onclick*="toggleUnitStatus(this, '${unitKey}', '${blockId}')"]`);
    let sdHrs = 0;
    if (statusBtn && statusBtn.classList.contains('status-shutdown')) {
        const badge = statusBtn.querySelector('.shutdown-time-badge');
        sdHrs = badge ? parseFloat(badge.innerText) || 0 : 0;
    }

    const rows = root.querySelectorAll('tr.data-row, tr.dynamic-row');
    let totalTimeHrs = 0;
    let auditData = [];
    
    let prevSection = null;
    let prevGrade = null;

    for (let [index, row] of rows.entries()) {
        const secSel = row.querySelector(`.db-section[data-caster="${casterType}"][data-shop="${shop}"]`);
        const gradSel = secSel ? secSel.closest('td').nextElementSibling.querySelector('.grade-select') : null;
        const planInp = row.querySelector(unitSelector);

        if (secSel && gradSel && planInp) {
            const currentSection = secSel.value;
            const currentGrade = gradSel.value;
            const qty = parseFloat(planInp.value) || 0;

            if (qty > 0 && currentSection && currentGrade) {
                const master = await getSectionMasterData(shop, casterType, currentSection, currentGrade);
                
                let rowProdTime = master.tph > 0 ? (qty / master.tph) : 0;
                
                let rowChangeTime = 0;
                if (prevSection && prevSection !== currentSection) {
                    rowChangeTime = master.change / 60; 
                }

                let rowStartupTime = 0;
                if (prevGrade && prevGrade !== currentGrade) {
                    rowStartupTime = master.startup / 60; 
                }

                let rowTotal = rowProdTime + rowChangeTime + rowStartupTime;
                totalTimeHrs += rowTotal;

                auditData.push({
                    row: index + 1,
                    sec: currentSection,
                    grad: currentGrade,
                    qty: qty,
                    tph: master.tph,
                    prodTime: rowProdTime.toFixed(2),
                    changeTime: rowChangeTime.toFixed(2),
                    startupTime: rowStartupTime.toFixed(2),
                    total: rowTotal.toFixed(2)
                });

                prevSection = currentSection;
                prevGrade = currentGrade;
            }
        }
    }

    const remaining = (24 - sdHrs - totalTimeHrs).toFixed(1);
    const statsContainer = document.getElementById(`stats-${unitKey}-${blockId}`);
    
    if (statsContainer) {
        statsContainer.dataset.audit = JSON.stringify({ unit: casterType, sd: sdHrs, prod: totalTimeHrs.toFixed(2), details: auditData });
        const isExceeded = remaining < 0;
        statsContainer.innerHTML = `
            <div class="avail-badge ${isExceeded ? 'bg-danger text-white' : ''}" onclick="showCalcAudit('${unitKey}', '${blockId}')">
                Avail: ${remaining}h
            </div>
        `;
    }
}

async function handleAllCalculations(blockId) {
    updateCalculations(blockId);
    await updateUnitTimePlanning(blockId, '.s2-billet-p', 'SMS II', 'Billet');
    await updateUnitTimePlanning(blockId, '.s2-combi-p', 'SMS II', 'Combi');
    await updateUnitTimePlanning(blockId, '.s2-slab-p',  'SMS II', 'Slab');
    await updateUnitTimePlanning(blockId, '.s3-combi-p', 'SMS III', 'Combi');
    await updateUnitTimePlanning(blockId, '.s3-billet-p', 'SMS III', 'Billet');
}

window.showCalcAudit = function(unitKey, blockId) {
    const statsContainer = document.getElementById(`stats-${unitKey}-${blockId}`);
    if (!statsContainer || !statsContainer.dataset.audit) return;
    
    const data = JSON.parse(statsContainer.dataset.audit);
    
    let tableRows = data.details.map(d => `
        <tr class="align-middle">
            <td class="text-secondary small">Row ${d.row}</td>
            <td class="fw-bold">${d.sec}</td>
            <td class="text-muted">${d.grad}</td>
            <td>${d.qty}T</td>
            <td>${d.tph}</td>
            <td class="fw-bold text-primary">${d.prodTime} Hr</td>
            <td class="fw-bold text-warning">${d.changeTime} Hr</td>
            <td class="fw-bold text-info">${d.startupTime} Hr</td>
            <td class="fw-bold bg-light">${d.total} Hr</td>
        </tr>
    `).join('');

    const auditHtml = `
        <div class="modal fade" id="auditModal" tabindex="-1" data-bs-backdrop="false">
            <div class="modal-dialog modal-lg modal-dialog-centered">
                <div class="modal-content border-0 draggable" style="border-radius: 8px;">
                    <div class="modal-header draggable-handle text-white py-2 px-3">
                        <h6 class="modal-title fw-bold small">TIME AUDIT: ${data.unit}</h6>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body p-0">
                        <table class="table table-sm table-hover mb-0 audit-table" style="font-size: 0.85rem;">
                            <thead>
                                <tr>
                                    <th>Row</th><th>Section</th><th>Grade</th><th>Plan</th><th>TPH</th>
                                    <th>Prod Time</th><th>Sect Change</th><th>Restart</th><th>Total Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRows || '<tr><td colspan="9" class="text-center py-3">No entries</td></tr>'}
                                <tr>
                                    <td colspan="8" class="ps-3 py-2 text-secondary">Total Production Time</td>
                                    <td class="fw-bold py-2">${data.prod} Hr</td>
                                </tr>
                                <tr>
                                    <td colspan="8" class="ps-3 py-2 text-secondary">Shutdown Time</td>
                                    <td class="fw-bold py-2">${data.sd} Hr</td>
                                </tr>
                                <tr style="background-color: #f8fafc; border-top: 2px solid #e2e8f0;">
                                    <td colspan="8" class="ps-3 py-2 fw-bold text-uppercase text-primary" style="font-size: 0.75rem;">
                                        AVAILABLE TIME (24 - ${data.prod} - ${data.sd})
                                    </td>
                                    <td class="fw-bold py-2 text-primary" style="font-size: 1rem;">
                                        ${(24 - data.prod - data.sd).toFixed(2)} Hr
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>`;

    const oldModal = document.getElementById('auditModal');
    if (oldModal) oldModal.remove();
    document.body.insertAdjacentHTML('beforeend', auditHtml);
    
    const modalEl = document.getElementById('auditModal');
    const m = new bootstrap.Modal(modalEl);
    m.show();

    const header = modalEl.querySelector('.modal-header');
    const dialog = modalEl.querySelector('.modal-dialog');
    let isDragging = false;
    let offset = [0, 0];

    header.onmousedown = (e) => {
        isDragging = true;
        offset = [dialog.offsetLeft - e.clientX, dialog.offsetTop - e.clientY];
    };

    document.onmousemove = (e) => {
        if (!isDragging) return;
        dialog.style.margin = '0';
        dialog.style.position = 'absolute';
        dialog.style.left = (e.clientX + offset[0]) + 'px';
        dialog.style.top = (e.clientY + offset[1]) + 'px';
    };

    document.onmouseup = () => { isDragging = false; };
};

async function getSectionMasterData(shop, caster, section, grade) {
    if (!section || !grade) return { tph: 0, change: 0, startup: 0 };
    try {
        const res = await fetch(`/api/get_throughput?shop=${encodeURIComponent(shop)}&caster=${encodeURIComponent(caster)}&section=${encodeURIComponent(section)}&grade=${encodeURIComponent(grade)}`);
        const data = await res.json();
        return {
            tph: parseFloat(data.throughput) || 0,
            change: parseFloat(data.change_time) || 0,
            startup: parseFloat(data.startup_time) || 0
        };
    } catch (e) {
        console.error("Master data fetch error:", e);
        return { tph: 0, change: 0, startup: 0 };
    }
}

async function handleAllCalculations(blockId) {
    updateCalculations(blockId);
    await updateUnitTimePlanning(blockId, '.s2-billet-p', 'SMS II', 'Billet');
    await updateUnitTimePlanning(blockId, '.s2-combi-p', 'SMS II', 'Combi');
    await updateUnitTimePlanning(blockId, '.s2-slab-p',  'SMS II', 'Slab');
    await updateUnitTimePlanning(blockId, '.s3-combi-p', 'SMS III', 'Combi');
    await updateUnitTimePlanning(blockId, '.s3-billet-p', 'SMS III', 'Billet');
    updateSummaryCards(); 
}

function updateSummaryCards() {
    const container = document.getElementById('summaryCardsContainer');
    if (!container) return;

    let totals = {
        s2b: { p: 0, a: 0 }, s2c: { p: 0, a: 0 }, s2s: { p: 0, a: 0 },
        s3c: { p: 0, a: 0 }, s3b: { p: 0, a: 0 }
    };

    let steelTotals = { eaf2: 0, nof: 0, eaf3: 0 };

    document.querySelectorAll('.date-block').forEach(block => {
        const bId = block.querySelector('tbody').id.replace('tbody-', '');
        const getVal = (id) => parseFloat(document.getElementById(`${id}-${bId}`)?.innerText) || 0;
        const getFurnaceVal = (code) => parseFloat(document.getElementById(`hm-steel-${code}-${bId}`)?.value) || 0;

        totals.s2b.p += getVal('s2-billet-p-total'); totals.s2b.a += getVal('s2-billet-a-total');
        totals.s2c.p += getVal('s2-combi-p-total');  totals.s2c.a += getVal('s2-combi-a-total');
        totals.s2s.p += getVal('s2-slab-p-total');   totals.s2s.a += getVal('s2-slab-a-total');
        totals.s3c.p += getVal('s3-combi-p-total');  totals.s3c.a += getVal('s3-combi-a-total');
        totals.s3b.p += getVal('s3-billet-p-total'); totals.s3b.a += getVal('s3-billet-a-total');

        steelTotals.eaf2 += getFurnaceVal('EAF-II');
        steelTotals.nof  += getFurnaceVal('NOF');
        steelTotals.eaf3 += getFurnaceVal('EAF-III');
    });

    const totalSteel = steelTotals.eaf2 + steelTotals.nof + steelTotals.eaf3;

    const cardConfigs = [
        { label: 'SMS-2 BILLET', data: totals.s2b, color: 'blue', isFurnace: false },
        { label: 'SMS-2 COMBI',  data: totals.s2c, color: 'purple', isFurnace: false },
        { label: 'SMS-2 SLAB',   data: totals.s2s, color: 'red', isFurnace: false },
        { label: 'SMS-3 COMBI',  data: totals.s3c, color: 'green', isFurnace: false },
        { label: 'SMS-3 BILLET', data: totals.s3b, color: 'blue', isFurnace: false },
        { 
            label: 'SMS PLANNING', 
            isFurnace: true,
            total: totalSteel,
            details: [
                { n: 'EAF2', v: steelTotals.eaf2 },
                { n: 'NOF',  v: steelTotals.nof },
                { n: 'EAF3', v: steelTotals.eaf3 }
            ],
            color: 'purple' 
        }
    ];

    container.innerHTML = cardConfigs.map(conf => {
        if (!conf.isFurnace) {
            const perc = conf.data.p > 0 ? ((conf.data.a / conf.data.p) * 100).toFixed(1) : "0.0";
            const progressWidth = Math.min(perc, 100);

            return `
            <div class="col">
                <div class="summary-card card-${conf.color}">
                    <div class="card-header-flex">
                        <span class="card-label">${conf.label}</span>
                        <span class="card-percentage">${perc}%</span>
                    </div>
                    <div class="stat-row">
                        <div class="stat-group planned">
                            <span class="stat-label">PLANNED</span>
                            <span class="stat-value">${Math.round(conf.data.p).toLocaleString()}</span>
                        </div>
                        <div class="stat-group actual">
                            <span class="stat-label">ACTUAL</span>
                            <span class="stat-value">${Math.round(conf.data.a).toLocaleString()}</span>
                        </div>
                    </div>
                    <div class="card-progress-container">
                        <div class="card-progress-bar" style="width: ${progressWidth}%"></div>
                    </div>
                </div>
            </div>`;
        } 
        
        return `
        <div class="col">
            <div class="summary-card card-${conf.color}">
                <div class="card-header-flex">
                    <span class="card-label">${conf.label}</span>
                    <span class="card-percentage" style="font-size:0.85rem">Total: ${Math.round(conf.total).toLocaleString()}</span>
                </div>
                <div class="stat-row" style="gap: 2px;">
                    <div class="stat-group" style="width: 33%; text-align: left;">
                        <span class="stat-label">EAF2</span>
                        <span class="stat-value" style="font-size: 1rem !important;">${Math.round(conf.details[0].v).toLocaleString()}</span>
                    </div>
                    <div class="stat-group" style="width: 34%; text-align: center;">
                        <span class="stat-label">NOF</span>
                        <span class="stat-value" style="font-size: 1rem !important;">${Math.round(conf.details[1].v).toLocaleString()}</span>
                    </div>
                    <div class="stat-group" style="width: 33%; text-align: right;">
                        <span class="stat-label">EAF3</span>
                        <span class="stat-value" style="font-size: 1rem !important;">${Math.round(conf.details[2].v).toLocaleString()}</span>
                    </div>
                </div>
                <div class="card-progress-container">
                    <div class="card-progress-bar" style="width: 100%; opacity: 0.4;"></div>
                </div>
            </div>
        </div>`;
    }).join('');

    // ==================================================================
    // EXTENSION HOOK: Triggers premium card calculation cycles
    // ==================================================================
    document.querySelectorAll('.date-block').forEach(block => {
        const bId = block.querySelector('tbody').id.replace('tbody-', '');
        const formattedDate = block.getAttribute('data-block-date');

        let singleBlockSteel = {
            nof: parseFloat(document.getElementById(`hm-steel-NOF-${bId}`)?.value) || 0,
            eaf2: parseFloat(document.getElementById(`hm-steel-EAF-II-${bId}`)?.value) || 0,
            eaf3: parseFloat(document.getElementById(`hm-steel-EAF-III-${bId}`)?.value) || 0
        };

        // Call the processor mapping engine individually for this block context
        updatePremiumCardsEngine(formattedDate, bId, singleBlockSteel);
    });
}

window.switchViewType = function(mode, btn) {
    const container = document.getElementById('blocksContainer');
    document.querySelectorAll('.btn-group button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    if (mode === 'actual') {
        container.classList.add('actual-mode');
    } else {
        container.classList.remove('actual-mode');
    }
};

// --- PREMIUM DYNAMIC KPI PROCESSOR MATRIX ---
// --- PREMIUM DYNAMIC KPI PROCESSOR MATRIX ---
function updatePremiumCardsEngine(selectedDate, blockId, steelTotalsObj) {
    let nofHeats = 0, eaf2Heats = 0, eaf3Heats = 0, totalHeats = 0;
    let nofSteel = 0, eaf2Steel = 0, eaf3Steel = 0, totalSteel = 0;
    
    // NEW VARIABLES
    let hmNof = 0, hmEaf2 = 0, hmEaf3 = 0, hmTotal = 0;
    let drirNof = 0, drirEaf2 = 0, drirEaf3 = 0, drirTotal = 0;
    
    let cNof = "Normal", cEaf2 = "Normal", cEaf3 = "Normal";
    
    const ospData = getOSPDataForDate(selectedDate);
    const TON_PER_HEAT_CONSTANT = 150;
    
    if (ospData) {
        nofHeats = Math.round(ospData.nof_heats);
        eaf2Heats = Math.round(ospData.eaf2_heats);
        eaf3Heats = Math.round(ospData.eaf3_heats);
        totalHeats = Math.round(ospData.total_heats);
        
        nofSteel = Math.round(ospData.nof_steel);
        eaf2Steel = Math.round(ospData.eaf2_steel);
        eaf3Steel = Math.round(ospData.eaf3_steel);
        totalSteel = Math.round(ospData.total_steel);

        hmNof = Math.round(ospData.hm_req_nof);
        hmEaf2 = Math.round(ospData.hm_req_eaf2);
        hmEaf3 = Math.round(ospData.hm_req_eaf3);
        hmTotal = Math.round(ospData.hm_req_total);

        drirNof = Math.round(ospData.dri_req_nof);
        drirEaf2 = Math.round(ospData.dri_req_eaf2);
        drirEaf3 = Math.round(ospData.dri_req_eaf3);
        drirTotal = Math.round(ospData.dri_req_total);

        if (totalSteel === 0 && totalHeats > 0) {
            nofSteel = nofHeats * TON_PER_HEAT_CONSTANT;
            eaf2Steel = eaf2Heats * TON_PER_HEAT_CONSTANT;
            eaf3Steel = eaf3Heats * TON_PER_HEAT_CONSTANT;
            totalSteel = nofSteel + eaf2Steel + eaf3Steel;
        }

        cNof = ospData.cond_nof;
        cEaf2 = ospData.cond_eaf2;
        cEaf3 = ospData.cond_eaf3;
    } else {
        nofSteel = Math.round(steelTotalsObj.nof);
        eaf2Steel = Math.round(steelTotalsObj.eaf2);
        eaf3Steel = Math.round(steelTotalsObj.eaf3);
        totalSteel = nofSteel + eaf2Steel + eaf3Steel;
        
        nofHeats  = Math.round(nofSteel / TON_PER_HEAT_CONSTANT);
        eaf2Heats = Math.round(eaf2Steel / TON_PER_HEAT_CONSTANT);
        eaf3Heats = Math.round(eaf3Steel / TON_PER_HEAT_CONSTANT);
        totalHeats = nofHeats + eaf2Heats + eaf3Heats;
    }

    // 1. Render Existing Cards
    if(document.getElementById(`kpi-heats-nof-${blockId}`)) document.getElementById(`kpi-heats-nof-${blockId}`).innerText = nofHeats;
    if(document.getElementById(`kpi-heats-eaf2-${blockId}`)) document.getElementById(`kpi-heats-eaf2-${blockId}`).innerText = eaf2Heats;
    if(document.getElementById(`kpi-heats-eaf3-${blockId}`)) document.getElementById(`kpi-heats-eaf3-${blockId}`).innerText = eaf3Heats;
    if(document.getElementById(`kpi-heats-total-${blockId}`)) document.getElementById(`kpi-heats-total-${blockId}`).innerText = totalHeats;
    
    if(document.getElementById(`kpi-steel-nof-${blockId}`)) document.getElementById(`kpi-steel-nof-${blockId}`).innerText = nofSteel.toLocaleString() + " T";
    if(document.getElementById(`kpi-steel-eaf2-${blockId}`)) document.getElementById(`kpi-steel-eaf2-${blockId}`).innerText = eaf2Steel.toLocaleString() + " T";
    if(document.getElementById(`kpi-steel-eaf3-${blockId}`)) document.getElementById(`kpi-steel-eaf3-${blockId}`).innerText = eaf3Steel.toLocaleString() + " T";
    if(document.getElementById(`kpi-steel-total-${blockId}`)) document.getElementById(`kpi-steel-total-${blockId}`).innerText = totalSteel.toLocaleString() + " T";

    // 2. Render NEW Cards
    if(document.getElementById(`kpi-hm-nof-${blockId}`)) document.getElementById(`kpi-hm-nof-${blockId}`).innerText = hmNof.toLocaleString() + " T";
    if(document.getElementById(`kpi-hm-eaf2-${blockId}`)) document.getElementById(`kpi-hm-eaf2-${blockId}`).innerText = hmEaf2.toLocaleString() + " T";
    if(document.getElementById(`kpi-hm-eaf3-${blockId}`)) document.getElementById(`kpi-hm-eaf3-${blockId}`).innerText = hmEaf3.toLocaleString() + " T";
    if(document.getElementById(`kpi-hm-total-${blockId}`)) document.getElementById(`kpi-hm-total-${blockId}`).innerText = hmTotal.toLocaleString() + " T";

    if(document.getElementById(`kpi-drir-nof-${blockId}`)) document.getElementById(`kpi-drir-nof-${blockId}`).innerText = drirNof.toLocaleString() + " T";
    if(document.getElementById(`kpi-drir-eaf2-${blockId}`)) document.getElementById(`kpi-drir-eaf2-${blockId}`).innerText = drirEaf2.toLocaleString() + " T";
    if(document.getElementById(`kpi-drir-eaf3-${blockId}`)) document.getElementById(`kpi-drir-eaf3-${blockId}`).innerText = drirEaf3.toLocaleString() + " T";
    if(document.getElementById(`kpi-drir-total-${blockId}`)) document.getElementById(`kpi-drir-total-${blockId}`).innerText = drirTotal.toLocaleString() + " T";

    // [The rest of your updatePremiumCardsEngine function remains exactly the same below here...]   // 3. Render Explicit OSP Maintenance Alerts 
    updateFurnaceMaintStatus('nof', blockId, cNof);
    updateFurnaceMaintStatus('eaf2', blockId, cEaf2);
    updateFurnaceMaintStatus('eaf3', blockId, cEaf3);

   const parsedDate = new Date(selectedDate);
    const monthName = parsedDate.toLocaleString('en-US', { month: 'long' });
    const yearValue = parsedDate.getFullYear();

    // FORMAT DATE FOR PYTHON API MATCH (Converts YYYY-MM-DD to DD-MM-YYYY)
    const dateParts = selectedDate.split('-');
    const apiTargetDate = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

}
    
    

function updateFurnaceMaintStatus(furnaceId, blockId, condition) {
    const ebtEl = document.getElementById(`maint-${furnaceId}-ebt-${blockId}`);
    const shellEl = document.getElementById(`maint-${furnaceId}-shell-${blockId}`);
    
    // Find the SMS Planning status button using its specific click attribute
    const smsBtn = document.querySelector(`[onclick*="toggleUnitStatus(this, '${furnaceId}-status', '${blockId}')"]`);

    // Clean formatting in case "|M" tag exists from DB
    const cleanCond = condition ? condition.replace("|M", "").trim() : "Normal";
    
    // Check if user already manually entered shutdown hours, so we don't overwrite their input
    const isManuallyShutdown = smsBtn && smsBtn.classList.contains('status-shutdown');

    // 1. Default to strictly Normal (Green) with clear prefixes
    if (ebtEl) {
        ebtEl.innerText = "EBT: Normal";
        ebtEl.className = "maint-badge badge-normal";
    }
    if (shellEl) {
        shellEl.innerText = "Shell: Normal";
        shellEl.className = "maint-badge badge-normal";
    }
    
    // Reset SMS Planning button to Active if normal
    if (smsBtn && !isManuallyShutdown) {
        smsBtn.innerText = "Active";
        smsBtn.className = "btn-status status-active";
        smsBtn.dataset.originalStatus = "Active";
    }

    // 2. Apply Red Alerts if explicitly changed in OSP
    if (cleanCond === "EBT Change") {
        if (ebtEl) {
            ebtEl.innerText = "EBT: Changed";
            ebtEl.className = "maint-badge badge-changed maint-alert-active";
        }
        // Push Red Alert to the SMS Planning Button
        if (smsBtn && !isManuallyShutdown) {
            smsBtn.innerText = "EBT CHANGED";
            smsBtn.className = "btn-status maint-alert-active"; 
            smsBtn.dataset.originalStatus = "EBT CHANGED"; 
        }
    } else if (cleanCond === "Shell Change") {
        if (shellEl) {
            shellEl.innerText = "Shell: Changed";
            shellEl.className = "maint-badge badge-changed maint-alert-active";
        }
        // Push Red Alert to the SMS Planning Button
        if (smsBtn && !isManuallyShutdown) {
            smsBtn.innerText = "SHELL CHANGED";
            smsBtn.className = "btn-status maint-alert-active";
            smsBtn.dataset.originalStatus = "SHELL CHANGED";
        }
    }
}




// Extracts Heats, Steel, and Conditions for a specific daily block from fetched OSP Data
// Extracts Heats, Steel, Conditions, HM, and DRI for a specific daily block from fetched OSP Data
function getOSPDataForDate(dateString) {
    const dObj = safeDateParse(dateString);
    if (!dObj) return null;

    const monthData = fetchedOSPData[dObj.cacheKey];
    if (!monthData || monthData.length === 0) return null;

    const dayData = monthData.find(d => d.date === dObj.targetDate);
    if (dayData) {
        return {
            nof_heats: dayData.no_of_heats ? dayData.no_of_heats.nof : 0,
            eaf2_heats: dayData.no_of_heats ? dayData.no_of_heats.eaf2 : 0,
            eaf3_heats: dayData.no_of_heats ? dayData.no_of_heats.eaf3 : 0,
            total_heats: dayData.no_of_heats ? dayData.no_of_heats.total : 0,
            
            nof_steel: dayData.steel_production ? dayData.steel_production.nof : 0,
            eaf2_steel: dayData.steel_production ? dayData.steel_production.eaf2 : 0,
            eaf3_steel: dayData.steel_production ? dayData.steel_production.eaf3 : 0,
            total_steel: dayData.steel_production ? dayData.steel_production.total : 0,

            // NEW: Fetching HM Requirement
            hm_req_nof: dayData.hm_requirement ? dayData.hm_requirement.nof : 0,
            hm_req_eaf2: dayData.hm_requirement ? dayData.hm_requirement.eaf2 : 0,
            hm_req_eaf3: dayData.hm_requirement ? dayData.hm_requirement.eaf3 : 0,
            hm_req_total: dayData.hm_requirement ? dayData.hm_requirement.total : 0,

            // NEW: Fetching DRI Requirement
            dri_req_nof: dayData.dri_requirement ? dayData.dri_requirement.nof : 0,
            dri_req_eaf2: dayData.dri_requirement ? dayData.dri_requirement.eaf2 : 0,
            dri_req_eaf3: dayData.dri_requirement ? dayData.dri_requirement.eaf3 : 0,
            dri_req_total: dayData.dri_requirement ? dayData.dri_requirement.total : 0,

            cond_nof: dayData.conditions ? dayData.conditions.nof : "Normal",
            cond_eaf2: dayData.conditions ? dayData.conditions.eaf2 : "Normal",
            cond_eaf3: dayData.conditions ? dayData.conditions.eaf3 : "Normal"
        };
    }
    return null;
}

// Validates if SMS Table Steel exactly matches OSP Card Steel
window.validatePlanningMatch = function(blockId) {
    const alertBox = document.getElementById(`plan-alert-${blockId}`);
    if (!alertBox) return;

    // Helper to safely extract numbers from either text (cards) or inputs (table)
    const getVal = (id) => {
        const el = document.getElementById(id);
        if (!el) return 0;
        const text = el.value !== undefined ? el.value : el.innerText;
        return parseFloat(text.replace(/,/g, '').replace(' T', '')) || 0;
    };

    // 1. Get OSP Targets (from Top Cards)
    const ospNof = getVal(`kpi-steel-nof-${blockId}`);
    const ospEaf2 = getVal(`kpi-steel-eaf2-${blockId}`);
    const ospEaf3 = getVal(`kpi-steel-eaf3-${blockId}`);
    const ospTotal = ospNof + ospEaf2 + ospEaf3;
    
    // 2. Get Actual Planning (from SMS Table)
    const tabNof = getVal(`hm-steel-NOF-${blockId}`);
    const tabEaf2 = getVal(`hm-steel-EAF-II-${blockId}`);
    const tabEaf3 = getVal(`hm-steel-EAF-III-${blockId}`);
    const tabTotal = tabNof + tabEaf2 + tabEaf3;

    // Hide if no OSP data has been loaded yet
    if (ospTotal === 0) {
        alertBox.classList.add('d-none');
        return;
    }
    
    alertBox.classList.remove('d-none');

    // Allow a strict 1-ton tolerance for rounding artifacts in JS math
    const isMatch = Math.abs(ospNof - tabNof) <= 1 && 
                    Math.abs(ospEaf2 - tabEaf2) <= 1 && 
                    Math.abs(ospEaf3 - tabEaf3) <= 1;

    if (isMatch) {
        alertBox.className = 'mx-3 mt-2 px-3 py-2 rounded alert-match';
        alertBox.innerHTML = `
            <i class="fas fa-check-circle me-2" style="font-size: 1.1rem;"></i> 
            <span><strong>Planning Validated:</strong> Caster production plan perfectly matches OSP steel targets!</span>
        `;
    } else {
        alertBox.className = 'mx-3 mt-2 px-3 py-2 rounded alert-mismatch';
        alertBox.innerHTML = `
            <i class="fas fa-exclamation-triangle me-2" style="font-size: 1.1rem;"></i> 
            <span><strong>Action Required:</strong> SMS Planning total (${tabTotal.toLocaleString()} T) does not match the OSP limit (${ospTotal.toLocaleString()} T). Please adjust your caster plan.</span>
        `;
    }
};