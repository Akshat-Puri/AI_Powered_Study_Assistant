/* ═══════════════════════════════════════════════
   Voice Input – Web Speech API Integration
   ═══════════════════════════════════════════════ */

window.VoiceInput = {
    setup() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            DOM.btnVoice.title = "Voice input not supported in this browser";
            DOM.btnVoice.style.opacity = "0.3";
            DOM.btnVoice.style.cursor = "not-allowed";
            return;
        }

        AppState.recognition = new SpeechRecognition();
        AppState.recognition.continuous = false;
        AppState.recognition.interimResults = true;
        AppState.recognition.lang = "en-US";

        let isRecording = false;

        DOM.btnVoice.addEventListener("click", () => {
            if (isRecording) {
                AppState.recognition.stop();
                return;
            }
            AppState.recognition.start();
        });

        AppState.recognition.onstart = () => {
            isRecording = true;
            DOM.btnVoice.classList.add("recording");
            DOM.btnVoice.querySelector(".material-icons-round").textContent = "mic_off";
        };

        AppState.recognition.onresult = (event) => {
            let transcript = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            DOM.userInput.value = transcript;
            DOM.btnSend.disabled = !transcript.trim();
            Utils.autoResizeTextarea();
        };

        AppState.recognition.onend = () => {
            isRecording = false;
            DOM.btnVoice.classList.remove("recording");
            DOM.btnVoice.querySelector(".material-icons-round").textContent = "mic";
        };

        AppState.recognition.onerror = (event) => {
            console.warn("Speech recognition error:", event.error);
            isRecording = false;
            DOM.btnVoice.classList.remove("recording");
            DOM.btnVoice.querySelector(".material-icons-round").textContent = "mic";
        };
    },
};
