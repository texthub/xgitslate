# How Zero-Frontmatter Document Parsing Works in xgitslate

Traditional Jekyll setups rely on YAML blocks enclosed by triple dashes at the top of every file. While functional, YAML frontmatter creates friction when exporting drafts from external writing tools or syncing plain Markdown archives.

## Document Anatomy

Every document in **xgitslate** follows a natural, human-readable layout:

1. **Title (`# H1`):** The first level-one heading defines the document's main title and browser tab label.
2. **Body Text:** Standard GitHub Flavored Markdown with support for `## H2` subheadings, blockquotes, tables, and fenced code blocks.
3. **Trailing Metadata:** Separated by blank lines at the bottom of the file, a `tags:` line and a `YYYY-MM-DD HH:MM` timestamp provide structured indexing in any order.

## Optional Menu Overrides

By default, the sidebar displays a cleaned version of the filename—turning `01-zero-frontmatter.md` into **Zero frontmatter**. If a long filename is needed on disk, you can place an invisible HTML comment anywhere in the file to set a concise menu label:

```html
<!-- menu: Short Label -->
