/* ═══════════════════════════════════════════════
   Sessions – CRUD, History Rendering, Loading
   ═══════════════════════════════════════════════ */

window.Sessions = {
    async loadSessions() {
        // Only load sessions for authenticated users
        if (!AppState.authUser || !AppState.authUser.user_id) {
            AppState.sessions = [];
            Sessions.renderHistory();
            return;
        }
        try {
            const resp = await fetch(`/api/sessions?user_id=${encodeURIComponent(AppState.authUser.user_id)}`);
            AppState.sessions = await resp.json();
            Sessions.renderHistory();
        } catch (err) {
            console.error("Failed to load sessions:", err);
        }
    },

    renderHistory() {
        DOM.historyList.innerHTML = "";
        const query = DOM.searchHistory.value.toLowerCase();

        const filtered = query
            ? AppState.sessions.filter((s) => s.title.toLowerCase().includes(query))
            : AppState.sessions;

        if (filtered.length === 0) {
            DOM.historyList.innerHTML = `
                <div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: .85rem;">
                    ${query ? "No matching chats" : "No chat history yet"}
                </div>`;
            return;
        }

        filtered.forEach((session) => {
            const item = document.createElement("div");
            item.className = "history-item" + (session.id === AppState.currentSessionId ? " active" : "");
            item.dataset.id = session.id;
            item.innerHTML = `
                <span class="material-icons-round">chat_bubble_outline</span>
                <span class="title">${Utils.escapeHtml(session.title)}</span>
                <span class="material-icons-round delete-btn" title="Delete chat">close</span>
            `;

            item.addEventListener("click", (e) => {
                if (e.target.classList.contains("delete-btn")) return;
                Sessions.loadSession(session.id);
                if (window.innerWidth <= 768) DOM.sidebar.classList.remove("open");
            });

            item.querySelector(".delete-btn").addEventListener("click", (e) => {
                e.stopPropagation();
                Sessions.deleteSession(session.id);
            });

            item.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                AppState.contextTarget = session.id;
                ContextMenu.show(e.clientX, e.clientY);
            });

            DOM.historyList.appendChild(item);
        });
    },

    async loadSession(sessionId) {
        if (AppState.isLoading) return;
        AppState.currentSessionId = sessionId;
        Sessions.renderHistory();

        try {
            const resp = await fetch(`/api/sessions/${sessionId}`);
            const data = await resp.json();

            DOM.welcomeScreen.classList.add("hidden");
            DOM.splitLayout.classList.remove("hidden");
            DOM.msgList.innerHTML = "";

            let lastVideos = [];
            data.messages.forEach((msg) => {
                const meta = msg.metadata || {};
                const source = meta.source || null;
                Messaging.appendMessage(msg.role, msg.content, meta.blog_links, false, source);
                if (msg.role === "assistant" && meta.videos && meta.videos.length > 0) {
                    lastVideos = meta.videos;
                } else if (msg.role === "assistant" && meta.video) {
                    lastVideos = [meta.video];
                }
            });

            VideoPlayer.populateVideoPanel(lastVideos);
            Utils.scrollToBottom();
        } catch (err) {
            console.error("Failed to load session:", err);
        }
    },

    startNewChat() {
        ModelSelection.openModelModal();
    },

    async deleteSession(sessionId) {
        try {
            await fetch(`/api/sessions/${sessionId}`, { method: "DELETE" });
            AppState.sessions = AppState.sessions.filter((s) => s.id !== sessionId);
            if (AppState.currentSessionId === sessionId) {
                AppState.currentSessionId = null;
                DOM.msgList.innerHTML = "";
                DOM.welcomeScreen.classList.remove("hidden");
                DOM.splitLayout.classList.add("hidden");
                DOM.modelBar.classList.add("hidden");
                AppState.activeProvider = null;
                AppState.activeApiKey = null;
                VideoPlayer.resetVideoPanel();
            }
            Sessions.renderHistory();
        } catch (err) {
            console.error("Failed to delete session:", err);
        }
    },

    filterHistory() {
        Sessions.renderHistory();
    },
};
