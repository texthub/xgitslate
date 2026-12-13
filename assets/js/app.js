(function () {
    "use strict";

    const CFG = window.XGITSLATE_CONFIG || {};
    const STORAGE_KEYS = {
        theme: "xgitslate_theme",
        fontSize: "xgitslate_font_size",
        zen: "xgitslate_zen",
        ttsVoice: "xgitslate_tts_voice",
        ttsRate: "xgitslate_tts_rate",
        ttsPitch: "xgitslate_tts_pitch"
    };

    let searchIndex = null;
    let activeTag = "";

    function normalizePath(url) {
        try {
            return new URL(url, window.location.origin).pathname.replace(/\/+$/, "") || "/";
        } catch (_) {
            return String(url || "").replace(/\/+$/, "") || "/";
        }
    }

    function escapeHtml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    /* Theme & Font Size */
    function initThemeAndFont() {
        const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
        if (savedTheme === "dark" || savedTheme === "light") {
            document.documentElement.setAttribute("data-theme", savedTheme);
        }

        const savedFont = parseFloat(localStorage.getItem(STORAGE_KEYS.fontSize) || "1");
        if (!Number.isNaN(savedFont) && savedFont >= 0.8 && savedFont <= 1.5) {
            document.documentElement.style.setProperty("--font-multiplier", String(savedFont));
        }

        const toggleTheme = () => {
            const current = document.documentElement.getAttribute("data-theme") || "light";
            const next = current === "light" ? "dark" : "light";
            document.documentElement.setAttribute("data-theme", next);
            localStorage.setItem(STORAGE_KEYS.theme, next);
        };

        const adjustFont = (delta) => {
            const current = parseFloat(
                getComputedStyle(document.documentElement).getPropertyValue("--font-multiplier") || "1"
            );
            const base = Number.isNaN(current) ? 1 : current;
            const next = Math.min(1.5, Math.max(0.8, Math.round((base + delta) * 100) / 100));
            document.documentElement.style.setProperty("--font-multiplier", String(next));
            localStorage.setItem(STORAGE_KEYS.fontSize, String(next));
        };

        document.getElementById("theme-toggle")?.addEventListener("click", toggleTheme);
        document.getElementById("mobile-theme-toggle")?.addEventListener("click", toggleTheme);
        document.getElementById("font-inc")?.addEventListener("click", () => adjustFont(0.1));
        document.getElementById("mobile-font-inc")?.addEventListener("click", () => adjustFont(0.1));
        document.getElementById("font-dec")?.addEventListener("click", () => adjustFont(-0.1));
    }

    /* Mobile Drawer & Desktop Zen Mode */
    function initSidebarAndZen() {
        const sidebar = document.getElementById("sidebar");
        const overlay = document.getElementById("nav-overlay");
        const menuToggle = document.getElementById("menu-toggle");
        const zenToggle = document.getElementById("zen-toggle");
        const zenRestore = document.getElementById("zen-restore");

        const openMobileMenu = () => {
            sidebar?.classList.add("open");
            overlay?.classList.add("active");
        };

        const closeMobileMenu = () => {
            sidebar?.classList.remove("open");
            overlay?.classList.remove("active");
        };

        menuToggle?.addEventListener("click", openMobileMenu);
        overlay?.addEventListener("click", closeMobileMenu);

        document.querySelectorAll("#nav-tree .nav-link").forEach((link) => {
            link.addEventListener("click", closeMobileMenu);
        });

        const applyZenState = (isZen) => {
            document.body.classList.toggle("zen-mode", Boolean(isZen));
            localStorage.setItem(STORAGE_KEYS.zen, isZen ? "1" : "0");
        };

        if (localStorage.getItem(STORAGE_KEYS.zen) === "1") {
            applyZenState(true);
        }

        zenToggle?.addEventListener("click", () => {
            applyZenState(!document.body.classList.contains("zen-mode"));
        });

        zenRestore?.addEventListener("click", () => {
            applyZenState(false);
        });
    }

    /* Reading Progress Bar */
    function initReadingProgress() {
        const bar = document.getElementById("reading-progress");
        const article = document.getElementById("article-content");
        if (!bar || !article) return;

        const update = () => {
            const rect = article.getBoundingClientRect();
            const total = Math.max(1, article.offsetHeight - window.innerHeight * 0.6);
            const scrolled = Math.min(total, Math.max(0, -rect.top));
            const pct = Math.round((scrolled / total) * 1000) / 10;
            bar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
        };

        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update, { passive: true });
        update();
    }

    /* Table of Contents from Headings */
    function initToc() {
        const body = document.getElementById("markdown-body");
        const tocBox = document.getElementById("toc-box");
        const tocList = document.getElementById("toc-list");
        if (!body || !tocBox || !tocList) return;

        const headings = Array.from(body.querySelectorAll("h2, h3"));
        if (headings.length < 2) {
            tocBox.hidden = true;
            return;
        }

        tocList.innerHTML = "";
        headings.forEach((h, idx) => {
            if (!h.id) {
                const slug = (h.textContent || "")
                    .toLowerCase()
                    .trim()
                    .replace(/[^a-z0-9äöüß]+/g, "-")
                    .replace(/^-+|-+$/g, "");
                h.id = slug || `section-${idx + 1}`;
            }

            const li = document.createElement("li");
            li.className = h.tagName.toLowerCase() === "h3" ? "toc-sub" : "toc-item";
            const a = document.createElement("a");
            a.href = `#${h.id}`;
            a.textContent = (h.textContent || "").trim();
            li.appendChild(a);
            tocList.appendChild(li);
        });

        tocBox.hidden = false;
    }

    /* Bottom Metadata Lines (tags:, author:/autor:, timestamp) */
    function initBottomMetadata() {
        const body = document.getElementById("markdown-body");
        const metaBottom = document.getElementById("article-meta-bottom");
        const tagsEl = document.getElementById("article-tags");
        const authorTsEl = document.getElementById("article-author-timestamp");
        const dateTopEl = document.getElementById("article-date-top");
        const readingTimeEl = document.getElementById("reading-time");

        if (!body) return;

        const paragraphs = Array.from(body.querySelectorAll("p"));
        const tailParagraphs = paragraphs.slice(-6);

        let parsedTags = [];
        let parsedAuthor = "";
        let parsedTimestamp = "";

        tailParagraphs.forEach((p) => {
            const rawLines = (p.innerText || p.textContent || "")
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);

            const remainingLines = [];
            rawLines.forEach((line) => {
                const lower = line.toLowerCase();
                if (lower.startsWith("tags:")) {
                    const tagStr = line.slice(5).trim();
                    parsedTags = tagStr
                        .split(/[\s,]+/)
                        .map((t) => t.replace(/^#+/, "").trim().toLowerCase())
                        .filter(Boolean);
                } else if (lower.startsWith("author:")) {
                    parsedAuthor = line.slice(7).trim();
                } else if (lower.startsWith("autor:")) {
                    parsedAuthor = line.slice(6).trim();
                } else if (/^\d{4}-\d{2}-\d{2}(\s+\d{2}:\d{2})?$/.test(line)) {
                    parsedTimestamp = line;
                } else {
                    remainingLines.push(line);
                }
            });

            if (remainingLines.length !== rawLines.length) {
                if (remainingLines.length === 0) {
                    p.remove();
                } else {
                    p.textContent = remainingLines.join(" ");
                }
            }
        });

        const textForReading = (body.innerText || body.textContent || "").trim();
        const words = textForReading ? textForReading.split(/\s+/).length : 0;
        const minutes = Math.max(1, Math.round(words / 200));
        if (readingTimeEl && words > 0) {
            readingTimeEl.textContent = `${minutes} Min. Lesezeit`;
        }

        if (dateTopEl && parsedTimestamp) {
            dateTopEl.textContent = parsedTimestamp;
        }

        if (tagsEl && parsedTags.length > 0) {
            tagsEl.innerHTML = "";
            parsedTags.forEach((tag) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "tag-chip";
                btn.textContent = `#${tag}`;
                btn.addEventListener("click", () => applyTagFilter(tag));
                tagsEl.appendChild(btn);
            });
        }

        const metaParts = [];
        if (parsedAuthor) metaParts.push(parsedAuthor);
        if (parsedTimestamp) metaParts.push(parsedTimestamp);

        if (authorTsEl) {
            authorTsEl.textContent = metaParts.join(" · ");
        }

        if (metaBottom && (parsedTags.length > 0 || metaParts.length > 0)) {
            metaBottom.hidden = false;
        }

        initCitationAndExport(parsedAuthor, parsedTimestamp);
    }

    /* Citation, BibTeX, Copy & Print */
    function initCitationAndExport(parsedAuthor, parsedTimestamp) {
        const toggleBtn = document.getElementById("export-toggle-btn");
        const drawer = document.getElementById("export-drawer");
        const citationEl = document.getElementById("citation-text");
        const bibtexEl = document.getElementById("bibtex-text");
        const printBtn = document.getElementById("btn-print-pdf");

        const h1 = document.querySelector("#markdown-body h1");
        const docTitle = (h1?.textContent || document.title.split("|")[0] || "").trim();
        const author = parsedAuthor || CFG.defaultAuthor || "";
        const yearMatch = (parsedTimestamp || "").match(/^(\d{4})/);
        const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
        const url = window.location.href;

        if (citationEl) {
            const authorPrefix = author ? `${author} (${year}): ` : `(${year}) `;
            citationEl.textContent = `${authorPrefix}${docTitle}. ${CFG.siteTitle || ""}. Verfügbar unter: ${url}`;
        }

        if (bibtexEl) {
            const keyBase = (author.split(/\s+/).pop() || "entry")
                .toLowerCase()
                .replace(/[^a-z0-9]/g, "");
            const citeKey = `${keyBase || "doc"}${year}`;
            const lines = [
                `@misc{${citeKey},`,
                `  title = {${docTitle}},`
            ];
            if (author) lines.push(`  author = {${author}},`);
            lines.push(`  year = {${year}},`);
            lines.push(`  url = {${url}}`);
            lines.push(`}`);
            bibtexEl.textContent = lines.join("\n");
        }

        if (toggleBtn && drawer) {
            toggleBtn.addEventListener("click", () => {
                const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
                toggleBtn.setAttribute("aria-expanded", String(!expanded));
                drawer.hidden = expanded;
            });
        }

        printBtn?.addEventListener("click", () => window.print());

        document.querySelectorAll(".copy-mini-btn[data-copy-target]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const targetId = btn.getAttribute("data-copy-target");
                const targetEl = targetId ? document.getElementById(targetId) : null;
                if (!targetEl) return;
                const text = targetEl.textContent || "";
                navigator.clipboard?.writeText(text).catch(() => {});
                const orig = btn.textContent;
                btn.textContent = CFG.copiedLabel || "Kopiert ✓";
                setTimeout(() => {
                    btn.textContent = orig || CFG.copyLabel || "Kopieren";
                }, 1500);
            });
        });
    }

    /* Search & Tag Filtering */
    async function loadSearchIndex() {
        if (Array.isArray(searchIndex)) return searchIndex;
        if (!CFG.searchUrl) {
            searchIndex = [];
            return searchIndex;
        }
        try {
            const res = await fetch(CFG.searchUrl, { cache: "no-store" });
            if (!res.ok) {
                searchIndex = [];
                return searchIndex;
            }
            const data = await res.json();
            searchIndex = Array.isArray(data) ? data : [];
        } catch (_) {
            searchIndex = [];
        }
        return searchIndex;
    }

    function renderSearchResults(items, query, tagFilter) {
        const resultsBox = document.getElementById("search-results");
        const navTree = document.getElementById("nav-tree");
        if (!resultsBox) return;

        const q = (query || "").trim().toLowerCase();
        const t = (tagFilter || "").trim().toLowerCase();

        if (!q && !t) {
            resultsBox.hidden = true;
            resultsBox.innerHTML = "";
            if (navTree) navTree.hidden = false;
            return;
        }

        if (navTree) navTree.hidden = true;
        resultsBox.hidden = false;

        const matches = items.filter((doc) => {
            const title = String(doc.title || "").toLowerCase();
            const tags = String(doc.tags || "").toLowerCase();
            const content = String(doc.content || "").toLowerCase();

            const tagOk = !t || tags.split(/[\s,]+/).includes(t);
            const queryOk = !q || title.includes(q) || tags.includes(q) || content.includes(q);
            return tagOk && queryOk;
        });

        if (matches.length === 0) {
            resultsBox.innerHTML = `<div class="search-empty">Keine Treffer gefunden.</div>`;
            return;
        }

        resultsBox.innerHTML = matches
            .map((doc) => {
                const safeTitle = escapeHtml(doc.title || doc.url || "");
                const safeUrl = escapeHtml(doc.url || "#");
                const safeTags = escapeHtml(doc.tags || "");
                return `
                    <a class="search-result-item" href="${safeUrl}">
                        <div class="search-result-title">${safeTitle}</div>
                        ${safeTags ? `<div class="search-result-tags">${safeTags}</div>` : ""}
                    </a>
                `;
            })
            .join("");
    }

    async function applyTagFilter(tag) {
        activeTag = (tag || "").trim().toLowerCase();
        const banner = document.getElementById("active-tag-banner");
        const tagNameEl = document.getElementById("active-tag-name");
        const input = document.getElementById("search-input");

        if (activeTag) {
            if (tagNameEl) tagNameEl.textContent = `#${activeTag}`;
            if (banner) banner.hidden = false;
        } else {
            if (banner) banner.hidden = true;
        }

        const index = await loadSearchIndex();
        renderSearchResults(index, input ? input.value : "", activeTag);
    }

    function initSearch() {
        const input = document.getElementById("search-input");
        const clearBtn = document.getElementById("search-clear");
        const clearTagBtn = document.getElementById("clear-tag-btn");

        if (!input) return;

        input.addEventListener("input", async () => {
            const val = input.value;
            if (clearBtn) clearBtn.hidden = val.length === 0;
            const index = await loadSearchIndex();
            renderSearchResults(index, val, activeTag);
        });

        clearBtn?.addEventListener("click", async () => {
            input.value = "";
            clearBtn.hidden = true;
            const index = await loadSearchIndex();
            renderSearchResults(index, "", activeTag);
            input.focus();
        });

        clearTagBtn?.addEventListener("click", async () => {
            await applyTagFilter("");
        });
    }

    /* Optional Text-to-Speech */
    function initTts() {
        if (!CFG.ttsEnabled || !("speechSynthesis" in window)) return;

        const toggleBtn = document.getElementById("tts-toggle-btn");
        const drawer = document.getElementById("tts-drawer");
        const playPauseBtn = document.getElementById("tts-play-pause-btn");
        const prevBtn = document.getElementById("tts-prev-btn");
        const nextBtn = document.getElementById("tts-next-btn");
        const stopBtn = document.getElementById("tts-stop-btn");
        const progressEl = document.getElementById("tts-progress-text");
        const settingsToggle = document.getElementById("tts-settings-toggle");
        const settingsPanel = document.getElementById("tts-settings-panel");
        const voiceSelect = document.getElementById("tts-voice-select");
        const rateRange = document.getElementById("tts-rate-range");
        const pitchRange = document.getElementById("tts-pitch-range");
        const rateVal = document.getElementById("tts-rate-val");
        const pitchVal = document.getElementById("tts-pitch-val");

        const blocks = Array.from(
            document.querySelectorAll("#markdown-body h1, #markdown-body h2, #markdown-body h3, #markdown-body p, #markdown-body li")
        )
            .map((el) => (el.textContent || "").trim())
            .filter(Boolean);

        if (blocks.length === 0) return;
        if (toggleBtn) toggleBtn.hidden = false;

        let index = 0;
        let isPlaying = false;
        let isPaused = false;

        const updateProgress = () => {
            if (progressEl) {
                progressEl.textContent = `${Math.min(index + 1, blocks.length)} / ${blocks.length}`;
            }
        };

        const setPlayLabel = (playing) => {
            if (!playPauseBtn) return;
            playPauseBtn.textContent = playing
                ? `❚❚ ${CFG.ttsPauseLabel || "Pause"}`
                : `▶ ${CFG.ttsPlayLabel || "Abspielen"}`;
        };

        const populateVoices = () => {
            if (!voiceSelect) return;
            const voices = window.speechSynthesis.getVoices();
            const savedVoice = localStorage.getItem(STORAGE_KEYS.ttsVoice) || "";
            voiceSelect.innerHTML = "";
            voices.forEach((v) => {
                const opt = document.createElement("option");
                opt.value = v.name;
                opt.textContent = `${v.name} (${v.lang})`;
                if (v.name === savedVoice) opt.selected = true;
                voiceSelect.appendChild(opt);
            });
        };

        populateVoices();
        window.speechSynthesis.onvoiceschanged = populateVoices;

        const savedRate = parseFloat(localStorage.getItem(STORAGE_KEYS.ttsRate) || "1");
        if (!Number.isNaN(savedRate) && rateRange) {
            rateRange.value = String(savedRate);
            if (rateVal) rateVal.textContent = String(savedRate);
        }

        const savedPitch = parseFloat(localStorage.getItem(STORAGE_KEYS.ttsPitch) || "1");
        if (!Number.isNaN(savedPitch) && pitchRange) {
            pitchRange.value = String(savedPitch);
            if (pitchVal) pitchVal.textContent = String(savedPitch);
        }

        const speakCurrent = () => {
            window.speechSynthesis.cancel();
            if (index < 0 || index >= blocks.length) {
                isPlaying = false;
                isPaused = false;
                index = 0;
                setPlayLabel(false);
                updateProgress();
                return;
            }

            const utter = new SpeechSynthesisUtterance(blocks[index]);
            utter.lang = CFG.lang || "de";
            utter.rate = rateRange ? parseFloat(rateRange.value) || 1 : 1;
            utter.pitch = pitchRange ? parseFloat(pitchRange.value) || 1 : 1;

            const chosenVoiceName = voiceSelect?.value;
            if (chosenVoiceName) {
                const voice = window.speechSynthesis.getVoices().find((v) => v.name === chosenVoiceName);
                if (voice) utter.voice = voice;
            }

            utter.onend = () => {
                if (!isPlaying) return;
                index += 1;
                if (index < blocks.length) {
                    updateProgress();
                    speakCurrent();
                } else {
                    isPlaying = false;
                    isPaused = false;
                    index = 0;
                    setPlayLabel(false);
                    updateProgress();
                }
            };

            utter.onerror = () => {
                isPlaying = false;
                isPaused = false;
                setPlayLabel(false);
            };

            isPlaying = true;
            isPaused = false;
            setPlayLabel(true);
            updateProgress();
            window.speechSynthesis.speak(utter);
        };

        toggleBtn?.addEventListener("click", () => {
            if (!drawer) return;
            const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
            toggleBtn.setAttribute("aria-expanded", String(!expanded));
            drawer.hidden = expanded;
        });

        settingsToggle?.addEventListener("click", () => {
            if (!settingsPanel) return;
            const expanded = settingsToggle.getAttribute("aria-expanded") === "true";
            settingsToggle.setAttribute("aria-expanded", String(!expanded));
            settingsPanel.hidden = expanded;
        });

        voiceSelect?.addEventListener("change", () => {
            localStorage.setItem(STORAGE_KEYS.ttsVoice, voiceSelect.value);
            if (isPlaying) speakCurrent();
        });

        rateRange?.addEventListener("input", () => {
            if (rateVal) rateVal.textContent = rateRange.value;
            localStorage.setItem(STORAGE_KEYS.ttsRate, rateRange.value);
        });

        pitchRange?.addEventListener("input", () => {
            if (pitchVal) pitchVal.textContent = pitchRange.value;
            localStorage.setItem(STORAGE_KEYS.ttsPitch, pitchRange.value);
        });

        playPauseBtn?.addEventListener("click", () => {
            if (isPlaying && !isPaused) {
                window.speechSynthesis.pause();
                isPaused = true;
                setPlayLabel(false);
            } else if (isPaused) {
                window.speechSynthesis.resume();
                isPaused = false;
                setPlayLabel(true);
            } else {
                speakCurrent();
            }
        });

        prevBtn?.addEventListener("click", () => {
            index = Math.max(0, index - 1);
            speakCurrent();
        });

        nextBtn?.addEventListener("click", () => {
            index = Math.min(blocks.length - 1, index + 1);
            speakCurrent();
        });

        stopBtn?.addEventListener("click", () => {
            window.speechSynthesis.cancel();
            isPlaying = false;
            isPaused = false;
            index = 0;
            setPlayLabel(false);
            updateProgress();
        });

        updateProgress();
    }

    /* Sequential Prev / Next Strictly Sorted by data-order Ascending */
    function initSequentialNav() {
        const prevEl = document.getElementById("nav-prev");
        const nextEl = document.getElementById("nav-next");
        const prevTitleEl = document.getElementById("nav-prev-title");
        const nextTitleEl = document.getElementById("nav-next-title");

        if (!prevEl || !nextEl) return;

        const links = Array.from(document.querySelectorAll("#nav-tree .nav-link"));
        const seenUrls = new Set();

        const items = links
            .map((link, domIndex) => {
                const href = link.getAttribute("href");
                if (!href || seenUrls.has(href)) return null;
                seenUrls.add(href);

                const rawOrder = parseInt(link.dataset.order || "99", 10);
                const order = Number.isNaN(rawOrder) ? 99 : rawOrder;
                const title = (link.getAttribute("title") || link.textContent || "").trim();
                const dir = (link.dataset.dir || "").trim();

                return { href, order, title, dir, domIndex };
            })
            .filter(Boolean)
            .sort((a, b) => {
                if (a.order !== b.order) return a.order - b.order;
                if (a.dir !== b.dir) return a.dir.localeCompare(b.dir);
                return a.domIndex - b.domIndex;
            });

        const currentPath = normalizePath(window.location.pathname);
        const currentIndex = items.findIndex((item) => normalizePath(item.href) === currentPath);

        if (currentIndex === -1) {
            prevEl.hidden = true;
            nextEl.hidden = true;
            return;
        }

        const prevItem = currentIndex > 0 ? items[currentIndex - 1] : null;
        const nextItem = currentIndex < items.length - 1 ? items[currentIndex + 1] : null;

        if (prevItem) {
            prevEl.href = prevItem.href;
            if (prevTitleEl) prevTitleEl.textContent = prevItem.title;
            prevEl.hidden = false;
        } else {
            prevEl.hidden = true;
        }

        if (nextItem) {
            nextEl.href = nextItem.href;
            if (nextTitleEl) nextTitleEl.textContent = nextItem.title;
            nextEl.hidden = false;
        } else {
            nextEl.hidden = true;
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        initThemeAndFont();
        initSidebarAndZen();
        initReadingProgress();
        initToc();
        initBottomMetadata();
        initSearch();
        initTts();
        initSequentialNav();
    });
})();
