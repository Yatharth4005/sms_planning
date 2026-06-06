document.addEventListener('DOMContentLoaded', () => {
    // 1. Set current date
    const dateEl = document.getElementById('current-date-display');
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateEl.innerText = new Date().toLocaleDateString('en-US', options);

    // 2. Initialize with dummy data
    refreshDashboardData();

    // 3. Handle refresh button
    document.querySelector('.btn-refresh-dash').addEventListener('click', () => {
        refreshDashboardData();
    });
});

function refreshDashboardData() {
    // These values would normally come from your APIs
    const productionData = {
        bf: { plan: 7200, act: 6850 },
        dri: { plan: 4500, act: 4120 },
        sms: { plan: 6500, act: 6200 },
        caster: { plan: 6200, act: 5900 }
    };

    updateKPICard('bf', productionData.bf);
    updateKPICard('dri', productionData.dri);
    updateKPICard('sms', productionData.sms);
    updateKPICard('caster', productionData.caster);

    renderSummaryTable();
}

function updateKPICard(id, data) {
    const actEl = document.getElementById(`${id}-act`);
    const planEl = document.getElementById(`${id}-plan`);
    const percEl = document.getElementById(`${id}-perc`);
    const progressEl = document.getElementById(`${id}-progress`);

    const percentage = (data.act / data.plan) * 100;

    // Formatting numbers
    actEl.innerText = data.act.toLocaleString();
    planEl.innerText = data.plan.toLocaleString();
    percEl.innerText = percentage.toFixed(1) + '%';

    // Animate progress bar
    setTimeout(() => {
        progressEl.style.width = Math.min(percentage, 100) + '%';
    }, 300);
}

function renderSummaryTable() {
    const summaryData = [
        { unit: 'BF-1 (Unit 1)', plan: 2700, act: 2650 },
        { unit: 'BF-2 (Unit 2)', plan: 4500, act: 4200 },
        { unit: 'DRI Unit-01', plan: 2100, act: 2050 },
        { unit: 'DRI Unit-02', plan: 2400, act: 2070 },
        { unit: 'SMS-2 Caster', plan: 3200, act: 3100 },
        { unit: 'SMS-3 Caster', plan: 3000, act: 2800 }
    ];

    const tbody = document.getElementById('summary-table-body');
    tbody.innerHTML = summaryData.map(item => {
        const eff = ((item.act / item.plan) * 100).toFixed(1);
        return `
            <tr>
                <td class="fw-medium">${item.unit}</td>
                <td>${item.plan.toLocaleString()}</td>
                <td>${item.act.toLocaleString()}</td>
                <td>
                    <span class="badge ${eff >= 95 ? 'bg-success' : 'bg-warning'} text-dark">
                        ${eff}%
                    </span>
                </td>
            </tr>
        `;
    }).join('');
}