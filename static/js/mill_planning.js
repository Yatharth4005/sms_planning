const sectionOptions = `<option value="">Select</option><option value="130 SQ">130 SQ</option><option value="150 SQ">150 SQ</option>`;
const gradeOptions = `<option value="">Select</option><option value="Grade A">Grade A</option><option value="Grade B">Grade B</option>`;
const customerOptions = `<option value="">Select</option><option value="SMS2">SMS2</option><option value="SMS3">SMS3</option>`;

document.addEventListener("DOMContentLoaded", function() {
    const baseDateInput = document.getElementById('baseDate');
    
    // 1. Set default date
    const today = new Date().toISOString().split('T')[0];
    baseDateInput.value = today;

    // 2. Initial Table Generation
    generateMillTables();

    // 3. LISTEN FOR CLICKS ON YOUR HEADER BUTTONS
    // We target the buttons by their class and text content to be safe
    document.querySelectorAll('.switch-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const mode = this.innerText.toLowerCase().trim(); // "view" or "edit"
            toggleMode(mode);
        });
    });

    baseDateInput.addEventListener('change', generateMillTables);

    // Link Mode tabs (Daily/Weekly/Monthly)
    document.querySelectorAll('.tgl-btn').forEach(btn => {
        btn.addEventListener('click', () => setTimeout(generateMillTables, 50));
    });





    // 5. Link Generate Button
    const genBtn = document.querySelector('.btn-generate');
    if(genBtn) genBtn.onclick = generateMillTables;
});

function generateMillTables() {
    const container = document.getElementById('blocksContainer');
    const baseDateVal = document.getElementById('baseDate').value;
    const activeModeBtn = document.querySelector('.tgl-btn.active');
    const activeMode = activeModeBtn ? activeModeBtn.innerText.toLowerCase().trim() : 'daily';
    
    if (!baseDateVal) return;

    container.innerHTML = ''; 
    let startDate = new Date(baseDateVal);
    let dateRange = [];

    if (activeMode === 'daily') {
        dateRange.push(new Date(startDate));
    } else if (activeMode === 'weekly') {
        let day = startDate.getDay();
        let diff = startDate.getDate() - day + (day == 0 ? -6 : 1); 
        let monday = new Date(startDate.setDate(diff));
        for (let i = 0; i < 7; i++) {
            let nextDay = new Date(monday);
            nextDay.setDate(monday.getDate() + i);
            dateRange.push(nextDay);
        }
    } else if (activeMode === 'monthly') {
        let year = startDate.getFullYear();
        let month = startDate.getMonth();
        let daysInMonth = new Date(year, month + 1, 0).getDate();
        for (let i = 1; i <= daysInMonth; i++) {
            dateRange.push(new Date(year, month, i));
        }
    }

    dateRange.forEach((date, index) => {
        const dateStr = date.toLocaleDateString('en-GB', { 
            weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' 
        });
        const blockId = `block_${index}`;
        createDateBlock(container, dateStr, blockId);
    });

    // CRITICAL: Re-apply the current mode lock after generating new tables
    const currentMode = document.querySelector('.switch-btn.active').innerText.toLowerCase().trim();
    toggleMode(currentMode);
}

function createDateBlock(parent, dateLabel, blockId) {
    const block = document.createElement('div');
    block.className = 'date-block';
    block.innerHTML = `
        <div class="date-header">
            <span><i class="fa-solid fa-calendar-day"></i> ${dateLabel}</span>
            <button class="btn-add-row" onclick="addMillRow('${blockId}')"><i class="fa-solid fa-plus"></i> Add Row</button>
        </div>
        <div class="table-responsive-wrapper">
            <table class="excel-table mill-grid">
                <thead>
                    <tr>
                        <th colspan="5" class="header-dark-green">PLATE MILL
                            <div class="status-badge-container">
                                <button class="status-btn active" onclick="handleStatusToggle(this, 'plate-${blockId}')">ACTIVE</button>
                                <div class="avail-text" id="plate-${blockId}-avail">Available: 24h</div>
                            </div>
                        </th>
                        <th colspan="5" class="header-dark-green border-left-heavy">RAIL MILL
                            <div class="status-badge-container">
                                <button class="status-btn active" onclick="handleStatusToggle(this, 'rail-${blockId}')">ACTIVE</button>
                                <div class="avail-text" id="rail-${blockId}-avail">Available: 24h</div>
                            </div>
                        </th>
                        <th colspan="5" class="header-dark-green border-left-heavy">SPM
                            <div class="status-badge-container">
                                <button class="status-btn active" onclick="handleStatusToggle(this, 'spm-${blockId}')">ACTIVE</button>
                                <div class="avail-text" id="spm-${blockId}-avail">Available: 24h</div>
                            </div>
                        </th>
                    </tr>
                    <tr class="sub-label-row">
                        <td>Section</td><td>Grade</td><td>Customer</td><td>Plan</td><td>Actual</td>
                        <td class="border-left-heavy">Section</td><td>Grade</td><td>Customer</td><td>Plan</td><td>Actual</td>
                        <td class="border-left-heavy">Section</td><td>Grade</td><td>Customer</td><td>Plan</td><td>Actual</td>
                    </tr>
                </thead>
                <tbody id="tbody-${blockId}">
                    ${renderInitialRow(blockId)}
                </tbody>
                <tfoot>
                    <tr class="total-row">
                        <td colspan="3">Total</td><td id="total-plate-${blockId}-p">0</td><td id="total-plate-${blockId}-a">0</td>
                        <td colspan="3" class="border-left-heavy">Total</td><td id="total-rail-${blockId}-p">0</td><td id="total-rail-${blockId}-a">0</td>
                        <td colspan="3" class="border-left-heavy">Total</td><td id="total-spm-${blockId}-p">0</td><td id="total-spm-${blockId}-a">0</td>
                    </tr>
                </tfoot>
            </table>
        </div>
    `;
    parent.appendChild(block);
    calculateTotals(blockId);
}

function renderInitialRow(blockId) {
    return `
        <tr class="data-row">
            <td><select class="cell-select">${sectionOptions}</select></td>
            <td><select class="cell-select">${gradeOptions}</select></td>
            <td><select class="cell-select">${customerOptions}</select></td>
            <td><input type="number" class="cell-input plate-p" value="0" oninput="calculateTotals('${blockId}')"></td>
            <td><input type="number" class="cell-input plate-a" value="0" oninput="calculateTotals('${blockId}')"></td>
            <td class="border-left-heavy"><select class="cell-select">${sectionOptions}</select></td>
            <td><select class="cell-select">${gradeOptions}</select></td>
            <td><select class="cell-select">${customerOptions}</select></td>
            <td><input type="number" class="cell-input rail-p" value="0" oninput="calculateTotals('${blockId}')"></td>
            <td><input type="number" class="cell-input rail-a" value="0" oninput="calculateTotals('${blockId}')"></td>
            <td class="border-left-heavy"><select class="cell-select">${sectionOptions}</select></td>
            <td><select class="cell-select">${gradeOptions}</select></td>
            <td><select class="cell-select">${customerOptions}</select></td>
            <td><input type="number" class="cell-input spm-p" value="0" oninput="calculateTotals('${blockId}')"></td>
            <td><input type="number" class="cell-input spm-a" value="0" oninput="calculateTotals('${blockId}')"></td>
        </tr>`;
}

function addMillRow(blockId) {
    const tbody = document.getElementById(`tbody-${blockId}`);
    const tr = document.createElement('tr');
    tr.className = "data-row";
    tr.innerHTML = renderInitialRow(blockId);
    tbody.appendChild(tr);
}

function calculateTotals(blockId) {
    const root = document.getElementById(`tbody-${blockId}`).parentElement;
    const types = ['plate', 'rail', 'spm'];
    types.forEach(type => {
        let pTotal = 0, aTotal = 0;
        root.querySelectorAll(`.${type}-p`).forEach(i => pTotal += parseFloat(i.value) || 0);
        root.querySelectorAll(`.${type}-a`).forEach(i => aTotal += parseFloat(i.value) || 0);
        document.getElementById(`total-${type}-${blockId}-p`).innerText = pTotal;
        document.getElementById(`total-${type}-${blockId}-a`).innerText = aTotal;
    });
}

function handleStatusToggle(btn, unitId) {
    const availDisplay = document.getElementById(`${unitId}-avail`);
    if (btn.classList.contains('active')) {
        let hrs = prompt("Enter shutdown duration (0-24):", "8");
        if (hrs !== null) {
            let n = parseFloat(hrs);
            if (!isNaN(n) && n >= 0 && n <= 24) {
                btn.classList.remove('active');
                btn.classList.add('shutdown-mode');
                btn.innerText = "SHUTDOWN";
                availDisplay.innerText = `Available: ${24 - n}h`;
            }
        }
    } else {
        btn.classList.add('active');
        btn.classList.remove('shutdown-mode');
        btn.innerText = "ACTIVE";
        availDisplay.innerText = "Available: 24h";
    }
}

// 2. THE TOGGLE FUNCTION
function toggleMode(mode) {
    const container = document.getElementById('blocksContainer');
    const switchBtns = document.querySelectorAll('.switch-btn');
    
    if (mode === 'view') {
        container.classList.add('view-only-mode');
        // Update UI states
        switchBtns.forEach(btn => {
            if(btn.innerText.toLowerCase().trim() === 'view') btn.classList.add('active');
            else btn.classList.remove('active');
        });
    } else {
        container.classList.remove('view-only-mode');
        switchBtns.forEach(btn => {
            if(btn.innerText.toLowerCase().trim() === 'edit') btn.classList.add('active');
            else btn.classList.remove('active');
        });
    }
}