# Editable output: Figma and Photoshop

Load in step 7 when the user wants layered files. The HTML render stays the master for review; the editable file must match it.

## 1. From render to layers
1. Render the approved HTML with `render.py`; it writes `<name>.layout.json` next to the PNG.
2. `py <SKILL>/scripts/layer_spec.py exports/x.layout.json --out designs/x.layers.json` lists every layer back to front with names, positions, fonts, sizes, colours, tracking and leading.
3. Build the file from the spec with the connected tool (below), then export it and compare it with the render side by side (`contact_sheet.py`). Fix any difference larger than a few pixels or any wrong font.

## 2. Naming and structure (both tools)
- One frame or document per format, named `<campaign> / <direction> / <format>`, e.g. `diwali / lamp-count / 1080x1350`.
- Layer names start with the role: `headline / …`, `body / …`, `cta / …`, `logo`, `product`, `image / …`, `lettering / …`.
- Group as: `copy`, `brand`, `product`, `background`. Lock the background.
- Text stays live text; never outline or rasterise it. Images go in as smart objects (Photoshop) or image fills in named frames (Figma), not flattened.
- Keep exact type values: size, weight, tracking in thousandths of an em, leading in pixels.
- Colours as styles or variables named by role (`ink`, `field`, `accent`), not raw hex scattered across layers.

## 3. Figma
- Load the figma-use skill before `use_figma`. Search existing components and styles in the client's file first; use their variables when they exist.
- Use auto layout only where the content will change (body copy, CTA); keep the art direction absolute.
- Place each format frame inside one section named after the campaign. Add a text note with the fonts, colours and image sources.
- Build from `layer_spec.py` output: one frame per format, each layer named as in the spec, text as live text with the exact size, tracking and line height. Create colour variables (`ink`, `field`, `accent`) and text styles once, and bind every layer to them, so campaign variants change in one place.
- For a campaign, make the first format a component or keep its frame as the master, and derive the others by recomposing, not scaling.
- **Verify:** take a screenshot of each frame and compare it with the HTML render; check the layer names and fonts in the file. Report any font Figma substituted.

## 4. Photoshop (native, through photoshop-mcp)
Uses [photoshop-mcp](https://github.com/alisaitteke/photoshop-mcp) by Ali Sait Teke (MIT): Photoshop on Windows or macOS plus Node 18+. Install for Claude Code with `claude mcp add photoshop -- npx -y @alisaitteke/photoshop-mcp`; other agents add the same command to their MCP config. Photoshop must already be open.

1. **Plan without the model:** render with `render.py --art` first. It also writes `<name>-art.png`, everything except the live text, which the plan places as one locked artwork layer so drawings and shapes match the render. Then `py <SKILL>/scripts/ps_plan.py plan exports/x.layout.json --psd <job>/designs/x.psd --out designs/x.ps-plan.json`. If the agent can list the server's tools, save the list to a file and add `--tools tools.txt`: steps the server doesn't offer move to `fallbacks`, never into the plan.
2. **Check first:** `photoshop_ping` (retry once on `extendscript_timeout` while Photoshop starts), then `photoshop_get_state`. Never touch the user's open documents: create a new one and pass its id as `document_id` on every call.
3. **Fonts first:** save `photoshop_list_fonts` (with `query` per family) to a file and rerun `ps_plan.py plan … --fonts fonts.txt`. It stops if a font is missing: a missing font makes Photoshop fall back to a default face and drop the colour and text box. Install the font file with `photoshop_install_font`, or substitute with `--font-map "Young Serif=Georgia"` and tell the user.
4. **Run the steps in order**, in one batch where the agent allows. Each text layer stays live text, each image becomes a smart object, the background layer is locked.
5. **Verify:** save `photoshop_get_layers` output to a file and run `ps_plan.py verify designs/x.ps-plan.json layers.json`; then export a PNG and run `ps_plan.py fidelity exports/x.png designs/x-photoshop.png`. It compares the pixels and names the areas that differ. A substituted font changes line breaks, so expect it to fail there: fix the box or size, or install the real font.
6. **Grade and finish** with the server's recipes where they fit the art direction: `photoshop_recipe_apply_color_grade`, `photoshop_apply_noise` for grain, `photoshop_recipe_export_social_variants` or `photoshop_recipe_split_carousel` for formats and carousels. Each recipe is one undo step.
7. **Revisions:** `ps_plan.py revise exports/old.layout.json exports/new.layout.json` finds layers by stable id (`headline-1 | …`, so keep the part before the bar) and lists only what changed: text, style, box, opacity, position, image. Removed layers are hidden, not deleted. New text makes Photoshop drop coloured or bold words, so the plan sets them again. Finish with `fidelity`: longer text can run into the layer below. Never rebuild the document for a copy change.
8. **Save** the PSD and export PNGs, then run `design_validation.py` on the exports.

Placed images keep their own pixel size, so the plan includes a scale step; check the bounds it gives. If Photoshop isn't running or a step fails, say so, keep the HTML master as the delivery, and leave `ps_plan` output in the job folder for later. Generative tools (`generative_fill` and others) need an Adobe account; use them only when the user asks.

## 5. Hand-off note
Write in the delivery: tool and file link or path, fonts (with licence status), colour values, image sources and rights, which layers change per execution, and anything that differs from the HTML master.
