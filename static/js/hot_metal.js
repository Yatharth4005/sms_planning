document.addEventListener("DOMContentLoaded", () => {
    // Set default date to today
    const dateInput = document.getElementById('baseDate');
    if (dateInput) {
        dateInput.value = new Date().toISOString().split('T')[0];
    }

    // Initial Render
    renderTables();

    // Listen for "Generate" button click in base.html
    document.querySelector('.btn-generate')?.addEventListener('click', renderTables);
    document.querySelector('.btn-save')?.addEventListener('click', saveHotMetalPlanning);
    
    // Listen for Mode changes
    document.querySelectorAll('.tgl-btn').forEach(btn => {
        btn.addEventListener('click', () => setTimeout(renderTables, 10)); 
    });
});


function renderTables() {
    const container = document.getElementById('dynamic-planning-container');
    const template = document.getElementById('planning-template');
    const mode = document.querySelector('.tgl-btn.active').innerText.trim();
    
    let refDate = new Date(document.getElementById('baseDate').value);
    let count = 1;

    if (mode === 'Weekly') {
        const day = refDate.getDay(); 
        const diff = refDate.getDate() - day + (day === 0 ? -6 : 1); 
        refDate.setDate(diff);
        count = 7;
    } 

    container.innerHTML = ''; 

    for (let i = 0; i < count; i++) {
        let currentDate = new Date(refDate);
        currentDate.setDate(currentDate.getDate() + i);
        
        const clone = template.content.cloneNode(true);
        const blockId = `block_${i}`;

        const options = { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' };
        const dateString = currentDate.toLocaleDateString('en-GB', options);

        const dateLabel = clone.querySelector('.date-display-label');
        if (dateLabel) {
            dateLabel.innerHTML = `<i class="fa-solid fa-calendar-days"></i> ${dateString}`;
        }

        const containerDiv = clone.querySelector('.date-block-container');
        if(containerDiv) containerDiv.id = `container-${blockId}`;

        const tbody = clone.querySelector('tbody');
        tbody.id = `tbody-${blockId}`;
        tbody.setAttribute('oninput', `updateCalculations('${blockId}')`);

        clone.querySelectorAll('[id]').forEach(el => {
            el.id = el.id.replace('-block_main', `-${blockId}`).replace('-block_placeholder', `-${blockId}`);
        });

        const addBtn = clone.querySelector('.btn-add-row');
        if(addBtn) addBtn.setAttribute('onclick', `addHotMetalRow('${blockId}')`);

        container.appendChild(clone);

        const formattedDate = currentDate.toISOString().split('T')[0];
        loadHotMetalData(formattedDate, blockId);
        updateCalculations(blockId);
    }
    applyViewEditMode();
}
    
  
function syncRowItems(selectElement) {
    const row = selectElement.closest('tr');
    const selectedValue = selectElement.value;
    
    const bf2Item = row.querySelector('.bf2-item-sync');
    if (bf2Item) {
        // Apply the same centered layout but keep it as plain text (no arrow)
        if (row.classList.contains('fixed-row') && selectedValue === "Hot Metal") {
            bf2Item.innerHTML = `
                <div class="item-cell-container">
                    <span style="font-weight: 600;">${selectedValue}</span>
                    <div class="capacity-badge">4500 TPD</div>
                </div>`;
        } else {
            bf2Item.innerHTML = `
                <div class="item-cell-container">
                    <span style="font-weight: 600;">${selectedValue}</span>
                </div>`;
        }
    }

    const bftItem = row.querySelector('.bft-item-sync');
    if (bftItem) {
        bftItem.innerHTML = `
            <div class="item-cell-container">
                <span style="font-weight: 600;">${selectedValue}</span>
            </div>`;
    }
}

// Replace entire updateCalculations function in hot_metal.js
function updateCalculations(blockId) {
    const tbody = document.getElementById(`tbody-${blockId}`);
    if (!tbody) return; // Safety check

    const rows = tbody.querySelectorAll('tr.data-row');
    let bf1p = 0, bf1a = 0, bf2p = 0, bf2a = 0, bft_p = 0, bft_a = 0;

    // --- 1. CORE CALCULATIONS (Existing functionality preserved) ---
    rows.forEach((row) => {
        const bf1Plan = parseFloat(row.querySelector('.bf1-p')?.value) || 0;
        const bf1Actual = parseFloat(row.querySelector('.bf1-a')?.value) || 0;
        const bf2Plan = parseFloat(row.querySelector('.bf2-p')?.value) || 0;
        const bf2Actual = parseFloat(row.querySelector('.bf2-a')?.value) || 0;

        const rowTotalPlanEl = row.querySelector('.total-p');
        const rowTotalActualEl = row.querySelector('.total-a');
        
        if (rowTotalPlanEl) rowTotalPlanEl.innerText = (bf1Plan + bf2Plan).toFixed(0);
        if (rowTotalActualEl) rowTotalActualEl.innerText = (bf1Actual + bf2Actual).toFixed(0);

        bf1p += bf1Plan; bf1a += bf1Actual;
        bf2p += bf2Plan; bf2a += bf2Actual;
        bft_p += (bf1Plan + bf2Plan); bft_a += (bf1Actual + bf2Actual);
    });

    // --- 2. UPDATE FOOTER TOTALS (Existing functionality preserved) ---
    const bf1p_el = document.getElementById(`bf1-total-p-${blockId}`);
    const bf1a_el = document.getElementById(`bf1-total-a-${blockId}`);
    const bf2p_el = document.getElementById(`bf2-total-p-${blockId}`);
    const bf2a_el = document.getElementById(`bf2-total-a-${blockId}`);
    const bft_p_el = document.getElementById(`bft-total-p-${blockId}`);
    const bft_a_el = document.getElementById(`bft-total-a-${blockId}`);

    if (bf1p_el) bf1p_el.innerText = bf1p.toFixed(0);
    if (bf1a_el) bf1a_el.innerText = bf1a.toFixed(0);
    if (bf2p_el) bf2p_el.innerText = bf2p.toFixed(0);
    if (bf2a_el) bf2a_el.innerText = bf2a.toFixed(0);
    if (bft_p_el) bft_p_el.innerText = bft_p.toFixed(0);
    if (bft_a_el) bft_a_el.innerText = bft_a.toFixed(0);


    // --- 3. NEW: UPDATE TOP SUMMARY CARDS UI ---

    // Helper to update text and progress bar width dynamically
    const updateSummaryCard = (prefix, planned, actual) => {
        const percentage = (planned > 0) ? (actual / planned) * 100 : 0;
        const percentageText = percentage.toFixed(1) + '%';
        
        const percEl = document.getElementById(`${prefix}-perc-${blockId}`);
        const barEl = document.getElementById(`${prefix}-bar-${blockId}`);
        const planValEl = document.getElementById(`${prefix}-card-p-${blockId}`);
        const actualValEl = document.getElementById(`${prefix}-card-a-${blockId}`);

        // Update Text
        if (percEl) percEl.innerText = percentageText;
        if (planValEl) planValEl.innerText = planned.toLocaleString('en-IN', { maximumFractionDigits: 0 });
        if (actualValEl) actualValEl.innerText = actual.toLocaleString('en-IN', { maximumFractionDigits: 0 });

        // Update Progress Bar Width (Dynamic growth)
        if (barEl) {
            // Cap width at 100% to avoid overflow
            barEl.style.width = Math.min(percentage, 100) + '%';
        }
    };

    // Apply updates to the first 3 cards based on calculated totals
    updateSummaryCard('bf1', bf1p, bf1a);
    updateSummaryCard('bf2', bf2p, bf2a);
    updateSummaryCard('bft', bft_p, bft_a);


    // --- 4. NEW: UPDATE SMS PLANNING CARD (Purple) ---
    // We target the specific fixed requirement values from your table on the right.
    const steel_EAFII = parseFloat(document.getElementById(`hm-steel-EAF-II-${blockId}`)?.innerText) || 0;
    const steel_NOF = parseFloat(document.getElementById(`hm-steel-NOF-${blockId}`)?.innerText) || 0;
    const steel_EAFIII = parseFloat(document.getElementById(`hm-steel-EAF-III-${blockId}`)?.innerText) || 0;

    const totalSMSSteel = steel_EAFII + steel_NOF + steel_EAFIII;

    // Helper for formatting large numbers (e.g., 26280 -> 26,280)
    const formatN = (num) => parseFloat(num).toLocaleString('en-IN', { maximumFractionDigits: 0 });

    // Update the Card Elements
    const smsCardTotalEl = document.getElementById(`sms-card-total-${blockId}`);
    if (smsCardTotalEl) smsCardTotalEl.innerText = formatN(totalSMSSteel);
    
    const smsEAF2El = document.getElementById(`sms-card-eaf2-${blockId}`);
    if (smsEAF2El) smsEAF2El.innerText = formatN(steel_EAFII);
    
    const smsNOFEl = document.getElementById(`sms-card-nof-${blockId}`);
    if (smsNOFEl) smsNOFEl.innerText = formatN(steel_NOF);
    
    const smsEAF3El = document.getElementById(`sms-card-eaf3-${blockId}`);
    if (smsEAF3El) smsEAF3El.innerText = formatN(steel_EAFIII);
}

function addHotMetalRow(blockId) {
    const tbody = document.getElementById(`tbody-${blockId}`);
    const newRow = document.createElement('tr');
    newRow.className = "data-row dynamic-row"; 
    
    newRow.innerHTML = `
        <td style="position:relative">
            <button class="btn-del" onclick="deleteHotMetalRow(this, '${blockId}')"><i class="fas fa-minus"></i></button>
            <select class="item-sync-dropdown visible-dropdown" onchange="syncRowItems(this)">
                <option value="Hot Metal">Hot Metal</option>
                <option value="HBI">HBI</option>
                <option value="Pig Casting">Pig Casting</option>
                <option value="Panther Shot">Panther Shot</option>
                 <option value="Surplus">Surplus</option>
            </select>
        </td>
       <td>
    <select class="customer-dropdown visible-dropdown">
        <option value="" selected></option>
        <option value="SMS2">SMS2</option>
        <option value="SMS3">SMS3</option>
    </select>
</td>
        <td><input type="number" class="bf1-p" value="0"></td>
        <td><input type="number" class="bf1-a" value="0"></td>
        <td class="item-name bf2-item-sync">Hot Metal</td>
       <td>
    <select class="customer-dropdown visible-dropdown">
        <option value="" selected></option>
        <option value="SMS2">SMS2</option>
        <option value="SMS3">SMS3</option>
    </select>
</td>
        <td><input type="number" class="bf2-p" value="0"></td>
        <td><input type="number" class="bf2-a" value="0"></td>
        <td class="item-name border-right-heavy bft-item-sync">Hot Metal</td>
        <td class="auto-calc total-p">0</td><td class="auto-calc total-a">0</td>
        <td colspan="4" class="empty-cell"></td>
    `;
    tbody.appendChild(newRow);
    updateCalculations(blockId);
}

function deleteHotMetalRow(btn, blockId) {
    btn.closest('tr').remove();
    updateCalculations(blockId);
}

function handleStatusToggle(unitId) {
    const statusEl = document.getElementById(`${unitId}-status`);
    const availEl = document.getElementById(`${unitId}-avail`);
    
    // If currently Active, switch to Shutdown
    if (statusEl.classList.contains('active')) {
        let hours = prompt(`Enter Shutdown duration (0-24):`, "8");
        
        if (hours !== null) {
            let num = parseFloat(hours);
            if (!isNaN(num) && num >= 0 && num <= 24) {
                // Update Badge to Red and show hours
                statusEl.classList.remove('active');
                statusEl.classList.add('shutdown');
                statusEl.innerText = `SHUTDOWN ${num}H`;
                
                // Update Availability
                availEl.innerText = `Avail: ${24 - num}h`;
            }
        }
    } 
    // If currently Shutdown, switch back to Active
    else {
        statusEl.classList.remove('shutdown');
        statusEl.classList.add('active');
        statusEl.innerText = "ACTIVE";
        availEl.innerText = "Avail: 24h";
    }
}

function applyViewEditMode() {
    const activeBtn = document.querySelector('.switch-btn.active');
    const isViewOnly = activeBtn && activeBtn.innerText.trim() === 'View';
    
    const allInputs = document.querySelectorAll('#dynamic-planning-container input, #dynamic-planning-container select');
    const allAddButtons = document.querySelectorAll('.btn-add-row, .btn-del');

    allInputs.forEach(el => el.disabled = isViewOnly);
    allAddButtons.forEach(btn => btn.style.display = isViewOnly ? 'none' : 'inline-block');
}

// Attach to the existing switch buttons
document.querySelectorAll('.switch-btn').forEach(btn => {
    btn.addEventListener('click', () => setTimeout(applyViewEditMode, 10));
});

function saveHotMetalPlanning() {
    const baseDate = document.getElementById('baseDate').value;
    const allRows = [];

    document.querySelectorAll('.date-block-container').forEach((block) => {
        const tbody = block.querySelector('tbody');
        if (!tbody) return;

        tbody.querySelectorAll('tr.data-row').forEach(row => {
            // Updated logic to specifically target the dropdown in the first cell
            const itemSelect = row.querySelector('.item-sync-dropdown');
            const itemName = itemSelect ? itemSelect.value : (row.querySelector('.bf2-item-sync')?.innerText || "");

            const bf1Plan = parseFloat(row.querySelector('.bf1-p')?.value) || 0;
            const bf1Actual = parseFloat(row.querySelector('.bf1-a')?.value) || 0;
            const bf1Customer = row.querySelectorAll('.customer-dropdown')[0]?.value || '';

            allRows.push({
                bf_unit: 'BF1',
                item_name: itemName.trim(),
                customer: bf1Customer,
                plan: bf1Plan,
                actual: bf1Actual
            });

            const bf2Plan = parseFloat(row.querySelector('.bf2-p')?.value) || 0;
            const bf2Actual = parseFloat(row.querySelector('.bf2-a')?.value) || 0;
            const bf2Customer = row.querySelectorAll('.customer-dropdown')[1]?.value || '';

            allRows.push({
                bf_unit: 'BF2',
                item_name: itemName.trim(),
                customer: bf2Customer,
                plan: bf2Plan,
                actual: bf2Actual
            });
        });
    });

    fetch('/api/save_hotmetal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: baseDate, rows: allRows })
    })
    .then(res => res.json())
    .then(data => {
        if (data.status === 'success') alert("Saved successfully!");
        else alert("Error: " + data.message);
    });
}

function loadHotMetalData(date, blockId) {
    fetch(`/api/get_hotmetal_data/${date}`)
        .then(res => res.json())
        .then(data => {
            const tbody = document.getElementById(`tbody-${blockId}`);
            if (!tbody || !data.bf_planning) return;

            data.bf_planning.forEach(item => {
                const rows = tbody.querySelectorAll('tr.data-row');
                for (let row of rows) {
                    const isBF1 = item.bf_unit === 'BF1';
                    const itemSelect = row.querySelector('.item-sync-dropdown');
                    // Check item name correctly for dropdown or static text
                    const rowItemName = itemSelect ? itemSelect.value : (row.querySelector('.bf2-item-sync')?.innerText || "");

                    if (rowItemName.trim() === item.item) {
                        const planInput = isBF1 ? row.querySelector('.bf1-p') : row.querySelector('.bf2-p');
                        const actualInput = isBF1 ? row.querySelector('.bf1-a') : row.querySelector('.bf2-a');
                        const customerSelect = row.querySelectorAll('.customer-dropdown')[isBF1 ? 0 : 1];

                        if (planInput) planInput.value = item.plan;
                        if (actualInput) actualInput.value = item.actual;
                        if (customerSelect) customerSelect.value = item.customer;
                        break; 
                    }
                }
            });

            if (data.sms_requirements) {
                data.sms_requirements.forEach(req => {
                    const steelEl = document.getElementById(`hm-steel-${req.furnace}-${blockId}`);
                    const hmEl = document.getElementById(`hm-hm-${req.furnace}-${blockId}`);
                    const driEl = document.getElementById(`hm-dri-${req.furnace}-${blockId}`);
                    if (steelEl) steelEl.innerText = Math.round(req.steel);
                    if (hmEl) hmEl.innerText = Math.round(req.hm);
                    if (driEl) driEl.innerText = Math.round(req.dri);
                });
            }
            updateCalculations(blockId);
        });
}