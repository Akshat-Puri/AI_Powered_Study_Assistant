/* ═══════════════════════════════════════════════
   File Upload – Popup, Staging, Preview Panel
   ═══════════════════════════════════════════════ */

window.FileUpload = {
    openUploadPopup() {
        AppState.pendingUploadFiles = [];
        FileUpload.renderPendingFiles();
        DOM.uploadConfirmBtn.classList.add("hidden");
        DOM.uploadPopupOverlay.classList.remove("hidden");
    },

    closeUploadPopup() {
        DOM.uploadPopupOverlay.classList.add("hidden");
        AppState.pendingUploadFiles = [];
    },

    addPendingFiles(files) {
        files.forEach((f) => {
            if (!AppState.pendingUploadFiles.some((p) => p.name === f.name && p.size === f.size)) {
                AppState.pendingUploadFiles.push(f);
            }
        });
        FileUpload.renderPendingFiles();
    },

    renderPendingFiles() {
        DOM.uploadFileList.innerHTML = "";
        if (AppState.pendingUploadFiles.length === 0) {
            DOM.uploadConfirmBtn.classList.add("hidden");
            return;
        }
        DOM.uploadConfirmBtn.classList.remove("hidden");
        DOM.uploadConfirmBtn.textContent = `Attach ${AppState.pendingUploadFiles.length} file${AppState.pendingUploadFiles.length > 1 ? "s" : ""}`;

        AppState.pendingUploadFiles.forEach((file, idx) => {
            const row = document.createElement("div");
            row.className = "upload-file-item";

            const isImage = file.type.startsWith("image/");
            if (isImage) {
                const img = document.createElement("img");
                img.src = URL.createObjectURL(file);
                row.appendChild(img);
            } else {
                const iconDiv = document.createElement("div");
                iconDiv.className = "file-icon";
                iconDiv.innerHTML = `<span class="material-icons-round">${Utils.getFileIcon(file)}</span>`;
                row.appendChild(iconDiv);
            }

            const info = document.createElement("div");
            info.className = "upload-file-info";
            info.innerHTML = `
                <div class="upload-file-name">${Utils.escapeHtml(file.name)}</div>
                <div class="upload-file-size">${Utils.formatFileSize(file.size)}</div>
            `;
            row.appendChild(info);

            const removeBtn = document.createElement("span");
            removeBtn.className = "upload-file-remove";
            removeBtn.innerHTML = `<span class="material-icons-round">close</span>`;
            removeBtn.addEventListener("click", () => {
                AppState.pendingUploadFiles.splice(idx, 1);
                FileUpload.renderPendingFiles();
            });
            row.appendChild(removeBtn);

            DOM.uploadFileList.appendChild(row);
        });
    },

    confirmUpload() {
        if (AppState.pendingUploadFiles.length === 0) return;
        AppState.stagedFiles = [...AppState.pendingUploadFiles];
        AppState.pendingUploadFiles = [];
        FileUpload.closeUploadPopup();
        FileUpload.renderStagedFiles();
        Utils.updateSendButton();
    },

    renderStagedFiles() {
        if (AppState.stagedFiles.length === 0) {
            DOM.stagedFilesEl.classList.add("hidden");
            AppState.isFileMode = false;
            return;
        }
        AppState.isFileMode = true;
        DOM.stagedFilesEl.classList.remove("hidden");
        DOM.stagedFilesInner.innerHTML = "";

        AppState.stagedFiles.forEach((file, idx) => {
            const chip = document.createElement("div");
            chip.className = "staged-file-chip";

            const isImage = file.type.startsWith("image/");
            if (isImage) {
                const img = document.createElement("img");
                img.src = URL.createObjectURL(file);
                chip.appendChild(img);
            } else {
                const icon = document.createElement("span");
                icon.className = "material-icons-round";
                icon.textContent = Utils.getFileIcon(file);
                chip.appendChild(icon);
            }

            const nameSpan = document.createElement("span");
            nameSpan.textContent = file.name.length > 20 ? file.name.substring(0, 18) + "…" : file.name;
            chip.appendChild(nameSpan);

            const removeBtn = document.createElement("span");
            removeBtn.className = "staged-file-remove";
            removeBtn.innerHTML = `<span class="material-icons-round">close</span>`;
            removeBtn.addEventListener("click", () => {
                AppState.stagedFiles.splice(idx, 1);
                FileUpload.renderStagedFiles();
                Utils.updateSendButton();
            });
            chip.appendChild(removeBtn);

            DOM.stagedFilesInner.appendChild(chip);
        });
    },

    clearAllStagedFiles() {
        AppState.stagedFiles = [];
        FileUpload.renderStagedFiles();
        Utils.updateSendButton();
    },

    showFilePreviewPanel(files) {
        DOM.videoPanel.classList.add("hidden");
        DOM.filePanel.classList.remove("hidden");
        DOM.filePreviewList.innerHTML = "";

        files.forEach((file) => {
            const card = document.createElement("div");
            card.className = "file-preview-card";

            const isImage = file.type.startsWith("image/");
            if (isImage) {
                const img = document.createElement("img");
                img.src = URL.createObjectURL(file);
                img.alt = file.name;
                card.appendChild(img);
            }

            const info = document.createElement("div");
            info.className = "file-preview-info";
            info.innerHTML = `
                <span class="material-icons-round">${Utils.getFileIcon(file)}</span>
                <span class="file-preview-name">${Utils.escapeHtml(file.name)}</span>
                <span class="file-preview-size">${Utils.formatFileSize(file.size)}</span>
            `;
            card.appendChild(info);
            DOM.filePreviewList.appendChild(card);
        });
    },

    showVideoPanel() {
        DOM.filePanel.classList.add("hidden");
        DOM.videoPanel.classList.remove("hidden");
    },

    setupListeners() {
        DOM.btnUpload.addEventListener("click", FileUpload.openUploadPopup);
        DOM.uploadPopupClose.addEventListener("click", FileUpload.closeUploadPopup);
        DOM.uploadPopupOverlay.addEventListener("click", (e) => {
            if (e.target === DOM.uploadPopupOverlay) FileUpload.closeUploadPopup();
        });
        DOM.uploadBrowseBtn.addEventListener("click", () => DOM.uploadFileInput.click());
        DOM.uploadFileInput.addEventListener("change", (e) => {
            FileUpload.addPendingFiles(Array.from(e.target.files));
            e.target.value = "";
        });
        DOM.uploadConfirmBtn.addEventListener("click", FileUpload.confirmUpload);
        DOM.clearStagedFiles.addEventListener("click", FileUpload.clearAllStagedFiles);

        // Drag & drop
        DOM.uploadDropzone.addEventListener("dragover", (e) => {
            e.preventDefault();
            DOM.uploadDropzone.classList.add("drag-over");
        });
        DOM.uploadDropzone.addEventListener("dragleave", () => {
            DOM.uploadDropzone.classList.remove("drag-over");
        });
        DOM.uploadDropzone.addEventListener("drop", (e) => {
            e.preventDefault();
            DOM.uploadDropzone.classList.remove("drag-over");
            if (e.dataTransfer.files.length) {
                FileUpload.addPendingFiles(Array.from(e.dataTransfer.files));
            }
        });
    },
};
