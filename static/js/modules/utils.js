/* ═══════════════════════════════════════════════
   Utils – Shared Utility Functions
   ═══════════════════════════════════════════════ */

window.Utils = {
    escapeHtml(str) {
        const div = document.createElement("div");
        div.textContent = str;
        return div.innerHTML;
    },

    autoResizeTextarea() {
        const ta = DOM.userInput;
        ta.style.height = "auto";
        ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
    },

    scrollToBottom() {
        requestAnimationFrame(() => {
            DOM.msgContainer.scrollTop = DOM.msgContainer.scrollHeight;
        });
    },

    updateSendButton() {
        const hasText = DOM.userInput.value.trim().length > 0;
        const hasFiles = AppState.stagedFiles.length > 0;
        DOM.btnSend.disabled = !(hasText || hasFiles);
    },

    getFileIcon(file) {
        const type = file.type || "";
        if (type.startsWith("image/")) return "image";
        if (type === "application/pdf") return "picture_as_pdf";
        if (type.includes("spreadsheet") || type.includes("csv") || type.includes("excel")) return "table_chart";
        if (type.includes("word") || type.includes("document")) return "description";
        if (type.includes("presentation") || type.includes("powerpoint")) return "slideshow";
        if (type.startsWith("text/") || type.includes("json") || type.includes("xml")) return "code";
        if (type.startsWith("audio/")) return "audio_file";
        if (type.startsWith("video/")) return "video_file";
        return "insert_drive_file";
    },

    formatFileSize(bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
        return (bytes / 1048576).toFixed(1) + " MB";
    },

    /**
     * Show a brief toast notification at the bottom of the screen.
     */
    showToast(message, duration = 3000) {
        // Remove existing toasts
        document.querySelectorAll(".toast").forEach((t) => t.remove());
        const toast = document.createElement("div");
        toast.className = "toast";
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), duration);
    },
};

// ── Context Menu ────────────────────────────────
window.ContextMenu = {
    show(x, y) {
        DOM.contextMenu.classList.remove("hidden");
        DOM.contextMenu.style.left = `${Math.min(x, window.innerWidth - 180)}px`;
        DOM.contextMenu.style.top = `${Math.min(y, window.innerHeight - 60)}px`;
    },

    hide() {
        DOM.contextMenu.classList.add("hidden");
        AppState.contextTarget = null;
    },
};
