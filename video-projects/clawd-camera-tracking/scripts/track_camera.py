from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
import cv2, numpy as np, json, os, sys

SRC = os.environ.get("CLAWD_INPUT", str(ROOT / "input" / "source.mp4"))
OUT = str(ROOT / 'output/camera_track.json')
SCALE = 0.5
KEY_STEP = 18

def scale_H(H, s):
    S = np.array([[s, 0, 0], [0, s, 0], [0, 0, 1]], dtype=np.float64)
    return np.linalg.inv(S) @ H @ S

def normalize_H(H):
    H = np.array(H, dtype=np.float64)
    if abs(H[2, 2]) > 1e-9:
        H = H / H[2, 2]
    return H

def valid_H(H, src, dst):
    if H is None: return False
    if not np.all(np.isfinite(H)): return False
    if abs(np.linalg.det(H[:2, :2])) < 0.2: return False
    p = H @ np.array([[0, 100, 200, 400], [0, 100, 200, 400], [1, 1, 1, 1]])
    z = p[2]
    if np.any(z <= 0): return False
    return True

def main():
    cap = cv2.VideoCapture(SRC)
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = cap.get(cv2.CAP_PROP_FPS)
    print('frames', n, 'fps', fps, flush=True)
    grays = []
    for i in range(n):
        ok, f = cap.read()
        if not ok:
            print('read failed', i, flush=True); break
        g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        g = cv2.resize(g, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_AREA)
        grays.append(g)
        if i % 100 == 0: print('read', i, flush=True)
    cap.release()
    n = len(grays)
    print('loaded', n, flush=True)

    sift = cv2.SIFT_create(nfeatures=1800, contrastThreshold=0.02, edgeThreshold=12)
    kps = []
    dess = []
    for i, g in enumerate(grays):
        kp, des = sift.detectAndCompute(g, None)
        kps.append(kp); dess.append(des)
        if i % 100 == 0: print('sift', i, flush=True)

    bf = cv2.BFMatcher(cv2.NORM_L2)

    def homography(a, b):
        da, db = dess[a], dess[b]
        if da is None or db is None or len(da) < 8 or len(db) < 8:
            return None, 0
        m = bf.knnMatch(da, db, k=2)
        good = [x for x, y in m if x.distance < 0.72 * y.distance]
        if len(good) < 10:
            return None, 0
        pa = np.float32([kps[a][x.queryIdx].pt for x in good])
        pb = np.float32([kps[b][x.trainIdx].pt for x in good])
        Hd, mask = cv2.findHomography(pa, pb, cv2.RANSAC, 4.0, maxIters=3000, confidence=0.995)
        if not valid_H(Hd, pa, pb): return None, 0
        inliers = int(mask.sum()) if mask is not None else 0
        return scale_H(normalize_H(Hd), SCALE), inliers

    keys = list(range(0, n, KEY_STEP))
    if keys[-1] != n - 1: keys.append(n - 1)
    print('keyframes', len(keys), flush=True)

    # H_key_to_0, where 0 is frame 0. H maps coordinates in key frame to frame 0.
    Hk = {0: np.eye(3, dtype=np.float64)}
    for j in range(1, len(keys)):
        prev, cur = keys[j-1], keys[j]
        H_cur_to_prev, inl = homography(cur, prev)
        if H_cur_to_prev is None:
            print('key fail', prev, cur, inl, flush=True)
            H_cur_to_prev = np.eye(3, dtype=np.float64)
        Hk[cur] = normalize_H(Hk[prev] @ H_cur_to_prev)
        if j % 10 == 0: print('key', cur, 'inliers', inl, flush=True)

    Hs = []
    for i in range(n):
        # nearest earlier keyframe
        k = keys[0]
        for kk in keys:
            if kk <= i: k = kk
            else: break
        if i == k:
            H = Hk[k]
        else:
            H_i_to_k, inl = homography(i, k)
            if H_i_to_k is None:
                H_i_to_k = np.eye(3, dtype=np.float64)
            H = Hk[k] @ H_i_to_k
        Hs.append(normalize_H(H))
        if i % 60 == 0: print('frame H', i, flush=True)

    # Smooth translation/affine part mildly to remove keyframe jumps.
    arr = np.array(Hs)
    trans = arr[:, :2, 2]
    from scipy.ndimage import gaussian_filter1d
    trans_s = np.stack([gaussian_filter1d(trans[:, 0], sigma=2.0), gaussian_filter1d(trans[:, 1], sigma=2.0)], axis=1)
    for i in range(n):
        Hs[i][:2, 2] = trans_s[i]
        Hs[i] = normalize_H(Hs[i])

    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump({'fps': fps, 'n': n, 'width': 1920, 'height': 1080, 'H': [H.tolist() for H in Hs]}, fh)
    print('saved', OUT, os.path.getsize(OUT), flush=True)

if __name__ == '__main__':
    main()
