/* ═══════════════════════════════════════════════
   DOM – All Element References
   ═══════════════════════════════════════════════ */

window.DOM = {
    // Layout
    sidebar:         document.getElementById("sidebar"),
    sidebarToggle:   document.getElementById("sidebar-toggle"),
    chatArea:        document.getElementById("chat-area"),
    welcomeScreen:   document.getElementById("welcome-screen"),
    splitLayout:     document.getElementById("split-layout"),

    // Chat
    msgContainer:    document.getElementById("messages-container"),
    msgList:         document.getElementById("messages"),

    // History
    historyList:     document.getElementById("history-list"),
    searchHistory:   document.getElementById("search-history"),
    btnNewChat:      document.getElementById("btn-new-chat"),

    // Input
    userInput:       document.getElementById("user-input"),
    btnSend:         document.getElementById("btn-send"),
    btnVoice:        document.getElementById("btn-voice"),
    btnUpload:       document.getElementById("btn-upload"),

    // Context menu
    contextMenu:     document.getElementById("context-menu"),
    ctxDelete:       document.getElementById("ctx-delete"),
    ctxBookmarkChat: document.getElementById("ctx-bookmark-chat"),

    // Suggestion chips
    chips:           document.querySelectorAll(".chip"),

    // Video panel
    videoPanel:          document.getElementById("video-panel"),
    videoPlaceholder:    document.getElementById("video-placeholder"),
    videoPlayerWrapper:  document.getElementById("video-player-wrapper"),
    activeYtPlayer:      document.getElementById("active-yt-player"),
    activeVideoTitle:    document.getElementById("active-video-title"),
    recVideoList:        document.getElementById("rec-video-list"),

    // File panel
    filePanel:           document.getElementById("file-panel"),
    filePreviewList:     document.getElementById("file-preview-list"),

    // Upload popup
    uploadPopupOverlay:  document.getElementById("upload-popup-overlay"),
    uploadPopupClose:    document.getElementById("upload-popup-close"),
    uploadDropzone:      document.getElementById("upload-dropzone"),
    uploadBrowseBtn:     document.getElementById("upload-browse-btn"),
    uploadFileInput:     document.getElementById("upload-file-input"),
    uploadFileList:      document.getElementById("upload-file-list"),
    uploadConfirmBtn:    document.getElementById("upload-confirm-btn"),

    // Staged files
    stagedFilesEl:       document.getElementById("staged-files"),
    stagedFilesInner:    document.getElementById("staged-files-inner"),
    clearStagedFiles:    document.getElementById("clear-staged-files"),

    // Model modal
    modelModalOverlay:   document.getElementById("model-modal-overlay"),
    modelModalClose:     document.getElementById("model-modal-close"),
    modelOptions:        document.querySelectorAll(".model-option"),

    // API-key modal
    apikeyModalOverlay:  document.getElementById("apikey-modal-overlay"),
    apikeyModalClose:    document.getElementById("apikey-modal-close"),
    apikeyModalTitle:    document.getElementById("apikey-modal-title"),
    apikeyModalDesc:     document.getElementById("apikey-modal-desc"),
    apikeyInput:         document.getElementById("apikey-input"),
    apikeyToggleVis:     document.getElementById("apikey-toggle-vis"),
    apikeySubmit:        document.getElementById("apikey-submit"),
    apikeyError:         document.getElementById("apikey-error"),

    // Model bar
    modelBar:            document.getElementById("model-bar"),
    modelBarBtn:         document.getElementById("model-bar-btn"),
    modelBarLogo:        document.getElementById("model-bar-logo"),
    modelBarName:        document.getElementById("model-bar-name"),
};
