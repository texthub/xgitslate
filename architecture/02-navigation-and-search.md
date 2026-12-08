<!-- menu: Search & Navigation -->
# Directory Taxonomy, Tag Filtering, and Client-Side Indexing

As a text archive grows across multiple thematic folders, linear lists quickly lose clarity. **xgitslate** solves discovery through three complementary layers.

## Folder-Based Sections

Every top-level subdirectory in the repository—such as `architecture/` or `essays/`—is automatically rendered as a collapsible section in the left sidebar. Files inside each folder are sorted alphabetically, allowing numerical prefixes (`01-`, `02-`) to control reading order without cluttering the visible menu text.

## Instant Tag Filtering

Clicking any tag pill at the bottom of an article filters the sidebar navigation to display only documents sharing that tag. This turns flat folders into a cross-referenced knowledge graph without maintaining separate index pages.

## Static JSON Search Index

During the GitHub Pages build step, Jekyll compiles `search.json` containing the extracted `H1` title, path, tags, and normalized plain text of every Markdown file. On the client side, a lightweight Vanilla JavaScript filter queries this index in real time with zero network latency after initial load.


tags: architecture search navigation taxonomy

2026-12-08 21:38
