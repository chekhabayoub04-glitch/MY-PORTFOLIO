---
name: post-3d
description: Makes graphic-design posts with real 3D objects (laptop and phone mockups, a web page that flows out of a phone and rolls up, sculpted 3D type in Arabic or Latin, silk and studio sets) from one prompt, rendered in Blender for free with no image-AI credits. Use for Instagram or Facebook posts, ads and agency-style visuals with devices, mockups, 3D text or 3D products, e.g. "بوست 3D", "مجسمات", "موك أب لابتوب", "بوست مثل هذه الصورة", "3D post", "device mockup ad".
---

# post-3d: posts with real 3D objects

Output is a finished 1080×1350 PNG (also 1080×1440, 1080×1920). Screens show the client's real pages, so text on them stays sharp and true.

## From prompt to post
1. **Read the prompt.** Settle: brand, one message, colours, language, what is on the screens. Choose sensible defaults and say them in one line; ask only if the brand or message is missing.
2. **If a reference image is supplied,** take its structure (camera, object, light, depth, type scale). Never its logo, wording, palette or exact layout.
3. **Screens.** Capture the client's site with Playwright: 1440×900 @2x for the laptop (16:10), 390×844 @3x for the phone. If the site is unreachable, use their supplied screenshots. Never invent a client site, a rating or a number.
4. **Scene.** Copy the nearest `.py` in `examples/` (each has a `.jpg` preview and the `.html` type layer), then change it:
   | File | Look |
   |---|---|
   | `phone-scroll.py` | page pours out of a standing phone and rolls up on a coloured studio floor |
   | `type-laptop.py` | sculpted 3D words above a laptop, silk backdrop, dark and luxurious |
   | `flatlay.py` | laptop and phone from above on a transparent plate, so huge flat type can run behind them |
5. **Draft, look, fix:** `PY=$(bash scripts/setup.sh)`, then `$PY scene.py <skill>/scripts draft` (seconds). Open the PNG every time. Check: nothing important cropped, words readable, dots of Arabic letters visible, screen not washed out, object fills at least half the frame.
6. **Final render** without `draft` (run it in the background).
7. **Type in HTML** over the render, then `node scripts/compose.cjs page.html out.png`. Fonts are in `fonts/`. Mark text with `data-t` and the script reports anything outside the frame.
8. Look at the finished PNG at full size and at 200 px wide before delivering it.

## Kit (`scripts/kit3d.py`, units are cm, z up)
`phone(screen)` · `laptop(screen, open_deg)` · `strip(image, width, path)` with `scroll_path(top, bottom, bend_r, floor_len, roll_r, turns)` · `type3d(text, font, width, material, depth, bevel)` · `slab`, `picture` (any card, sign, poster) · `studio(colour)` · `silk(colour, y)` · `shadow_floor()` + `shoot(transparent=True)` · `mat(colour, rough, metal, coat)` · `light(at, target, size, watts, colour)` · `camera(at, target, lens, fstop, shift)` · `place(obj, at, rot, scale)`

For other objects (bottles, boxes, food) build with Blender primitives or import a GLB with `bpy.ops.import_scene.gltf`.

## Craft rules
- One hero object, one message, at most two typefaces. Headline readable at 200 px.
- One key light, one weaker side light, low `ambient`. Dark objects need a light edge.
- Metal shows only what is around it: in a dark set add a side light or it goes black.
- Arabic 3D: skip vowel marks when two lines sit close; they collide with the dots.
- `strip`: make the picture `width × length(path)` in proportion, or it stretches.
- Keep the same palette on set, type and screen. Match the client's brand colour.
