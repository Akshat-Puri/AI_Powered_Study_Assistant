/* ═══════════════════════════════════════════════
   Config – Markdown Setup & Provider Metadata
   ═══════════════════════════════════════════════ */

// ── Markdown configuration ──────────────────────
marked.setOptions({
    breaks: true,
    gfm: true,
    highlight: function (code, lang) {
        if (lang && hljs.getLanguage(lang)) {
            return hljs.highlight(code, { language: lang }).value;
        }
        return hljs.highlightAuto(code).value;
    },
});

// ── Provider metadata ───────────────────────────
window.PROVIDERS = {
    openai: {
        name: "OpenAI",
        detail: "GPT-4o Mini",
        logo: "https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/openai.svg",
        color: "#10a37f",
        placeholder: "sk-…",
    },
    gemini: {
        name: "Gemini",
        detail: "Gemini 2.5 Flash",
        logo: "https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/googlegemini.svg",
        color: "#4285F4",
        placeholder: "AIza…",
    },
    claude: {
        name: "Claude",
        detail: "Claude Sonnet 4",
        logo: "https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/anthropic.svg",
        color: "#D97757",
        placeholder: "sk-ant-…",
    },
    ddgs: {
        name: "DDGS Fallback",
        detail: "DuckDuckGo Search",
        logo: "https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/duckduckgo.svg",
        color: "#DE5833",
        placeholder: "",
    },
};
