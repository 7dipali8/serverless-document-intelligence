from PIL import Image, ImageDraw, ImageFont
import os

image = Image.new("RGB", (1200, 1600), "white")
draw = ImageDraw.Draw(image)

def get_font(size):
    return ImageFont.load_default(size=size)

draw.text((80, 70), "GENERAL BUSINESS DOCUMENT",
          fill="black", font=get_font(40))
draw.line((80, 160, 1120, 160), fill="black", width=3)

details = [
    ("Document ID:", "DOC-2026-001"),
    ("Reference Number:", "REF-45821"),
    ("Organization:", "ABC Business Services"),
    ("Document Date:", "16 December 2026"),
    ("Department:", "Operations"),
    ("Subject:", "General Information and Records"),
]

y = 240
for label, value in details:
    draw.text((100, y), label, fill="black", font=get_font(27))
    draw.text((430, y), value, fill="black", font=get_font(27))
    y += 85

draw.line((80, 800, 1120, 800), fill="black", width=2)
draw.text((100, 850), "DOCUMENT DESCRIPTION",
          fill="black", font=get_font(30))

paragraphs = [
    "This document contains general organizational information",
    "maintained for business record management and reference.",
    "",
    "The information is provided for digital document processing,",
    "text extraction, storage, and verification purposes.",
    "",
    "All details in this document are synthetic test data."
]

y = 920
for line in paragraphs:
    draw.text((100, y), line, fill="black", font=get_font(25))
    y += 55

draw.line((80, 1390, 1120, 1390), fill="black", width=2)
draw.text((100, 1440), "Status: APPROVED",
          fill="black", font=get_font(28))

path = "test-data/sample-business-document.png"
image.save(path, "PNG")

print("Created:", path)
print("Dimensions:", image.size)
print("Size:", os.path.getsize(path), "bytes")
