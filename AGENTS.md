- Do not preserve backward compatibility. Remove obsolete pages instead of leaving stale ones alongside their replacements.
- Choose the simplest structure that fully meets the current need. Avoid speculative sections and nesting.
- Prefer established documentation patterns over inventing new ones. Match the structure and tone of the pages already in this site.

## What this repository is

The public documentation site for AuRORA, built with **MkDocs Material** and published to GitHub Pages. The application source lives in a separate repository (`../AuRORA`).

```bash
pip install -r requirements.txt
mkdocs serve    # local preview
mkdocs build    # static output
```

## Conventions

- All content is written in **pt-BR**. The site language is set in `mkdocs.yml`.
- Every new page must be added to the `nav:` tree in `mkdocs.yml`, or it will not appear in the site navigation.
- Images go in `docs/assets/images/`.
- Available markdown extensions are limited to what `mkdocs.yml` declares: `attr_list`, `md_in_html`, `mdx_math`, `pymdownx.superfences` (with `mermaid` fences), `pymdownx.emoji`, `footnotes`. **Admonitions (`!!! note`) are not enabled** — use blockquotes for callouts.
- `mdx_math` is declared but no MathJax bundle is loaded in `extra_javascript`, so LaTeX will not render. Use fenced code blocks for formulas until MathJax is wired up.
- Keep markdown tables column-consistent; several pages are large register tables where a broken row silently corrupts rendering.

## Hardware documentation

`docs/guilhermo/doc_hardware.md` describes the MODBUS-RTU protocol between the controller and the antennas.

**This page is the protocol specification that the application code follows.** The authority chain is:

1. The hardware team's protocol specification (PDF supplied by the team)
2. This page
3. `AuRORA/backend/aurora_protocol/` in the application repository, pinned to this page by golden vectors in `AuRORA/backend/tests/unit/protocol/`

A change from the hardware team updates this page first; the code then follows it. When the code disagrees with this page, the code is wrong. Earlier versions of this page had wrong units (motor steps instead of degrees), wrong register addresses, wrong timestamp width, and swapped MODBUS function codes, so verify every edit against the hardware team's specification.
