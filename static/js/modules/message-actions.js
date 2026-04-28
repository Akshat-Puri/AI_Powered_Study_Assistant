/* ═══════════════════════════════════════════════
   Message Actions – Edit & Regenerate
   ═══════════════════════════════════════════════ */

window.MessageActions = {
    /**
     * Add edit action to a user message div.
     * @param {HTMLElement} msgDiv - The message container element.
     * @param {number} msgIndex - 0-based index in the messages list.
     * @param {string} originalText - The original message text.
     */
    addUserActions(msgDiv, msgIndex, originalText) {
        const body = msgDiv.querySelector(".message-body");
        if (!body || body.querySelector(".message-actions")) return;

        const actions = document.createElement("div");
        actions.className = "message-actions";
        actions.innerHTML = `
            <button class="msg-action-btn btn-edit-msg" title="Edit message">
                <span class="material-icons-round">edit</span> Edit
            </button>`;

        actions.querySelector(".btn-edit-msg").addEventListener("click", () => {
            MessageActions.startEdit(msgDiv, msgIndex, originalText);
        });

        body.appendChild(actions);
    },

    /**
     * Add regenerate action to an assistant message div.
     */
    addAssistantActions(msgDiv, msgIndex) {
        const body = msgDiv.querySelector(".message-body");
        if (!body || body.querySelector(".message-actions")) return;

        // Only add regenerate if there's a user message before this
        if (msgIndex < 1) return;

        const actions = document.createElement("div");
        actions.className = "message-actions";
        actions.innerHTML = `
            <button class="msg-action-btn btn-regen-msg" title="Regenerate response">
                <span class="material-icons-round">refresh</span> Regenerate
            </button>`;

        actions.querySelector(".btn-regen-msg").addEventListener("click", () => {
            MessageActions.regenerate(msgIndex);
        });

        body.appendChild(actions);
    },

    /**
     * Enter edit mode for a user message.
     */
    startEdit(msgDiv, msgIndex, originalText) {
        const contentEl = msgDiv.querySelector(".message-content");
        if (!contentEl) return;

        // Store original for cancel
        const originalHtml = contentEl.innerHTML;

        contentEl.innerHTML = `
            <div class="message-edit-area">
                <textarea class="edit-textarea">${Utils.escapeHtml(originalText)}</textarea>
                <div class="message-edit-actions">
                    <button class="edit-cancel-btn">Cancel</button>
                    <button class="edit-save-btn">Save & Regenerate</button>
                </div>
            </div>`;

        const textarea = contentEl.querySelector(".edit-textarea");
        textarea.focus();
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);

        // Auto-resize
        textarea.style.height = "auto";
        textarea.style.height = Math.min(textarea.scrollHeight, 200) + "px";

        contentEl.querySelector(".edit-cancel-btn").addEventListener("click", () => {
            contentEl.innerHTML = originalHtml;
        });

        contentEl.querySelector(".edit-save-btn").addEventListener("click", async () => {
            const newText = textarea.value.trim();
            if (!newText) return;
            await MessageActions.editAndRegenerate(msgIndex, newText);
        });
    },

    /**
     * Regenerate the response for the previous user message.
     */
    async regenerate(assistantMsgIndex) {
        // Find the user message that precedes this assistant message
        const allMsgs = DOM.msgList.querySelectorAll(".message");
        let userMsgIndex = assistantMsgIndex - 1;
        while (userMsgIndex >= 0 && !allMsgs[userMsgIndex].classList.contains("user")) {
            userMsgIndex--;
        }
        if (userMsgIndex < 0) return;

        const userContent = allMsgs[userMsgIndex].querySelector(".message-content");
        if (!userContent) return;

        const text = userContent.textContent.trim();
        await MessageActions.editAndRegenerate(userMsgIndex, text);
    },

    /**
     * Edit a message at the given index and regenerate from there.
     */
    async editAndRegenerate(messageIndex, newText) {
        if (!AppState.currentSessionId || !AppState.activeProvider || !AppState.activeApiKey) {
            Utils.showToast("No active session or model selected.");
            return;
        }

        AppState.isLoading = true;

        // Remove all messages from messageIndex onward in the UI
        const allMsgs = DOM.msgList.querySelectorAll(".message");
        const toRemove = [];
        for (let i = messageIndex; i < allMsgs.length; i++) {
            toRemove.push(allMsgs[i]);
        }
        // Also remove quota banners after that point
        toRemove.forEach((el) => el.remove());

        // Show new user message + typing indicator
        Messaging.appendMessage("user", newText);
        const typingEl = Messaging.showTypingIndicator();

        try {
            const resp = await fetch("/api/chat/edit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    content: newText,
                    session_id: AppState.currentSessionId,
                    model_provider: AppState.activeProvider,
                    api_key: AppState.activeApiKey,
                    message_index: messageIndex,
                }),
            });
            const data = await resp.json();
            typingEl.remove();

            if (resp.ok) {
                Messaging.appendMessage("assistant", data.content, data.blog_links, true, data.source);

                const videos = data.videos || (data.video ? [data.video] : []);
                if (videos.length > 0) {
                    FileUpload.showVideoPanel();
                    VideoPlayer.populateVideoPanel(videos);
                }
            } else {
                Messaging.appendMessage("assistant", "⚠️ Regeneration failed. Please try again.", null, true, "ddgs");
            }
        } catch (err) {
            typingEl.remove();
            Messaging.appendMessage("assistant", "⚠️ Network error during regeneration.", null, true, "ddgs");
            console.error("Edit/regen error:", err);
        }

        AppState.isLoading = false;
        Utils.scrollToBottom();
    },
};
