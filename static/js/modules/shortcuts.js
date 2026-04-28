/* ═══════════════════════════════════════════════
   Keyboard Shortcuts – Global hotkeys + cheat sheet
   ═══════════════════════════════════════════════ */

window.Shortcuts = {
    _isOpen: false,

    init() {
        document.addEventListener("keydown", Shortcuts.handleKeydown);
    },

    handleKeydown(e) {
        // Don't intercept when typing in input/textarea (except specific combos)
        const inInput = ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName);

        // "?" key → show cheat sheet (only when NOT in input)
        if (e.key === "?" && !inInput && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            Shortcuts.toggleCheatSheet();
            return;
        }

        // Escape → close any open modal/overlay
        if (e.key === "Escape") {
            Shortcuts.closeTopOverlay();
            return;
        }

        // Ctrl/Cmd combos
        const ctrl = e.ctrlKey || e.metaKey;

        // Ctrl+N → New chat
        if (ctrl && e.key === "n") {
            e.preventDefault();
            Sessions.startNewChat();
            return;
        }

        // Ctrl+K → Focus search history
        if (ctrl && e.key === "k") {
            e.preventDefault();
            DOM.searchHistory.focus();
            DOM.searchHistory.select();
            // Open sidebar on mobile
            if (window.innerWidth <= 768) {
                DOM.sidebar.classList.add("open");
            }
            return;
        }

        // Ctrl+/ → Toggle sidebar
        if (ctrl && e.key === "/") {
            e.preventDefault();
            DOM.sidebar.classList.toggle("open");
            return;
        }

        // Ctrl+Shift+V → Voice input
        if (ctrl && e.shiftKey && e.key === "V") {
            e.preventDefault();
            if (DOM.btnVoice) DOM.btnVoice.click();
            return;
        }
    },

    /**
     * Close the topmost overlay/modal.
     */
    closeTopOverlay() {
        // Priority: shortcuts sheet → flashcard → summary → upload → apikey → model
        const overlays = [
            document.querySelector(".shortcuts-overlay"),
            document.querySelector(".flashcard-overlay"),
            document.querySelector(".summary-overlay"),
        ];
        for (const ol of overlays) {
            if (ol) { ol.remove(); return; }
        }
        // Built-in modals
        if (!DOM.uploadPopupOverlay.classList.contains("hidden")) {
            DOM.uploadPopupOverlay.classList.add("hidden");
            return;
        }
        if (!DOM.apikeyModalOverlay.classList.contains("hidden")) {
            ModelSelection.closeApiKeyModal();
            return;
        }
        if (!DOM.modelModalOverlay.classList.contains("hidden")) {
            ModelSelection.closeModelModal();
            return;
        }
        // Contained fullscreen
        if (AppState.isContainedFullscreen) {
            VideoPlayer.toggleContainedFullscreen();
        }
    },

    /**
     * Toggle the keyboard shortcuts cheat sheet.
     */
    toggleCheatSheet() {
        const existing = document.querySelector(".shortcuts-overlay");
        if (existing) {
            existing.remove();
            Shortcuts._isOpen = false;
            return;
        }

        Shortcuts._isOpen = true;
        const overlay = document.createElement("div");
        overlay.className = "shortcuts-overlay";

        const shortcuts = [
            { keys: ["Ctrl", "N"], label: "New chat" },
            { keys: ["Ctrl", "K"], label: "Search history" },
            { keys: ["Ctrl", "/"], label: "Toggle sidebar" },
            { keys: ["Ctrl", "Shift", "V"], label: "Voice input" },
            { keys: ["Esc"], label: "Close modal / overlay" },
            { keys: ["?"], label: "Show this cheat sheet" },
            { keys: ["Enter"], label: "Send message" },
            { keys: ["Shift", "Enter"], label: "New line in input" },
        ];

        let rowsHtml = shortcuts
            .map(
                (s) => `
            <div class="shortcut-row">
                <span class="shortcut-label">${s.label}</span>
                <span class="shortcut-keys">${s.keys.map((k) => `<kbd>${k}</kbd>`).join(" + ")}</span>
            </div>`
            )
            .join("");

        overlay.innerHTML = `
            <div class="shortcuts-panel">
                <div class="shortcuts-panel-header">
                    <h3><span class="material-icons-round">keyboard</span> Keyboard Shortcuts</h3>
                    <button class="modal-close shortcuts-close">
                        <span class="material-icons-round">close</span>
                    </button>
                </div>
                <div class="shortcuts-panel-body">${rowsHtml}</div>
            </div>`;

        document.body.appendChild(overlay);

        overlay.querySelector(".shortcuts-close").addEventListener("click", () => {
            overlay.remove();
            Shortcuts._isOpen = false;
        });
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) {
                overlay.remove();
                Shortcuts._isOpen = false;
            }
        });
    },
};
