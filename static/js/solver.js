let lastOptimalResult = null;
let baseCaseResult = null; // Added state for Scenario Comparison

// UNIFIED MASTER DATA — updated from Excel Planning_Final_1.xlsm INPUTS sheet
const RM_MASTER_DATA = {
    // SMS-II (NOF+EAF) = 1, SMS-III = 1  → feasible in all three
    'Billet FE550DLMH 130x130':              { cat: 'BILLET', nof: true,  eaf: true,  sms3: true },
    'Billet SAE4140 165x165':                { cat: 'BILLET', nof: true,  eaf: true,  sms3: true },
    'Billet C18 250x250':                    { cat: 'BILLET', nof: true,  eaf: true,  sms3: true },
    'Bloom 55C11 285x390':                   { cat: 'BLOOM',  nof: true,  eaf: true,  sms3: true },
    'Round JSAW2 255DIA 255 mm':             { cat: 'ROUND',  nof: true,  eaf: true,  sms3: true },
    'Beam Blank C18HMN 480x420x120':         { cat: 'COMBI',  nof: true,  eaf: true,  sms3: true },

    // SMS-II = 1, SMS-III = 0  → NOF and EAF only
    'Beam Blank S275HS 355x280x90':          { cat: 'COMBI',  nof: true,  eaf: true,  sms3: false },
    'Beam Blank ASTMA572GR50 480x420x120':   { cat: 'COMBI',  nof: true,  eaf: true,  sms3: false },
    'Bloom GR880NP 285x390':                 { cat: 'BLOOM',  nof: true,  eaf: true,  sms3: false },
    'Billet S275HS 250x250':                 { cat: 'BILLET', nof: true,  eaf: true,  sms3: false },
    'Round JSAW22 162DIA 162 mm':            { cat: 'ROUND',  nof: true,  eaf: true,  sms3: false },
    'Slab JSPMA03-L 180x1300-2600 180x1300': { cat: 'SLAB',   nof: true,  eaf: true,  sms3: false },
    'Slab JSPB05L-H 215x1300-2600 215x1300': { cat: 'SLAB',   nof: true,  eaf: true,  sms3: false },

    // SMS-II = 0, SMS-III = 1  → SMS3 only
    'Billet 20MNCR5 130x130':               { cat: 'BILLET', nof: false, eaf: false, sms3: true },
    'Billet HC42Ax 165x165':                 { cat: 'BILLET', nof: false, eaf: false, sms3: true },
    'Billet Jspmmncu 250x250':               { cat: 'BILLET', nof: false, eaf: false, sms3: true },
    'Round Us-ac 280DIA 280 mm':             { cat: 'ROUND',  nof: false, eaf: false, sms3: true },

    // Legacy / fallback
    'Unknown':                               { cat: 'MIXED',  nof: true,  eaf: true,  sms3: true }
};

document.addEventListener("DOMContentLoaded", function() {
    const tableBody = document.getElementById('rm-table-body');
    const template = document.getElementById('rm-row-template');    

    // --- SCENARIO HANDLING BUTTONS ---
    const btnSetBase = document.getElementById('btn-set-base');
    if(btnSetBase) {
        btnSetBase.addEventListener('click', function() {
            if (!lastOptimalResult) {
                alert("Please run the optimizer first to generate a Base Case.");
                return;
            }
            baseCaseResult = lastOptimalResult;
            this.innerHTML = '<i class="fa-solid fa-check me-2"></i> BASE CASE LOCKED';
            this.classList.replace('text-blue', 'text-success');
            this.classList.replace('border-blue', 'border-success');
            setTimeout(() => {
                this.innerHTML = '<i class="fa-solid fa-anchor me-2"></i> SET AS BASE CASE';
                this.classList.replace('text-success', 'text-blue');
                this.classList.replace('border-success', 'border-blue');
            }, 3000);
        });
    }

    const btnReset = document.getElementById('btn-reset-scenario');
    if(btnReset) {
        btnReset.addEventListener('click', function() {
            if(confirm("Are you sure you want to reset all inputs to defaults? This clears the active scenario.")) {
                localStorage.removeItem('jsl_optimizer_config');
                location.reload();
            }
        });
    }

    // --- HELPER FUNCTIONS ---
    function getCategory(type) {
        if (!type) return 'BILLET';
        const t = type.toLowerCase();
        if (t.includes('billet')) return 'BILLET';
        if (t.includes('round') || t.includes('rd')) return 'ROUND';
        if (t.includes('s2-sl') || t.includes('slab')) return 'SLAB';
        if (t.includes('s2-cm') || t.includes('combi')) return 'COMBI';
        return 'MIXED';
    }

    function updateDemandTotals() {
        let totalMin = 0;
        let totalMax = 0;
       
        document.querySelectorAll('.rm-row').forEach(row => {
            const minVal = parseFloat(row.querySelector('.min_dem').value) || 0;
            const maxVal = parseFloat(row.querySelector('.max_dem').value) || 0;
            totalMin += minVal;
            totalMax += maxVal;
        });

        const f = (n) => new Intl.NumberFormat('en-IN').format(Math.round(n));
       
        const minEl = document.getElementById('total-min-mt');
        const maxEl = document.getElementById('total-max-mt');
        if (minEl) minEl.textContent = f(totalMin);
        if (maxEl) maxEl.textContent = f(totalMax);
    }  

    function addRow(data) {
        const rowCount = tableBody.querySelectorAll('.rm-row').length + 1;
        const clone = template.content.cloneNode(true);
        const row = clone.querySelector('.rm-row');
        const select = row.querySelector('.rm_type');
        const pill = row.querySelector('.category-pill');

        row.querySelector('.rm-id-text').textContent = "RM" + String(rowCount).padStart(2, '0');
       
        select.addEventListener('change', () => {
            const rules = RM_MASTER_DATA[select.value];
            if (rules) {
                pill.textContent = rules.cat;
                row.querySelector('.feas_nof').checked = rules.nof;
                row.querySelector('.feas_eaf').checked = rules.eaf;
                row.querySelector('.feas_sms3').checked = rules.sms3;
            } else {
                pill.textContent = getCategory(select.value);
            }
        });

        if (data) {
            select.value = data.type;
            pill.textContent = getCategory(data.type);
            row.querySelector('.min_dem').value = data.min;
            row.querySelector('.max_dem').value = data.max;
            // Updated CM to SP
            const spInput = row.querySelector('.sp_mt') || row.querySelector('.cm_mt');
            if(spInput) spInput.value = data.sp || data.cm;
           
            row.querySelector('.feas_nof').checked = data.n === 1;
            row.querySelector('.feas_eaf').checked = data.e === 1;
            row.querySelector('.feas_sms3').checked = data.s3 === 1;
        } else {
            const rules = RM_MASTER_DATA[select.value];
            if (rules) {
                pill.textContent = rules.cat;
                row.querySelector('.feas_nof').checked = rules.nof;
                row.querySelector('.feas_eaf').checked = rules.eaf;
                row.querySelector('.feas_sms3').checked = rules.sms3;
            } else {
                pill.textContent = getCategory(select.value);
            }
        }

        row.querySelector('.min_dem').addEventListener('input', updateDemandTotals);
        row.querySelector('.max_dem').addEventListener('input', updateDemandTotals);

        row.querySelector('.btn-remove-row').addEventListener('click', () => {
            row.remove();
            recalculateIds();
            updateDemandTotals();
        });
         
        tableBody.appendChild(clone);
        updateDemandTotals();
    }

    function recalculateIds() {
        tableBody.querySelectorAll('.rm-row').forEach((r, i) => r.querySelector('.rm-id-text').textContent = "RM" + String(i + 1).padStart(2, '0'));
    }

    // --- LOAD CONFIGURATION ON STARTUP ---
    const savedConfigStr = localStorage.getItem('jsl_optimizer_config');
   
    if (savedConfigStr) {
        const config = JSON.parse(savedConfigStr);
        for (const [id, value] of Object.entries(config.staticInputs)) {
            const input = document.getElementById(id);
            if (input) input.value = value;
        }
        if (config.rmData && config.rmData.length > 0) {
            config.rmData.forEach(d => addRow(d));
        } else {
            loadDefaults();
        }
    } else {
        loadDefaults();
    }

    function loadDefaults() {
        const defaults = [
            {type:'Billet FE550DLMH 130x130',              n:1, e:1, s3:1, min:35000,  max:43750,   sp:40000},
            {type:'Billet SAE4140 165x165',                n:1, e:1, s3:1, min:4000,   max:5000,    sp:40000}, // Updated from 1000
            {type:'Billet C18 250x250',                    n:1, e:1, s3:1, min:1402,   max:1752.5,  sp:40000}, // Updated from 1000
            {type:'Bloom 55C11 285x390',                   n:1, e:1, s3:1, min:7035,   max:8793.75, sp:40000}, // Updated from 10000
            {type:'Round JSAW2 255DIA 255 mm',             n:1, e:1, s3:1, min:9000,   max:11250,   sp:40000}, // Updated from 1000
            {type:'Beam Blank C18HMN 480x420x120',         n:1, e:1, s3:1, min:5500,   max:6875,    sp:40000}, // Updated from 1000
            {type:'Beam Blank S275HS 355x280x90',          n:1, e:1, s3:0, min:13818,  max:17272.5, sp:40000}, // Updated from 10000
            {type:'Beam Blank S275HS 355x280x90',          n:1, e:1, s3:0, min:15000,  max:18750,   sp:40000}, // Updated from 1000
            {type:'Beam Blank ASTMA572GR50 480x420x120',   n:1, e:1, s3:0, min:3500,   max:4375,    sp:40000}, // Updated from 1000
            {type:'Bloom GR880NP 285x390',                 n:1, e:1, s3:0, min:1000,   max:1250,    sp:40000}, // Updated from 1000
            {type:'Billet S275HS 250x250',                 n:1, e:1, s3:0, min:6572,   max:8215,    sp:40000}, // Updated from 1000
            {type:'Round JSAW22 162DIA 162 mm',            n:1, e:1, s3:0, min:3434,   max:4292.5,  sp:40000}, // Updated from 1000
            {type:'Round JSAW22 162DIA 162 mm',            n:1, e:1, s3:0, min:1297,   max:1621.25, sp:40000}, // Updated from 1000
            {type:'Slab JSPMA03-L 180x1300-2600 180x1300', n:1, e:1, s3:0, min:250,    max:312.5,   sp:39999}, // Updated from 1000
            {type:'Slab JSPMA03-L 180x1300-2600 180x1300', n:1, e:1, s3:0, min:313,    max:391.25,  sp:40000}, // Updated from 1000
            {type:'Slab JSPB05L-H 215x1300-2600 215x1300', n:1, e:1, s3:0, min:25000,  max:31250,   sp:40000}, // Updated from 1000
            {type:'Slab JSPB05L-H 215x1300-2600 215x1300', n:1, e:1, s3:0, min:6280,   max:7850,    sp:40000}, // Updated from 1000
            {type:'Billet 20MNCR5 130x130',                n:0, e:0, s3:1, min:7000,   max:8750,    sp:39999}, // Updated from 1000
            {type:'Billet HC42Ax 165x165',                 n:0, e:0, s3:1, min:19070,  max:23837.5, sp:40000}, // Updated from 1000
            {type:'Billet Jspmmncu 250x250',               n:0, e:0, s3:1, min:4500,   max:5625,    sp:40000}, // Updated from 1000
            {type:'Round Us-ac 280DIA 280 mm',             n:0, e:0, s3:1, min:2907,   max:3633.75, sp:40000}, // Updated from 1000
        ];
        defaults.forEach(d => addRow(d));
    }

    // --- SAVE CONFIGURATION EVENT ---
    document.getElementById('btn-save-config').addEventListener('click', function() {
        const btn = this;
        const originalHtml = btn.innerHTML;
       
        const staticInputs = {};
        document.querySelectorAll('#tab-furnace input, #tab-logistics input').forEach(input => {
            if(input.id) staticInputs[input.id] = input.value;
        });

        const rmData = [];
        document.querySelectorAll('.rm-row').forEach(row => {
            const spInput = row.querySelector('.sp_mt') || row.querySelector('.cm_mt');
            rmData.push({
                type: row.querySelector('.rm_type').value,
                n: row.querySelector('.feas_nof').checked ? 1 : 0,
                e: row.querySelector('.feas_eaf').checked ? 1 : 0,
                s3: row.querySelector('.feas_sms3').checked ? 1 : 0,
                min: row.querySelector('.min_dem').value,
                max: row.querySelector('.max_dem').value,
                sp: spInput ? spInput.value : 0
            });
        });

        const config = { staticInputs, rmData };
        localStorage.setItem('jsl_optimizer_config', JSON.stringify(config));

        btn.innerHTML = '<i class="fa-solid fa-check me-2"></i> SAVED!';
        btn.style.backgroundColor = '#4ade80';
        btn.style.color = '#001f3f';
        btn.style.borderColor = '#4ade80';
       
        setTimeout(() => {
            btn.innerHTML = originalHtml;
            btn.style.backgroundColor = '';
            btn.style.color = '';
            btn.style.borderColor = '';
        }, 2000);
    });

    document.getElementById('add-rm-row-btn').addEventListener('click', () => addRow());
    const initBtn = document.getElementById('btn-initiate-solver');
    if(initBtn) initBtn.addEventListener('click', () => document.getElementById('btn-run-main').click());

    document.getElementById('btn-run-main').addEventListener('click', async function() {
        this.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> OPTIMIZING...';
       
        const rmRates = {
            hm: parseFloat(document.getElementById('rate_bf_1')?.value) || 30931,
            dri: parseFloat(document.getElementById('rate_dri_1')?.value) || 23755,
            scrap: parseFloat(document.getElementById('rate_market_scrap')?.value) || 23160
        };

        // Default heat caps from INPUTS sheet: 33 heats/day × 31 days = 1023 (NOF & EAF), 35 × 31 = 1085 (SMS3)
        // These match the Excel INPUTS tab "Max Heats/Month" column.
        // The Scenario Sheet uses 858 NOF (26 days) and 264 EAF (8 days) — a different planning scenario.
        const scenarioMaxHeats = { NOF: 1023, EAF: 1023, SMS3: 1085 };
        const smsParams = {};
        ['nof','eaf','sms3'].forEach(m => {
            const key = m.toUpperCase();
            smsParams[key] = {
                heat_size:   parseFloat(document.getElementById(`${m}_heat_size`)?.value || 0),
                yield:       (parseFloat(document.getElementById(`${m}_yield`)?.value || 0)) / 100,
                hm:          parseFloat(document.getElementById(`${m}_hm`)?.value || 0),
                dri:         parseFloat(document.getElementById(`${m}_dri`)?.value || 0),
                scrap:       parseFloat(document.getElementById(`${m}_scrap`)?.value || 0),
                power:       parseFloat(document.getElementById(`${m}_power`)?.value || 0),
                oxygen:      parseFloat(document.getElementById(`${m}_oxygen`)?.value || 0),
                carboniser:  parseFloat(document.getElementById(`${m}_carboniser`)?.value || 0),
                flux:        parseFloat(document.getElementById(`${m}_flux`)?.value || 0),
                elec_eaf:    parseFloat(document.getElementById(`${m}_elec_eaf`)?.value || 0),
                elec_lrf:    parseFloat(document.getElementById(`${m}_elec_lrf`)?.value || 0),
                max_heats:   parseFloat(document.getElementById(`${m}_max_heats`)?.value || 0) || scenarioMaxHeats[key],
                min_prod:    parseFloat(document.getElementById(`${m}_min_prod`)?.value)  || 0
            };
        });

        const rmData = Array.from(tableBody.querySelectorAll('.rm-row')).map(r => {
            const spInput = r.querySelector('.sp_mt') || r.querySelector('.cm_mt');
            return {
                id: r.querySelector('.rm-id-text').textContent,
                type: r.querySelector('.rm_type').value,
                cat: r.querySelector('.category-pill').textContent,
                min: parseFloat(r.querySelector('.min_dem').value) || 0,
                max: parseFloat(r.querySelector('.max_dem').value) || 0,
                sp: parseFloat(spInput?.value) || 0, // Sending Selling Price to backend
                feas_nof: r.querySelector('.feas_nof').checked,
                feas_eaf: r.querySelector('.feas_eaf').checked,
                feas_sms3: r.querySelector('.feas_sms3').checked
            }
        });

        try {
            const res = await fetch('/api/run_solver', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body: JSON.stringify({ rm_data: rmData, sms_params: smsParams, rm_rates: rmRates })
            });
            const data = await res.json();
            if(data.status === "Optimal") renderResults(data, smsParams);
        } catch(e) { alert("Solver Engine Offline"); }
        this.innerHTML = '<i class="fa-solid fa-bolt me-2"></i> RUN OPTIMIZER';
    });

    function renderResults(data, params) {
        lastOptimalResult = data;
        document.getElementById('output-placeholder').style.display = 'none';
        document.getElementById('output-results').style.display = 'block';
        bootstrap.Tab.getOrCreateInstance(document.querySelector('[data-bs-target="#tab-output"]')).show();

        const f = (n) => new Intl.NumberFormat('en-IN').format(Math.round(n));

        // 1. Sidebar Matrix (Reflecting SP logic)
        document.getElementById('res-net-optimized').innerText = (data.total_profit/10000000).toFixed(2);
        document.getElementById('res-gross-cost').innerText = `₹${(data.grand_total_cost/10000000).toFixed(2)} Cr`;
        document.getElementById('res-cm-benefit').innerText = `₹${(data.total_revenue/10000000).toFixed(2)} Cr`;

        // Calculate Min Demand and update Production details
        const totalMinDemand = data.allocation.reduce((sum, r) => sum + r.min, 0);
        document.getElementById('res-prod-vol').innerText = (data.total_prod/1000).toFixed(2) + "k";

        const minDemEl = document.getElementById('res-min-demand');
        if(minDemEl) minDemEl.innerText = (totalMinDemand/1000).toFixed(2) + "k MT";

        // 2. Scenario Comparison Panel
        const cmpPanel = document.getElementById('scenario-comparison-panel');
        if (cmpPanel && baseCaseResult && baseCaseResult !== data) {
            cmpPanel.style.display = 'block';
           
            const formatCr = (val) => (val / 10000000).toFixed(2);
            const calcDiff = (curr, base, isCost) => {
                const diff = curr - base;
                const pct = base !== 0 ? (diff / base) * 100 : 0;
                let isPositiveTrend = isCost ? diff <= 0 : diff >= 0;
                const colorClass = isPositiveTrend ? 'text-success' : 'text-danger';
                const sign = diff > 0 ? '+' : '';
                return `<span class="badge bg-light border ${colorClass}">${sign}${pct.toFixed(2)}%</span>`;
            };

            document.getElementById('cmp-profit-base').innerText = `₹${formatCr(baseCaseResult.total_profit)}`;
            document.getElementById('cmp-profit-curr').innerText = `₹${formatCr(data.total_profit)}`;
            document.getElementById('cmp-profit-diff').innerHTML = calcDiff(data.total_profit, baseCaseResult.total_profit, false);

            document.getElementById('cmp-prod-base').innerText = `${(baseCaseResult.total_prod/1000).toFixed(2)}`;
            document.getElementById('cmp-prod-curr').innerText = `${(data.total_prod/1000).toFixed(2)}`;
            document.getElementById('cmp-prod-diff').innerHTML = calcDiff(data.total_prod, baseCaseResult.total_prod, false);

            document.getElementById('cmp-cost-base').innerText = `₹${formatCr(baseCaseResult.grand_total_cost)}`;
            document.getElementById('cmp-cost-curr').innerText = `₹${formatCr(data.grand_total_cost)}`;
            document.getElementById('cmp-cost-diff').innerHTML = calcDiff(data.grand_total_cost, baseCaseResult.grand_total_cost, true);
        } else if (cmpPanel) {
            cmpPanel.style.display = 'none';
        }

        // 3. Saturation Gauge
        const updateGauge = (id, val, max) => {
            const pct = Math.min((val/max)*100, 100);
            const bar = document.getElementById(`gauge-${id}-bar`);
            const text = document.getElementById(`gauge-${id}-text`);
            if(bar) bar.style.width = pct + '%';
            if(text) text.innerText = `${Math.round(val)} / ${max}`;
        };
        updateGauge('nof', data.h_nof, params.NOF.max_heats || 1023);
        updateGauge('eaf', data.h_eaf, params.EAF.max_heats || 1023);
        updateGauge('sms3', data.h_sms3, params.SMS3.max_heats || 1085);

        // 4. Main Allocation Table (Selling Price / Revenue)
        const outBody = document.getElementById('res-allocation-body');
        const outFoot = document.getElementById('res-allocation-footer');
        if(outBody) outBody.innerHTML = '';
        let tMin=0, tMax=0, tNofP=0, tEafP=0, tS3P=0, tNofA=0, tEafA=0, tS3A=0, tTotal=0, tRevenue=0, tUnmet=0;

        data.allocation.forEach(r => {
            const yields = {
            nof: params.NOF.yield,
            eaf: params.EAF.yield,
            sms3: params.SMS3.yield
            };
            const nA = r.nof / yields.nof, eA = r.eaf / yields.eaf, sA = r.sms3 / yields.sms3;
            const revenue = r.total * r.sp_val; // SP Revenue

            tMin+=r.min; tMax+=r.max; tNofP+=r.nof; tEafP+=r.eaf; tS3P+=r.sms3;
            tNofA+=nA; tEafA+=eA; tS3A+=sA; tTotal+=r.total; tRevenue+=revenue; tUnmet+=r.unmet;

            if(outBody) {
                outBody.insertAdjacentHTML('beforeend', `<tr>
                    <td class="fw-bold">${r.id}</td><td class="text-start small">${r.type}</td><td><span class="category-pill">${r.cat}</span></td>
                    <td>${f(r.min)}</td><td>${f(r.max)}</td><td class="bg-prod-col">${f(r.nof)}</td><td class="bg-prod-col">${f(r.eaf)}</td><td class="bg-prod-col">${f(r.sms3)}</td>
                    <td class="text-muted">${f(nA)}</td><td class="text-muted">${f(eA)}</td><td class="text-muted">${f(sA)}</td><td class="fw-bold text-navy">${f(r.total)}</td>
                    <td class="text-success fw-bold">₹${f(revenue)}</td><td class="text-danger fw-bold">${f(r.unmet)}</td>
                </tr>`);
            }
        });

        if(outFoot) {
            outFoot.innerHTML = `<tr class="bg-light"><td colspan="3" class="text-end">TOTAL</td><td>${f(tMin)}</td><td>${f(tMax)}</td><td class="bg-prod-col">${f(tNofP)}</td><td class="bg-prod-col">${f(tEafP)}</td><td class="bg-prod-col">${f(tS3P)}</td><td>${f(tNofA)}</td><td>${f(tEafA)}</td><td>${f(tS3A)}</td><td class="text-navy">${f(tTotal)}</td><td class="text-success">₹${f(tRevenue)}</td><td class="text-danger">${f(tUnmet)}</td></tr>`;
        }

        // 5. Source Table
        const srcBody = document.getElementById('res-source-body');
        if(srcBody) {
            srcBody.innerHTML = '';
            const rows = [
                {l:"BF-1", k:"bf1"}, {l:"BF-1 PIG", k:"bf1_pig"}, {l:"BF-2", k:"bf2"}, {l:"BF-2 PIG", k:"bf2_pig"},
                {l:"DRI-1", k:"dri1"}, {l:"DRI-2", k:"dri2"}, {l:"MARKET SCRAP", k:"scrap"},
                {s: true},
                {l:"BF TOTAL (ALLOCATED)", k:"bf_total", b:true},
                {l:"BF TOTAL REQUIREMENT", k:"bf_req", b:true, blue:true},
                {l:"DRI TOTAL (ALLOCATED)", k:"dri_total", b:true},
                {l:"DRI TOTAL REQUIREMENT", k:"dri_req", b:true, blue:true},
                {l:"SCRAP TOTAL (ALLOCATED)", k:"scrap_total", b:true},
                {l:"SCRAP TOTAL REQUIREMENT", k:"scrap_req", b:true, blue:true}
            ];
            rows.forEach(r => {
                if(r.s) { srcBody.insertAdjacentHTML('beforeend', `<tr style="height:10px"></tr>`); return; }
                const d = data.source_breakdown[r.k] || {nof:0, eaf:0, s3:0, total:0};
                srcBody.insertAdjacentHTML('beforeend', `<tr class="${r.b?'fw-bold':''} ${r.blue?'text-primary italic':''}">
                    <td class="text-start ps-3">${r.l}</td><td>${f(d.nof)}</td><td>${f(d.eaf)}</td><td>${f(d.s3)}</td><td>${f(d.total)}</td>
                </tr>`);
            });
        }
    }

    // 5. Excel Export
    const exportBtn = document.getElementById('btn-export-excel');
    if(exportBtn) {
        exportBtn.addEventListener('click', () => {
            if(!lastOptimalResult) return;
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(lastOptimalResult.allocation);
            XLSX.utils.book_append_sheet(wb, ws, "JSL_Plan");
            XLSX.writeFile(wb, "JSL_Optimization_Result.xlsx");
        });
    }
}); // Correctly closes DOMContentLoaded listener   