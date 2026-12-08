<!-- menu: Overview -->
# xgitslate: A Distraction-Free Publishing Engine for Pure Markdown

**xgitslate** transforms a standard GitHub repository into a structured, fast, and reader-centric publication system without requiring rigid YAML headers or complex build pipelines.

## Core Philosophy

Most static site generators force writers to wrap their thoughts in configuration blocks before writing a single sentence. In **xgitslate**, plain Markdown files remain the single source of truth. Drop a file into a directory, push it to GitHub, and GitHub Pages renders it into an editorial reading environment.

> Simplicity in the source format guarantees longevity. A text written today should remain readable in fifty years without specialized software.

## Key Capabilities

* **Zero-Frontmatter Parsing:** Page titles are derived automatically from the primary `H1` heading, while tags and timestamps placed at the end of a document are extracted into interactive metadata controls.
* **Directory-Driven Taxonomy:** Subdirectories automatically become collapsible sections in the sidebar, keeping multi-topic repositories organized.
* **Compact Navigation Labels:** Menu items are generated from clean filenames (stripping numerical sorting prefixes like `01-`), while hovering reveals the full essay title.
* **Client-Side Search & Tag Filtering:** Press `/` anywhere to search across titles, full text, and tags without any external backend.

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |

| `/` | Focus the sidebar search bar |
| `←` / `→` | Navigate to the previous or next document |
| `Esc` | Exit search input |


tags: xgitslate architecture markdown github-pages

2026-12-08 21:33
