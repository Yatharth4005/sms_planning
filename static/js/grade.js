// Modal Functions
function toggleModal(isVisible) {
    const modal = document.getElementById('addModal');
    modal.style.display = isVisible ? 'block' : 'none';
}

// Close on outside click
window.onclick = function(event) {
    const modal = document.getElementById('addModal');
    if (event.target == modal) toggleModal(false);
}

// Dynamic Row Rendering (Mock for testing)
document.getElementById('sectionForm').onsubmit = function(e) {
    e.preventDefault();
    const formData = new FormData(this);
    const tbody = document.getElementById('table-body');
    const tr = document.createElement('tr');
    
    // Convert form data to row
    for (let [key, value] of formData.entries()) {
        const td = document.createElement('td');
        td.textContent = value || '-';
        tr.appendChild(td);
    }
    
    // Add missing cells if any
    while(tr.children.length < 17) { tr.innerHTML += '<td>-</td>'; }
    
    // Action Column
    tr.innerHTML += `
        <td>
            <i class="fa-solid fa-pen-to-square action-icon"></i>
            <i class="fa-solid fa-trash action-icon"></i>
        </td>
    `;
    
    tbody.prepend(tr);
    toggleModal(false);
    this.reset();
};

// Search Filter
document.getElementById('table-search').addEventListener('input', function() {
    const val = this.value.toLowerCase();
    const rows = document.querySelectorAll('#table-body tr');
    rows.forEach(r => {
        r.style.display = r.innerText.toLowerCase().includes(val) ? '' : 'none';
    });
});