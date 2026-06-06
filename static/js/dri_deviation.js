document.addEventListener('DOMContentLoaded', () => {
    // Set default date to today
    const dateInput = document.getElementById('ref-date');
    dateInput.value = new Date().toISOString().split('T')[0];
    
    document.getElementById('deviationTable').addEventListener('input', calculateTotal);
    
    setMode('view'); // PAGE LOAD HOTE HI VIEW MODE (LOCK) LAGA DEGA
    fetchData(); // Fetch initial data
});

function setMode(mode) {
    const isEdit = (mode === 'edit');
    document.getElementById('btn-view').classList.toggle('active', !isEdit);
    document.getElementById('btn-edit').classList.toggle('active', isEdit);
    
    // Lock or unlock all inputs based on the mode
    const inputs = document.querySelectorAll('.dev-input');
    inputs.forEach(el => el.disabled = !isEdit);
}

async function fetchData() {
    const dateVal = document.getElementById('ref-date').value; 
    const dateObj = new Date(dateVal);
    document.getElementById('display-date').innerText = dateObj.toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: '2-digit'});
    
    try {
        // 1. FETCH ALL DATABASES CONCURRENTLY
        const [devRes, abpRes, ospRes] = await Promise.all([
            fetch(`/get_dri_deviation?date=${dateVal}`),
            fetch(`/get_dri_prod_daily?target_type=ABP`),
            fetch(`/get_dri_prod_daily?target_type=OSP`)
        ]);

        const devData = await devRes.json();
        const abpData = await abpRes.json();
        const ospData = await ospRes.json();

        // 2. FETCH KILN OPERATIONS DATA
        let finYear = dateObj.getFullYear();
        if (dateObj.getMonth() < 3) finYear -= 1; 
        
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        const monthName = monthNames[dateObj.getMonth()];

        const kilnRes = await fetch(`/api/kiln/load?fin_year=${finYear}&month=${monthName}`);
        let kilnData = { kilns: [] };
        if (kilnRes.ok) {
            kilnData = await kilnRes.json();
        }

        const abpToday = abpData.find(r => r.date === dateVal) || {};
        const ospToday = ospData.find(r => r.date === dateVal) || {};

        // 3. POPULATE THE TABLE
        for(let i = 1; i <= 10; i++) {
            const row = document.querySelector(`.k-row[data-kiln="${i}"]`);
            if (!row) continue;

            const savedDev = devData.find(d => d.kiln_no === i) || {};

            const t_abp = abpToday[`k${i}`] !== undefined ? abpToday[`k${i}`] : (savedDev.target_abp || '');
            const t_osp = ospToday[`k${i}`] !== undefined ? ospToday[`k${i}`] : (savedDev.target_osp || '');

            let c_day = savedDev.camp_day || ''; 
            let auto_reason = savedDev.reason || ''; 

            const kInfo = kilnData.kilns.find(k => parseInt(k.kiln) === i);
            
            if (kInfo) {
                // Campaign Day Calculation
                if (kInfo.start_date) {
                    const [sY, sM, sD] = kInfo.start_date.split('-');
                    const sDate = new Date(sY, parseInt(sM) - 1, sD);
                    sDate.setHours(0,0,0,0);
                    
                    const tDate = new Date(dateVal);
                    tDate.setHours(0,0,0,0);

                    const diffDays = Math.floor((tDate - sDate) / (1000 * 60 * 60 * 24)) - 1;
                    if (diffDays >= 0) {
                        c_day = diffDays;
                    }
                }

                if (kInfo.status === 'SHUTDOWN' || kInfo.status === 'MAINTENANCE') {
                    const statusText = kInfo.status.charAt(0).toUpperCase() + kInfo.status.slice(1).toLowerCase();
                    if (!auto_reason) {
                        auto_reason = statusText;
                    }
                }
            }

            // --- INJECT VALUES INTO HTML ---
            row.querySelector('.c-camp').value = c_day;
            row.querySelector('.c-tabp').value = t_abp;
            row.querySelector('.c-tosp').value = t_osp;

            row.querySelector('.c-feed').value = savedDev.feed_rate || '';
            row.querySelector('.c-act').value = savedDev.actual_prdn || '';
            row.querySelector('.c-floss').value = savedDev.f_loss_min || '';
            row.querySelector('.c-fe').value = savedDev.avg_fe_m || '';
            row.querySelector('.c-reason').value = auto_reason;
        }
        
        calculateTotal();
        
        // DATA AANE KE BAAD BHI CURRENT MODE KO MAINTAIN KAREGA
        const currentMode = document.getElementById('btn-edit').classList.contains('active') ? 'edit' : 'view';
        setMode(currentMode);
        
    } catch (e) {
        console.error("Error fetching integrated data:", e);
        alert("Warning: Could not sync data from Master pages.");
    }
}

async function saveData() {
    const dateVal = document.getElementById('ref-date').value;
    let dataToSave = [];

    document.querySelectorAll('.k-row').forEach(row => {
        dataToSave.push({
            kiln_no: parseInt(row.getAttribute('data-kiln')),
            camp_day: parseInt(row.querySelector('.c-camp').value) || 0,
            feed_rate: parseFloat(row.querySelector('.c-feed').value) || 0,
            target_abp: parseFloat(row.querySelector('.c-tabp').value) || 0,
            target_osp: parseFloat(row.querySelector('.c-tosp').value) || 0,
            actual_prdn: parseFloat(row.querySelector('.c-act').value) || 0,
            f_loss_min: parseInt(row.querySelector('.c-floss').value) || 0,
            avg_fe_m: parseFloat(row.querySelector('.c-fe').value) || 0,
            reason: row.querySelector('.c-reason').value || ""
        });
    });

    try {
        const res = await fetch('/save_dri_deviation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: dateVal, rows: dataToSave })
        });
        const result = await res.json();
        alert(result.message);
    } catch (e) {
        alert("Error saving data.");
    }
}

function calculateTotal() {
    let totals = {
        d1: { feed:0, tabp:0, tosp:0, act:0, diff:0, floss:0, feSum:0, feCount:0 },
        d2: { feed:0, tabp:0, tosp:0, act:0, diff:0, floss:0, feSum:0, feCount:0 },
        dc: { feed:0, tabp:0, tosp:0, act:0, diff:0, floss:0, feSum:0, feCount:0 }
    };

    document.querySelectorAll('.k-row').forEach(row => {
        const kilnNo = parseInt(row.getAttribute('data-kiln'));
        const isD1 = kilnNo <= 6;
        const prefix = isD1 ? 'd1' : 'd2';

        const feed = parseFloat(row.querySelector('.c-feed').value) || 0;
        const tabp = parseFloat(row.querySelector('.c-tabp').value) || 0;
        const tosp = parseFloat(row.querySelector('.c-tosp').value) || 0;
        const act = parseFloat(row.querySelector('.c-act').value) || 0;
        const floss = parseInt(row.querySelector('.c-floss').value) || 0;
        const fe = parseFloat(row.querySelector('.c-fe').value) || 0;

        const diff = act - tabp;
        const diffCell = row.querySelector('.c-diff');
        diffCell.innerText = diff;
        
        if(diff < 0) diffCell.classList.add('text-danger');
        else diffCell.classList.remove('text-danger');

        [prefix, 'dc'].forEach(p => {
            totals[p].feed += feed;
            totals[p].tabp += tabp;
            totals[p].tosp += tosp;
            totals[p].act += act;
            totals[p].diff += diff;
            totals[p].floss += floss;
            
            if(fe > 0) {
                totals[p].feSum += fe;
                totals[p].feCount += 1;
            }
        });
    });

    ['dric', 'dri1', 'dri2'].forEach(name => {
        const mapKey = name === 'dric' ? 'dc' : (name === 'dri1' ? 'd1' : 'd2');
        const r = document.querySelector(`.${name}-row`);
        const t = totals[mapKey];

        r.querySelector('.s-feed').innerText = t.feed.toFixed(1);
        r.querySelector('.s-tabp').innerText = t.tabp;
        r.querySelector('.s-tosp').innerText = t.tosp;
        r.querySelector('.s-act').innerText = t.act;
        
        const dCell = r.querySelector('.s-diff');
        dCell.innerText = t.diff;
        if(t.diff < 0) dCell.classList.add('text-danger');
        else dCell.classList.remove('text-danger');

        r.querySelector('.s-floss').innerText = t.floss;
        
        const avgFe = t.feCount > 0 ? (t.feSum / t.feCount) : 0;
        r.querySelector('.s-fe').innerText = avgFe > 0 ? avgFe.toFixed(1) : '';
    });
}