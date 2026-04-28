/* ═══════════════════════════════════════════════
   Summary – Summarize Session & Export
   ═══════════════════════════════════════════════ */

window.Summary = {
    /**
     * Request a summary of the current session from the AI.
     */
    async summarizeSession() {
        if (!AppState.currentSessionId) {
            Utils.showToast("No active session to summarize.");
            return;
        }
        if (!AppState.activeProvider || !AppState.activeApiKey) {
            Utils.showToast("Please select a model and provide an API key.");
            return;
        }

        // Show the summary modal with loading state
        Summary.showPanel("<div class='summary-loading'><span class='material-icons-round'>hourglass_empty</span> Generating study notes…</div>", true);

        try {
            const resp = await fetch("/api/sessions/summarize", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session_id: AppState.currentSessionId,
                    model_provider: AppState.activeProvider,
                    api_key: AppState.activeApiKey,
                }),
            });
            const data = await resp.json();
            const htmlContent = marked.parse(data.summary || "No summary available.");
            Summary.showPanel(htmlContent, false);
            // Store raw markdown for export
            Summary._rawMarkdown = data.summary || "";
        } catch (err) {
            console.error("Summarize failed:", err);
            Summary.showPanel("<p>⚠️ Failed to generate summary.</p>", false);
        }
    },

    _rawMarkdown: "",

    /**
     * Show the summary modal panel.
     */
    showPanel(contentHtml, isLoading) {
        // Remove old overlay
        const old = document.querySelector(".summary-overlay");
        if (old) old.remove();

        const overlay = document.createElement("div");
        overlay.className = "summary-overlay";

        overlay.innerHTML = `
            <div class="summary-panel">
                <div class="summary-panel-header">
                    <h3><span class="material-icons-round">summarize</span> Study Notes</h3>
                    <button class="modal-close summary-close">
                        <span class="material-icons-round">close</span>
                    </button>
                </div>
                <div class="summary-panel-body">
                    <div class="summary-content">${contentHtml}</div>
                </div>
                ${isLoading ? "" : `
                <div class="summary-panel-footer">
                    <button class="summary-export-btn" id="summary-copy">
                        <span class="material-icons-round">content_copy</span> Copy
                    </button>
                    <button class="summary-export-btn" id="summary-download-md">
                        <span class="material-icons-round">download</span> Markdown
                    </button>
                    <button class="summary-export-btn" id="summary-download-pdf">
                        <span class="material-icons-round">picture_as_pdf</span> PDF
                    </button>
                </div>`}
            </div>`;

        document.body.appendChild(overlay);

        // Highlight code blocks
        overlay.querySelectorAll("pre code").forEach((block) => hljs.highlightElement(block));

        // Close
        overlay.querySelector(".summary-close").addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) overlay.remove();
        });

        if (!isLoading) {
            // Copy to clipboard
            document.getElementById("summary-copy").addEventListener("click", () => {
                navigator.clipboard.writeText(Summary._rawMarkdown).then(() => {
                    Utils.showToast("Summary copied to clipboard!");
                });
            });

            // Download as MD
            document.getElementById("summary-download-md").addEventListener("click", () => {
                Summary.downloadFile(Summary._rawMarkdown, "study-notes.md", "text/markdown");
            });

            // Download as PDF (uses print-to-PDF approach)
            document.getElementById("summary-download-pdf").addEventListener("click", () => {
                Summary.exportPdf(overlay.querySelector(".summary-content").innerHTML);
            });
        }
    },

    /**
     * Download a text file.
     */
    downloadFile(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        Utils.showToast(`Downloaded ${filename}`);
    },

    /**
     * Export summary as PDF using a print window.
     */
    exportPdf(htmlContent) {
        const printWindow = window.open("", "_blank");
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Study Notes</title>
                <style>
                    body { font-family: 'Inter', -apple-system, sans-serif; padding: 32px; color: #1a1a1a; line-height: 1.6; }
                    h1 { font-size: 1.5rem; } h2 { font-size: 1.25rem; } h3 { font-size: 1.1rem; }
                    code { background: #f0f0f0; padding: 2px 6px; border-radius: 4px; font-size: .85em; }
                    pre { background: #f6f8fa; padding: 14px; border-radius: 8px; overflow-x: auto; }
                    pre code { background: none; padding: 0; }
                    table { border-collapse: collapse; width: 100%; }
                    th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
                    th { background: #f0f0f0; }
                    ul, ol { padding-left: 1.4em; }
                </style>
            </head>
            <body>${htmlContent}</body>
            </html>`);
        printWindow.document.close();
        printWindow.onload = () => {
            printWindow.print();
            printWindow.close();
        };
    },
};
