/**
 * xgitslate — Client-Side Engine
 * Handles zero-frontmatter metadata parsing, responsive tables,
 * browser-native Web Speech TTS, academic citation & BibTeX generation,
 * TOC, live search, tag filtering, mobile drawer, and keyboard shortcuts.
 */

document.addEventListener("DOMContentLoaded", () => {
    initThemeAndTypography();
    initSidebarAndZenMode();
    const meta = parseTrailingMetadata();
    initResponsiveTables();
    initCitationAndExport(meta);
    buildTableOfContents();
    calculateReadingTime();
    initTextToSpeech();
    buildSequentialNavigation();
    initSearchAndTagFilter();
    initReadingProgress();
    initKeyboardShortcuts();
});

function safeStorageGet(key, fallback) {
    try {
        const val = localStorage.getItem(key);
        return val !== null ? val : fallback;
    } catch {
        return fallback;
    }
}

function safeStorageSet(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Storage unavailable (private mode / strict policy)
    }
}

/* --- 1. Theme & Font Size Persistence --- */
function initThemeAndTypography() {
    const html = document.documentElement;
    const savedTheme = safeStorageGet("xgitslate-theme", "light");
    html.setAttribute("data-theme", savedTheme);

    let fontMod = parseFloat(safeStorageGet("xgitslate-font", "1.0")) || 1.0;
    fontMod = Math.min(Math.max(fontMod, 0.75), 1.45);
    html.style.setProperty("--font-multiplier", fontMod);

    const toggleTheme = () => {
        const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
        html.setAttribute("data-theme", next);
        safeStorageSet("xgitslate-theme", next);
    };

    const adjustFont = (delta) => {
        fontMod = Math.min(Math.max(+(fontMod + delta).toFixed(2), 0.75), 1.45);
        html.style.setProperty("--font-multiplier", fontMod);
        safeStorageSet("xgitslate-font", String(fontMod));
    };

    document.getElementById("theme-toggle")?.addEventListener("click", toggleTheme);
    document.getElementById("mobile-theme-toggle")?.addEventListener("click", toggleTheme);
    document.getElementById("font-inc")?.addEventListener("click", () => adjustFont(0.08));
    document.getElementById("mobile-font-inc")?.addEventListener("click", () => adjustFont(0.08));
    document.getElementById("font-dec")?.addEventListener("click", () => adjustFont(-0.08));
    document.getElementById("mobile-font-dec")?.addEventListener("click", () => adjustFont(-0.08));
}

/* --- 2. Mobile Drawer & Desktop Zen Mode --- */
function openMobileNav() {
    document.body.classList.add("nav-open");
    document.getElementById("menu-toggle")?.setAttribute("aria-expanded", "true");
}

function closeMobileNav() {
    document.body.classList.remove("nav-open");
    document.getElementById("menu-toggle")?.setAttribute("aria-expanded", "false");
}

function initSidebarAndZenMode() {
    const body = document.body;
    const menuToggle = document.getElementById("menu-toggle");
    const menuClose = document.getElementById("menu-close");
    const overlay = document.getElementById("nav-overlay");

    menuToggle?.addEventListener("click", () => {
        if (body.classList.contains("nav-open")) {
            closeMobileNav();
        } else {
            openMobileNav();
        }
    });

    menuClose?.addEventListener("click", () => {
        closeMobileNav();
        menuToggle?.focus();
    });

    overlay?.addEventListener("click", closeMobileNav);

    document.getElementById("nav-tree")?.addEventListener("click", (e) => {
        if (e.target.closest("a.nav-link")) {
            closeMobileNav();
        }
    });

    document.getElementById("search-results")?.addEventListener("click", (e) => {
        if (e.target.closest("a.search-result-item")) {
            closeMobileNav();
        }
    });

    const desktopMq = window.matchMedia("(min-width: 64rem)");
    desktopMq.addEventListener?.("change", (e) => {
        if (e.matches) closeMobileNav();
    });

    const toggleZen = () => body.classList.toggle("zen-mode");
    document.getElementById("zen-toggle")?.addEventListener("click", toggleZen);
    document.getElementById("zen-restore")?.addEventListener("click", toggleZen);
}

/* --- 3. Parse Trailing Menu, Order, Author/Autor, Tags & Datetime --- */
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
    const tailCandidates = paragraphs.slice(-6);

    tailCandidates.forEach((p) => {
        const lines = p.innerText.split("\n").map(l => l.trim()).filter(Boolean);
        const remainingLines = [];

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
            } else if (/^order:/i.test(line)) {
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

    if (bottomBar && (tags.length > 0 || effectiveAuthor || timestamp)) {
        bottomBar.hidden = false;
    }

    if (tagContainer && tags.length > 0) {
        tags.forEach((tag) => {
            const btn = document.createElement("button");
            btn.type = "button";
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

/* --- 3b. Responsive Table Wrapper for Mobile Scroll --- */
function initResponsiveTables() {
    const mdBody = document.getElementById("markdown-body");
    if (!mdBody) return;

    mdBody.querySelectorAll("table").forEach((table) => {
        if (table.parentElement?.classList.contains("table-scroll")) return;
        const wrapper = document.createElement("div");
        wrapper.className = "table-scroll";
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
    });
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

            const showCopied = () => {
                const orig = window.XGITSLATE_CONFIG?.copyLabel || "Kopieren";
                btn.textContent = window.XGITSLATE_CONFIG?.copiedLabel || "Kopiert ✓";
                setTimeout(() => {
                    btn.textContent = orig;
                }, 1800);
            };

            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(targetEl.textContent);
                } else {
                    const ta = document.createElement("textarea");
                    ta.value = targetEl.textContent;
                    ta.style.position = "fixed";
                    ta.style.opacity = "0";
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand("copy");
                    ta.remove();
                }
                showCopied();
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

        const headingText = h2.textContent.trim();

        const anchor = document.createElement("a");
        anchor.href = `#${h2.id}`;
        anchor.className = "heading-anchor";
        anchor.textContent = "#";
        anchor.setAttribute("aria-label", `Link zum Abschnitt ${headingText}`);
        h2.appendChild(anchor);

        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = `#${h2.id}`;
        link.textContent = headingText;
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

    const text = mdBody.innerText.trim();
    if (!text) return;

    const words = text.split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    const unit = window.XGITSLATE_CONFIG?.readingTimeLabel || "min Lesezeit";
    target.textContent = `${minutes} ${unit}`;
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

    if (!toggleBtn || !drawer || !playPauseBtn || !mdBody) return;

    const pageLang = (window.XGITSLATE_CONFIG?.lang || document.documentElement.lang || "de").toLowerCase();
    const langPrefix = pageLang.split("-")[0];
    const playLabel = `▶ ${window.XGITSLATE_CONFIG?.ttsPlayLabel || "Abspielen"}`;
    const pauseLabel = `⏸ ${window.XGITSLATE_CONFIG?.ttsPauseLabel || "Pause"}`;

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

    toggleBtn.hidden = false;

    let savedVoiceURI = safeStorageGet("xgitslate-tts-voice", "");
    let rate = parseFloat(safeStorageGet("xgitslate-tts-rate", "1.0")) || 1.0;
    let pitch = parseFloat(safeStorageGet("xgitslate-tts-pitch", "1.0")) || 1.0;

    if (rateRange && rateVal) {
        rateRange.value = rate;
        rateVal.textContent = rate.toFixed(2).replace(/\.00$/, ".0");
    }
    if (pitchRange && pitchVal) {
        pitchRange.value = pitch;
        pitchVal.textContent = pitch.toFixed(2).replace(/\.00$/, ".0");
    }

    let availableVoices = [];

    function populateVoices() {
        if (!voiceSelect) return;
        const voices = window.speechSynthesis.getVoices();
        if (!voices.length) return;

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
    let currentSentence = "";
    let isPlaying = false;
    let isPaused = false;
    let runToken = 0;

    function updateProgressUI() {
        if (progressText) {
            progressText.textContent = `${currentBlockIndex + 1} / ${blocks.length}`;
        }
        blocks.forEach((b, idx) => {
            b.element.classList.toggle("tts-active-block", (isPlaying || isPaused) && idx === currentBlockIndex);
        });
    }

    function clearHighlight() {
        blocks.forEach(b => b.element.classList.remove("tts-active-block"));
        if (progressText) progressText.textContent = "";
    }

    function stopSpeech(resetIndex = true) {
        runToken++;
        window.speechSynthesis.cancel();
        isPlaying = false;
        isPaused = false;
        sentenceQueue = [];
        currentSentence = "";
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

        currentSentence = sentenceQueue.shift();
        const utterance = new SpeechSynthesisUtterance(currentSentence);
        const selectedVoice = availableVoices.find(v => v.voiceURI === voiceSelect?.value);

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

            const resumeToken = runToken;
            setTimeout(() => {
                if (isPlaying && resumeToken === runToken && !window.speechSynthesis.speaking) {
                    if (currentSentence) {
                        sentenceQueue.unshift(currentSentence);
                    }
                    speakNextSentence(resumeToken);
                }
            }, 300);
        } else {
            startBlock(currentBlockIndex);
        }
    });

    stopBtn?.addEventListener("click", () => stopSpeech(true));

    prevBtn?.addEventListener("click", () => {
        const target = Math.max(0, currentBlockIndex - 1);
        startBlock(target);
    });

    nextBtn?.addEventListener("click", () => {
        const target = Math.min(blocks.length - 1, currentBlockIndex + 1);
        startBlock(target);
    });

    settingsToggle?.addEventListener("click", () => {
        if (!settingsPanel) return;
        const willOpen = settingsPanel.hidden;
        settingsPanel.hidden = !willOpen;
        settingsToggle.setAttribute("aria-expanded", String(willOpen));
    });

    voiceSelect?.addEventListener("change", () => {
        savedVoiceURI = voiceSelect.value;
        safeStorageSet("xgitslate-tts-voice", savedVoiceURI);
        if (isPlaying || isPaused) startBlock(currentBlockIndex);
    });

    rateRange?.addEventListener("input", () => {
        rate = parseFloat(rateRange.value);
        if (rateVal) rateVal.textContent = rate.toFixed(2).replace(/\.00$/, ".0");
        safeStorageSet("xgitslate-tts-rate", String(rate));
    });

    pitchRange?.addEventListener("input", () => {
        pitch = parseFloat(pitchRange.value);
        if (pitchVal) pitchVal.textContent = pitch.toFixed(2).replace(/\.00$/, ".0");
        safeStorageSet("xgitslate-tts-pitch", String(pitch));
    });

    window.addEventListener("beforeunload", () => {
        window.speechSynthesis.cancel();
    });
}

/* --- 8. Build Prev/Next Links Sorted Globally by Document Number (data-order) --- */
function buildSequentialNavigation() {
    const navLinks = Array.from(document.querySelectorAll("#nav-tree .nav-link"))
        .map((link, domIndex) => {
            const parsedOrder = parseInt(link.getAttribute("data-order") || "", 10);
            return {
                link,
                domIndex,
                order: Number.isNaN(parsedOrder) ? 9999 : parsedOrder
            };
        })
        .sort((a, b) => (a.order - b.order) || (a.domIndex - b.domIndex))
        .map(item => item.link);

    const activeIndex = navLinks.findIndex(link => link.classList.contains("active"));
    if (activeIndex === -1) return;

    navLinks[activeIndex].closest("details")?.setAttribute("open", "");

    const prevCard = document.getElementById("nav-prev");
    const nextCard = document.getElementById("nav-next");
    const prevTitle = document.getElementById("nav-prev-title");
    const nextTitle = document.getElementById("nav-next-title");

    if (prevCard && prevTitle && activeIndex > 0) {
        const prev = navLinks[activeIndex - 1];
        prevCard.href = prev.getAttribute("href");
        prevTitle.textContent = prev.textContent.trim();
        prevCard.hidden = false;
    }

    if (nextCard && nextTitle && activeIndex < navLinks.length - 1) {
        const next = navLinks[activeIndex + 1];
        nextCard.href = next.getAttribute("href");
        nextTitle.textContent = next.textContent.trim();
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
            if (res.ok) {
                searchIndex = await res.json();
            }
        } catch (e) {
            console.warn("Search index could not be loaded.", e);
        }
    }

    searchInput?.addEventListener("input", (e) => {
        if (!resultsBox) return;
        const query = e.target.value.trim().toLowerCase();
        if (searchClear) searchClear.hidden = query.length === 0;

        if (!query) {
            resultsBox.hidden = true;
            resultsBox.innerHTML = "";
            return;
        }

        const cleanQuery = query.replace(/^#+/, "");
        const matches = searchIndex.filter((item) => {
            const title = (item.title || "").toLowerCase();
            const tags = (item.tags || "").toLowerCase();
            const content = (item.content || "").toLowerCase();
            return title.includes(cleanQuery) || tags.includes(cleanQuery) || content.includes(cleanQuery);
        });

        resultsBox.innerHTML = "";

        if (matches.length === 0) {
            const empty = document.createElement("div");
            empty.className = "search-result-item";
            empty.textContent = window.XGITSLATE_CONFIG?.noResultsLabel || "Keine passenden Dokumente gefunden.";
            resultsBox.appendChild(empty);
        } else {
            matches.forEach((m) => {
                const link = document.createElement("a");
                link.href = m.url || "#";
                link.className = "search-result-item";

                const strong = document.createElement("strong");
                strong.textContent = m.title || m.path || "";

                const metaSpan = document.createElement("span");
                metaSpan.className = "search-result-meta";
                const tagTokens = (m.tags || "")
                    .split(/[\s,]+/)
                    .map(t => t.replace(/^#+/, "").trim())
                    .filter(Boolean);
                const tagText = tagTokens.length ? ` · #${tagTokens.join(" #")}` : "";
                metaSpan.textContent = `${m.path || ""}${tagText}`;

                link.appendChild(strong);
                link.appendChild(metaSpan);
                resultsBox.appendChild(link);
            });
        }

        resultsBox.hidden = false;
    });

    searchClear?.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        searchClear.hidden = true;
        if (resultsBox) {
            resultsBox.hidden = true;
            resultsBox.innerHTML = "";
        }
        searchInput?.focus();
    });

    clearTagBtn?.addEventListener("click", clearTagFilter);
}

function filterByTag(tag) {
    const normalizedTag = tag.replace(/^#+/, "").toLowerCase().trim();
    const banner = document.getElementById("active-tag-banner");
    const tagName = document.getElementById("active-tag-name");
    const navItems = document.querySelectorAll("#nav-tree .nav-item");
    const sidebar = document.getElementById("sidebar");

    const matchingUrls = new Set(
        searchIndex
            .filter(item =>
                (item.tags || "")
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

    if (tagName) tagName.textContent = `#${normalizedTag}`;
    if (banner) banner.hidden = false;
    openMobileNav();
    if (sidebar) sidebar.scrollTop = 0;
}

function clearTagFilter() {
    const banner = document.getElementById("active-tag-banner");
    if (banner) banner.hidden = true;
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

/* --- 11. Keyboard Shortcuts (/, Esc, Left, Right) --- */
function initKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
        const tag = document.activeElement?.tagName.toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") {
            if (e.key === "Escape") document.activeElement.blur();
            return;
        }

        if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
            closeMobileNav();
            document.getElementById("menu-toggle")?.focus();
            return;
        }

        // Allow shiftKey for "/" (e.g. Shift+7 on German QWERTZ keyboards)
        if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            openMobileNav();
            document.getElementById("search-input")?.focus();
        } else if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
            if (e.key === "ArrowLeft") {
                const prev = document.getElementById("nav-prev");
                if (prev && !prev.hidden) window.location.href = prev.href;
            } else if (e.key === "ArrowRight") {
                const next = document.getElementById("nav-next");
                if (next && !next.hidden) window.location.href = next.href;
            }
        }
    });
}
