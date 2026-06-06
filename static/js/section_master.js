let isEditMode = false;
let currentEditId = null;

document.addEventListener('DOMContentLoaded', fetchSections);

// 1. Fetch Data
function fetchSections() {
    fetch('/api/get_sections')
        .then(res => res.json())
        .then(data => {
            const tbody = document.getElementById('table-body');
            // Store data globally to avoid JSON stringify issues in HTML
            window.sectionDataStore = data; 
            
            tbody.innerHTML = data.map((s, index) => `
                <tr>
                    <td>${s.shop}</td><td>${s.caster}</td><td>${s.strand}</td>
                    <td>${s.grade}</td><td>${s.size}</td><td>${s.thickness}</td>
                    <td>${s.speed}</td><td>${s.tph}</td><td>${s.change}</td>
                    <td>${s.startup}</td><td>${s.route}</td><td>${s.planned}</td>
                    <td>${s.unplanned}</td><td>${s.yield}</td><td>${s.seq}</td>
                    <td>${s.min_batch}</td><td>${s.max_batch}</td>
                    <td>
                        <i class="fa-solid fa-pen-to-square action-icon" onclick="prepareEdit(${index})"></i>
                        <i class="fa-solid fa-trash action-icon delete" onclick="deleteEntry(${s.id})"></i>
                    </td>
                </tr>
            `).join('');
        });
}

// Helper to handle Edit safely
function prepareEdit(index) {
    const data = window.sectionDataStore[index];
    openEditModal(data);
}

// 2. Search Logic
document.getElementById('table-search').addEventListener('input', function() {
    const filter = this.value.toLowerCase();
    const rows = document.querySelectorAll('#table-body tr');
    rows.forEach(row => {
        row.style.display = row.innerText.toLowerCase().includes(filter) ? '' : 'none';
    });
});

// 3. Delete with Confirmation
function deleteEntry(id) {
    if (confirm("Are you sure you want to delete this record?")) {
        fetch(`/api/delete_section/${id}`, { method: 'DELETE' })
            .then(res => res.json())
            .then(data => {
                if(data.success) fetchSections();
            })
            .catch(err => console.error("Delete failed:", err));
    }
}

// 4. Edit Modal Logic
function openEditModal(data) {
    isEditMode = true;
    currentEditId = data.id;
    const form = document.getElementById('sectionForm');
    
    // Mapping fields - Check if names match your HTML exactly
    form.shop.value = data.shop || '';
    form.caster.value = data.caster || '';
    form.strand.value = data.strand || '';
    form.grade.value = data.grade || '';
    form.size.value = data.size || '';
    form.thickness.value = data.thickness || '';
    form.speed.value = data.speed || '';
    form.tph.value = data.tph || '';
    form.change.value = data.change || '';
    form.startup.value = data.startup || '';
    form.route.value = data.route || '';
    form.planned.value = data.planned || '';
    form.unplanned.value = data.unplanned || '';
    form.yield.value = data.yield || '';
    form.seq.value = data.seq || '';
    form.min.value = data.min_batch || '';
    form.max.value = data.max_batch || '';

    document.querySelector('.modal-header h3').innerText = "Edit Section Details";
    toggleModal(true);
}

// 5. Submit Form (Add or Update)
document.getElementById('sectionForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const formData = new FormData(this);
    const data = Object.fromEntries(formData.entries());

    const url = isEditMode ? `/api/update_section/${currentEditId}` : '/api/add_section';
    const method = isEditMode ? 'PUT' : 'POST';

    fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    })
    .then(res => res.json())
    .then(result => {
        if (result.success) {
            toggleModal(false);
            fetchSections();
            this.reset();
            isEditMode = false;
            document.querySelector('.modal-header h3').innerText = "Add New Section";
        } else {
            alert("Error saving data: " + (result.message || "Unknown error"));
        }
    })
    .catch(err => console.error("Submit failed:", err));
});

function toggleModal(isVisible) {
    const modal = document.getElementById('addModal');
    modal.style.display = isVisible ? 'block' : 'none';
    if (!isVisible) {
        isEditMode = false;
        currentEditId = null;
        document.getElementById('sectionForm').reset();
        document.querySelector('.modal-header h3').innerText = "Add New Section";
    }
}