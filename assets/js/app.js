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

    const normalizePath = (url) => {
        try {
            return new URL(url, window.location.origin).pathname.replace(/\/+$/, "") || "/";
        } catch (_) {
            return url.replace(/\/+$/, "") || "/";
        }
    };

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
