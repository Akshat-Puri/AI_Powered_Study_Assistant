/* ═══════════════════════════════════════════════
   Bookmarks – Star/Bookmark AI Responses
   Save, list, and manage bookmarked content.
   ═══════════════════════════════════════════════ */

window.Bookmarks = {
    _cache: [],          // local cache of bookmarks
    _sidebarTab: "history", // "history" | "bookmarks"

    /**
     * Load all bookmarks from the server.
     */
    async loadBookmarks() {
        if (!AppState.authUser || !AppState.authUser.user_id) {
            Bookmarks._cache = [];
            return;
        }
        try {
            const resp = await fetch(`/api/bookmarks?user_id=${encodeURIComponent(AppState.authUser.user_id)}`);
            const data = await resp.json();
            Bookmarks._cache = data.bookmarks || [];
        } catch (err) {
            console.error("Failed to load bookmarks:", err);
            Bookmarks._cache = [];
        }
    },

    /**
     * Add a bookmark for a given message.
     */
    async addBookmark(content, messageId) {
        if (!AppState.currentSessionId) return;

        try {
            const resp = await fetch("/api/bookmarks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session_id: AppState.currentSessionId,
                    message_id: messageId,
                    content: content,
                    note: "",
                    user_id: AppState.authUser ? AppState.authUser.user_id : null,
                }),
            });
            const data = await resp.json();
            if (data.id) {
                Bookmarks._cache.unshift(data);
                Utils.showToast("Response bookmarked!");
                Bookmarks.renderBookmarksList();
            }
        } catch (err) {
            console.error("Failed to add bookmark:", err);
            Utils.showToast("Failed to bookmark.");
        }
    },

    /**
     * Remove a bookmark by ID.
     */
    async removeBookmark(bookmarkId) {
        try {
            await fetch(`/api/bookmarks/${bookmarkId}`, { method: "DELETE" });
            Bookmarks._cache = Bookmarks._cache.filter((b) => b.id !== bookmarkId);
            Utils.showToast("Bookmark removed.");
            Bookmarks.renderBookmarksList();
        } catch (err) {
            console.error("Failed to remove bookmark:", err);
        }
    },

    /**
     * Check if a message_id in the current session is already bookmarked.
     */
    isBookmarked(messageId) {
        return Bookmarks._cache.some(
            (b) => b.message_id === messageId && b.session_id === AppState.currentSessionId
        );
    },

    /**
     * Get bookmark for a message_id in the current session.
     */
    getBookmark(messageId) {
        return Bookmarks._cache.find(
            (b) => b.message_id === messageId && b.session_id === AppState.currentSessionId
        );
    },

    /**
     * Inject a bookmark/star button into an assistant message element.
     * @param {HTMLElement} msgDiv - The .message element
     * @param {number} msgIndex - 0-based index in the messages list
     * @param {string} content - The raw text content
     */
    addBookmarkButton(msgDiv, msgIndex, content) {
        const body = msgDiv.querySelector(".message-body");
        if (!body || body.querySelector(".btn-bookmark-msg")) return;

        const isMarked = Bookmarks.isBookmarked(msgIndex);

        const btn = document.createElement("button");
        btn.className = `btn-bookmark-msg ${isMarked ? "bookmarked" : ""}`;
        btn.title = isMarked ? "Remove bookmark" : "Bookmark this response";
        btn.innerHTML = `<span class="material-icons-round">${isMarked ? "bookmark" : "bookmark_border"}</span>`;

        btn.addEventListener("click", async () => {
            if (btn.classList.contains("bookmarked")) {
                const bm = Bookmarks.getBookmark(msgIndex);
                if (bm) await Bookmarks.removeBookmark(bm.id);
                btn.classList.remove("bookmarked");
                btn.title = "Bookmark this response";
                btn.querySelector(".material-icons-round").textContent = "bookmark_border";
            } else {
                await Bookmarks.addBookmark(content, msgIndex);
                btn.classList.add("bookmarked");
                btn.title = "Remove bookmark";
                btn.querySelector(".material-icons-round").textContent = "bookmark";
            }
        });

        // Insert before action buttons
        const actions = body.querySelector(".message-actions");
        if (actions) {
            body.insertBefore(btn, actions);
        } else {
            body.appendChild(btn);
        }
    },

    /**
     * Switch between History and Bookmarks tabs in sidebar.
     */
    switchTab(tab) {
        Bookmarks._sidebarTab = tab;
        const historyTab = document.getElementById("tab-history");
        const bookmarksTab = document.getElementById("tab-bookmarks");
        const historyList = document.getElementById("history-list");
        const bookmarksList = document.getElementById("bookmarks-list");

        if (!historyTab || !bookmarksTab) return;

        if (tab === "bookmarks") {
            historyTab.classList.remove("active");
            bookmarksTab.classList.add("active");
            if (historyList) historyList.classList.add("hidden");
            if (bookmarksList) bookmarksList.classList.remove("hidden");
            Bookmarks.renderBookmarksList();
        } else {
            historyTab.classList.add("active");
            bookmarksTab.classList.remove("active");
            if (historyList) historyList.classList.remove("hidden");
            if (bookmarksList) bookmarksList.classList.add("hidden");
        }
    },

    /**
     * Render the bookmarks list in the sidebar.
     */
    renderBookmarksList() {
        const list = document.getElementById("bookmarks-list");
        if (!list) return;

        if (Bookmarks._cache.length === 0) {
            list.innerHTML = `
                <div class="bookmarks-empty">
                    <span class="material-icons-round">bookmark_border</span>
                    <p>No bookmarks yet</p>
                    <span>Star AI responses to save them here</span>
                </div>`;
            return;
        }

        let html = "";
        Bookmarks._cache.forEach((bm) => {
            const preview = (bm.content || "").substring(0, 120).replace(/\n/g, " ");
            const date = bm.created_at ? new Date(bm.created_at).toLocaleDateString() : "";
            html += `
                <div class="bookmark-item" data-bookmark-id="${bm.id}" data-session-id="${bm.session_id}">
                    <div class="bookmark-item-content">
                        <div class="bookmark-item-preview">${Utils.escapeHtml(preview)}…</div>
                        <div class="bookmark-item-meta">${date}</div>
                    </div>
                    <button class="bookmark-item-delete" title="Remove bookmark">
                        <span class="material-icons-round">close</span>
                    </button>
                </div>`;
        });
        list.innerHTML = html;

        // Attach click handlers
        list.querySelectorAll(".bookmark-item").forEach((el) => {
            el.querySelector(".bookmark-item-delete").addEventListener("click", (e) => {
                e.stopPropagation();
                Bookmarks.removeBookmark(parseInt(el.dataset.bookmarkId));
            });
            el.addEventListener("click", () => {
                // Navigate to the session
                const sessionId = el.dataset.sessionId;
                if (sessionId) {
                    Sessions.loadSession(sessionId);
                    Bookmarks.switchTab("history");
                }
            });
        });
    },

    /**
     * Bookmark an entire chat session (via context menu).
     */
    async bookmarkChat(sessionId) {
        if (!sessionId) return;
        if (!AppState.authUser || !AppState.authUser.user_id) {
            Utils.showToast("Sign in to bookmark chats.");
            return;
        }
        try {
            const form = new FormData();
            form.append("session_id", sessionId);
            form.append("user_id", AppState.authUser.user_id);
            form.append("note", "");

            const resp = await fetch("/api/bookmarks/chat", {
                method: "POST",
                body: form,
            });
            const data = await resp.json();
            if (data.id) {
                Bookmarks._cache.unshift(data);
                Utils.showToast("Chat bookmarked!");
                Bookmarks.renderBookmarksList();
            }
        } catch (err) {
            console.error("Failed to bookmark chat:", err);
            Utils.showToast("Failed to bookmark chat.");
        }
    },

    /**
     * Setup sidebar tab listeners.
     */
    setupListeners() {
        const historyTab = document.getElementById("tab-history");
        const bookmarksTab = document.getElementById("tab-bookmarks");
        if (historyTab) historyTab.addEventListener("click", () => Bookmarks.switchTab("history"));
        if (bookmarksTab) bookmarksTab.addEventListener("click", () => Bookmarks.switchTab("bookmarks"));
    },
};
