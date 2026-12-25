"""Write 1200x630 Open Graph cards. Fails if Pillow cannot draw them."""

import io
import os
import sys

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError as exc:
    raise SystemExit(f"Pillow is required to write og images: {exc}") from exc

WIDTH = 1200
HEIGHT = 630

CARDS = [
    ("site.png", "Rip N' Flip", "Rip. Chase. Flip. Repeat."),
    ("prizm-bball-hobby.png", "Panini Prizm Basketball Hobby", "NBA · Box math"),
    ("prizm-fball-hobby.png", "Panini Prizm Football Hobby", "NFL · Box math"),
    ("topps-chrome-baseball.png", "Topps Chrome Baseball Hobby", "MLB · Box math"),
    ("upperdeck-hockey-s1.png", "Upper Deck Series 1 Hockey", "NHL · Box math"),
    ("topps-ucl-chrome.png", "Topps Chrome UCL Soccer", "Soccer · Box math"),
]


def load_font(size):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    raise SystemExit("No bold sans font found for og images")


def wrap(draw, text, font, max_width):
    lines = []
    current = ""
    for word in text.split():
        trial = word if not current else f"{current} {word}"
        if draw.textlength(trial, font=font) <= max_width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def draw_card(path, title, subtitle):
    image = Image.new("RGB", (WIDTH, HEIGHT), "#050505")
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 18, HEIGHT), fill="#39FF14")
    brand = load_font(36)
    heading = load_font(60)
    sub = load_font(32)
    draw.text((64, 72), "RIP N' FLIP", font=brand, fill="#39FF14")
    lines = wrap(draw, title, heading, 1040)
    y = 210
    for line in lines:
        draw.text((64, y), line, font=heading, fill="#FFFFFF")
        y += 74
    draw.text((64, y + 24), subtitle, font=sub, fill="#C8C8C8")
    buffer = io.BytesIO()
    image.save(buffer, "PNG")
    payload = buffer.getvalue()
    saved = Image.open(io.BytesIO(payload))
    if saved.size != (WIDTH, HEIGHT):
        raise SystemExit(f"{path} rendered as {saved.size}")
    if os.path.exists(path) and open(path, "rb").read() == payload:
        print(f"unchanged {os.path.basename(path)}")
        return "unchanged"
    with open(path, "wb") as handle:
        handle.write(payload)
    print(f"wrote {os.path.basename(path)}")
    return "wrote"


def main():
    if len(sys.argv) != 2:
        raise SystemExit("usage: og_cards.py <output-dir>")
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    wrote = 0
    unchanged = 0
    for filename, title, subtitle in CARDS:
        result = draw_card(os.path.join(out_dir, filename), title, subtitle)
        if result == "wrote":
            wrote += 1
        else:
            unchanged += 1
    print(f"og images: {wrote} written, {unchanged} unchanged")


if __name__ == "__main__":
    main()
