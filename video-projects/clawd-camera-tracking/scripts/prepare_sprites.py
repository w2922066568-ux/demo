from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
import cv2, numpy as np, os, glob

SRC = str(ROOT / 'generated_assets/cow')
OUT = str(ROOT / 'assets/sprites')
os.makedirs(OUT, exist_ok=True)

files = sorted(glob.glob(os.path.join(SRC, '*.png')))
names = ['wave', 'idle', 'crouch', 'jump', 'highfive']
assert len(files) >= len(names), (len(files), files)

for name, path in zip(names, files):
    from PIL import Image
    im = cv2.cvtColor(np.array(Image.open(path).convert('RGB')), cv2.COLOR_RGB2BGR)
    h, w = im.shape[:2]
    # Remove bottom-right AI watermark area by filling with local background white.
    im[int(h*0.93):, int(w*0.84):] = np.array([255, 255, 255], dtype=np.uint8)
    # GrabCut with a generous rectangle around the character.
    rect = (int(w*0.08), int(h*0.06), int(w*0.86), int(h*0.90))
    mask = np.zeros((h, w), np.uint8)
    bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(im, mask, rect, bgd, fgd, 8, cv2.GC_INIT_WITH_RECT)
    alpha = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    # Morphology and blur for clean edge.
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
    # Keep largest component only.
    num, lab, stats, cent = cv2.connectedComponentsWithStats((alpha > 40).astype(np.uint8), 8)
    keep = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]) if num > 1 else 0
    alpha[lab != keep] = 0
    ys, xs = np.where(alpha > 12)
    if len(xs) == 0:
        print('empty', name); continue
    pad = 18
    x0, x1 = max(0, xs.min()-pad), min(w, xs.max()+pad+1)
    y0, y1 = max(0, ys.min()-pad), min(h, ys.max()+pad+1)
    rgba = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    rgba[:, :, 3] = alpha
    crop = rgba[y0:y1, x0:x1]
    out = os.path.join(OUT, name + '.png')
    ok, buf = cv2.imencode('.png', crop)
    with open(out, 'wb') as fh:
        fh.write(buf.tobytes())
    print(name, os.path.basename(path), '->', crop.shape[1], 'x', crop.shape[0], 'bbox', x0, y0, x1, y1)
