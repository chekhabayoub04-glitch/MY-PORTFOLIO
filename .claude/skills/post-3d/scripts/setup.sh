#!/bin/bash
# Installs Blender (as the bpy Python module) in its own environment. Needs the Python version that the bpy wheel targets (3.13 for bpy 5.3).
set -e
V="${1:-$HOME/.cache/post-3d/venv}"
[ -x "$V/bin/python" ] || python3 -m venv "$V"
"$V/bin/python" -c "import bpy, uharfbuzz, fontTools, shapely, PIL" 2>/dev/null || "$V/bin/pip" install -q bpy uharfbuzz fonttools shapely pillow
echo "$V/bin/python"
