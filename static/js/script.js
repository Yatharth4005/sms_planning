/**
 * Main JS for SMS Planning Dashboard
 * Handles Sidebar Toggling and Navigation States
 */
document.addEventListener("DOMContentLoaded", function() {
    const dropdownHeaders = document.querySelectorAll(".dropdown-header");

    dropdownHeaders.forEach(header => {
        header.addEventListener("click", function() {
            const parent = this.parentElement;
            
            // Close other open dropdowns (Accordion Behavior)
            document.querySelectorAll(".menu-item.has-dropdown").forEach(item => {
                if (item !== parent) {
                    item.classList.remove("show");
                }
            });

            // Toggle current dropdown
            parent.classList.toggle("show");
        });
    });

    // Handle Active Link for Sub-menus
    const currentPath = window.location.pathname;
    const allLinks = document.querySelectorAll(".nav-links a");
    
    allLinks.forEach(link => {
        if (link.getAttribute("href") === currentPath) {
            link.classList.add("active-link");
            
            // If the link is inside a sub-menu, keep the parent open
            const parentDropdown = link.closest(".has-dropdown");
            if (parentDropdown) {
                parentDropdown.classList.add("show");
            }
        }
    });
});





    // 2. ACTIVE LINK HIGHLIGHTER
    // This ensures that even if you refresh the page, the correct menu item is blue.
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.nav-links li a');

    navLinks.forEach(link => {
        // Remove active class from all first (to be safe)
        link.classList.remove('active');

        // Check if the link's href matches the current URL path
        if (link.getAttribute('href') === currentPath) {
            link.classList.add('active');
        }
    });

    // 3. RESPONSIVE CHECK
    // If user opens the site on a small screen, auto-collapse the sidebar
    if (window.innerWidth < 768) {
        sidebar.classList.add("collapsed");
    }

document.addEventListener("DOMContentLoaded", function() {
    // Logic for Toggle Buttons (Daily, Weekly, Monthly)
    const modeButtons = document.querySelectorAll('.tgl-btn');
    modeButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            modeButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // --- SIDEBAR TOGGLE LOGIC ---
const sidebar = document.querySelector(".sidebar");
const sidebarBtn = document.querySelector("#sidebar-toggle");

if (sidebarBtn) {
    sidebarBtn.addEventListener("click", () => {
        sidebar.classList.toggle("collapsed");
    });
}

    // Logic for View/Edit Switch
    const switchButtons = document.querySelectorAll('.switch-btn');
    switchButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            switchButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
        });
    });
});