from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
import cv2, numpy as np, json, math, os
from PIL import Image
import imageio_ffmpeg

SRC = os.environ.get("CLAWD_INPUT", str(ROOT / "input" / "source.mp4"))
TRACK = str(ROOT / 'output/camera_track.json')
SPR_DIR = str(ROOT / 'assets/sprites')
OUT = str(ROOT / 'output/3D视频_clawd_cow.mp4')

D = json.load(open(TRACK, encoding='utf-8'))
H = [np.array(h, dtype=np.float64) for h in D['H']]
Hinv = [np.linalg.inv(h) for h in H]
FPS = D['fps']
N = D['n']

def frame_index(t):
    return min(max(int(round(t * FPS)), 0), N - 1)

def to_world(t, x, y):
    i = frame_index(t)
    p = H[i] @ np.array([x, y, 1.0])
    return p[:2] / p[2]

def to_screen(t, p):
    i = frame_index(t)
    q = Hinv[i] @ np.array([p[0], p[1], 1.0])
    return q[:2] / q[2]

P_START = to_world(0.0, 450, 800)
P_LAP1  = to_world(3.0, 900, 780)
P_LAP2  = to_world(5.0, 750, 850)
P_DESK2 = to_world(6.6, 1100, 900)
P_HI    = to_world(11.0, 620, 950)

def lerp(a, b, u):
    return a * (1-u) + b * u

def smooth(u):
    u = max(0.0, min(1.0, u))
    return u*u*(3-2*u)

def load_sprite(name, mirror=False):
    im = Image.open(os.path.join(SPR_DIR, name + '.png')).convert('RGBA')
    if mirror:
        im = im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return im

SPRITES = {
    'wave': load_sprite('wave'),
    'idle': load_sprite('idle'),
    'crouch': load_sprite('crouch'),
    'jump': load_sprite('jump'),
    'highfive': load_sprite('highfive', mirror=True),
}

def transform_sprite(im, height, angle=0.0, sx=1.0):
    w, h = im.size
    scale = height / float(h)
    nw = max(1, int(round(w * scale * sx)))
    nh = max(1, int(round(height)))
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    if abs(angle) > 0.05:
        im = im.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    return im

def put_sprite(frame_bgr, im, center_x, feet_y, angle=0.0, height=230, sx=1.0):
    im2 = transform_sprite(im, height, angle, sx)
    w, h = im2.size
    # rotate/expand changes anchor; keep feet approximately at target
    x0 = int(round(center_x - w / 2.0))
    y0 = int(round(feet_y - h))
    x1a, y1a = max(0, x0), max(0, y0)
    x1b, y1b = min(frame_bgr.shape[1], x0 + w), min(frame_bgr.shape[0], y0 + h)
    if x1a >= x1b or y1a >= y1b:
        return None
    sx0, sy0 = x1a - x0, y1a - y0
    crop = np.array(im2.crop((sx0, sy0, sx0 + (x1b-x1a), sy0 + (y1b-y1a))))
    if crop.shape[2] == 4:
        alpha = crop[:, :, 3:4].astype(np.float32) / 255.0
        src = crop[:, :, :3][:, :, ::-1]
    else:
        alpha = np.ones((crop.shape[0], crop.shape[1], 1), np.float32)
        src = crop[:, :, :3]
    roi = frame_bgr[y1a:y1b, x1a:x1b].astype(np.float32)
    roi[:] = roi * (1.0 - alpha) + src.astype(np.float32) * alpha
    frame_bgr[y1a:y1b, x1a:x1b] = np.clip(roi, 0, 255).astype(np.uint8)
    return (x0, y0, w, h)

def draw_shadow(frame, x, y, width, height, strength=0.35):
    mask = np.zeros((frame.shape[0], frame.shape[1]), np.uint8)
    cv2.ellipse(mask, (int(x), int(y)), (int(width), int(height)), 0, 0, 360, 255, -1)
    mask = cv2.GaussianBlur(mask, (0, 0), max(4, int(height * 0.55)))
    alpha = (mask.astype(np.float32) / 255.0) * strength
    overlay = np.zeros_like(frame, np.float32)
    overlay[:, :, 0] = 62
    overlay[:, :, 1] = 56
    overlay[:, :, 2] = 48
    frame[:] = np.clip(frame.astype(np.float32) * (1.0 - alpha[:, :, None]) + overlay * alpha[:, :, None], 0, 255).astype(np.uint8)

def draw_sparkle(frame, x, y, scale=1.0, strength=1.0):
    color = (80, 220, 255)  # BGR warm yellow
    length = int(22 * scale * strength)
    if length < 2: return
    for ang in range(0, 360, 45):
        a = math.radians(ang)
        x2 = int(x + math.cos(a) * length)
        y2 = int(y + math.sin(a) * length)
        cv2.line(frame, (int(x), int(y)), (x2, y2), color, max(1, int(2*scale)), cv2.LINE_AA)
    cv2.circle(frame, (int(x), int(y)), max(1, int(3*scale)), (80, 220, 255), -1, cv2.LINE_AA)

def pose_for(t):
    # returns (world point, pose name, height, angle, ground_y_offset, shadow_scale)
    if t < 1.25:
        p = P_START
        bob = 4 * math.sin(t * 7.5)
        return p, 'wave', 238, 2.5*math.sin(t*7.5), -bob, 1.0
    if t < 1.8:
        u = smooth((t - 1.25) / 0.55)
        return P_START, 'crouch', 238 - 18*u, 0, 0.0, 1.0
    if t < 3.0:
        u = smooth((t - 1.8) / 1.2)
        p = lerp(P_START, P_LAP1, u)
        lift = math.sin(math.pi * u) * 185
        ang = -10 * math.sin(math.pi * u)
        return p, 'jump', 228, ang, -lift, 1.0 - 0.55*math.sin(math.pi*u)
    if t < 5.0:
        u = smooth((t - 3.0) / 2.0)
        p = lerp(P_LAP1, P_LAP2, u)
        pose = 'wave' if (t < 3.9 or (t > 4.45)) else 'idle'
        return p, pose, 214, 1.5*math.sin(t*5), -3*abs(math.sin(t*5)), 1.0
    if t < 5.5:
        u = smooth((t - 5.0) / 0.5)
        return P_LAP2, 'crouch', 214 - 16*u, 0, 0.0, 1.0
    if t < 6.6:
        u = smooth((t - 5.5) / 1.1)
        p = lerp(P_LAP2, P_DESK2, u)
        lift = math.sin(math.pi * u) * 190
        ang = -9 * math.sin(math.pi * u)
        return p, 'jump', 225, ang, -lift, 1.0 - 0.55*math.sin(math.pi*u)
    if t < 10.6:
        u = smooth((t - 6.6) / 4.0)
        p = lerp(P_DESK2, P_HI, u)
        pose = 'wave' if (t < 7.5 or (8.3 < t < 9.1) or t > 10.0) else 'idle'
        bob = 3 * math.sin(t * 6)
        return p, pose, 232, 2*math.sin(t*5), -bob, 1.0
    u = smooth((t - 10.6) / 0.5)
    p = P_HI
    bob = 2 * math.sin((t-10.6) * 6)
    return p, 'highfive', 232 + 26*u, -2*u, -bob, 1.0

def main():
    cap = cv2.VideoCapture(SRC)
    out_w, out_h = 1920, 1080
    writer = imageio_ffmpeg.write_frames(
        OUT, size=(out_w, out_h), fps=FPS, codec='libx264',
        output_params=['-crf', '18', '-preset', 'fast', '-movflags', '+faststart'],
        macro_block_size=1,
    )
    writer.send(None)
    for i in range(N):
        ok, frame = cap.read()
        if not ok:
            print('read failed at', i, flush=True); break
        t = i / FPS
        p, pose, height, angle, yoff, shadow_strength = pose_for(t)
        gx, gy = to_screen(t, p)
        draw_shadow(frame, gx, gy + 6, int(62 * height/230), int(12 * height/230), 0.30*shadow_strength)
        feet_y = gy + yoff
        info = put_sprite(frame, SPRITES[pose], gx, feet_y, angle=angle, height=height)
        if pose == 'highfive' and t >= 10.85 and info is not None:
            x0, y0, w, h = info
            # mirrored sprite: raised hand is on the left side of the crop
            hx = x0 + w * 0.30
            hy = y0 + h * 0.35
            pulse = max(0.0, math.sin((t - 10.85) * math.pi / 1.5))
            if pulse > 0.05:
                for r in range(1, 4):
                    cv2.circle(frame, (int(hx), int(hy)), int(5 + r*7 + 3*pulse), (180, 210, 255), 1, cv2.LINE_AA)
                cv2.circle(frame, (int(hx), int(hy)), 3, (255, 255, 255), -1, cv2.LINE_AA)
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        writer.send(rgb.tobytes())
        if i % 60 == 0:
            print('composed', i, '/', N, 't=', round(t,2), 'pos=', np.round([gx,gy],1), pose, flush=True)
    cap.release()
    writer.close()
    print('saved', OUT, os.path.getsize(OUT), flush=True)

if __name__ == '__main__':
    main()
