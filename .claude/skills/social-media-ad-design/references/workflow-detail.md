# Workflow detail

Load the section a step names, at Professional or Advanced depth. Fast depth doesn't need this file.

## 3. Reference discovery
**Start with what is already studied:** run `py <SKILL>/scripts/pin_search.py "<category or benefit words>"` (add `--codes` or `--engine`), or `--like "<the human situation in a sentence>"` to search by meaning across categories, and look at the results before searching the web. Then read the client's row in `knowledge-base/saturation-map.md` and in `references/industry-playbooks.md` (grep the row, don't load the whole playbook file) and search outside for what the library lacks. Search with subject + problem words; style words mostly return looks without ideas.

Load `references/creative-research.md` — it has the source list, query strategy and the honesty rules. In short:
- Run `scripts/reference_discovery.py` for the sources it can reach without login (Are.na API, design-press RSS feeds, optional Meta Ad Library with a token). It writes candidates to `research/candidates.jsonl`.
- **Pinterest, Behance, Instagram:** steps and scripts in `knowledge-base/capture-methods.md`. Signed in, Pinterest gives about 72 pins a search with links; logged out about 13. Read 10–20 whole Behance case studies, not covers. For a brand with a feed, look at 8–10 official accounts.
- **Look at everything you count as inspected:** `scripts/reference_board.py research/candidates.jsonl --out research/boards/run1` makes numbered boards of 24; Read each board, then `--mark` what you inspected and shortlisted. Boards are for choosing only: open each kept image large before writing its note (from small pictures 2 notes in 5 missed the brand or misread the ad). Watch for the Pinterest trap (`references/premium-minimal.md` §12).
- WebSearch, the built-in browser, and the `awwwards` and `inspo` MCPs cover the rest. Follow trails: related projects, the agency's other work, the board a pin sits on.
- Search **across industries**, not just the client's (`references/industry-playbooks.md` has the cross-pollination map).
- `scripts/metadata_extraction.py` turns any list of URLs into structured records (title, author, brand, image, description).
- `scripts/reference_dedup.py` removes duplicates by URL and by perceptual hash.
- Targets at Advanced depth where access allows: discover hundreds, **visually inspect 50–100**, shortlist **15–25**. Report the real numbers. Never claim to have seen something you couldn't open.

## 4. Visual analysis
For each shortlisted reference, actually look at the image (screenshot via browser or Read the image file), then:
- Run `scripts/visual_analysis.py <image>` for measurable facts (palette, contrast, negative space, thirds-weight, visual complexity, focal centre of mass). They describe, they don't grade.
- Add the human read using the 21-point lens in `references/creative-research.md` §4. Say **why it works** and what principle transfers — never what to copy.
- Store each in the knowledge base: `scripts/kb.py add …` (see "Knowledge base" below).
- Write `research/research-report.md` from `templates/research-report.md`.

## 9. Visual review
Render and **look at every PNG** (Read the file). Put all directions or all formats on one board with `py <SKILL>/scripts/contact_sheet.py exports/*-1080x1350.png --out concepts/directions.png --labels` and compare them side by side. Then run:
`py <SKILL>/scripts/design_validation.py exports/x.png --format 1080x1920 --placement story [--layout designs/x.layout.json]`
It checks size, safe zones, contrast of the rendered letters, overlaps, cut or hidden text, the 3:4 profile-grid crop, missing images and fonts, type size, crowding and thumbnail legibility. Mark every logo, headline, CTA and product with `data-role`, intended crops or overlaps with `data-bleed` / `data-overlap`, and lettering inside a drawing (dates, a pack label) with `data-art`. **PASS means only that these checks passed:** it can't see a weak idea, a cropped-out idea, or a line that contradicts the picture, so always look. NOT CHECKED means there was no layout map; render with `render.py`. For Photoshop or Figma work, read every type size from the source file yourself (26px minimum): six earlier posts scored 83–89 with 13–20px small type nobody could read on a phone. Then the originality guard:
`py <SKILL>/scripts/originality_check.py exports/*.png --refs research/shortlist.jsonl`
(and `--refs <SKILL>/knowledge-base/research-shortlist.jsonl`; for library pins `pinterest-shortlist.jsonl --lib <library folder>`). It must say how many references it compared; "NOT CHECKED" is not a pass. REPLICATION RISK or "close" means rework two of idea, archetype, type, image language ("tone and texture only": look at both side by side). Then `py <SKILL>/scripts/slop_check.py designs/*.html` (generic copy and styling tells) and, for two or more pieces, `campaign_check.py exports/*.layout.json` (one system across pieces and formats); for a client with memory, `brand_memory.py check "<brand>" exports/*.layout.json`. Finish with the detail pass in `references/premium-minimal.md` §11. Run the quality gate in `references/pinterest-ad-intelligence.md` §6. Then score each direction with `templates/design-review.md` using `references/quality-control.md` (10 criteria × 10). Target ≥85/100 with no criterion below 7. A score from the maker is a heuristic; say so. At Advanced depth run the full independent review panel (3 reviewers at Professional) in `references/creative-review.md` (specialist reviewers, as subagents where the agent supports them) and report the median and the disagreements.

## Knowledge base

`scripts/kb.py` searches the starter set in `knowledge-base/reference-index.jsonl` plus the user's own references, which it saves in `~/.social-media-ad-design/`. It gets better with every job.
```
py <SKILL>/scripts/kb.py add --url URL --brand "…" --agency "…" --industry automotive --approach "visual metaphor" --layout "negative-space" --why "…" [--image path] [--tags …]
py <SKILL>/scripts/kb.py search "typography-led luxury negative space" --industry fashion --limit 15
py <SKILL>/scripts/kb.py stats
```
`add` runs visual analysis and hashing when given an image, rejects near-duplicates, and stores links and analysis, not artwork. `pin_search.py` searches 1,609 studied pins plus 1,298 later references (Pinterest, Behance) by word, category code (`--codes`) or engine (`--engine`); `--board` shows them. To study new Pinterest boards: `pinterest_board_capture.js`, `capture_server.py`, `pinterest_library.py`, then `pin_search.py build --lib <library>`.

Keep durable principles in `knowledge-base/layout-patterns.md`, `creative-techniques.md`, `campaign-insights.md` (timeless vs trend is marked there).

