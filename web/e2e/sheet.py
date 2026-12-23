# /// script
# dependencies = ["pillow"]
# ///
"""Puts the pictures of one screen side by side, to compare them at a glance."""

import sys

from PIL import Image

name, height = sys.argv[1], int(sys.argv[2])
images = [Image.open(f"e2e/out/{name}-{i}.png").convert("RGB") for i in range(1, 5)]
images = [i.resize((round(i.width * height / i.height), height)) for i in images]
columns = 4 if images[0].width < images[0].height else 2
wide = images[0].width + 8
sheet = Image.new("RGB", (wide * columns - 8, (height + 8) * (4 // columns) - 8), "white")
for k, image in enumerate(images):
    sheet.paste(image, ((k % columns) * wide, (k // columns) * (height + 8)))
sheet.save(f"e2e/out/sheet-{name}.png")
