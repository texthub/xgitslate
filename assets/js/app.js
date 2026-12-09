/**
 * xgitslate — Client-Side Engine
 * Handles zero-frontmatter metadata parsing (menu, author/autor, tags & datetime),
 * academic citation & BibTeX generation, TOC, live search, tag filtering, and keyboard shortcuts.
 */

document.addEventListener("DOMContentLoaded", () => {
    initThemeAndTypography();
    initSidebarAndZenMode();
    const meta = parseTrailingMetadata();
    initCitationAndExport(meta);
    buildTableOfContents();
    calculateReadingTime();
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

    // Sync browser <title> with rendered H1 if present
    const firstH1 = mdBody.querySelector("h1");
    if (firstH1) {
        articleTitle = firstH1.textContent.trim();
        document.title = `${articleTitle} | ${siteTitle}`;
    }

    // Remove trailing empty paragraphs if any exist
    while (mdBody.lastElementChild && mdBody.lastElementChild.tagName === "P" && mdBody.lastElementChild.textContent.trim() === "") {
        mdBody.lastElementChild.remove();
    }

    const paragraphs = Array.from(mdBody.querySelectorAll("p"));
    const dateRegex = /^\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?$/;

    // Inspect up to the last 5 paragraphs at the bottom of the document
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
                // Handled server-side by Liquid for sidebar navigation; strip from article body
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

    // Render extracted metadata cleanly in bottom footer bar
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

    // Build formatted citation & BibTeX string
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

    // One-click clipboard copy handlers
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

/* --- 7. Build Prev/Next Links Directly from Sidebar Order --- */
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

/* --- 8. Live Search & Tag Filtering --- */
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

/* --- 9. Reading Progress Bar --- */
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

/* --- 10. Keyboard Shortcuts (/, Left, Right) --- */
function initKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
        const tag = document.activeElement.tagName.toLowerCase();
        if (tag === "input" || tag === "textarea") {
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
