"""Draws the app icons from the web's brand mark (AppBrand.vue + brand.css): a primary-blue tile,
radius 10/10/10/3 of a 34 px square, rotated -3deg, with a white italic ExtraBold "Y".
Run with `make icons`. Writes into assets/images/."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/images'
FONT = ROOT / 'node_modules/@expo-google-fonts/plus-jakarta-sans/800ExtraBold_Italic/PlusJakartaSans_800ExtraBold_Italic.ttf'
PRIMARY = (0x00, 0x71, 0xEB, 255)
CANVAS = (0xED, 0xF5, 0xFF, 255)
WHITE = (255, 255, 255, 255)
SS = 4  # supersampling


def rounded_tile(size, fill):
    """The brand tile: corners 10, 10, 10 and 3 (bottom-left) out of 34."""
    big = size * SS
    tile = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    r, small = round(big * 10 / 34), round(big * 3 / 34)
    d.rounded_rectangle((0, 0, big - 1, big - 1), radius=r, fill=fill)
    # square off the bottom-left corner, then round it with the small radius
    d.rectangle((0, big - r, r, big - 1), fill=fill)
    mask = Image.new('L', (r, r), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, -r, r * 2, r - 1), radius=small, fill=255)
    corner = Image.new('RGBA', (r, r), fill)
    region = Image.new('RGBA', (r, r), (0, 0, 0, 0))
    region.paste(corner, (0, 0), mask)
    tile.paste(region, (0, big - r))
    return tile


def letter(tile, colour, cut=False):
    """Writes the italic Y in the middle of the tile (19 px on a 34 px tile)."""
    big = tile.size[0]
    font = ImageFont.truetype(str(FONT), round(big * 19 / 34 * 1.12))
    layer = Image.new('L', tile.size, 0)
    d = ImageDraw.Draw(layer)
    box = d.textbbox((0, 0), 'Y', font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((big - w) / 2 - box[0], (big - h) / 2 - box[1]), 'Y', font=font, fill=255)
    if cut:
        alpha = tile.getchannel('A')
        alpha.paste(0, (0, 0), layer)
        tile.putalpha(alpha)
    else:
        tile.paste(Image.new('RGBA', tile.size, colour), (0, 0), layer)
    return tile


def mark(size, fill=PRIMARY, glyph=WHITE, cut=False):
    tile = letter(rounded_tile(size, fill), glyph, cut)
    return tile.rotate(3, resample=Image.BICUBIC, expand=True)  # PIL turns anticlockwise: +3 = CSS -3deg


def compose(canvas_size, tile_size, background, **kw):
    big = canvas_size * SS
    img = Image.new('RGBA', (big, big), background)
    m = mark(tile_size, **kw)
    img.alpha_composite(m, ((big - m.size[0]) // 2, (big - m.size[1]) // 2))
    return img.resize((canvas_size, canvas_size), Image.LANCZOS)


def main():
    if not FONT.exists():
        sys.exit(f'Font missing: {FONT} (run npm install)')
    # iOS / store icon: opaque, no transparency allowed by Apple.
    compose(1024, 640, CANVAS).convert('RGB').save(OUT / 'icon.png')
    # Android adaptive icon: 108 dp layers; the launcher mask keeps a 66 dp circle, so the tile stays inside it.
    compose(1024, 520, (0, 0, 0, 0)).save(OUT / 'android-icon-foreground.png')
    Image.new('RGBA', (1024, 1024), CANVAS).save(OUT / 'android-icon-background.png')
    compose(1024, 520, (0, 0, 0, 0), fill=WHITE, cut=True).save(OUT / 'android-icon-monochrome.png')
    # Splash (shown on the canvas background) and the Android notification icon (white silhouette).
    compose(512, 400, (0, 0, 0, 0)).save(OUT / 'splash-icon.png')
    compose(96, 80, (0, 0, 0, 0), fill=WHITE, cut=True).save(OUT / 'notification-icon.png')
    compose(48, 44, (0, 0, 0, 0)).save(OUT / 'favicon.png')
    # Play Store listing icon: 512 x 512, opaque.
    compose(512, 320, CANVAS).convert('RGB').save(ROOT / 'store/play-icon-512.png')
    print('Icons written to assets/images/ and store/')


if __name__ == '__main__':
    main()
