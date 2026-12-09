/**
 * xgitslate — Client-Side Engine
 * Handles zero-frontmatter metadata parsing (menu, tags & datetime),
 * TOC generation, live search, tag filtering, and keyboard navigation.
 */

document.addEventListener("DOMContentLoaded", () => {
    initThemeAndTypography();
    initSidebarAndZenMode();
    parseTrailingMetadata();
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

/* --- 3. Parse Trailing Menu, Tags & Datetime (Order & Blank-Line Independent) --- */
function parseTrailingMetadata() {
    const mdBody = document.getElementById("markdown-body");
    if (!mdBody) return;

    // Sync browser <title> with rendered H1 if present
    const firstH1 = mdBody.querySelector("h1");
    if (firstH1 && window.XGITSLATE_CONFIG) {
        document.title = `${firstH1.textContent.trim()} | ${window.XGITSLATE_CONFIG.siteTitle}`;
    }

    // Remove trailing empty paragraphs if any exist
    while (mdBody.lastElementChild && mdBody.lastElementChild.tagName === "P" && mdBody.lastElementChild.textContent.trim() === "") {
        mdBody.lastElementChild.remove();
    }

    const paragraphs = Array.from(mdBody.querySelectorAll("p"));
    if (paragraphs.length === 0) return;

    let tags = [];
    let timestamp = "";
    const dateRegex = /^\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2})?$/;

    // Inspect up to the last 4 paragraphs at the bottom of the document
    const tailCandidates = paragraphs.slice(-4);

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
                // Processed server-side by Liquid for sidebar label; remove from rendered article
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

    // Render extracted metadata cleanly
    const bottomBar = document.getElementById("article-meta-bottom");
    const tagContainer = document.getElementById("article-tags");
    const timeContainer = document.getElementById("article-timestamp");
    const topDateContainer = document.getElementById("article-date-top");

    if (tags.length > 0 || timestamp) {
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

    if (timestamp) {
        timeContainer.textContent = timestamp;
        if (topDateContainer) topDateContainer.textContent = `Published: ${timestamp}`;
    }
}

/* --- 4. Automatic Table of Contents & Heading Anchors --- */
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
        anchor.setAttribute("aria-label", "Link to section");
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

/* --- 5. Estimated Reading Time --- */
function calculateReadingTime() {
    const mdBody = document.getElementById("markdown-body");
    const target = document.getElementById("reading-time");
    if (!mdBody || !target) return;

    const words = mdBody.innerText.trim().split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    target.textContent = `${minutes} min read`;
}

/* --- 6. Build Prev/Next Links Directly from Sidebar Order --- */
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

/* --- 7. Live Search & Tag Filtering --- */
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
            : `<div class="search-result-item">No matching documents found.</div>`;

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

/* --- 8. Reading Progress Bar --- */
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

/* --- 9. Keyboard Shortcuts (/, Left, Right) --- */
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
