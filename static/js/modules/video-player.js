/* ═══════════════════════════════════════════════
   Video Player – Panel Management, YT Controls,
   Contained Fullscreen
   ═══════════════════════════════════════════════ */

// ── YT Player State ─────────────────────────────
const ytPlayers = {};   // track play/pause state per key ("active")
const ytTimes = {};     // estimated playback positions

window.VideoPlayer = {
    resetVideoPanel() {
        AppState.currentVideos = [];
        AppState.activeVideoId = null;
        DOM.videoPlaceholder.classList.remove("hidden");
        DOM.videoPlayerWrapper.classList.add("hidden");
        DOM.activeYtPlayer.src = "";
        DOM.activeVideoTitle.textContent = "";
        DOM.recVideoList.innerHTML = "";
    },

    populateVideoPanel(videos) {
        AppState.currentVideos = videos || [];

        if (AppState.currentVideos.length === 0) {
            VideoPlayer.resetVideoPanel();
            return;
        }

        VideoPlayer.playVideoInPanel(AppState.currentVideos[0]);
        VideoPlayer.renderRecommendedList();
    },

    playVideoInPanel(video) {
        if (!video || !video.video_id) return;

        AppState.activeVideoId = video.video_id;
        DOM.videoPlaceholder.classList.add("hidden");
        DOM.videoPlayerWrapper.classList.remove("hidden");

        DOM.activeVideoTitle.textContent = video.title || "YouTube Video";
        DOM.activeYtPlayer.src = `https://www.youtube.com/embed/${video.video_id}?enablejsapi=1&rel=0&modestbranding=1&autoplay=1`;

        ytPlayers["active"] = false;
        const playIcon = document.getElementById("play-icon-active");
        if (playIcon) playIcon.textContent = "play_arrow";

        VideoPlayer.renderRecommendedList();
    },

    renderRecommendedList() {
        DOM.recVideoList.innerHTML = "";

        AppState.currentVideos.forEach((vid) => {
            const item = document.createElement("div");
            item.className = "rec-video-item" + (vid.video_id === AppState.activeVideoId ? " active" : "");
            item.innerHTML = `
                <img class="rec-video-thumb" src="${Utils.escapeHtml(vid.thumbnail)}" alt="" loading="lazy" />
                <div class="rec-video-info">
                    <div class="rec-video-title">${Utils.escapeHtml(vid.title)}</div>
                    <div class="rec-video-meta">${Utils.escapeHtml(vid.channel || "")}${vid.views ? " · " + Utils.escapeHtml(vid.views) : ""}</div>
                    <div class="rec-video-playing">
                        <span class="material-icons-round">equalizer</span>
                        Now playing
                    </div>
                </div>
            `;
            item.addEventListener("click", () => {
                VideoPlayer.playVideoInPanel(vid);
            });
            DOM.recVideoList.appendChild(item);
        });
    },

    toggleContainedFullscreen() {
        const panel = document.getElementById("video-panel");
        const chatArea = document.getElementById("chat-area");
        const icon = document.getElementById("fullscreen-icon");
        if (!panel || !chatArea) return;

        AppState.isContainedFullscreen = !AppState.isContainedFullscreen;

        if (AppState.isContainedFullscreen) {
            panel.classList.add("video-contained-fullscreen");
            chatArea.classList.add("chat-area-has-fullscreen");
            if (icon) icon.textContent = "fullscreen_exit";
        } else {
            panel.classList.remove("video-contained-fullscreen");
            chatArea.classList.remove("chat-area-has-fullscreen");
            if (icon) icon.textContent = "fullscreen";
        }
    },
};

// ── YouTube postMessage Controls ────────────────
window.ytCommand = function (key, action, value) {
    const iframe = document.getElementById("active-yt-player");
    if (!iframe || !iframe.src) return;

    switch (action) {
        case "toggle": {
            const playing = ytPlayers[key] || false;
            const cmd = playing ? "pauseVideo" : "playVideo";
            iframe.contentWindow.postMessage(
                JSON.stringify({ event: "command", func: cmd, args: [] }),
                "*"
            );
            ytPlayers[key] = !playing;
            const icon = document.getElementById(`play-icon-${key}`);
            if (icon) icon.textContent = playing ? "play_arrow" : "pause";
            break;
        }
        case "seekBack":
            iframe.contentWindow.postMessage(
                JSON.stringify({ event: "command", func: "seekTo", args: [(ytTimes[key] || 0) - 10, true] }),
                "*"
            );
            break;
        case "seekFwd":
            iframe.contentWindow.postMessage(
                JSON.stringify({ event: "command", func: "seekTo", args: [(ytTimes[key] || 0) + 10, true] }),
                "*"
            );
            break;
        case "volume":
            iframe.contentWindow.postMessage(
                JSON.stringify({ event: "command", func: "setVolume", args: [parseInt(value)] }),
                "*"
            );
            break;
        case "fullscreen":
            VideoPlayer.toggleContainedFullscreen();
            break;
    }
};

// Escape key exits contained fullscreen
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && AppState.isContainedFullscreen) {
        e.preventDefault();
        VideoPlayer.toggleContainedFullscreen();
    }
});

// Periodically estimate playback position
setInterval(() => {
    Object.keys(ytPlayers).forEach((id) => {
        if (ytPlayers[id]) {
            ytTimes[id] = (ytTimes[id] || 0) + 1;
        }
    });
}, 1000);
