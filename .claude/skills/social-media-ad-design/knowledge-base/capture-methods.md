# Capture methods

Step-by-step capture for Pinterest, Behance and Instagram. Read only when capturing new references.

## 2b. Pinterest method (tested December 2026)

1. **Queries.** Write 6–10 searches mixing craft and idea words, not just style words: `minimal typography poster advertising`, `swiss poster negative space`, `print ad visual metaphor minimal`, `editorial layout fashion campaign`, `product photography hard light minimal`, `oversized type poster`, plus 2–3 for donor industries. Add the year or a studio name to dig past trend pins.
2. **Open** `https://www.pinterest.com/search/pins/?q=<query>` in the built-in browser. A login dialog appears; pins load behind it. Press Escape. Click **"Less AI"** if the filter row offers it. Use the suggestion chips (e.g. "Editorial", "Design minimalism") as further queries.
3. **Load** more pins by scrolling (`window.scrollTo(0, document.body.scrollHeight)` a few times with a pause).
4. **Capture** by running `scripts/pinterest_capture.js` with the browser's JavaScript tool (paste the file content; wrap the result in `JSON.stringify(...)`). Save the returned JSON to `research/pinterest-<slug>.json`.
5. **Ingest**: `py scripts/pinterest_ingest.py research/pinterest-*.json --out research/candidates.jsonl --append`.
6. **Inspect**: `py scripts/reference_board.py research/candidates.jsonl --source pinterest --out research/boards/pinterest` → Read every board → `--mark … --shortlist n,n,n --out-jsonl research/shortlist.jsonl`.
7. **Note from the large picture, not the board.** On 16 December, 1,252 notes written from 24-picture boards were compared with the image at about 390 px or more: 543 needed changes, most often a missing brand, sometimes the idea itself (wrong brand, a chess king read as an arm, a lawyer's ant read as a pin). Read the small print: it names the brand and often the idea.
8. **Trace** shortlisted pins: open the pin (logged in) or reverse-search the image to find the original studio/campaign before citing it; record credits in the KB.

Logged out you get roughly a dozen image-only "gated" pins per search — enough for 6–10 queries to reach 80–120 discovered. If the user signs in **themselves** in the browser pane (never enter credentials for them), captures include pin links, titles and outbound sources, and scrolling loads far more. Respect rate: a few seconds between searches; don't automate hundreds of queries.

**Signed in, many searches:** use `scripts/pinterest_search_capture.js` with `capture_server.py` (steps are in its header): about 72 pins per search with links. 19 searches gave 1,360 unique pins in December 2026. Word searches as subject + problem, not style (`creative-thinking.md` §1 has the numbers).

**Official Pinterest MCP server.** Pinterest has announced one (`https://api.pinterest.com/mcp`: Pin search, boards, trends, audience insights, ads data). On 15 December 2026 it was **not open to the public**: the [product page](https://developers.pinterest.com/about-pinterest-mcp/) offers a [waiting list](https://help.pinterest.com/en/mcp-interest), and the address answers 401 without a Pinterest token. When the user has access, they add it themselves with their own token as an HTTP server; then use it first for search and trends and keep the browser route for looking closely. Until then don't claim to have used it. Packages with similar names are third-party, so read their code before suggesting one.

## 2c. Behance method (tested December 2026)

1. Start from `behance.net/galleries/advertising`, `/graphic-design`, `/photography` and "best of Behance". These are curated. Keyword searches return mostly mock-ups and packaging templates; use them only for a narrow need. Award badges on a project are a good filter.
2. Capture a grid with `scripts/behance_capture.js` (header explains it) → `py scripts/behance_ingest.py captures/behance-grid-*.json --out research/candidates.jsonl --append` → `reference_board.py` → look at every board → `--mark`.
3. For the 10–20 best, capture the whole project and make a sheet: `behance_ingest.py captures/behance-projects-*.json --sheets research/boards/projects`. Read each sheet **and** its text.
4. For each write: the fact it rests on, how the system stretches over formats, the one colour or type rule, and what the designers refused to do. Results quoted there are the agency's claims.

## 2d. Instagram method (tested December 2026)

1. Needs the user's own signed-in browser. Read-only: no likes, follows, comments or messages.
2. Get handles from the brand's official site. Guessing lands on private people's accounts; leave at once if it does, and don't record it.
3. One profile at a time, wait for the grid, zoom the page out, take one screenshot of the grid, then open 2–3 posts that explain the system. A few seconds between profiles; stop if Instagram shows any warning.
4. Choose 3 official brands in the category, 3 outside it, 2 agencies or studios, 2 from the client's own market.
5. Note per account: cover device, named formats, share of crafted to casual posts, how often the product appears, voice, what is repeated. Not likes: they mostly measure account size.
