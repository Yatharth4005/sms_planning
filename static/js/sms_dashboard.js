document.addEventListener("DOMContentLoaded", function () {
    // Target DOM Nodes Extraction References
    const monthSelect = document.getElementById("dashboardMonth");
    const yearSelect = document.getElementById("dashboardYear");
    const refreshBtn = document.getElementById("refreshBtn");
    const casterGridBody = document.getElementById("casterGridBody");
    const aiInsightsLogs = document.getElementById("aiInsightsLogs");

    let chartInstances = { production: null, consumption: null, conditions: null, sections: null };

    // Primary Gateway API Core Execution Block
    async function loadDashboardPayload() {
        const m = monthSelect.value;
        const y = yearSelect.value;

        casterGridBody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-gray-500 italic"><i class="fas fa-circle-notch fa-spin mr-2 text-cyan-400"></i> Querying SMS aggregate engines...</td></tr>`;

        try {
            const res = await fetch(`/api/sms_dashboard/aggregated_metrics?month=${m}&year=${y}`);
            if (!res.ok) throw new Error("Data stream validation tracking verification failed.");
            
            const data = await res.json();
            if (data.status === "success") {
                updateCoreKPICards(data);
                renderProductionTrends(data.daily_trends);
                renderConsumptionMetrics(data.totals);
                renderFurnaceConditionsDistribution(data.conditions_distribution);
                renderSectionLeaderboard(data.sections);
                populateCasterDataMatrix(data.casters);
                spitAIInsightsLogs(data.insights);
            }
        } catch (err) {
            console.error("Dashboard engine loop crash anomaly:", err);
            casterGridBody.innerHTML = `<tr><td colspan="6" class="text-center py-8 text-rose-400 font-semibold"><i class="fas fa-exclamation-circle mr-2"></i> Error establishing socket binding with API systems.</td></tr>`;
        }
    }

    function updateCoreKPICards(data) {
        document.getElementById("kpi-steel-prod").innerHTML = `${data.totals.production.total.toLocaleString()} <span class="unit">MT</span>`;
        document.getElementById("kpi-total-heats").innerText = data.totals.heats.total;
        document.getElementById("kpi-heats-split").innerText = `NOF: ${data.totals.heats.nof} | E2: ${data.totals.heats.eaf2} | E3: ${data.totals.heats.eaf3}`;
        document.getElementById("kpi-achievement").innerText = `${data.kpis.overall_achievement_pct}%`;
        document.getElementById("kpi-shutdown-hrs").innerHTML = `${data.kpis.total_shutdown_hrs} <span class="unit">Hrs</span>`;
        document.getElementById("kpi-loss-estimate").innerText = `Est Loss: ~${data.kpis.production_loss_estimate.toLocaleString()} MT`;
        document.getElementById("forecast-month-end").innerText = `${data.kpis.forecast_month_end.toLocaleString()} MT`;
        document.getElementById("forecast-required-rate").innerText = `${data.kpis.run_rate_required.toLocaleString()} MT/Day`;
    }

    function renderProductionTrends(trends) {
        const options = {
            chart: { type: 'line', height: '100%', toolbar: { show: false }, background: 'transparent' },
            colors: ['#06b6d4', '#3b82f6', '#6366f1', '#10b981'],
            stroke: { curve: 'smooth', width: 3 },
            theme: { mode: 'dark' },
            series: [
                { name: 'NOF Yield', data: trends.map(t => t.nof_prod) },
                { name: 'EAF 2 Yield', data: trends.map(t => t.eaf2_prod) },
                { name: 'EAF 3 Yield', data: trends.map(t => t.eaf3_prod) },
                { name: 'Total Metric Yield', data: trends.map(t => t.total_prod) }
            ],
            xaxis: { categories: trends.map(t => t.date.substring(5)), labels: { style: { colors: '#6b7280' } } },
            grid: { borderColor: '#1f293d' },
            legend: { position: 'top', horizontalAlign: 'right' }
        };

        if (chartInstances.production) chartInstances.production.destroy();
        chartInstances.production = new ApexCharts(document.querySelector("#productionTrendChart"), options);
        chartInstances.production.render();
    }

    function renderConsumptionMetrics(totals) {
        const options = {
            chart: { type: 'bar', height: '100%', toolbar: { show: false }, background: 'transparent' },
            colors: ['#f59e0b', '#0ea5e9', '#ec4899'],
            theme: { mode: 'dark' },
            series: [{
                name: 'Net Consumption Load',
                data: [totals.hm_requirement.total, totals.dri_requirement.total, totals.total_charge.total]
            }],
            plotOptions: { bar: { columnWidth: '40%', borderRadius: 4 } },
            xaxis: { categories: ['Hot Metal (HM)', 'DRI Volume', 'Total Charge'], labels: { style: { colors: '#6b7280' } } },
            grid: { borderColor: '#1f293d' }
        };

        if (chartInstances.consumption) chartInstances.consumption.destroy();
        chartInstances.consumption = new ApexCharts(document.querySelector("#materialConsumptionChart"), options);
        chartInstances.consumption.render();
    }

    function renderFurnaceConditionsDistribution(dist) {
        const values = [dist.Normal, dist["EBT Change"], dist["Shell Change"]];
        if (values.reduce((a, b) => a + b, 0) === 0) {
            document.querySelector("#conditionPieChart").innerHTML = `<span class="text-xs text-gray-500 italic">No maintenance flags tracked.</span>`;
            return;
        }

        const options = {
            chart: { type: 'donut', height: '100%', background: 'transparent' },
            colors: ['#10b981', '#f97316', '#ef4444'],
            labels: ['Normal State Run', 'EBT Structural Shift', 'Shell Change Core Action'],
            series: values,
            theme: { mode: 'dark' },
            legend: { position: 'bottom' },
            stroke: { show: false }
        };

        if (chartInstances.conditions) chartInstances.conditions.destroy();
        chartInstances.conditions = new ApexCharts(document.querySelector("#conditionPieChart"), options);
        chartInstances.conditions.render();
    }

    function renderSectionLeaderboard(sections) {
        const top = sections.slice(0, 5);
        const options = {
            chart: { type: 'bar', height: '100%', toolbar: { show: false }, background: 'transparent' },
            colors: ['#6366f1'],
            theme: { mode: 'dark' },
            plotOptions: { bar: { horizontal: true, barHeight: '50%', borderRadius: 4 } },
            series: [{ name: 'Realized Output Tonnage', data: top.map(s => s.actual) }],
            xaxis: { categories: top.map(s => s.section), labels: { style: { colors: '#6b7280' } } },
            grid: { borderColor: '#1f293d' }
        };

        if (chartInstances.sections) chartInstances.sections.destroy();
        chartInstances.sections = new ApexCharts(document.querySelector("#sectionPerformanceChart"), options);
        chartInstances.sections.render();
    }

    function populateCasterDataMatrix(casters) {
        casterGridBody.innerHTML = "";
        if (!casters || casters.length === 0) {
            casterGridBody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-gray-500 italic">No active caster data arrays reported for selected period coordinates.</td></tr>`;
            return;
        }

        casters.forEach(c => {
            const tr = document.createElement("tr");
            let pctColor = "text-emerald-400";
            if(c.achievement_pct < 90) pctColor = "text-amber-400";
            if(c.achievement_pct < 70) pctColor = "text-rose-400 font-bold";

            tr.innerHTML = `
                <td class="font-semibold text-white px-5">${c.unit}</td>
                <td><span class="px-2 py-0.5 rounded bg-slate-800 text-gray-300 border border-slate-700 text-[10px] capitalize">${c.type}</span></td>
                <td class="text-right font-mono">${c.plan.toLocaleString()} T</td>
                <td class="text-right font-mono text-cyan-400">${c.actual.toLocaleString()} T</td>
                <td class="text-center font-mono ${c.shutdown_hrs > 0 ? 'text-amber-400 font-bold' : 'text-gray-500'}">${c.shutdown_hrs} Hrs</td>
                <td class="text-right font-mono ${pctColor}">${c.achievement_pct}%</td>
            `;
            casterGridBody.appendChild(tr);
        });
    }

    function spitAIInsightsLogs(insights) {
        aiInsightsLogs.innerHTML = "";
        if (!insights || insights.length === 0) {
            aiInsightsLogs.innerHTML = `<li class="text-gray-500 italic"><i class="fas fa-check-circle text-emerald-500 mr-2"></i> Standard baseline production profiles verified. No variance detected.</li>`;
            return;
        }
        insights.forEach(ins => {
            const li = document.createElement("li");
            li.className = "flex items-start gap-2 text-slate-300";
            li.innerHTML = `<span class="text-cyan-400 select-none">⚡</span> <span>${ins}</span>`;
            aiInsightsLogs.appendChild(li);
        });
    }

    refreshBtn.addEventListener("click", loadDashboardPayload);
    monthSelect.addEventListener("change", loadDashboardPayload);
    yearSelect.addEventListener("change", loadDashboardPayload);

    // Initial load sequence trigger
    loadDashboardPayload();
});