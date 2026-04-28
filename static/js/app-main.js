/* ═══════════════════════════════════════════════
   AI Study Assistant – Application Entry Point
   Initializes all modules and wires event listeners.

   Load order (in HTML):
     1.  config.js       – PROVIDERS, marked config
     2.  state.js        – AppState
     3.  dom.js          – DOM references
     4.  utils.js        – Shared helpers, ContextMenu
     5.  theme.js        – Light/dark theme toggle
     6.  model-selection.js
     7.  file-upload.js
     8.  video-player.js
     9.  sessions.js
    10.  flashcards.js   – Flashcard generation & review
    11.  summary.js      – Session summarization & export
    12.  message-actions.js – Edit & regenerate
    13.  streaming.js    – SSE streaming
    14.  messaging.js
    15.  voice-input.js
    16.  shortcuts.js    – Keyboard shortcuts
    17.  quiz.js         – Quiz mode
    18.  mindmap.js      – D3.js mind map
    19.  bookmarks.js    – Bookmarked responses
    20.  auth.js         – Authentication
    21.  app-main.js     – THIS FILE (init + event wiring)
   ═══════════════════════════════════════════════ */

document.addEventListener("DOMContentLoaded", () => {
    // Theme (must be first for instant visual)
    Theme.init();
    Theme.setupListeners();

    // Auth: restore session + wire listeners
    Auth.restoreSession();
    Auth.setupListeners();

    // Load data
    Sessions.loadSessions();
    Bookmarks.loadBookmarks();

    // Setup component listeners
    setupCoreListeners();
    ModelSelection.setupListeners();
    FileUpload.setupListeners();
    VoiceInput.setup();
    Shortcuts.init();
    Bookmarks.setupListeners();

    // Auto-resize textarea on load
    Utils.autoResizeTextarea();
});

// ── Core Listeners (not owned by any single module) ──
function setupCoreListeners() {
    // Send message
    DOM.btnSend.addEventListener("click", Messaging.sendMessage);
    DOM.userInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            Messaging.sendMessage();
        }
    });
    DOM.userInput.addEventListener("input", () => {
        Utils.updateSendButton();
        Utils.autoResizeTextarea();
    });

    // New chat
    DOM.btnNewChat.addEventListener("click", Sessions.startNewChat);

    // Summarize session
    document.getElementById("btn-summarize").addEventListener("click", Summary.summarizeSession);

    // Flashcards review
    document.getElementById("btn-flashcards").addEventListener("click", Flashcards.showSessionFlashcards);

    // Quiz button
    document.getElementById("btn-quiz").addEventListener("click", () => Quiz.generate());

    // Mind Map button
    document.getElementById("btn-mindmap").addEventListener("click", () => MindMap.generate());

    // Sidebar toggle (mobile)
    DOM.sidebarToggle.addEventListener("click", () => {
        DOM.sidebar.classList.toggle("open");
    });
    document.addEventListener("click", (e) => {
        if (window.innerWidth <= 768 &&
            DOM.sidebar.classList.contains("open") &&
            !DOM.sidebar.contains(e.target) &&
            e.target !== DOM.sidebarToggle &&
            !DOM.sidebarToggle.contains(e.target)) {
            DOM.sidebar.classList.remove("open");
        }
    });

    // Suggestion chips
    DOM.chips.forEach((chip) => {
        chip.addEventListener("click", () => {
            DOM.userInput.value = chip.dataset.query;
            DOM.btnSend.disabled = false;
            Utils.autoResizeTextarea();
            Messaging.sendMessage();
        });
    });

    // Search in history
    DOM.searchHistory.addEventListener("input", Sessions.filterHistory);

    // Context menu
    document.addEventListener("click", () => ContextMenu.hide());
    document.addEventListener("contextmenu", (e) => {
        if (!e.target.closest(".history-item")) ContextMenu.hide();
    });
    DOM.ctxDelete.addEventListener("click", () => {
        if (AppState.contextTarget) Sessions.deleteSession(AppState.contextTarget);
        ContextMenu.hide();
    });
    DOM.ctxBookmarkChat.addEventListener("click", () => {
        if (AppState.contextTarget) Bookmarks.bookmarkChat(AppState.contextTarget);
        ContextMenu.hide();
    });
}
