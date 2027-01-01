# Quality Control

Review every design as a senior creative director who has seen ten thousand ads and is bored by nine thousand of them.

## 1. Process
1. **Render, then look.** Read the PNG. Never score from code or descriptions.
2. **Thumbnail test.** View at ~30% (render.py `--thumb` writes a 360px copy). Does the idea survive?
3. **Run `design_validation.py`** for the measurable checks, and **`originality_check.py --refs research/shortlist.jsonl`** — REPLICATION RISK or "close — check the transfer test" is reworked before scoring; "tone and texture only" means put both side by side and keep it if idea and layout differ. Then the premium detail pass (`premium-minimal.md` §11).
4. **Score** with the rubric below; write one line of evidence per score.
5. **Fix** anything <7 and anything flagged by validation; re-render; re-score. Max 3 loops — then replace the idea.
6. Present the score as a self-review heuristic, not proof.

**What the scripts can't see, so check by eye** (each of these passed validation in test work): artwork lines crossing letters; the product looking like a different object (a cooker read as a frying pan, a wall purifier as a water heater, until handles or pipes were drawn); a story whose key fact isn't in the picture; bright specks (city lights, sparkle) behind small type, which pass contrast but break the letters (blur that strip: `backdrop-filter`); two equal overlapping circles (a Venn diagram or a card logo); a white object on white (put it on a contrasting surface); an empty lower half in 9:16 (set the message high and run the largest shape down under the bar); **words drawn inside an image** the checker can't read (put an empty `<div data-role="headline">` over them so at least their position is checked). Ask: *what is the object, who is speaking, what just happened?* A stranger should answer all three from the picture.

## 2. Rubric (10 × 10 = 100). Target ≥85, no criterion <7.

| Criterion | 10 looks like | ≤6 looks like |
|---|---|---|
| **Originality** | you haven't seen it in the category; fresh angle | template, category cliché, resembles a known ad |
| **Concept strength** | one clear idea, 1+1=3 between image and words | decoration; image just illustrates copy |
| **Brand relevance** | recognisable with logo covered; on-strategy | swap-the-logo test fails |
| **Composition** | intentional archetype, tension, controlled path | centred default, balanced to death, accidental |
| **Typography** | right voice, crafted spacing, clear 3-level hierarchy | default font, similar sizes, poor kerning, widows |
| **Art direction** | decided camera/light/grade; realistic; cohesive | stock feel, AI tells, mismatched light |
| **Visual hierarchy** | 1st/2nd/3rd read obvious in <1s | competing elements |
| **Advertising effectiveness** | scroll-stop + message + brand land for the objective | pretty but unclear; wrong CTA load |
| **Technical execution** | pixel-perfect, safe zones, legible, correct sizes | misalignment, low-res assets, cropped text |
| **Memorability** | you could describe it tomorrow | forgettable |

## 3. Anti-generic rules (hard fails)
Reject the design if it contains any of these without a stated conceptual reason:
- **Template layout:** centred product, headline above, logo below; everything centred or the same size
- **Web-page look:** rounded cards, pill buttons, icon rows, chat bubbles, glass or frosted panels
- **Effects as ideas:** purple-blue or orange-pink gradients, mesh gradients, glows, text shadows, outlined text, flares, bokeh, blobs, sparkles, floating spheres
- **Stuck-on selling:** badges, starbursts, stickers, ribbons, "premium quality" callout lines, red swooshes or price bursts on premium goods, sticker mascots
- **Stock thinking:** handshakes, laptops on desks, wireframe globes, floating product with random splash, fruit or leaves, festival clutter, a licensed character as the idea
- AI tells (`art-direction.md` §9); more than ~25 words outside a carousel; more than 2 typefaces
- Copying an existing campaign's idea or composition

## 3b. Automated tells
`scripts/slop_check.py` flags generated-looking copy (elevate, unlock, "where X meets Y", lists of three adjectives, emoji) and styling (purple gradients, glassmorphism, rounded cards, default UI fonts, everything centred). `scripts/concept_check.py` flags ideas that are already common in the category, even when the picture would differ. Both find habits; neither replaces looking.

## 4. Quick diagnosis for "it feels generic"
Ask in order: Is there an idea (if not, no layout fixes it)? Is one element ≥3:1 dominant? Is anything unexpected? Is the typeface a decision or a default? Does the palette come from the product or brand? Delete each decoration: is anything lost?

## 5. Review output
Use `templates/design-review.md`. Include: the rendered image path, validation report summary, the score table with evidence, top 3 fixes, and the verdict (ship / refine / replace).
