/**
 * xgitslate — Client-Side Engine
 * Handles zero-frontmatter metadata parsing (menu, author/autor, tags & datetime),
 * browser-native Web Speech TTS with sentence chunking & persistent voice settings,
 * academic citation & BibTeX generation, TOC, live search, tag filtering, and shortcuts.
 */

document.addEventListener("DOMContentLoaded", () => {
    initThemeAndTypography();
    initSidebarAndZenMode();
    const meta = parseTrailingMetadata();
    initCitationAndExport(meta);
    buildTableOfContents();
    calculateReadingTime();
    initTextToSpeech();
    buildSequentialNavigation();
    initSearchAndTagFilter();
    initReadingProgress();
    initKeyboardShortcuts();
});

/* --- 1. Theme & Font Size Persistence --- */
function initThemeAndTypography() {
    const html = document.documentElement;
    const savedTheme = localStorage.getItem("xgitslate-theme") || "light";
    html.setAttribute("data-theme", savedTheme);

    let fontMod = parseFloat(localStorage.getItem("xgitslate-font")) || 1.0;
    html.style.setProperty("--font-multiplier", fontMod);

    const toggleTheme = () => {
        const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
        html.setAttribute("data-theme", next);
        localStorage.setItem("xgitslate-theme", next);
    };

    const adjustFont = (delta) => {
        fontMod = Math.min(Math.max(+(fontMod + delta).toFixed(2), 0.75), 1.45);
        html.style.setProperty("--font-multiplier", fontMod);
        localStorage.setItem("xgitslate-font", fontMod);
    };

    document.getElementById("theme-toggle")?.addEventListener("click", toggleTheme);
    document.getElementById("mobile-theme-toggle")?.addEventListener("click", toggleTheme);
    document.getElementById("font-inc")?.addEventListener("click", () => adjustFont(0.08));
    document.getElementById("mobile-font-inc")?.addEventListener("click", () => adjustFont(0.08));
    document.getElementById("font-dec")?.addEventListener("click", () => adjustFont(-0.08));
}

/* --- 2. Mobile Drawer & Desktop Zen Mode --- */
function initSidebarAndZenMode() {
    const body = document.body;
    document.getElementById("menu-toggle")?.addEventListener("click", () => body.classList.add("nav-open"));
    document.getElementById("nav-overlay")?.addEventListener("click", () => body.classList.remove("nav-open"));

    const toggleZen = () => body.classList.toggle("zen-mode");
    document.getElementById("zen-toggle")?.addEventListener("click", toggleZen);
    document.getElementById("zen-restore")?.addEventListener("click", toggleZen);
}

/* --- 3. Parse Trailing Menu, Author/Autor, Tags & Datetime --- */
function parseTrailingMetadata() {
    const mdBody = document.getElementById("markdown-body");
    const defaultAuthor = window.XGITSLATE_CONFIG?.defaultAuthor || "";
    const siteTitle = window.XGITSLATE_CONFIG?.siteTitle || document.title;

    let articleTitle = siteTitle;
    let effectiveAuthor = defaultAuthor;
    let tags = [];
    let timestamp = "";

    if (!mdBody) {
        return { title: articleTitle, author: effectiveAuthor, tags, timestamp };
    }

    const firstH1 = mdBody.querySelector("h1");
    if (firstH1) {
        articleTitle = firstH1.textContent.trim();
        document.title = `${articleTitle} | ${siteTitle}`;
    }

    while (mdBody.lastElementChild && mdBody.lastElementChild.tagName === "P" && mdBody.lastElementChild.textContent.trim() === "") {
        mdBody.lastElementChild.remove();
    }

    const paragraphs = Array.from(mdBody.querySelectorAll("p"));
    const dateRegex = /^\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?$/;
    const tailCandidates = paragraphs.slice(-5);

    tailCandidates.forEach((p) => {
        const lines = p.innerText.split("\n").map(l => l.trim()).filter(Boolean);
        let remainingLines = [];

        lines.forEach((line) => {
            if (/^tags:/i.test(line)) {
                const rawTags = line.replace(/^tags:/i, "").trim();
                const parsed = rawTags
                    .split(/[\s,]+/)
                    .map(t => t.replace(/^#+/, "").toLowerCase().trim())
                    .filter(Boolean);
                tags = Array.from(new Set([...tags, ...parsed]));
            } else if (/^menu:/i.test(line)) {
                // Handled server-side by Liquid; strip from article body
            } else if (/^(author|autor):/i.test(line)) {
                const parsedAuthor = line.replace(/^(author|autor):/i, "").trim();
                if (parsedAuthor) effectiveAuthor = parsedAuthor;
            } else if (dateRegex.test(line)) {
                timestamp = line;
            } else {
                remainingLines.push(line);
            }
        });

        if (remainingLines.length === 0) {
            p.remove();
        } else if (remainingLines.length < lines.length) {
            p.innerText = remainingLines.join("\n");
        }
    });

    const bottomBar = document.getElementById("article-meta-bottom");
    const tagContainer = document.getElementById("article-tags");
    const authorTimeContainer = document.getElementById("article-author-timestamp");
    const topDateContainer = document.getElementById("article-date-top");

    if (tags.length > 0 || effectiveAuthor || timestamp) {
        bottomBar.hidden = false;
    }

    if (tags.length > 0) {
        tags.forEach((tag) => {
            const btn = document.createElement("button");
            btn.className = "tag-pill";
            btn.textContent = `#${tag}`;
            btn.addEventListener("click", () => filterByTag(tag));
            tagContainer.appendChild(btn);
        });
    }

    const footerParts = [];
    if (effectiveAuthor) footerParts.push(effectiveAuthor);
    if (timestamp) footerParts.push(timestamp);
    if (footerParts.length > 0 && authorTimeContainer) {
        authorTimeContainer.textContent = footerParts.join(" · ");
    }

    if (timestamp && topDateContainer) {
        topDateContainer.textContent = timestamp;
    }

    return {
        title: articleTitle,
        author: effectiveAuthor,
        tags,
        timestamp
    };
}

/* --- 4. Collapsible Citation & Export Drawer --- */
function initCitationAndExport(meta) {
    const toggleBtn = document.getElementById("export-toggle-btn");
    const drawer = document.getElementById("export-drawer");
    const printBtn = document.getElementById("btn-print-pdf");
    const citationEl = document.getElementById("citation-text");
    const bibtexEl = document.getElementById("bibtex-text");

    if (!toggleBtn || !drawer) return;

    toggleBtn.addEventListener("click", () => {
        const isHidden = drawer.hidden;
        drawer.hidden = !isHidden;
        toggleBtn.setAttribute("aria-expanded", String(isHidden));
    });

    printBtn?.addEventListener("click", () => {
        window.print();
    });

    const siteTitle = window.XGITSLATE_CONFIG?.siteTitle || "";
    const pageUrl = window.location.href.split("#")[0];
    const todayIso = new Date().toISOString().slice(0, 10);
    const pubDate = meta.timestamp ? meta.timestamp.slice(0, 10) : todayIso;
    const pubYear = pubDate.slice(0, 4);
    const authorDisplay = meta.author || siteTitle;

    if (citationEl) {
        citationEl.textContent = `${authorDisplay} (${pubYear}): ${meta.title}. ${siteTitle}. ${pageUrl} (Abgerufen: ${todayIso})`;
    }

    if (bibtexEl) {
        const authorSlug = authorDisplay
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "")
            .slice(0, 14) || "author";
        const titleSlug = meta.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "")
            .slice(0, 14) || "article";
        const bibKey = `${authorSlug}${pubYear}${titleSlug}`;

        bibtexEl.textContent = [
            `@misc{${bibKey},`,
            `  author = {${authorDisplay}},`,
            `  title = {${meta.title}},`,
            `  year = {${pubYear}},`,
            `  howpublished = {${siteTitle}},`,
            `  url = {${pageUrl}},`,
            `  note = {Abgerufen am ${todayIso}}`,
            `}`
        ].join("\n");
    }

    document.querySelectorAll(".copy-mini-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const targetId = btn.getAttribute("data-copy-target");
            const targetEl = document.getElementById(targetId);
            if (!targetEl) return;

            try {
                await navigator.clipboard.writeText(targetEl.textContent);
                const orig = window.XGITSLATE_CONFIG?.copyLabel || "Kopieren";
                btn.textContent = window.XGITSLATE_CONFIG?.copiedLabel || "Kopiert ✓";
                setTimeout(() => {
                    btn.textContent = orig;
                }, 1800);
            } catch (err) {
                console.warn("Clipboard copy failed:", err);
            }
        });
    });
}

/* --- 5. Automatic Table of Contents & Heading Anchors --- */
function buildTableOfContents() {
    const mdBody = document.getElementById("markdown-body");
    const tocBox = document.getElementById("toc-box");
    const tocList = document.getElementById("toc-list");
    if (!mdBody || !tocBox || !tocList) return;

    const headings = Array.from(mdBody.querySelectorAll("h2"));
    if (headings.length < 2) return;

    headings.forEach((h2, idx) => {
        if (!h2.id) {
            h2.id = "section-" + (idx + 1);
        }

        const anchor = document.createElement("a");
        anchor.href = `#${h2.id}`;
        anchor.className = "heading-anchor";
        anchor.textContent = "#";
        anchor.setAttribute("aria-label", "Link zum Abschnitt");
        h2.appendChild(anchor);

        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = `#${h2.id}`;
        link.textContent = h2.firstChild.textContent.trim();
        li.appendChild(link);
        tocList.appendChild(li);
    });

    tocBox.hidden = false;
}

/* --- 6. Estimated Reading Time --- */
function calculateReadingTime() {
    const mdBody = document.getElementById("markdown-body");
    const target = document.getElementById("reading-time");
    if (!mdBody || !target) return;

    const words = mdBody.innerText.trim().split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    target.textContent = `${minutes} min Lesezeit`;
}

/* --- 7. Browser-Native Text-to-Speech (Web Speech API) --- */
function initTextToSpeech() {
    if (!window.XGITSLATE_CONFIG?.ttsEnabled) return;
    if (!("speechSynthesis" in window)) return;

    const toggleBtn = document.getElementById("tts-toggle-btn");
    const drawer = document.getElementById("tts-drawer");
    const playPauseBtn = document.getElementById("tts-play-pause-btn");
    const stopBtn = document.getElementById("tts-stop-btn");
    const prevBtn = document.getElementById("tts-prev-btn");
    const nextBtn = document.getElementById("tts-next-btn");
    const progressText = document.getElementById("tts-progress-text");
    const settingsToggle = document.getElementById("tts-settings-toggle");
    const settingsPanel = document.getElementById("tts-settings-panel");
    const voiceSelect = document.getElementById("tts-voice-select");
    const rateRange = document.getElementById("tts-rate-range");
    const rateVal = document.getElementById("tts-rate-val");
    const pitchRange = document.getElementById("tts-pitch-range");
    const pitchVal = document.getElementById("tts-pitch-val");
    const mdBody = document.getElementById("markdown-body");

    if (!toggleBtn || !drawer || !mdBody) return;

    const pageLang = (window.XGITSLATE_CONFIG?.lang || document.documentElement.lang || "de").toLowerCase();
    const langPrefix = pageLang.split("-")[0];
    const playLabel = `▶ ${window.XGITSLATE_CONFIG?.ttsPlayLabel || "Abspielen"}`;
    const pauseLabel = `⏸ ${window.XGITSLATE_CONFIG?.ttsPauseLabel || "Pause"}`;

    // Collect readable blocks (headings, paragraphs, list items, blockquotes)
    const blocks = Array.from(mdBody.querySelectorAll("h1, h2, h3, h4, p, li, blockquote"))
        .filter(el => !el.closest("pre") && !el.closest(".toc-box"))
        .map(el => {
            const clone = el.cloneNode(true);
            clone.querySelectorAll(".heading-anchor").forEach(a => a.remove());
            return {
                element: el,
                text: clone.textContent.replace(/\s+/g, " ").trim()
            };
        })
        .filter(item => item.text.length > 0);

    if (blocks.length === 0) return;

    // Reveal TTS trigger button
    toggleBtn.hidden = false;

    // Persistent settings
    let savedVoiceURI = localStorage.getItem("xgitslate-tts-voice") || "";
    let rate = parseFloat(localStorage.getItem("xgitslate-tts-rate")) || 1.0;
    let pitch = parseFloat(localStorage.getItem("xgitslate-tts-pitch")) || 1.0;

    rateRange.value = rate;
    rateVal.textContent = rate.toFixed(2).replace(/\.00$/, ".0");
    pitchRange.value = pitch;
    pitchVal.textContent = pitch.toFixed(2).replace(/\.00$/, ".0");

    let availableVoices = [];

    function populateVoices() {
        const voices = window.speechSynthesis.getVoices();
        if (!voices.length) return;

        // Sort voices matching page language first
        availableVoices = [...voices].sort((a, b) => {
            const aMatch = a.lang.toLowerCase().startsWith(langPrefix) ? 0 : 1;
            const bMatch = b.lang.toLowerCase().startsWith(langPrefix) ? 0 : 1;
            if (aMatch !== bMatch) return aMatch - bMatch;
            return a.name.localeCompare(b.name);
        });

        voiceSelect.innerHTML = "";
        availableVoices.forEach((v) => {
            const opt = document.createElement("option");
            opt.value = v.voiceURI;
            opt.textContent = `${v.name} (${v.lang})`;
            voiceSelect.appendChild(opt);
        });

        if (savedVoiceURI && availableVoices.some(v => v.voiceURI === savedVoiceURI)) {
            voiceSelect.value = savedVoiceURI;
        } else {
            const defaultMatch = availableVoices.find(v => v.lang.toLowerCase().startsWith(langPrefix));
            if (defaultMatch) {
                voiceSelect.value = defaultMatch.voiceURI;
                savedVoiceURI = defaultMatch.voiceURI;
            }
        }
    }

    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;

    // Split text into short sentences to prevent Chromium's ~15s speech cutoff
    function splitIntoSentences(text) {
        const rawParts = text.match(/[^.!?;:]+[.!?;:]+|[^.!?;:]+$/g) || [text];
        const chunks = [];
        rawParts.forEach((part) => {
            const clean = part.trim();
            if (!clean) return;
            if (clean.length <= 180) {
                chunks.push(clean);
            } else {
                const subParts = clean.match(/[^,]+,?|[^,]+$/g) || [clean];
                subParts.forEach(s => {
                    if (s.trim()) chunks.push(s.trim());
                });
            }
        });
        return chunks;
    }

    let currentBlockIndex = 0;
    let sentenceQueue = [];
    let isPlaying = false;
    let isPaused = false;
    let runToken = 0;

    function updateProgressUI() {
        progressText.textContent = `${currentBlockIndex + 1} / ${blocks.length}`;
        blocks.forEach((b, idx) => {
            b.element.classList.toggle("tts-active-block", (isPlaying || isPaused) && idx === currentBlockIndex);
        });
    }

    function clearHighlight() {
        blocks.forEach(b => b.element.classList.remove("tts-active-block"));
        progressText.textContent = "";
    }

    function stopSpeech(resetIndex = true) {
        runToken++;
        window.speechSynthesis.cancel();
        isPlaying = false;
        isPaused = false;
        sentenceQueue = [];
        playPauseBtn.textContent = playLabel;
        if (resetIndex) {
            currentBlockIndex = 0;
            clearHighlight();
        }
    }

    function speakNextSentence(token) {
        if (token !== runToken || !isPlaying) return;

        if (sentenceQueue.length === 0) {
            if (currentBlockIndex + 1 < blocks.length) {
                currentBlockIndex++;
                startBlock(currentBlockIndex, token);
            } else {
                stopSpeech(true);
            }
            return;
        }

        const sentence = sentenceQueue.shift();
        const utterance = new SpeechSynthesisUtterance(sentence);
        const selectedVoice = availableVoices.find(v => v.voiceURI === voiceSelect.value);

        if (selectedVoice) {
            utterance.voice = selectedVoice;
            utterance.lang = selectedVoice.lang;
        } else {
            utterance.lang = pageLang;
        }

        utterance.rate = rate;
        utterance.pitch = pitch;

        utterance.onend = () => {
            if (token === runToken && isPlaying) {
                speakNextSentence(token);
            }
        };

        utterance.onerror = (e) => {
            if (e.error !== "interrupted" && e.error !== "canceled" && token === runToken && isPlaying) {
                speakNextSentence(token);
            }
        };

        window.speechSynthesis.speak(utterance);
    }

    function startBlock(index, token = ++runToken) {
        if (index < 0 || index >= blocks.length) return;
        window.speechSynthesis.cancel();
        currentBlockIndex = index;
        isPlaying = true;
        isPaused = false;
        playPauseBtn.textContent = pauseLabel;
        sentenceQueue = splitIntoSentences(blocks[index].text);
        updateProgressUI();
        blocks[index].element.scrollIntoView({ behavior: "smooth", block: "nearest" });
        speakNextSentence(token);
    }

    // UI Event Listeners
    toggleBtn.addEventListener("click", () => {
        const willOpen = drawer.hidden;
        drawer.hidden = !willOpen;
        toggleBtn.setAttribute("aria-expanded", String(willOpen));
        if (willOpen && !isPlaying && !isPaused) {
            startBlock(currentBlockIndex);
        }
    });

    playPauseBtn.addEventListener("click", () => {
        if (isPlaying && !isPaused) {
            window.speechSynthesis.pause();
            isPaused = true;
            isPlaying = false;
            playPauseBtn.textContent = playLabel;
        } else if (isPaused) {
            window.speechSynthesis.resume();
            isPaused = false;
            isPlaying = true;
            playPauseBtn.textContent = pauseLabel;
        } else {
            startBlock(currentBlockIndex);
        }
    });

    stopBtn.addEventListener("click", () => stopSpeech(true));

    prevBtn.addEventListener("click", () => {
        const target = Math.max(0, currentBlockIndex - 1);
        startBlock(target);
    });

    nextBtn.addEventListener("click", () => {
        const target = Math.min(blocks.length - 1, currentBlockIndex + 1);
        startBlock(target);
    });

    settingsToggle.addEventListener("click", () => {
        const willOpen = settingsPanel.hidden;
        settingsPanel.hidden = !willOpen;
        settingsToggle.setAttribute("aria-expanded", String(willOpen));
    });

    voiceSelect.addEventListener("change", () => {
        savedVoiceURI = voiceSelect.value;
        localStorage.setItem("xgitslate-tts-voice", savedVoiceURI);
        if (isPlaying || isPaused) startBlock(currentBlockIndex);
    });

    rateRange.addEventListener("input", () => {
        rate = parseFloat(rateRange.value);
        rateVal.textContent = rate.toFixed(2).replace(/\.00$/, ".0");
        localStorage.setItem("xgitslate-tts-rate", rate);
    });

    pitchRange.addEventListener("input", () => {
        pitch = parseFloat(pitchRange.value);
        pitchVal.textContent = pitch.toFixed(2).replace(/\.00$/, ".0");
        localStorage.setItem("xgitslate-tts-pitch", pitch);
    });

    window.addEventListener("beforeunload", () => {
        window.speechSynthesis.cancel();
    });
}

/* --- 8. Build Prev/Next Links Directly from Sidebar Order --- */
function buildSequentialNavigation() {
    const navLinks = Array.from(document.querySelectorAll("#nav-tree .nav-link"));
    const activeIndex = navLinks.findIndex(link => link.classList.contains("active"));
    if (activeIndex === -1) return;

    const prevCard = document.getElementById("nav-prev");
    const nextCard = document.getElementById("nav-next");

    if (activeIndex > 0) {
        const prev = navLinks[activeIndex - 1];
        prevCard.href = prev.getAttribute("href");
        document.getElementById("nav-prev-title").textContent = prev.textContent.trim();
        prevCard.hidden = false;
    }

    if (activeIndex < navLinks.length - 1) {
        const next = navLinks[activeIndex + 1];
        nextCard.href = next.getAttribute("href");
        document.getElementById("nav-next-title").textContent = next.textContent.trim();
        nextCard.hidden = false;
    }
}

/* --- 9. Live Search & Tag Filtering --- */
let searchIndex = [];

async function initSearchAndTagFilter() {
    const searchInput = document.getElementById("search-input");
    const searchClear = document.getElementById("search-clear");
    const resultsBox = document.getElementById("search-results");
    const clearTagBtn = document.getElementById("clear-tag-btn");

    if (window.XGITSLATE_CONFIG?.searchUrl) {
        try {
            const res = await fetch(window.XGITSLATE_CONFIG.searchUrl);
            searchIndex = await res.json();
        } catch (e) {
            console.warn("Search index could not be loaded.", e);
        }
    }

    searchInput?.addEventListener("input", (e) => {
        const query = e.target.value.trim().toLowerCase();
        searchClear.hidden = query.length === 0;

        if (!query) {
            resultsBox.hidden = true;
            resultsBox.innerHTML = "";
            return;
        }

        const cleanQuery = query.replace(/^#+/, "");
        const matches = searchIndex.filter(item =>
            item.title.toLowerCase().includes(cleanQuery) ||
            item.tags.toLowerCase().includes(cleanQuery) ||
            item.content.toLowerCase().includes(cleanQuery)
        );

        resultsBox.innerHTML = matches.length
            ? matches.map(m => `
                <a href="${m.url}" class="search-result-item">
                    <strong>${m.title}</strong>
                    <span class="search-result-meta">${m.path}${m.tags ? " · #" + m.tags.split(/\s+/).join(" #") : ""}</span>
                </a>
            `).join("")
            : `<div class="search-result-item">Keine passenden Dokumente gefunden.</div>`;

        resultsBox.hidden = false;
    });

    searchClear?.addEventListener("click", () => {
        searchInput.value = "";
        searchClear.hidden = true;
        resultsBox.hidden = true;
    });

    clearTagBtn?.addEventListener("click", clearTagFilter);
}

function filterByTag(tag) {
    const normalizedTag = tag.replace(/^#+/, "").toLowerCase().trim();
    const banner = document.getElementById("active-tag-banner");
    const tagName = document.getElementById("active-tag-name");
    const navItems = document.querySelectorAll("#nav-tree .nav-item");

    const matchingUrls = new Set(
        searchIndex
            .filter(item =>
                item.tags
                    .toLowerCase()
                    .split(/[\s,]+/)
                    .map(t => t.replace(/^#+/, ""))
                    .includes(normalizedTag)
            )
            .map(item => item.url)
    );

    navItems.forEach((item) => {
        const url = item.getAttribute("data-url");
        item.classList.toggle("filtered-out", !matchingUrls.has(url));
    });

    tagName.textContent = `#${normalizedTag}`;
    banner.hidden = false;
    document.body.classList.add("nav-open");
}

function clearTagFilter() {
    document.getElementById("active-tag-banner").hidden = true;
    document.querySelectorAll("#nav-tree .nav-item").forEach(item => item.classList.remove("filtered-out"));
}

/* --- 10. Reading Progress Bar --- */
function initReadingProgress() {
    const bar = document.getElementById("reading-progress");
    if (!bar) return;

    window.addEventListener("scroll", () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        bar.style.width = `${Math.min(100, Math.max(0, progress))}%`;
    }, { passive: true });
}

/* --- 11. Keyboard Shortcuts (/, Left, Right) --- */
function initKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
        const tag = document.activeElement.tagName.toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") {
            if (e.key === "Escape") document.activeElement.blur();
            return;
        }

        if (e.key === "/") {
            e.preventDefault();
            document.getElementById("search-input")?.focus();
        } else if (e.key === "ArrowLeft") {
            const prev = document.getElementById("nav-prev");
            if (prev && !prev.hidden) window.location.href = prev.href;
        } else if (e.key === "ArrowRight") {
            const next = document.getElementById("nav-next");
            if (next && !next.hidden) window.location.href = next.href;
        }
    });
}
