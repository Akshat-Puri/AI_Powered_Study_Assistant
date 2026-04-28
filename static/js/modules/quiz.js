/* ═══════════════════════════════════════════════
   Quiz – Generate, Render, Score Interactive Quizzes
   Slash command: /quiz
   ═══════════════════════════════════════════════ */

window.Quiz = {
    currentQuiz: null,   // { topic, questions[] }

    /**
     * Check if a message is a /quiz command.
     * @param {string} text
     * @returns {boolean}
     */
    isQuizCommand(text) {
        return /^\/quiz\b/i.test(text.trim());
    },

    /**
     * Parse optional argument from /quiz command (e.g. /quiz 10)
     */
    parseQuizArgs(text) {
        const match = text.trim().match(/^\/quiz\s+(\d+)/i);
        return match ? parseInt(match[1], 10) : 5;
    },

    /**
     * Generate a quiz from the current session.
     */
    async generate(numQuestions) {
        if (!AppState.activeProvider || !AppState.activeApiKey) {
            Utils.showToast("Please select a model and enter an API key first.");
            return;
        }
        if (!AppState.currentSessionId) {
            Utils.showToast("Start a conversation first, then use /quiz.");
            return;
        }

        numQuestions = numQuestions || 5;
        Utils.showToast("Generating quiz…");

        try {
            const resp = await fetch("/api/quiz/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session_id: AppState.currentSessionId,
                    num_questions: numQuestions,
                    model_provider: AppState.activeProvider,
                    api_key: AppState.activeApiKey,
                }),
            });
            const data = await resp.json();

            if (data.error) {
                Utils.showToast("Quiz error: " + data.error);
                return;
            }

            if (!data.questions || data.questions.length === 0) {
                Utils.showToast("Could not generate quiz questions from this conversation.");
                return;
            }

            Quiz.currentQuiz = data;
            Quiz.showQuizPanel(data);
        } catch (err) {
            console.error("Quiz generation failed:", err);
            Utils.showToast("Failed to generate quiz.");
        }
    },

    /**
     * Render the quiz panel as a modal overlay.
     */
    showQuizPanel(quizData) {
        // Remove existing overlay
        const old = document.querySelector(".quiz-overlay");
        if (old) old.remove();

        const overlay = document.createElement("div");
        overlay.className = "quiz-overlay";

        let questionsHtml = "";
        quizData.questions.forEach((q, idx) => {
            questionsHtml += `<div class="quiz-question" data-index="${idx}">
                <div class="quiz-q-header">
                    <span class="quiz-q-number">${idx + 1}</span>
                    <span class="quiz-q-type">${q.type === "multiple_choice" ? "Multiple Choice" : "Fill in the Blank"}</span>
                </div>
                <div class="quiz-q-text">${Utils.escapeHtml(q.question)}</div>`;

            if (q.type === "multiple_choice" && q.options) {
                questionsHtml += `<div class="quiz-options">`;
                q.options.forEach((opt, oi) => {
                    questionsHtml += `
                        <label class="quiz-option">
                            <input type="radio" name="quiz-q-${idx}" value="${Utils.escapeHtml(opt)}" />
                            <span class="quiz-option-text">${Utils.escapeHtml(opt)}</span>
                        </label>`;
                });
                questionsHtml += `</div>`;
            } else {
                questionsHtml += `
                    <div class="quiz-fill-in">
                        <input type="text" class="quiz-fill-input" placeholder="Type your answer…" data-index="${idx}" />
                    </div>`;
            }

            questionsHtml += `</div>`;
        });

        overlay.innerHTML = `
            <div class="quiz-panel">
                <div class="quiz-panel-header">
                    <div class="quiz-panel-title">
                        <span class="material-icons-round">quiz</span>
                        <div>
                            <h3>Quiz: ${Utils.escapeHtml(quizData.topic || "Session Topics")}</h3>
                            <span class="quiz-count">${quizData.questions.length} questions</span>
                        </div>
                    </div>
                    <button class="quiz-close-btn">
                        <span class="material-icons-round">close</span>
                    </button>
                </div>
                <div class="quiz-panel-body">
                    ${questionsHtml}
                </div>
                <div class="quiz-panel-footer">
                    <button class="quiz-submit-btn primary-btn">
                        <span class="material-icons-round">check_circle</span>
                        Submit Answers
                    </button>
                </div>
            </div>`;

        document.body.appendChild(overlay);

        // Close button
        overlay.querySelector(".quiz-close-btn").addEventListener("click", () => overlay.remove());
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) overlay.remove();
        });

        // Submit
        overlay.querySelector(".quiz-submit-btn").addEventListener("click", () => {
            Quiz.submitQuiz(quizData, overlay);
        });
    },

    /**
     * Collect user answers and submit to the scoring endpoint.
     */
    async submitQuiz(quizData, overlayEl) {
        const answers = [];
        quizData.questions.forEach((q, idx) => {
            let userAnswer = "";
            if (q.type === "multiple_choice") {
                const checked = overlayEl.querySelector(`input[name="quiz-q-${idx}"]:checked`);
                userAnswer = checked ? checked.value : "";
            } else {
                const inp = overlayEl.querySelector(`.quiz-fill-input[data-index="${idx}"]`);
                userAnswer = inp ? inp.value.trim() : "";
            }
            answers.push({ question_index: idx, user_answer: userAnswer });
        });

        try {
            const resp = await fetch("/api/quiz/score", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    quiz: quizData,
                    answers: answers,
                }),
            });
            const result = await resp.json();
            Quiz.showResults(result, overlayEl);
        } catch (err) {
            console.error("Quiz scoring failed:", err);
            Utils.showToast("Failed to score quiz.");
        }
    },

    /**
     * Show quiz results inside the overlay.
     */
    showResults(result, overlayEl) {
        const body = overlayEl.querySelector(".quiz-panel-body");
        const footer = overlayEl.querySelector(".quiz-panel-footer");

        // Update each question with result feedback
        result.results.forEach((r) => {
            const qEl = overlayEl.querySelector(`.quiz-question[data-index="${r.question_index}"]`);
            if (!qEl) return;

            qEl.classList.add(r.is_correct ? "correct" : "incorrect");

            // Add result badge
            const badge = document.createElement("div");
            badge.className = `quiz-result-badge ${r.is_correct ? "correct" : "incorrect"}`;
            badge.innerHTML = r.is_correct
                ? '<span class="material-icons-round">check_circle</span> Correct'
                : `<span class="material-icons-round">cancel</span> Incorrect — Answer: <strong>${Utils.escapeHtml(r.correct_answer)}</strong>`;
            qEl.appendChild(badge);

            // Explanation
            if (r.explanation) {
                const explEl = document.createElement("div");
                explEl.className = "quiz-explanation";
                explEl.innerHTML = `<span class="material-icons-round">lightbulb</span> ${Utils.escapeHtml(r.explanation)}`;
                qEl.appendChild(explEl);
            }
        });

        // Disable inputs
        overlayEl.querySelectorAll("input").forEach((inp) => (inp.disabled = true));

        // Score banner
        const scorePercent = result.score_percent;
        let scoreClass = "low";
        if (scorePercent >= 80) scoreClass = "high";
        else if (scorePercent >= 50) scoreClass = "mid";

        footer.innerHTML = `
            <div class="quiz-score-banner ${scoreClass}">
                <div class="quiz-score-circle">
                    <span class="quiz-score-num">${scorePercent}%</span>
                </div>
                <div class="quiz-score-text">
                    <strong>${result.correct} / ${result.total}</strong> correct
                </div>
            </div>
            <button class="quiz-retry-btn primary-btn">
                <span class="material-icons-round">refresh</span> Try Again
            </button>
            <button class="quiz-close-final-btn" style="margin-left:8px">Close</button>`;

        footer.querySelector(".quiz-retry-btn").addEventListener("click", () => {
            overlayEl.remove();
            if (Quiz.currentQuiz) Quiz.showQuizPanel(Quiz.currentQuiz);
        });
        footer.querySelector(".quiz-close-final-btn").addEventListener("click", () => {
            overlayEl.remove();
        });

        // Scroll to top of results
        body.scrollTop = 0;
    },
};
