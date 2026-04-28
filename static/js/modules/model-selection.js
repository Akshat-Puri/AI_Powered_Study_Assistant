/* ═══════════════════════════════════════════════
   Model Selection – Modal & API Key Flow
   ═══════════════════════════════════════════════ */

window.ModelSelection = {
    openModelModal() {
        DOM.modelModalOverlay.classList.remove("hidden");
    },

    closeModelModal() {
        DOM.modelModalOverlay.classList.add("hidden");
    },

    openApiKeyModal(provider) {
        const meta = PROVIDERS[provider];
        DOM.apikeyModalTitle.textContent = `Enter ${meta.name} API Key`;
        DOM.apikeyModalDesc.textContent = `Paste your ${meta.name} API key below. It is only used for this session and is never stored on the server.`;
        DOM.apikeyInput.placeholder = meta.placeholder;
        DOM.apikeyInput.value = "";
        DOM.apikeyInput.type = "password";
        DOM.apikeyError.classList.add("hidden");
        DOM.apikeyToggleVis.querySelector(".material-icons-round").textContent = "visibility";
        DOM.apikeyModalOverlay.classList.remove("hidden");
        DOM.apikeyModalOverlay.dataset.provider = provider;
        setTimeout(() => DOM.apikeyInput.focus(), 100);
    },

    closeApiKeyModal() {
        DOM.apikeyModalOverlay.classList.add("hidden");
        AppState.isSwitchingModel = false;
    },

    submitApiKey() {
        const key = DOM.apikeyInput.value.trim();
        if (!key) {
            DOM.apikeyError.classList.remove("hidden");
            return;
        }
        DOM.apikeyError.classList.add("hidden");
        const provider = DOM.apikeyModalOverlay.dataset.provider;
        AppState.activeProvider = provider;
        AppState.activeApiKey = key;
        ModelSelection.closeApiKeyModal();
        ModelSelection.updateModelBar();

        // If this was a fresh "New Chat" (not switching), clear chat UI
        if (!AppState.isSwitchingModel) {
            AppState.currentSessionId = null;
            DOM.msgList.innerHTML = "";
            DOM.welcomeScreen.classList.remove("hidden");
            DOM.splitLayout.classList.add("hidden");
            VideoPlayer.resetVideoPanel();
            Sessions.renderHistory();
            DOM.userInput.focus();
        }
        AppState.isSwitchingModel = false;
    },

    updateModelBar() {
        if (!AppState.activeProvider) {
            DOM.modelBar.classList.add("hidden");
            return;
        }
        const meta = PROVIDERS[AppState.activeProvider];
        DOM.modelBarLogo.src = meta.logo;
        DOM.modelBarLogo.alt = meta.name;
        DOM.modelBarName.textContent = meta.name;
        DOM.modelBar.classList.remove("hidden");
        DOM.modelBar.style.setProperty("--provider-color", meta.color);
    },

    setupListeners() {
        DOM.modelModalClose.addEventListener("click", ModelSelection.closeModelModal);
        DOM.modelModalOverlay.addEventListener("click", (e) => {
            if (e.target === DOM.modelModalOverlay) ModelSelection.closeModelModal();
        });
        DOM.modelOptions.forEach((btn) => {
            btn.addEventListener("click", () => {
                const provider = btn.dataset.provider;
                ModelSelection.closeModelModal();
                ModelSelection.openApiKeyModal(provider);
            });
        });

        // API key modal
        DOM.apikeyModalClose.addEventListener("click", ModelSelection.closeApiKeyModal);
        DOM.apikeyModalOverlay.addEventListener("click", (e) => {
            if (e.target === DOM.apikeyModalOverlay) ModelSelection.closeApiKeyModal();
        });
        DOM.apikeyToggleVis.addEventListener("click", () => {
            const isHidden = DOM.apikeyInput.type === "password";
            DOM.apikeyInput.type = isHidden ? "text" : "password";
            DOM.apikeyToggleVis.querySelector(".material-icons-round").textContent =
                isHidden ? "visibility_off" : "visibility";
        });
        DOM.apikeySubmit.addEventListener("click", ModelSelection.submitApiKey);
        DOM.apikeyInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") ModelSelection.submitApiKey();
        });

        // Model bar (click to switch)
        DOM.modelBarBtn.addEventListener("click", () => {
            AppState.isSwitchingModel = true;
            ModelSelection.openModelModal();
        });
    },
};
