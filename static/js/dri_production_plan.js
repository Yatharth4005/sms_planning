document.addEventListener('DOMContentLoaded', () => {
    // Add 'input' event listener to the entire table body.
    // This uses "event delegation" for performance and works if rows are dynamically added.
    const tableBody = document.getElementById('tableBody');
    tableBody.addEventListener('input', (e) => {
        if (e.target.classList.contains('plan-input')) {
            updateCalculations();
        }
    });
});

/**
 * Recalculates all totals based on the current state of the table inputs.
 */
function updateCalculations() {
    // 1. Array of all inputs for row loops.
    const rows = document.querySelectorAll('.kiln-row');
    
    // 2. Initialize an object to store monthly totals for the footer.
    const colSums = {
        DRI1: Array(12).fill(0), // K-1 to K-6
        DRI2: Array(12).fill(0), // K-7 to K-10
        GRAND: Array(12).fill(0)
    };

    // --- Row-Wise Loop (K-1 to K-10) ---
    rows.forEach(row => {
        const kilnId = row.dataset.kiln; // The dataset ID like 'K1', 'K2'
        const kilnNum = parseInt(kilnId.replace('K', '')); // Just the number part
        const inputs = row.querySelectorAll('.plan-input');
        
        // Row-specific summary initializers
        let q1Sum = 0, q2Sum = 0, annualSum = 0;

        // --- Monthly Input Loop (Month 0 to 11) ---
        inputs.forEach((input, index) => {
            const val = parseFloat(input.value) || 0; // Use 0 if field is blank

            // Add value to annual summary
            annualSum += val;
            
            // Allocate value to Q1 (Months 0, 1, 2)
            if (index < 3) {
                q1Sum += val;
            }
            // Allocate value to Q2 (Months 3, 4, 5)
            else if (index >= 3 && index < 6) {
                q2Sum += val;
            }

            // --- Column-Wise Loop (Footer Sums) ---
            // If K-1 to K-6, add value to DRI-1 Total
            if (kilnNum <= 6) {
                colSums.DRI1[index] += val;
            } 
            // If K-7 to K-10, add value to DRI-2 Total
            else {
                colSums.DRI2[index] += val;
            }
        });

        // --- Update Row Calculated Cells (Read-Only) ---
        row.querySelector('.q1-total').textContent = q1Sum.toFixed(0);
        row.querySelector('.q2-total').textContent = q2Sum.toFixed(0);
        row.querySelector('.annual-total').textContent = annualSum.toFixed(0);
    });

    // --- Update Footer Total Cells (Columns) ---
    for (let m = 0; m < 12; m++) {
        // Calculate the Grand Total for this month
        colSums.GRAND[m] = colSums.DRI1[m] + colSums.DRI2[m];

        // --- Update DOM Footer Total Cells ---
        document.getElementById(`DRI1_m${m}`).textContent = colSums.DRI1[m].toFixed(0);
        document.getElementById(`DRI2_m${m}`).textContent = colSums.DRI2[m].toFixed(0);
        document.getElementById(`GRAND_m${m}`).textContent = colSums.GRAND[m].toFixed(0);
    }
}