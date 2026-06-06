// section_master.js

document.getElementById('excel-upload').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (jsonData.length > 0) renderTable(jsonData);
    };
    reader.readAsArrayBuffer(file);
});

function renderTable(data) {
    const headerRow = data[0];
    const bodyData = data.slice(1);
    const thead = document.getElementById('thead-row');
    const tbody = document.getElementById('tbody-content');

    // 1. Create headers dynamically
    thead.innerHTML = ''; // Clear
    headerRow.forEach(colName => {
        const th = document.createElement('th');
        th.textContent = colName;
        thead.appendChild(th);
    });

    // 2. Add "Action" header
    const actionTh = document.createElement('th');
    actionTh.textContent = "Action";
    actionTh.style.minWidth = "100px";
    thead.appendChild(actionTh);

    // 3. Create body rows dynamically
    tbody.innerHTML = ''; // Clear empty message
    bodyData.forEach((row, index) => {
        if (!row.length) return; // Skip empty rows
        
        const tr = document.createElement('tr');
        headerRow.forEach((_, colIndex) => {
            const td = document.createElement('td');
            td.textContent = row[colIndex] || '-'; // Handle empty cells
            tr.appendChild(td);
        });

        // 4. Add "Action" cell
        const actionTd = document.createElement('td');
        actionTd.innerHTML = `
            <i class="fa-solid fa-pen-to-square btn-edit" title="Edit row ${index + 1}"></i>
            <i class="fa-solid fa-trash btn-delete" title="Delete row ${index + 1}"></i>
        `;
        tr.appendChild(actionTd);
        tbody.appendChild(tr);
    });
}

// 5. Add search functionality
document.getElementById('table-search').addEventListener('input', function(e) {
    const term = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#dynamic-table tbody tr');

    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(term) ? '' : 'none';
    });
});