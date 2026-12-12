"""生成内置默认背景（程序绘制，不含任何第三方素材），并内嵌进 client.js。

用法：python build.py
"""

import base64
import io
import os

from PIL import Image, ImageDraw, ImageFilter

DIR = os.path.dirname(os.path.abspath(__file__))
TEMPLATE = os.path.join(DIR, "client.template.js")
OUT = os.path.join(DIR, "client.js")

WIDTH, HEIGHT = 1600, 1000


def make_default_background():
    """柔和的海天渐变 + 远山剪影，无文字、无外部素材。"""
    image = Image.new("RGB", (WIDTH, HEIGHT), "#eef4fb")
    draw = ImageDraw.Draw(image)

    # 天空渐变
    for y in range(0, 640):
        t = y / 640
        r = round(207 + (238 - 207) * t)
        g = round(227 + (244 - 227) * t)
        b = round(247 + (251 - 247) * t)
        draw.line([(0, y), (WIDTH, y)], fill=(r, g, b))

    # 海面渐变
    for y in range(640, HEIGHT):
        t = (y - 640) / (HEIGHT - 640)
        r = round(143 + (185 - 143) * t)
        g = round(182 + (211 - 182) * t)
        b = round(214 + (230 - 214) * t)
        draw.line([(0, y), (WIDTH, y)], fill=(r, g, b))

    # 远山剪影
    ridge = [
        (0, 470), (140, 420), (260, 452), (380, 396), (520, 440),
        (660, 404), (800, 448), (940, 410), (1100, 452), (1260, 418),
        (1420, 452), (1600, 430),
    ]
    polygon = ridge + [(WIDTH, 640), (0, 640)]
    draw.polygon(polygon, fill=(169, 191, 210))

    # 海平线高光
    draw.rectangle([0, 636, WIDTH, 640], fill=(226, 238, 248))

    image = image.filter(ImageFilter.GaussianBlur(1.2))
    return image


def main():
    image = make_default_background()
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=82, optimize=True)
    payload = buffer.getvalue()
    data_url = "data:image/jpeg;base64," + base64.b64encode(payload).decode("ascii")

    template = open(TEMPLATE, encoding="utf-8").read()
    if "__BG_DATA_URL__" not in template:
        raise SystemExit("模板缺少 __BG_DATA_URL__ 占位符")

    client = template.replace("__BG_DATA_URL__", data_url)
    with open(OUT, "w", encoding="utf-8") as handle:
        handle.write(client)

    print(f"默认背景 {len(payload) // 1024} KB（{WIDTH}x{HEIGHT}）")
    print(f"client.js 生成 {os.path.getsize(OUT) // 1024} KB")


if __name__ == "__main__":
    main()
