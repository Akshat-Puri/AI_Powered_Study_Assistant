/* ═══════════════════════════════════════════════
   Messaging – Send, Append, Typing Indicator,
   Quota Banner
   ═══════════════════════════════════════════════ */

window.Messaging = {
    async sendMessage() {
        const text = DOM.userInput.value.trim();
        const hasFiles = AppState.stagedFiles.length > 0;
        if ((!text && !hasFiles) || AppState.isLoading) return;

        // Check for /quiz slash command
        if (Quiz.isQuizCommand(text)) {
            const numQ = Quiz.parseQuizArgs(text);
            DOM.userInput.value = "";
            DOM.btnSend.disabled = true;
            Utils.autoResizeTextarea();
            await Quiz.generate(numQ);
            return;
        }

        // Auth gate: ask to sign in or continue as guest
        const canProceed = await Auth.ensureAuthOrGuest();
        if (!canProceed) return;

        if (!AppState.activeProvider || !AppState.activeApiKey) {
            ModelSelection.openModelModal();
            return;
        }

        // If files are staged, use the file upload path (non-streaming)
        if (hasFiles) {
            return Messaging._sendWithFiles(text);
        }

        // Use streaming for regular text messages
        await Streaming.sendStreaming(text);
    },

    /**
     * Send message with file attachments (non-streaming path).
     */
    async _sendWithFiles(text) {
        AppState.isLoading = true;
        DOM.userInput.value = "";
        DOM.btnSend.disabled = true;
        Utils.autoResizeTextarea();

        DOM.welcomeScreen.classList.add("hidden");
        DOM.splitLayout.classList.remove("hidden");

        const filesToSend = [...AppState.stagedFiles];

        let userDisplay = text || "";
        if (filesToSend.length > 0) {
            const fileNames = filesToSend.map((f) => f.name).join(", ");
            userDisplay = text
                ? `📎 ${fileNames}\n\n${text}`
                : `📎 ${fileNames}\n\nAnalyze these files.`;
        }
        Messaging.appendMessage("user", userDisplay);
        Utils.scrollToBottom();

        FileUpload.showFilePreviewPanel(filesToSend);

        AppState.stagedFiles = [];
        FileUpload.renderStagedFiles();

        const typingEl = Messaging.showTypingIndicator();

        try {
            const formData = new FormData();
            formData.append("content", text || "Analyze these files.");
            formData.append("model_provider", AppState.activeProvider);
            formData.append("api_key", AppState.activeApiKey);
            if (AppState.currentSessionId) formData.append("session_id", AppState.currentSessionId);
            if (AppState.authUser && AppState.authUser.user_id) formData.append("user_id", AppState.authUser.user_id);
            if (AppState.isGuestMode) formData.append("guest_mode", "true");
            filesToSend.forEach((file) => formData.append("files", file));

            const resp = await fetch("/api/chat-with-files", {
                method: "POST",
                body: formData,
            });
            const data = await resp.json();

            typingEl.remove();

            if (!resp.ok) {
                if (data.quota_exceeded) {
                    Messaging.appendMessage("assistant", data.content || "API quota exceeded.", null, true, AppState.activeProvider);
                    Messaging.showQuotaBanner();
                } else {
                    Messaging.appendMessage("assistant", "⚠️ Something went wrong. Please try again.", null, true, "ddgs");
                }
            } else {
                if (data.quota_exceeded) {
                    Messaging.appendMessage("assistant", data.content, null, true, AppState.activeProvider);
                    Messaging.showQuotaBanner();
                } else {
                    AppState.currentSessionId = data.session_id;
                    Messaging.appendMessage("assistant", data.content, data.blog_links, true, data.source);
                }
            }
            if (!AppState.isGuestMode) await Sessions.loadSessions();
        } catch (err) {
            typingEl.remove();
            Messaging.appendMessage("assistant", "⚠️ Network error. Please check your connection and try again.", null, true, "ddgs");
            console.error("Chat error:", err);
        }

        AppState.isLoading = false;
        Utils.scrollToBottom();
    },

    showQuotaBanner() {
        const banner = document.createElement("div");
        banner.className = "quota-banner";
        banner.innerHTML = `
            <span class="material-icons-round">error_outline</span>
            <div class="quota-banner-text">
                <strong>API Quota Exceeded</strong><br>
                Your API credit or token limit has been reached. File analysis and AI-powered responses
                are unavailable until the quota resets. Please check your API provider dashboard for details.
            </div>
        `;
        DOM.msgList.appendChild(banner);
        Utils.scrollToBottom();
    },

    appendMessage(role, content, blogLinks = null, animate = true, source = null) {
        const div = document.createElement("div");
        div.className = `message ${role}`;
        if (!animate) div.style.animation = "none";

        const icon = role === "user" ? "person" : "auto_awesome";
        const label = role === "user" ? "You" : "Assistant";

        let html = `
            <div class="message-avatar">
                <span class="material-icons-round">${icon}</span>
            </div>
            <div class="message-body">
                <div class="message-role">${label}</div>
                <div class="message-content">${
                    role === "assistant" ? marked.parse(content) : Utils.escapeHtml(content)
                }</div>`;

        if (role === "assistant" && source) {
            const srcMeta = PROVIDERS[source] || PROVIDERS["ddgs"];
            html += `
                <div class="source-banner" style="--src-color: ${srcMeta.color}">
                    <img src="${srcMeta.logo}" alt="${srcMeta.name}" class="source-banner-icon" />
                    <span>Answered by <strong>${srcMeta.name}</strong></span>
                </div>`;
        }

        if (blogLinks && blogLinks.length > 0) {
            html += `
                <div class="blog-links">
                    <div class="blog-links-title">
                        <span class="material-icons-round">bookmark</span>
                        Recommended Reading
                    </div>`;
            blogLinks.forEach((link) => {
                html += `
                    <div class="blog-link">
                        <span class="material-icons-round">article</span>
                        <a href="${Utils.escapeHtml(link.url)}" target="_blank" rel="noopener">
                            ${Utils.escapeHtml(link.title)}
                        </a>
                    </div>`;
            });
            html += `</div>`;
        }

        html += `</div>`;
        div.innerHTML = html;
        DOM.msgList.appendChild(div);

        div.querySelectorAll("pre code").forEach((block) => hljs.highlightElement(block));

        // Add action buttons (edit for user, regenerate + flashcards + bookmark for assistant)
        const msgIndex = DOM.msgList.children.length - 1;
        if (role === "user") {
            MessageActions.addUserActions(div, msgIndex, content);
        } else if (role === "assistant" && source && source !== "ddgs" && content) {
            // Add bookmark button
            Bookmarks.addBookmarkButton(div, msgIndex, content);

            // Add flashcard button for AI responses
            const fcBtn = document.createElement("button");
            fcBtn.className = "btn-generate-flashcards";
            fcBtn.innerHTML = '<span class="material-icons-round">style</span> Generate Flashcards';
            fcBtn.addEventListener("click", () => Flashcards.generate(content));
            div.querySelector(".message-body").appendChild(fcBtn);

            MessageActions.addAssistantActions(div, msgIndex);
        }
    },

    showTypingIndicator() {
        const div = document.createElement("div");
        div.className = "message assistant";
        div.innerHTML = `
            <div class="message-avatar">
                <span class="material-icons-round">auto_awesome</span>
            </div>
            <div class="message-body">
                <div class="message-role">Assistant</div>
                <div class="typing-indicator">
                    <div class="dot"></div>
                    <div class="dot"></div>
                    <div class="dot"></div>
                </div>
            </div>`;
        DOM.msgList.appendChild(div);
        Utils.scrollToBottom();
        return div;
    },
};
