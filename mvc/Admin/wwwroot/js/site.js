// Mobile sidebar drawer controls for the Admin Portal
(function () {
    var sidebar = document.getElementById("adminSidebar");
    var backdrop = document.getElementById("sidebarBackdrop");
    var toggleBtn = document.getElementById("sidebarToggleBtn");
    var closeBtn = document.getElementById("sidebarCloseBtn");

    if (!sidebar || !backdrop || !toggleBtn) {
        return;
    }

    function openSidebar() {
        sidebar.classList.add("is-open");
        backdrop.classList.add("is-open");
        document.body.classList.add("sidebar-drawer-open");
        toggleBtn.setAttribute("aria-expanded", "true");
    }

    function closeSidebar() {
        sidebar.classList.remove("is-open");
        backdrop.classList.remove("is-open");
        document.body.classList.remove("sidebar-drawer-open");
        toggleBtn.setAttribute("aria-expanded", "false");
    }

    toggleBtn.addEventListener("click", function () {
        if (sidebar.classList.contains("is-open")) {
            closeSidebar();
        } else {
            openSidebar();
        }
    });

    if (closeBtn) {
        closeBtn.addEventListener("click", closeSidebar);
    }

    backdrop.addEventListener("click", closeSidebar);

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
            closeSidebar();
            toggleBtn.focus();
        }
    });

    // Reset mobile drawer state if viewport expands to desktop
    window.addEventListener("resize", function () {
        if (window.innerWidth >= 992 && sidebar.classList.contains("is-open")) {
            closeSidebar();
        }
    });
})();
