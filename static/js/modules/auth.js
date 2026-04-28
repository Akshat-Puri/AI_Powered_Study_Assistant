/* ═══════════════════════════════════════════════
   Auth – User Authentication (Email + OAuth)
   Login, Register, Profile, Token Management
   ═══════════════════════════════════════════════ */

window.Auth = {
    /**
     * Get the stored auth token.
     */
    getToken() {
        return localStorage.getItem("auth_token") || null;
    },

    /**
     * Get stored user data.
     */
    getUser() {
        try {
            return JSON.parse(localStorage.getItem("auth_user") || "null");
        } catch {
            return null;
        }
    },

    /**
     * Save auth data to localStorage.
     */
    _save(token, user) {
        localStorage.setItem("auth_token", token);
        localStorage.setItem("auth_user", JSON.stringify(user));
        AppState.authUser = user;
        AppState.authToken = token;
        AppState.isGuestMode = false;
        Auth.updateUI();
        // Reload user's sessions and bookmarks after login
        Sessions.loadSessions();
        Bookmarks.loadBookmarks();
    },

    /**
     * Clear auth data.
     */
    _clear() {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
        AppState.authUser = null;
        AppState.authToken = null;
        AppState.isGuestMode = false;
        Auth.updateUI();
        // Clear history and bookmarks on logout
        AppState.sessions = [];
        AppState.currentSessionId = null;
        Sessions.renderHistory();
        Bookmarks._cache = [];
        Bookmarks.renderBookmarksList();
        // Reset chat area to welcome screen
        DOM.msgList.innerHTML = "";
        DOM.welcomeScreen.classList.remove("hidden");
        DOM.splitLayout.classList.add("hidden");
        DOM.modelBar.classList.add("hidden");
        AppState.activeProvider = null;
        AppState.activeApiKey = null;
    },

    /**
     * Register a new user via email + password.
     */
    async register(email, password, displayName) {
        try {
            const resp = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password, display_name: displayName }),
            });
            const data = await resp.json();

            if (!resp.ok) {
                return { error: data.detail || "Registration failed" };
            }

            Auth._save(data.token, {
                user_id: data.user_id,
                email: data.email,
                display_name: data.display_name,
                avatar_url: data.avatar_url,
                auth_provider: data.auth_provider,
            });
            return { ok: true };
        } catch (err) {
            console.error("Registration error:", err);
            return { error: "Network error" };
        }
    },

    /**
     * Login with email + password.
     */
    async login(email, password) {
        try {
            const resp = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
            });
            const data = await resp.json();

            if (!resp.ok) {
                return { error: data.detail || "Login failed" };
            }

            Auth._save(data.token, {
                user_id: data.user_id,
                email: data.email,
                display_name: data.display_name,
                avatar_url: data.avatar_url,
                auth_provider: data.auth_provider,
            });
            return { ok: true };
        } catch (err) {
            console.error("Login error:", err);
            return { error: "Network error" };
        }
    },

    /**
     * OAuth login – post user info extracted from the OAuth flow.
     */
    async oauthLogin(provider, email, displayName, oauthId, avatarUrl) {
        try {
            const form = new FormData();
            form.append("provider", provider);
            form.append("email", email);
            form.append("display_name", displayName || "");
            form.append("oauth_id", oauthId || "");
            form.append("avatar_url", avatarUrl || "");

            const resp = await fetch("/api/auth/oauth", {
                method: "POST",
                body: form,
            });
            const data = await resp.json();

            if (!resp.ok) {
                return { error: data.detail || "OAuth login failed" };
            }

            Auth._save(data.token, {
                user_id: data.user_id,
                email: data.email,
                display_name: data.display_name,
                avatar_url: data.avatar_url,
                auth_provider: data.auth_provider,
            });
            return { ok: true };
        } catch (err) {
            console.error("OAuth error:", err);
            return { error: "Network error" };
        }
    },

    /**
     * Logout.
     */
    async logout() {
        const token = Auth.getToken();
        if (token) {
            try {
                const form = new FormData();
                form.append("token", token);
                await fetch("/api/auth/logout", { method: "POST", body: form });
            } catch {}
        }
        Auth._clear();
        Utils.showToast("Logged out.");
    },

    /**
     * Restore session on page load from localStorage.
     */
    async restoreSession() {
        const token = Auth.getToken();
        const user = Auth.getUser();
        if (token && user) {
            AppState.authToken = token;
            AppState.authUser = user;
            Auth.updateUI();
        }
    },

    /**
     * Update the UI based on auth state.
     */
    updateUI() {
        const loginBtn = document.getElementById("btn-auth-login");
        const userBadge = document.getElementById("auth-user-badge");

        if (!loginBtn || !userBadge) return;

        if (AppState.authUser) {
            loginBtn.classList.add("hidden");
            userBadge.classList.remove("hidden");
            const nameEl = userBadge.querySelector(".auth-user-name");
            const avatarEl = userBadge.querySelector(".auth-user-avatar");
            if (nameEl) nameEl.textContent = AppState.authUser.display_name || AppState.authUser.email;
            if (avatarEl) {
                if (AppState.authUser.avatar_url) {
                    avatarEl.innerHTML = `<img src="${AppState.authUser.avatar_url}" alt="avatar" />`;
                } else {
                    const initial = (AppState.authUser.display_name || AppState.authUser.email || "U")[0].toUpperCase();
                    avatarEl.innerHTML = `<span>${initial}</span>`;
                }
            }
        } else {
            loginBtn.classList.remove("hidden");
            userBadge.classList.add("hidden");
        }
    },

    /**
     * Show the auth modal (login/register).
     */
    showAuthModal(mode) {
        const old = document.querySelector(".auth-overlay");
        if (old) old.remove();

        mode = mode || "login";

        const overlay = document.createElement("div");
        overlay.className = "auth-overlay";
        overlay.innerHTML = `
            <div class="auth-modal">
                <div class="auth-modal-header">
                    <h3>${mode === "login" ? "Sign In" : "Create Account"}</h3>
                    <button class="auth-modal-close">
                        <span class="material-icons-round">close</span>
                    </button>
                </div>
                <div class="auth-modal-body">
                    <div class="auth-tabs">
                        <button class="auth-tab ${mode === "login" ? "active" : ""}" data-tab="login">Sign In</button>
                        <button class="auth-tab ${mode === "register" ? "active" : ""}" data-tab="register">Register</button>
                    </div>

                    <form class="auth-form" id="auth-form">
                        <div class="auth-field auth-name-field ${mode === "login" ? "hidden" : ""}">
                            <label>Display Name</label>
                            <input type="text" id="auth-name" placeholder="Your name" autocomplete="name" />
                        </div>
                        <div class="auth-field">
                            <label>Email</label>
                            <input type="email" id="auth-email" placeholder="you@example.com" autocomplete="email" required />
                        </div>
                        <div class="auth-field">
                            <label>Password</label>
                            <input type="password" id="auth-password" placeholder="••••••••" autocomplete="current-password" required />
                        </div>
                        <div class="auth-error hidden" id="auth-error"></div>
                        <button type="submit" class="primary-btn auth-submit-btn">
                            ${mode === "login" ? "Sign In" : "Create Account"}
                        </button>
                    </form>

                    <div class="auth-divider"><span>or continue with</span></div>

                    <div class="auth-oauth-buttons">
                        <button class="auth-oauth-btn" data-provider="google">
                            <svg viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
                            Google
                        </button>
                        <button class="auth-oauth-btn" data-provider="github">
                            <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
                            GitHub
                        </button>
                    </div>
                </div>
            </div>`;

        document.body.appendChild(overlay);

        let currentMode = mode;

        // Close
        overlay.querySelector(".auth-modal-close").addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) overlay.remove();
        });

        // Tab switching
        overlay.querySelectorAll(".auth-tab").forEach((tab) => {
            tab.addEventListener("click", () => {
                currentMode = tab.dataset.tab;
                overlay.querySelectorAll(".auth-tab").forEach((t) => t.classList.remove("active"));
                tab.classList.add("active");

                const nameField = overlay.querySelector(".auth-name-field");
                const submitBtn = overlay.querySelector(".auth-submit-btn");

                // Clear all input fields and error when switching tabs
                overlay.querySelector("#auth-email").value = "";
                overlay.querySelector("#auth-password").value = "";
                overlay.querySelector("#auth-name").value = "";
                const errorEl = overlay.querySelector("#auth-error");
                errorEl.textContent = "";
                errorEl.classList.add("hidden");

                if (currentMode === "register") {
                    nameField.classList.remove("hidden");
                    submitBtn.textContent = "Create Account";
                } else {
                    nameField.classList.add("hidden");
                    submitBtn.textContent = "Sign In";
                }
            });
        });

        // Form submit
        overlay.querySelector("#auth-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = overlay.querySelector("#auth-email").value.trim();
            const password = overlay.querySelector("#auth-password").value;
            const name = overlay.querySelector("#auth-name").value.trim();
            const errorEl = overlay.querySelector("#auth-error");

            if (!email || !password) {
                errorEl.textContent = "Please fill in all fields.";
                errorEl.classList.remove("hidden");
                return;
            }

            // Clear previous error before attempting
            errorEl.textContent = "";
            errorEl.classList.add("hidden");

            let result;
            if (currentMode === "login") {
                result = await Auth.login(email, password);
            } else {
                result = await Auth.register(email, password, name);
            }

            if (result.error) {
                errorEl.textContent = result.error;
                errorEl.classList.remove("hidden");
            } else {
                // Clear fields before closing
                overlay.querySelector("#auth-email").value = "";
                overlay.querySelector("#auth-password").value = "";
                overlay.querySelector("#auth-name").value = "";
                overlay.remove();
                Utils.showToast(`Welcome, ${AppState.authUser.display_name || email}!`);
            }
        });

        // OAuth buttons (demo: prompts for email since we don't have real OAuth setup)
        overlay.querySelectorAll(".auth-oauth-btn").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const provider = btn.dataset.provider;
                // In a real implementation, this would redirect to OAuth provider.
                // For demo, show a simple prompt.
                const email = prompt(`Enter your ${provider} email for demo OAuth:`);
                if (!email) return;

                const result = await Auth.oauthLogin(provider, email, email.split("@")[0], "", "");
                if (result.error) {
                    Utils.showToast(result.error);
                } else {
                    overlay.remove();
                    Utils.showToast(`Welcome, ${AppState.authUser.display_name || email}!`);
                }
            });
        });
    },

    /**
     * Show the "Sign in or continue as guest?" popup.
     * Returns a promise that resolves to "signin" | "guest" | "cancel".
     */
    showGuestChoicePopup() {
        return new Promise((resolve) => {
            const old = document.querySelector(".guest-choice-overlay");
            if (old) old.remove();

            const overlay = document.createElement("div");
            overlay.className = "guest-choice-overlay";
            overlay.innerHTML = `
                <div class="guest-choice-modal">
                    <div class="guest-choice-icon">
                        <span class="material-icons-round">account_circle</span>
                    </div>
                    <h3>Sign in to save your chats</h3>
                    <p>Sign in to save your chat history, bookmarks, and flashcards. Or continue as a guest — but your data won't be saved.</p>
                    <div class="guest-choice-actions">
                        <button class="primary-btn guest-choice-signin">
                            <span class="material-icons-round">login</span>
                            Sign In
                        </button>
                        <button class="guest-choice-guest">
                            Start without signing in
                        </button>
                    </div>
                </div>`;

            document.body.appendChild(overlay);

            const cleanup = (result) => {
                overlay.remove();
                resolve(result);
            };

            overlay.querySelector(".guest-choice-signin").addEventListener("click", () => cleanup("signin"));
            overlay.querySelector(".guest-choice-guest").addEventListener("click", () => cleanup("guest"));
            overlay.addEventListener("click", (e) => {
                if (e.target === overlay) cleanup("cancel");
            });
        });
    },

    /**
     * Show a sliding warning banner that chats won't be saved.
     */
    showGuestWarning() {
        const old = document.querySelector(".guest-warning-toast");
        if (old) old.remove();

        const toast = document.createElement("div");
        toast.className = "guest-warning-toast";
        toast.innerHTML = `
            <span class="material-icons-round">warning_amber</span>
            <div>
                <strong>Guest mode</strong> — Your chat will not be saved once you leave.
                Sign in to keep your chat history and bookmarks.
            </div>`;

        document.body.appendChild(toast);

        // Trigger slide-in animation
        requestAnimationFrame(() => toast.classList.add("visible"));

        // Auto-dismiss after 5s
        setTimeout(() => {
            toast.classList.remove("visible");
            setTimeout(() => toast.remove(), 400);
        }, 5000);
    },

    /**
     * Gate function: checks auth state before sending a message.
     * Returns true if the user can proceed (signed in or chose guest).
     */
    async ensureAuthOrGuest() {
        // Already signed in — proceed
        if (AppState.authUser) return true;
        // Already in guest mode — proceed
        if (AppState.isGuestMode) return true;

        // Show choice popup
        const choice = await Auth.showGuestChoicePopup();
        if (choice === "signin") {
            Auth.showAuthModal("login");
            return false;  // will send after login
        } else if (choice === "guest") {
            AppState.isGuestMode = true;
            Auth.showGuestWarning();
            return true;
        }
        return false;  // cancelled
    },

    /**
     * Setup listeners for auth UI elements.
     */
    setupListeners() {
        const loginBtn = document.getElementById("btn-auth-login");
        if (loginBtn) {
            loginBtn.addEventListener("click", () => Auth.showAuthModal("login"));
        }

        const userBadge = document.getElementById("auth-user-badge");
        if (userBadge) {
            userBadge.addEventListener("click", () => {
                // Show a small dropdown or just logout
                if (confirm("Sign out?")) Auth.logout();
            });
        }
    },
};
