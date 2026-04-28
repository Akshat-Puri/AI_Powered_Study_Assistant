/* ═══════════════════════════════════════════════
   State – All Application State Variables
   ═══════════════════════════════════════════════ */

window.AppState = {
    currentSessionId:   null,
    sessions:           [],
    isLoading:          false,
    contextTarget:      null,       // session id for context-menu delete
    recognition:        null,       // SpeechRecognition instance

    // Model / key state (session-only, never persisted)
    activeProvider:     null,       // "openai" | "gemini" | "claude" | null
    activeApiKey:       null,       // user-supplied key (string)
    modalResolve:       null,       // promise resolver for modal flow
    isSwitchingModel:   false,      // true when switching mid-conversation

    // Video state
    currentVideos:      [],         // array of video objects from last response
    activeVideoId:      null,       // currently playing video id

    // File upload state
    stagedFiles:        [],         // File objects staged for upload
    pendingUploadFiles: [],         // files in the upload popup before confirm
    isFileMode:         false,      // true when files are attached to current message

    // Fullscreen state
    isContainedFullscreen: false,

    // Auth state
    authUser:  null,   // { user_id, email, display_name, avatar_url, auth_provider }
    authToken: null,   // session token string
    isGuestMode: false, // true when user chose "Start without signing in"
};
