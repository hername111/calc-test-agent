"""Compose the four real Chrome screenshots into a labelled 2x2 report figure."""
from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

REPO = Path(__file__).resolve().parent.parent
REPORT_FIG = Path(os.environ.get("REPORT_FIG_DIR", str(REPO.parent / "report" / "figs"))).resolve()
APPS = REPORT_FIG / "apps"
OUT = REPORT_FIG / "apps_gallery.png"

ITEMS = [
    ("calculator.png", "科学计算器", "2+3= 后按 +7= 显示 57（应 12）"),
    ("converter.png", "温度换算器", "32°F 转摄氏显示 1.111（应 0）"),
    ("notes.png", "任务便签", "点第 2 条“删除”却删掉第 1 条；<b>粗体</b> 被当 HTML"),
    ("checkout.png", "订单结算", "勾选会员后显示 10.00（应 90.00）"),
]


def font(size: int):
    for name in ("simsun.ttc", "msyh.ttc", "simhei.ttf"):
        path = Path(r"C:\Windows\Fonts") / name
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def main() -> int:
    tile_w, tile_h = 760, 600
    pad = 22
    label_h = 86
    canvas = Image.new("RGB", (tile_w * 2 + pad * 3, tile_h * 2 + pad * 3), "#f4f6f8")
    draw = ImageDraw.Draw(canvas)
    title_font = font(28)
    sub_font = font(22)
    for idx, (filename, title, detail) in enumerate(ITEMS):
        col, row = idx % 2, idx // 2
        x = pad + col * (tile_w + pad)
        y = pad + row * (tile_h + pad)
        draw.rounded_rectangle([x, y, x + tile_w, y + tile_h], radius=10, fill="#ffffff", outline="#c9d2da", width=2)
        draw.text((x + 18, y + 12), title, fill="#1f3a56", font=title_font)
        draw.text((x + 18, y + 48), detail, fill="#9e2f2f", font=sub_font)
        image_path = APPS / filename
        if not image_path.exists():
            raise SystemExit(f"missing screenshot: {image_path}")
        img = Image.open(image_path).convert("RGB")
        img = ImageOps.contain(img, (tile_w - 28, tile_h - label_h - 18))
        ix = x + (tile_w - img.width) // 2
        iy = y + label_h + (tile_h - label_h - img.height) // 2
        canvas.paste(img, (ix, iy))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(OUT)
    print("wrote", OUT)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
