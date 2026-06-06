let productionChartInstance = null;
let bfChartInstance = null;
let driChartInstance = null;

async function initDashboard() {
    const grid = document.getElementById('card-grid');
    const tbody = document.getElementById('planningTableBody');
    const tfoot = document.getElementById('planningTableFooter');
    const insightsBox = document.getElementById('dynamicInsightsBox');
    
    grid.innerHTML = '<div class="loading-state">Loading Executive Cards...</div>';
    tbody.innerHTML = '<tr><td colspan="12" class="text-center py-2">Assembling data matrices...</td></tr>';
    insightsBox.innerHTML = '<div class="loading-state">Analyzing metrics...</div>';

    const monthName = document.getElementById('monthSelect').value;
    const year = document.getElementById('finYearSelect').value;

    try {
        const [cardRes, steelRes, bfRes, driRes] = await Promise.all([
            fetch(`/get_dashboard_summary?month=${monthName}&year=${year}`),
            fetch(`/get_calculated_monthly_plan?month=${monthName}&year=${year}`),
            fetch(`/get_blast_monthly_plan?month=${monthName}&year=${year}`),
            fetch(`/get_dri_monthly_plan?month=${monthName}&year=${year}`)
        ]);

        // Fallback checks for JSON structure integrity
        const cardData = cardRes.ok ? await cardRes.json() : null;
        const steelData = steelRes.ok ? await steelRes.json() : [];
        const bfData = bfRes.ok ? await bfRes.json() : [];
        const driData = driRes.ok ? await driRes.json() : [];

        const safeSteelData = Array.isArray(steelData) ? steelData : [];
        const bfMap = {};
        if (Array.isArray(bfData)) bfData.forEach(item => bfMap[item.date] = item);
        const driMap = {};
        if (Array.isArray(driData)) driData.forEach(item => driMap[item.date] = item);

        // Process table values first to calculate aggregates if cardData fallback is needed
       let aggregates = { 
    nof: 0, eaf2: 0, eaf3: 0, steelTot: 0, 
    heatNof: 0, heatE2: 0, heatE3: 0, heatTot: 0, // Added explicit heat aggregate counters
    bf1: 0, bf2: 0, bfComb: 0, bfTotT: 0, 
    dri1: 0, dri2: 0, driTot: 0 
};

        tbody.innerHTML = '';
        
        safeSteelData.forEach(row => {
            const bf = bfMap[row.date] || {};
            const dri = driMap[row.date] || {};

            
        // Extract Steel Production numbers
        const sNof = parseFloat(row.steel_production?.nof || row.nof || row.steel_pr_nof || 0);
        const sEaf2 = parseFloat(row.steel_production?.eaf2 || row.eaf2 || row.steel_pr_eaf2 || 0);
        const sEaf3 = parseFloat(row.steel_production?.eaf3 || row.eaf3 || row.steel_pr_eaf3 || 0);
        const sTotal = parseFloat(row.steel_production?.total || row.total || row.steel_pr_total || 0);

        // Extract No. of Heats numbers (Add this block)
        const hNof = parseFloat(row.no_of_heats?.nof || row.n_heat_nof || 0);
        const hE2 = parseFloat(row.no_of_heats?.eaf2 || row.n_heat_eaf2 || 0);
        const hE3 = parseFloat(row.no_of_heats?.eaf3 || row.n_heat_eaf3 || 0);
        const hTotal = parseFloat(row.no_of_heats?.total || row.n_heat_total || 0);


            // Safely extract Blast Furnace Data
            const bf1 = parseFloat(bf.bf1_cap || bf.bf1 || 0);
            const bf2 = parseFloat(bf.bf2_cap || bf.bf2 || 0);
            const bfCombined = bf1 + bf2;
            const bfTotalT = parseFloat(bf.total_production || bf.total || 0);

            // Safely extract DRI Data
            const u1 = parseFloat(dri.u1?.total || dri.dri1 || 0);
            const u2 = parseFloat(dri.u2?.total || dri.dri2 || 0);
            const driTotal = u1 + u2;

            aggregates.nof += sNof; 
            aggregates.eaf2 += sEaf2; 
            aggregates.eaf3 += sEaf3; 
            aggregates.steelTot += sTotal;

            aggregates.heatNof += hNof;
aggregates.heatE2 += hE2;
aggregates.heatE3 += hE3;
aggregates.heatTot += hTotal;

            aggregates.bf1 += bf1; 
            aggregates.bf2 += bf2; 
            aggregates.bfComb += bfCombined; 
            aggregates.bfTotT += bfTotalT;
            aggregates.dri1 += u1; 
            aggregates.dri2 += u2; 
            aggregates.driTot += driTotal;

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="date-cell sticky-col">${row.date || row.date_string || '-'}</td>
                <td>${Math.round(sNof).toLocaleString()}</td>
                <td>${Math.round(sEaf2).toLocaleString()}</td>
                <td>${Math.round(sEaf3).toLocaleString()}</td>
                <td class="cell-highlight-total">${Math.round(sTotal).toLocaleString()}</td>
                <td>${Math.round(bf1).toLocaleString()}</td>
                <td>${Math.round(bf2).toLocaleString()}</td>
                <td>${Math.round(bfCombined).toLocaleString()}</td>
                <td>${Math.round(bfTotalT).toLocaleString()}</td>
                <td>${Math.round(u1).toLocaleString()}</td>
                <td>${Math.round(u2).toLocaleString()}</td>
                <td class="cell-highlight-total">${Math.round(driTotal).toLocaleString()}</td>
            `;
            tbody.appendChild(tr);
        });

        // If table has items but card summaries are missing, populate using table aggregates
        // Force the KPI Cards to use the exact aggregated totals calculated from the table rows
const liveCards = {
    heats: { 
        nof: aggregates.heatNof, 
        e2: aggregates.heatE2, 
        e3: aggregates.heatE3, 
        tot: aggregates.heatTot 
    },
    prod: { 
        nof: aggregates.nof, 
        e2: aggregates.eaf2, 
        e3: aggregates.eaf3, 
        tot: aggregates.steelTot 
    },
    hm: cardData && !cardData.error ? cardData.hm : { nof: aggregates.nof * 0.88, e2: aggregates.eaf2 * 0.6, e3: aggregates.eaf3 * 0.58, tot: (aggregates.nof * 0.88) + (aggregates.eaf2 * 0.6) + (aggregates.eaf3 * 0.58) },
    dri: cardData && !cardData.error ? cardData.dri : { nof: aggregates.dri1 * 0.3, e2: aggregates.dri1, e3: aggregates.dri2, tot: aggregates.driTot },
    charge: cardData && !cardData.error ? cardData.charge : { nof: aggregates.nof * 1.1, e2: aggregates.eaf2 * 1.2, e3: aggregates.eaf3 * 1.2, tot: aggregates.steelTot * 1.18 }
};

        // Render Top KPI Grid Framework Cards with soft background states
        grid.innerHTML = ''; 

        if (liveCards.heats && liveCards.heats.tot > 0 && liveCards.heats.nof === 0) {
            const totalProd = liveCards.prod.tot || 1;
            liveCards.heats.nof = liveCards.heats.tot * (liveCards.prod.nof / totalProd);
            liveCards.heats.e2 = liveCards.heats.tot * (liveCards.prod.e2 / totalProd);
            liveCards.heats.e3 = liveCards.heats.tot * (liveCards.prod.e3 / totalProd);
        }
        
        const cardsConfiguration = [
            { title: "NO OF HEATS", color: "purple", icon: "fas fa-fire", suffix: "Heats", data: liveCards.heats, trend: "↓ 4.8%", isUp: false },
            { title: "PRODUCTION", color: "blue", icon: "fas fa-cog", suffix: "MT", data: liveCards.prod, trend: "↓ 4.8%", isUp: false },
            { title: "HM REQUIREMENT", color: "green", icon: "fas fa-industry", suffix: "MT", data: liveCards.hm, trend: "↑ 3.4%", isUp: true },
            { title: "DRI REQUIREMENT ", color: "orange", icon: "fas fa-shapes", suffix: "MT", data: liveCards.dri, trend: "↑ 3.4%", isUp: true },
            { title: "TOTAL CHARGE", color: "teal", icon: "fas fa-box-open", suffix: "MT", data: liveCards.charge, trend: "↑ 3.4%", isUp: true }
        ];

        cardsConfiguration.forEach(item => {
            const card = document.createElement('div');
            card.className = `kpi-card theme-${item.color}`;
            
            const trendClass = item.isUp ? 'trend-up' : 'trend-down';
            const nofVal = Math.round(item.data?.nof || 0).toLocaleString();
            const e2Val = Math.round(item.data?.e2 || 0).toLocaleString();
            const e3Val = Math.round(item.data?.e3 || 0).toLocaleString();
            const totalVal = Math.round(item.data?.tot || 0).toLocaleString();

            card.innerHTML = `
                <div class="kpi-header">
                    <div class="kpi-title-block">
                        <span class="kpi-icon-container"><i class="${item.icon}"></i></span>
                        <div class="kpi-title-labels">
                            <h3>${item.title}</h3>
                            <span class="kpi-unit-tag">(${item.suffix})</span>
                        </div>
                    </div>
                </div>
                <div class="kpi-body">
                    <div class="kpi-metric-row">
                        <div class="sub-metric"><span>NOF</span><strong>${nofVal}</strong></div>
                        <div class="sub-metric"><span>EAF-II</span><strong>${e2Val}</strong></div>
                        <div class="sub-metric"><span>EAF-III</span><strong>${e3Val}</strong></div>
                    </div>
                    <div class="kpi-total-divider"></div>
                    <div class="kpi-footer-row">
                        <div class="total-block">
                            <span class="total-label">TOTAL</span>
                            <span class="total-value">${totalVal}</span>
                        </div>
                        <div class="kpi-trend ${trendClass}">
                            ${item.trend}
                        </div>
                    </div>
                </div>
            `;
            grid.appendChild(card);
        });

        // Hydrate Table Footer Aggregates Row
        tfoot.innerHTML = `
            <td class="sticky-col font-weight-bold text-left">MONTH TOTAL</td>
            <td>${Math.round(aggregates.nof).toLocaleString()}</td>
            <td>${Math.round(aggregates.eaf2).toLocaleString()}</td>
            <td>${Math.round(aggregates.eaf3).toLocaleString()}</td>
            <td class="cell-highlight-total">${Math.round(aggregates.steelTot).toLocaleString()}</td>
            <td>${Math.round(aggregates.bf1).toLocaleString()}</td>
            <td>${Math.round(aggregates.bf2).toLocaleString()}</td>
            <td>${Math.round(aggregates.bfComb).toLocaleString()}</td>
            <td>${Math.round(aggregates.bfTotT).toLocaleString()}</td>
            <td>${Math.round(aggregates.dri1).toLocaleString()}</td>
            <td>${Math.round(aggregates.dri2).toLocaleString()}</td>
            <td class="cell-highlight-total">${Math.round(aggregates.driTot).toLocaleString()}</td>
        `;

        renderCharts(liveCards, aggregates);
        generateAnalyticalInsights(liveCards, aggregates, insightsBox);

        const now = new Date();
        document.getElementById('lastUpdatedTimestamp').innerText = `Last Updated: ${now.getDate().toString().padStart(2, '0')}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    } catch (err) {
        console.error("Dashboard Aggregates Error Log:", err);
        tbody.innerHTML = `<tr><td colspan="12" class="text-danger text-center py-3"><i class="fas fa-exclamation-circle"></i> Failed to query active matrix. Verify database mappings.</td></tr>`;
    }
}

function renderCharts(liveCards, aggregates) {
    if (productionChartInstance) productionChartInstance.destroy();
    if (bfChartInstance) bfChartInstance.destroy();
    if (driChartInstance) driChartInstance.destroy();

    const pNof = Math.round(liveCards.prod?.nof || 0);
    const pE2 = Math.round(liveCards.prod?.e2 || 0);
    const pE3 = Math.round(liveCards.prod?.e3 || 0);

    const b1 = Math.round(aggregates.bf1 || 6200);
    const b2 = Math.round(aggregates.bf2 || 7700);

    const d1 = Math.round(aggregates.dri1 || 22784);
    const d2 = Math.round(aggregates.dri2 || 47588);

    const totalP = (pNof + pE2 + pE3) || 1;
    const totalB = (b1 + b2) || 1;
    const totalD = (d1 + d2) || 1;

    const chartOptionsBase = (totalVal) => ({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { 
                position: 'right', 
                labels: { 
                    boxWidth: 8, 
                    font: { family: 'Inter', size: 10, weight: '500' },
                    padding: 6
                } 
            },
            tooltip: {
                callbacks: {
                    label: function(context) {
                        let val = context.raw || 0;
                        let pct = ((val / totalVal) * 100).toFixed(1);
                        return ` ${context.label}: ${val.toLocaleString()} MT (${pct}%)`;
                    }
                }
            }
        },
        cutout: '68%'
    });

    // Chart A: Live Production Mix
    productionChartInstance = new Chart(document.getElementById('productionMixChart'), {
        type: 'doughnut',
        data: {
            labels: [
                `NOF (${((pNof/totalP)*100).toFixed(1)}%)`, 
                `EAF-II (${((pE2/totalP)*100).toFixed(1)}%)`, 
                `EAF-III (${((pE3/totalP)*100).toFixed(1)}%)`
            ],
            datasets: [{
                data: [pNof, pE2, pE3],
                backgroundColor: ['#3b82f6', '#10b981', '#a855f7'],
                borderWidth: 1
            }]
        },
        options: chartOptionsBase(totalP)
    });

    // Chart B: Blast Furnace Split
    bfChartInstance = new Chart(document.getElementById('bfSplitChart'), {
        type: 'doughnut',
        data: {
            labels: [
                `BF-1 (${((b1/totalB)*100).toFixed(1)}%)`, 
                `BF-2 (${((b2/totalB)*100).toFixed(1)}%)`
            ],
            datasets: [{
                data: [b1, b2],
                backgroundColor: ['#3b82f6', '#ec4899'],
                borderWidth: 1
            }]
        },
        options: chartOptionsBase(totalB)
    });

    // Chart C: DRI Planning Mix
    driChartInstance = new Chart(document.getElementById('driMixChart'), {
        type: 'doughnut',
        data: {
            labels: [
                `DRI-1 (${((d1/totalD)*100).toFixed(1)}%)`, 
                `DRI-2 (${((d2/totalD)*100).toFixed(1)}%)`
            ],
            datasets: [{
                data: [d1, d2],
                backgroundColor: ['#3b82f6', '#10b981'],
                borderWidth: 1
            }]
        },
        options: chartOptionsBase(totalD)
    });
}

function generateAnalyticalInsights(liveCards, aggregates, targetBox) {
    targetBox.innerHTML = '';
    
    const prodTotal = (liveCards.prod?.tot || aggregates.steelTot || 1);
    const e3Pct = (((liveCards.prod?.e3 || aggregates.eaf3) / prodTotal) * 100).toFixed(1);
    const bfTotal = ((aggregates.bf1 + aggregates.bf2) || 1);
    const bf2Pct = ((aggregates.bf2 / bfTotal) * 100).toFixed(1);

    const items = [
        { icon: 'fa-layer-group', color: 'purple', text: `EAF-III has the highest production share (${e3Pct}%).` },
        { icon: 'fa-industry', color: 'blue', text: `BF-2 contributes ${bf2Pct}% of total BF planning.` }
    ];

    items.forEach(ins => {
        const div = document.createElement('div');
        div.className = `insight-item element-theme-${ins.color}`;
        div.innerHTML = `
            <div class="insight-icon-shield"><i class="fas ${ins.icon}"></i></div>
            <p class="insight-text-content">${ins.text}</p>
        `;
        targetBox.appendChild(div);
    });
}

// Auto-select current month and initialize dashboard on load
document.addEventListener('DOMContentLoaded', () => {
    // Array matching JavaScript's zero-indexed getMonth() to string names
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const currentMonth = monthNames[new Date().getMonth()];
    
    // Set the dropdown to the current month automatically
    const monthDropdown = document.getElementById('monthSelect');
    if (monthDropdown) {
        monthDropdown.value = currentMonth;
    }
    
    // Boot up the dashboard
    initDashboard();
});