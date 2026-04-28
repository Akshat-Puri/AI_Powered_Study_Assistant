/* ═══════════════════════════════════════════════
   Flashcards – Generation, Review (Leitner),
   Persistent via API
   ═══════════════════════════════════════════════ */

window.Flashcards = {
    /**
     * Generate flashcards from a response text via the API.
     */
    async generate(responseText) {
        if (!AppState.activeProvider || !AppState.activeApiKey) {
            Utils.showToast("Please select a model and enter an API key first.");
            return;
        }
        if (!AppState.currentSessionId) {
            Utils.showToast("No active session for flashcards.");
            return;
        }

        Utils.showToast("Generating flashcards…");

        try {
            const resp = await fetch("/api/flashcards/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    response_text: responseText,
                    session_id: AppState.currentSessionId,
                    model_provider: AppState.activeProvider,
                    api_key: AppState.activeApiKey,
                }),
            });
            const data = await resp.json();
            if (data.cards && data.cards.length > 0) {
                Flashcards.showReviewPanel(data.cards);
            } else {
                Utils.showToast("Could not generate flashcards from this response.");
            }
        } catch (err) {
            console.error("Flashcard generation failed:", err);
            Utils.showToast("Failed to generate flashcards.");
        }
    },

    /**
     * Load and show all flashcards for the current session.
     */
    async showSessionFlashcards() {
        if (!AppState.currentSessionId) {
            Utils.showToast("No active session.");
            return;
        }
        try {
            const resp = await fetch(`/api/flashcards/${AppState.currentSessionId}`);
            const data = await resp.json();
            if (data.cards && data.cards.length > 0) {
                Flashcards.showReviewPanel(data.cards);
            } else {
                Utils.showToast("No flashcards yet. Generate some from an AI response!");
            }
        } catch (err) {
            console.error("Failed to load flashcards:", err);
        }
    },

    /**
     * Open the flashcard review panel/modal.
     */
    showReviewPanel(cards) {
        // Remove old overlay if exists
        const old = document.querySelector(".flashcard-overlay");
        if (old) old.remove();

        const overlay = document.createElement("div");
        overlay.className = "flashcard-overlay";

        const dueCards = cards.filter((c) => {
            if (!c.next_review) return true;
            return new Date(c.next_review) <= new Date();
        });

        let bodyHtml = "";
        if (cards.length === 0) {
            bodyHtml = `
                <div class="flashcard-empty">
                    <span class="material-icons-round">style</span>
                    <p>No flashcards yet.</p>
                </div>`;
        } else {
            bodyHtml = `<div class="flashcard-counter">${dueCards.length} due for review · ${cards.length} total</div>`;
            cards.forEach((card) => {
                const isDue = !card.next_review || new Date(card.next_review) <= new Date();
                bodyHtml += `
                    <div class="flashcard${isDue ? "" : " reviewed"}" data-card-id="${card.id}">
                        <span class="flashcard-box">Box ${card.box}</span>
                        <div class="flashcard-question">
                            <span class="material-icons-round">help_outline</span>
                            <span>${Utils.escapeHtml(card.question)}</span>
                        </div>
                        <div class="flashcard-hint">Click to reveal answer</div>
                        <div class="flashcard-answer">${Utils.escapeHtml(card.answer)}</div>
                        <div class="flashcard-review-btns">
                            <button class="btn-incorrect" data-card-id="${card.id}" data-correct="false">
                                <span class="material-icons-round" style="font-size:14px;vertical-align:middle">close</span>
                                Wrong
                            </button>
                            <button class="btn-correct" data-card-id="${card.id}" data-correct="true">
                                <span class="material-icons-round" style="font-size:14px;vertical-align:middle">check</span>
                                Correct
                            </button>
                        </div>
                    </div>`;
            });
        }

        overlay.innerHTML = `
            <div class="flashcard-panel">
                <div class="flashcard-panel-header">
                    <h3><span class="material-icons-round">style</span> Flashcard Review</h3>
                    <button class="modal-close flashcard-close">
                        <span class="material-icons-round">close</span>
                    </button>
                </div>
                <div class="flashcard-panel-body">${bodyHtml}</div>
            </div>`;

        document.body.appendChild(overlay);

        // Close button
        overlay.querySelector(".flashcard-close").addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) overlay.remove();
        });

        // Reveal on card click
        overlay.querySelectorAll(".flashcard").forEach((cardEl) => {
            cardEl.addEventListener("click", (e) => {
                if (e.target.closest(".flashcard-review-btns")) return;
                cardEl.classList.toggle("revealed");
            });
        });

        // Review buttons
        overlay.querySelectorAll(".flashcard-review-btns button").forEach((btn) => {
            btn.addEventListener("click", async () => {
                const cardId = parseInt(btn.dataset.cardId);
                const correct = btn.dataset.correct === "true";
                await Flashcards.reviewCard(cardId, correct);
                const cardEl = btn.closest(".flashcard");
                cardEl.style.opacity = "0.5";
                cardEl.style.pointerEvents = "none";
                btn.closest(".flashcard-review-btns").innerHTML =
                    `<span style="font-size:.8rem;color:var(--text-muted)">${correct ? "✓ Promoted" : "↩ Reset to Box 1"}</span>`;
            });
        });
    },

    /**
     * Submit a review result for a flashcard.
     */
    async reviewCard(cardId, correct) {
        try {
            await fetch("/api/flashcards/review", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ card_id: cardId, correct }),
            });
        } catch (err) {
            console.error("Flashcard review failed:", err);
        }
    },
};
