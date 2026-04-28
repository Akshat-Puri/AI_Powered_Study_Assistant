/* ═══════════════════════════════════════════════
   Streaming – SSE-based token streaming
   ═══════════════════════════════════════════════ */

window.Streaming = {
    /**
     * Send a chat message via SSE streaming endpoint.
     * Progressively renders tokens into the chat UI.
     */
    async sendStreaming(text) {
        if ((!text) || AppState.isLoading) return;

        if (!AppState.activeProvider || !AppState.activeApiKey) {
            ModelSelection.openModelModal();
            return;
        }

        AppState.isLoading = true;
        DOM.userInput.value = "";
        DOM.btnSend.disabled = true;
        Utils.autoResizeTextarea();

        DOM.welcomeScreen.classList.add("hidden");
        DOM.splitLayout.classList.remove("hidden");

        // Append user message
        Messaging.appendMessage("user", text);
        Utils.scrollToBottom();

        // Create assistant message placeholder for streaming
        const msgDiv = document.createElement("div");
        msgDiv.className = "message assistant";
        const icon = "auto_awesome";
        msgDiv.innerHTML = `
            <div class="message-avatar">
                <span class="material-icons-round">${icon}</span>
            </div>
            <div class="message-body">
                <div class="message-role">Assistant</div>
                <div class="message-content"><span class="streaming-cursor">▊</span></div>
            </div>`;
        DOM.msgList.appendChild(msgDiv);
        Utils.scrollToBottom();

        const contentEl = msgDiv.querySelector(".message-content");
        let fullText = "";
        let source = "ddgs";
        let metaData = null;

        try {
            const response = await fetch("/api/chat/stream", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    content: text,
                    session_id: AppState.currentSessionId,
                    model_provider: AppState.activeProvider,
                    api_key: AppState.activeApiKey,
                    user_id: AppState.authUser ? AppState.authUser.user_id : null,
                    guest_mode: AppState.isGuestMode,
                }),
            });

            if (!response.ok) {
                contentEl.innerHTML = "⚠️ Something went wrong. Please try again.";
                AppState.isLoading = false;
                return;
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });

                // Process complete SSE lines
                const lines = buffer.split("\n");
                buffer = lines.pop(); // Keep incomplete line in buffer

                for (const line of lines) {
                    if (!line.startsWith("data: ")) continue;
                    const jsonStr = line.slice(6).trim();
                    if (!jsonStr) continue;

                    try {
                        const evt = JSON.parse(jsonStr);

                        if (evt.event === "session") {
                            AppState.currentSessionId = evt.data.session_id;
                        } else if (evt.event === "meta") {
                            source = evt.data.source || "ddgs";
                            metaData = evt.data;
                        } else if (evt.event === "token") {
                            fullText += evt.data.token;
                            contentEl.innerHTML = marked.parse(fullText) + '<span class="streaming-cursor">▊</span>';
                            contentEl.querySelectorAll("pre code").forEach((block) => {
                                if (!block.dataset.highlighted) {
                                    hljs.highlightElement(block);
                                    block.dataset.highlighted = "true";
                                }
                            });
                            Utils.scrollToBottom();
                        } else if (evt.event === "done") {
                            fullText = evt.data.full_text;
                        } else if (evt.event === "error") {
                            fullText = "⚠️ " + (evt.data.message || "Error during streaming");
                        }
                    } catch (e) {
                        // Skip invalid JSON
                    }
                }
            }

            // Finalize rendered content (remove cursor)
            contentEl.innerHTML = marked.parse(fullText);
            contentEl.querySelectorAll("pre code").forEach((block) => hljs.highlightElement(block));

            // Add source banner
            if (source) {
                const srcMeta = PROVIDERS[source] || PROVIDERS["ddgs"];
                const bannerHtml = `
                    <div class="source-banner" style="--src-color: ${srcMeta.color}">
                        <img src="${srcMeta.logo}" alt="${srcMeta.name}" class="source-banner-icon" />
                        <span>Answered by <strong>${srcMeta.name}</strong></span>
                    </div>`;
                msgDiv.querySelector(".message-body").insertAdjacentHTML("beforeend", bannerHtml);
            }

            // Add blog links
            if (metaData && metaData.blog_links && metaData.blog_links.length > 0) {
                let blogHtml = `
                    <div class="blog-links">
                        <div class="blog-links-title">
                            <span class="material-icons-round">bookmark</span>
                            Recommended Reading
                        </div>`;
                metaData.blog_links.forEach((link) => {
                    blogHtml += `
                        <div class="blog-link">
                            <span class="material-icons-round">article</span>
                            <a href="${Utils.escapeHtml(link.url)}" target="_blank" rel="noopener">
                                ${Utils.escapeHtml(link.title)}
                            </a>
                        </div>`;
                });
                blogHtml += `</div>`;
                msgDiv.querySelector(".message-body").insertAdjacentHTML("beforeend", blogHtml);
            }

            // Add flashcard generate button
            if (fullText && source !== "ddgs") {
                // Add bookmark button
                Bookmarks.addBookmarkButton(msgDiv, DOM.msgList.children.length - 1, fullText);

                const fcBtn = document.createElement("button");
                fcBtn.className = "btn-generate-flashcards";
                fcBtn.innerHTML = '<span class="material-icons-round">style</span> Generate Flashcards';
                fcBtn.addEventListener("click", () => Flashcards.generate(fullText));
                msgDiv.querySelector(".message-body").appendChild(fcBtn);
            }

            // Add edit/regenerate action buttons
            MessageActions.addAssistantActions(msgDiv, DOM.msgList.children.length - 1);

            // Populate videos
            if (metaData) {
                const videos = metaData.videos || (metaData.video ? [metaData.video] : []);
                if (videos.length > 0) {
                    FileUpload.showVideoPanel();
                    VideoPlayer.populateVideoPanel(videos);
                }
            }

            if (!AppState.isGuestMode) await Sessions.loadSessions();

        } catch (err) {
            contentEl.innerHTML = "⚠️ Network error. Please check your connection and try again.";
            console.error("Stream error:", err);
        }

        AppState.isLoading = false;
        Utils.scrollToBottom();
    },
};
