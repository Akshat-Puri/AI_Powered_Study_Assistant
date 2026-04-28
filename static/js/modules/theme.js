/* ═══════════════════════════════════════════════
   Theme – Light/Dark Theme Toggle
   ═══════════════════════════════════════════════ */

window.Theme = {
    current: "dark",

    init() {
        const saved = localStorage.getItem("study-assistant-theme");
        if (saved === "light" || saved === "dark") {
            Theme.current = saved;
        }
        Theme.apply();
    },

    toggle() {
        Theme.current = Theme.current === "dark" ? "light" : "dark";
        Theme.apply();
        localStorage.setItem("study-assistant-theme", Theme.current);
    },

    apply() {
        document.documentElement.setAttribute("data-theme", Theme.current);
        const icon = document.getElementById("theme-toggle-icon");
        if (icon) {
            icon.textContent = Theme.current === "dark" ? "light_mode" : "dark_mode";
        }
    },

    setupListeners() {
        const btn = document.getElementById("btn-theme-toggle");
        if (btn) {
            btn.addEventListener("click", Theme.toggle);
        }
    },
};
