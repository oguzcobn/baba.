"""Ek hareket kütüphanesi: CMU mocap (BVH) → data/match3d/moves.bin + moves.json. Kullanım: python3 moves.py BVH_KLASÖRÜ [ölç]
İskelet players.json'dan okunur; build.py'deki yeniden hedefleme yöntemiyle aynıdır, gövde dosyasını değiştirmez."""
import sys, os, json, numpy as np
from scipy.spatial.transform import Rotation as R, Slerp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bvh import load
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/match3d')
H = json.load(open(OUT + '/players.json')); BONES, PAR, J = H['bones'], H['parents'], np.array(H['joints']); IDX = {b: i for i, b in enumerate(BONES)}
CH = {'Arm': 'ForeArm', 'ForeArm': 'Hand', 'UpLeg': 'Leg', 'Leg': 'Foot'}; legM = np.linalg.norm(J[IDX['LeftUpLeg']] - J[IDX['LeftLeg']]) + np.linalg.norm(J[IDX['LeftLeg']] - J[IDX['LeftFoot']])
unit = lambda v: v / (np.linalg.norm(v) or 1)
def align(a, b):
    a, b = unit(a), unit(b); c = np.cross(a, b); s = np.linalg.norm(c); return R.identity() if s < 1e-6 else R.from_rotvec(c / s * np.arctan2(s, a @ b))
C = {}
def clip(cid, a=1, b=None):
    m = C.get(cid) or C.setdefault(cid, load(f'{SRC}/{cid}.bvh')); fr = np.arange(a, min(b or m['n'], m['n'])); GR = {}
    for i, bn in enumerate(BONES):
        src = {'LeftHandFinger1': 'LeftHandIndex1', 'RightHandFinger1': 'RightHandIndex1'}.get(bn, bn); g = m['G'][src][fr]; s = 'Left' if bn.startswith('Left') else 'Right'; k = bn[len(s):] if bn.startswith(('Left', 'Right')) else ''
        if k in CH: g = g * align(J[IDX[s + CH[k]]] - J[i], m['offs'][s + CH[k]])
        elif k in ('Hand', 'HandFinger1'): g = g * align(J[IDX[s + 'Hand']] - J[IDX[s + 'ForeArm']], m['offs'][s + 'Hand'])
        GR[bn] = g
    ll = np.linalg.norm(m['offs']['LeftLeg']) + np.linalg.norm(m['offs']['LeftFoot']); return GR, m['P']['Hips'][fr] * (legM / ll), m['fps']
def fk(GR, h):
    P = np.zeros((len(h), len(BONES), 3))
    for i, bn in enumerate(BONES): P[:, i] = h if PAR[i] < 0 else P[:, PAR[i]] + GR[BONES[PAR[i]]].apply(J[i] - J[PAR[i]])
    return P
def sole(GR, P):
    y = []
    for s in ('Left', 'Right'):
        f, t = IDX[s + 'Foot'], IDX[s + 'ToeBase']; y.append((P[:, f] + GR[s + 'Foot'].apply([0, -J[f][1], -.05]))[:, 1]); y.append((P[:, t] + GR[s + 'ToeBase'].apply([0, -J[t][1], .06]))[:, 1])
    return np.min(y, 0)
def yaw0(GR, h, k):
    f = GR['Hips'][k].apply([0, 0, 1]); r = R.from_rotvec([0, -np.arctan2(f[0], f[2]), 0]); return {b: r * g for b, g in GR.items()}, r.apply(h - h[k] * [1, 0, 1])
CL = {}
def store(nm, GR, h, fps, loop, **kw):
    Q = np.zeros((len(h), len(BONES), 4))
    for i, b in enumerate(BONES): Q[:, i] = (GR[b] if PAR[i] < 0 else GR[BONES[PAR[i]]].inv() * GR[b]).as_quat()
    CL[nm] = dict(q=Q, h=h, fps=fps, loop=loop, **kw)
def best(cid, a, b, lo, hi, minv=0):
    GR, h, fps = clip(cid, a, b); P = fk(GR, h); rel = P - h[:, None]; bs = (1e9, 0, lo); v = np.linalg.norm(np.diff(h[:, [0, 2]], axis=0), axis=1) * fps
    for s in range(2, len(h) - lo - 5, 2):
        for L in range(lo, min(hi, len(h) - s - 4), 2):
            if v[s:s + L].mean() < minv: continue
            e = ((rel[s] - rel[s + L]) ** 2).sum() + 8 * (((rel[s + 3] - rel[s]) - (rel[s + L + 3] - rel[s + L])) ** 2).sum()
            if e < bs[0]: bs = (e, s, L)
    return GR, h, fps, P, v, bs
def loopclip(nm, cid, a, b, lo, hi, N=32, minv=0, straight=True, sym=False):
    GR, h, fps, P, v, (e, s, L) = best(cid, a, b, lo, hi, minv); GR, h = yaw0(GR, h, s + L // 2); d = h[s + L] - h[s]; spd = np.linalg.norm(d[[0, 2]]) / (L / fps); th = np.arctan2(d[0], d[2])
    if straight: r = R.from_rotvec([0, -th, 0]); GR = {b: r * g for b, g in GR.items()}; h = r.apply(h); d = h[s + L] - h[s]
    P = fk(GR, h); y = np.percentile(sole(GR, P)[s:s + L], 6); h = h - [0, y, 0]; fz = ((P[:, IDX['LeftToeBase']] - P[:, 0]) @ unit(d * [1, 0, 1]))[s:s + L] if spd > .3 else np.zeros(L); ph = int(fz.argmax()); t = (np.arange(N) / N * L + ph) % L; out = {}
    for b, g in GR.items(): A = Slerp(np.arange(L + 1), g[s:s + L + 1])(t); d0 = g[s + L] * g[s].inv(); out[b] = R.from_rotvec(d0.inv().as_rotvec() * (t / L)[:, None]) * A
    hh = np.array([np.interp(t, np.arange(L + 1), h[s:s + L + 1, k] - (h[s, k] + (h[s + L, k] - h[s, k]) * np.arange(L + 1) / L)) for k in range(3)]).T; hh[:, 1] += h[s, 1]
    store(nm, out, hh, N / (L / fps), True, speed=float(spd), stride=float(spd * L / fps)); print(nm, cid, 'e%.3f' % e, 'L', L, 'v%.2f stride %.2f' % (spd, spd * L / fps), 'yön', np.round(unit(d), 2))
def shot(nm, cid, a, k, b, step=3, **kw):
    a = k - (k - a) // step * step; GR, h, fps = clip(cid, a, b); GR, h = yaw0(GR, h, k - a); y = np.percentile(sole(GR, fk(GR, h)), 5); h -= [0, y, 0]; fr = slice(None, None, step); store(nm, {b_: g[fr] for b_, g in GR.items()}, h[fr], fps / step, False, key=(k - a) / fps, **kw); print(nm, cid, len(h[fr]))
if len(sys.argv) > 2:
    for cid in sys.argv[3:]:
        lo, hi = (60, 100) if sys.argv[2] == 'kos' else (90, 260)
        GR, h, fps, P, v, (e, s, L) = best(cid, 1, 700, lo, hi, 0) if sys.argv[2] == 'kos' else (*clip(cid), None, None, (0, 0, 0))
        if sys.argv[2] == 'kos':
            G2, h2 = yaw0(GR, h, s + L // 2); P = fk(G2, h2)[s:s + L]; rel = P - h2[s:s + L, None]; lh, rh = rel[:, IDX['LeftHand']], rel[:, IDX['RightHand']]
            print(cid, 'n', len(h), 'fps%.0f' % fps, 'e%.2f' % e, 'v%.2f' % v[s:s + L].mean(), 'vmax%.2f' % v.max(), 'adım/dk %d' % (120 * fps / L), 'el z', np.round([lh[:, 2].min(), lh[:, 2].max(), rh[:, 2].min(), rh[:, 2].max()], 2), 'el x', np.round([lh[:, 0].mean(), rh[:, 0].mean()], 2), 'el y', np.round([lh[:, 1].min(), lh[:, 1].max()], 2))
        else:
            P = fk(GR, h)
            for sd in ('Right', 'Left'):
                sp = np.linalg.norm(np.diff(P[:, IDX[sd + 'ToeBase']] - P[:, 0], axis=0), axis=1) * fps; pk = [i for i in range(5, len(sp) - 5) if sp[i] == sp[i - 5:i + 6].max() and sp[i] > 7]; print(cid, 'n', len(h), sd, [(i, round(float(sp[i]), 1)) for i in pk][:10])
    sys.exit()
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'moves_list.py')).read())
blob = bytearray(); hdr = {}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
for k, c in CL.items(): q = c.pop('q'); h = c.pop('h'); hdr[k] = dict(c, n=len(h), q=put(np.round(q * 32767).astype('<i2')), h=put(h.astype('<f4')))
open(OUT + '/moves.bin', 'wb').write(blob); json.dump(hdr, open(OUT + '/moves.json', 'w'), separators=(',', ':')); print('bayt', len(blob))
