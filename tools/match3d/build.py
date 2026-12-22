"""BABA. Match3D varlık üretici: MakeHuman (CC0) gövde + forma + saç, CMU mocap klipleri → data/match3d/
Kullanım: python3 build.py KAYNAK_KLASÖRÜ   (kaynak listesi README.md'de)"""
import json, sys, os, struct, numpy as np, cv2, pymeshlab
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as R
from bvh import load
SRC = sys.argv[1]; MH = SRC + '/npm/makehuman-data-0.0.2/package/public/data'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/match3d'); os.makedirs(OUT, exist_ok=True)

# ---------- temel gövde ----------
V, VT, groups, cur = [], [], {}, None
for l in open(SRC + '/base.obj'):
    t = l.split()
    if not t: continue
    if t[0] == 'v': V.append([float(x) for x in t[1:4]])
    elif t[0] == 'vt': VT.append([float(x) for x in t[1:3]])
    elif t[0] == 'g': cur = groups.setdefault(t[1], [])
    elif t[0] == 'f': cur.append([tuple(int(a) - 1 for a in x.split('/')[:2]) for x in t[1:]])
V = np.array(V); VT = np.array(VT); base0 = V.copy()
def target(f):
    d = np.zeros_like(V)
    for l in open(SRC + '/x/targets/macrodetails/' + f + '.target'):
        t = l.split()
        if len(t) == 4 and t[0][0] != '#': d[int(t[0])] = [float(x) for x in t[1:]]
    return d
muscle = target('universal-male-young-maxmuscle-averageweight') * .5
cau, afr = target('caucasian-male-young'), target('african-male-young')
B = {'c': base0 + cau + muscle, 'a': base0 + afr + muscle}
body = B['c']

# ---------- iskelet (24 kemik) ----------
rig = json.load(open(SRC + '/rig.json'))
def head(b):
    vs = sorted({a for f in groups[rig[b]['head']['cube_name']] for a, _ in f}); return body[vs].mean(0)
BONES = ['Hips', 'LowerBack', 'Spine', 'Spine1', 'Neck', 'Head']; PAR = [-1, 0, 1, 2, 3, 4]
for s in ('Left', 'Right'):
    k = len(BONES); BONES += [s + x for x in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'HandFinger1', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]; PAR += [3, k, k + 1, k + 2, k + 3, 0, k + 5, k + 6, k + 7]
IDX = {b: i for i, b in enumerate(BONES)}
MERGE = {'Neck1': 'Neck', 'LHipJoint': 'Hips', 'RHipJoint': 'Hips', 'LThumb': 'LeftHand', 'RThumb': 'RightHand', 'LeftFingerBase': 'LeftHand', 'RightFingerBase': 'RightHand'}
J = np.array([head(b) for b in BONES])
Wt = np.zeros((len(V), len(BONES)))
for b, lst in json.load(open(SRC + '/w.json'))['weights'].items():
    for i, w in lst:
        if i < len(V): Wt[int(i), IDX[MERGE.get(b, b)]] += w
z = Wt.sum(1); Wt[z > 0] /= z[z > 0][:, None]
floor = body[[a for f in groups['body'] for a, _ in f]][:, 1].min()

def normals(P, F):
    n = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
def split(faces):  # [(v,vt)...] dörtgen/üçgen → üçgen köşe listesi
    T = []
    for f in faces:
        for k in range(1, len(f) - 1): T.append((f[0], f[k], f[k + 1]))
    return T
def dedupe(T):
    m, vi, ti, F = {}, [], [], []
    for tri in T:
        r = []
        for c in tri:
            if c not in m: m[c] = len(vi); vi.append(c[0]); ti.append(c[1])
            r.append(m[c])
        F.append(r)
    return np.array(vi), np.array(ti), np.array(F)
def along(b, c, P):  # P'nin b→c kemiği üzerindeki oranı
    d = J[IDX[c]] - J[IDX[b]]; return ((P - J[IDX[b]]) @ d) / (d @ d)

bf = split(groups['body']); allv = sorted({c[0] for t in bf for c in t}); Fall = np.array([[c[0] for c in t] for t in bf]); Nb = normals(body, Fall)
dom = Wt.argmax(1); name = np.array(BONES)[dom]
def keepskin(i):
    n, p = name[i], body[i]
    if n in ('Head',): return True
    if n == 'Neck': return True
    if n in ('Spine1', 'LeftShoulder', 'RightShoulder'): return p[1] > J[IDX['Neck']][1] - .25 and abs(p[0]) < 1.0
    s = n[:4] if n.startswith('Left') else 'Right'
    if n.endswith('Hand') or 'Finger' in n or n.endswith('ForeArm'): return True
    if n.endswith('Arm'): return along(s + 'Arm', s + 'ForeArm', p) > .36
    if n.endswith('UpLeg'): return along(s + 'UpLeg', s + 'Leg', p) > .42
    if n.endswith('Leg'): return along(s + 'Leg', s + 'Foot', p) < .30
    return False
ks = {i: bool(keepskin(i)) for i in allv}
skinT = [t for t in bf if all(ks[c[0]] for c in t)]
# iç ağız / görünmeyen parçalar: gövde grubunda kalsa da küçük; sadeleştirme eritir
vi, ti, F = dedupe(skinT)
def decimate(P, UV, F, n):
    with open('/tmp/_d.obj', 'w') as o:
        for p in P: o.write('v %f %f %f\n' % tuple(p))
        for t in UV: o.write('vt %f %f\n' % tuple(t))
        for f in F + 1: o.write('f ' + ' '.join('%d/%d' % (i, i) for i in f) + '\n')
    ms = pymeshlab.MeshSet(); ms.load_new_mesh('/tmp/_d.obj')
    ms.meshing_remove_duplicate_vertices()
    ms.apply_filter('meshing_decimation_quadric_edge_collapse_with_texture', targetfacenum=n, preserveboundary=True, extratcoordw=1.0, preservenormal=True)
    c = ms.current_mesh(); return c.vertex_matrix(), c.face_matrix(), c.wedge_tex_coord_matrix().reshape(-1, 3, 2)
def corner_mesh(P, F, UV3):  # köşe-uv → tekil köşe
    T = [tuple((int(F[f, k]), (round(float(UV3[f, k, 0]), 4), round(float(UV3[f, k, 1]), 4))) for k in range(3)) for f in range(len(F))]
    m, vi, uv, FF = {}, [], [], []
    for tri in T:
        r = []
        for c in tri:
            if c not in m: m[c] = len(vi); vi.append(c[0]); uv.append(c[1])
            r.append(m[c])
        FF.append(r)
    return np.array(vi), np.array(uv), np.array(FF)
handm = np.array([n.endswith('Hand') or 'Finger' in n for n in name])
def group_dec(sel, n):
    vi, ti, F = dedupe([t for t in skinT if sel(t)]); return decimate(body[vi], VT[ti], F, n)
parts = [group_dec(lambda t: name[t[0][0]] in ('Head', 'Neck'), 2600), group_dec(lambda t: handm[t[0][0]], 900), group_dec(lambda t: name[t[0][0]] not in ('Head', 'Neck') and not handm[t[0][0]], 900)]
P, Fc, U3 = [], [], []; o = 0
for p, f, u in parts: P.append(p); Fc.append(f + o); U3.append(u); o += len(p)
P = np.vstack(P); Fc = np.vstack(Fc); U3 = np.vstack(U3)
tree = cKDTree(body[allv]); allv = np.array(allv)
def transfer(P, k=4):
    d, i = tree.query(P, k=k); w = 1 / (d + 1e-4) ** 2; w /= w.sum(1)[:, None]; return allv[i], w
ii, ww = transfer(P)
cv, uv, FF = corner_mesh(P, Fc, U3)
def pack(pos, nor, uv, F, W, uv1=None, extra=None):
    top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1)[:, None]
    q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    d = dict(pos=(pos * .1 - [0, floor * .1, 0]).astype('<f4'), nor=np.clip(np.round(np.c_[nor, nor[:, 0] * 0] * 127), -127, 127).astype('i1'), uv=uv.astype('<f4'), si=top.astype('u1'), sw=q.astype('u1'), idx=F.astype('<u2'))
    if uv1 is not None: d['uv1'] = uv1.astype('<f4')
    d.update(extra or {}); return d
MESH = {}
skW = (Wt[ii] * ww[..., None]).sum(1); skN = (Nb[ii] * ww[..., None]).sum(1); skN /= np.linalg.norm(skN, axis=1)[:, None]
da = ((B['a'] - B['c'])[ii] * ww[..., None]).sum(1)
MESH['skin'] = pack(P[cv], skN[cv], uv, FF, skW[cv], extra={'posA': ((P + da)[cv] * .1 - [0, floor * .1, 0]).astype('<f4')})

# ---------- MakeHuman giysi / saç oturtma ----------
def proxy(rel):
    r = json.load(open(f'{MH}/proxies/{rel}.json')); m = r['metadata']; rv = np.array(r['ref_vIdxs']); w = np.array(r['weights']); off = np.array(m['offsets'])
    pos = {k: (b[rv] * w[..., None]).sum(1) + off for k, b in B.items()}
    W = (Wt[rv] * np.abs(w)[..., None]).sum(1); W[W.sum(1) == 0, IDX['Head']] = 1; W /= W.sum(1)[:, None]
    f, i, T = r['faces'], 0, []
    nuv = 1
    while i < len(f):
        t = f[i]; i += 1; q = 4 if t & 1 else 3; v = f[i:i + q]; i += q
        if t & 2: i += 1
        if t & 4: i += 1
        u = f[i:i + q] if t & 8 else [0] * q; i += q if t & 8 else 0
        if t & 16: i += 1
        if t & 32: i += q
        if t & 64: i += 1
        if t & 128: i += q
        T += [((v[0], u[0]), (v[k], u[k]), (v[k + 1], u[k + 1])) for k in range(1, q - 1)]
    return pos, W, np.array(r['uvs'][0]).reshape(-1, 2), T
def kitmesh(rel, long=False):
    pos, W, U, T = proxy('clothes/' + rel); P = pos['c'].copy()
    # tişört / pantolon ayrımı: bağlı parçalar
    par = list(range(len(P)))
    def fd(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in T: a = fd(t[0][0]); par[fd(t[1][0])] = a; par[fd(t[2][0])] = a
    comp = {}
    for v in range(len(P)): comp.setdefault(fd(v), []).append(v)
    comp = {k: np.array(v) for k, v in comp.items()}
    pants = np.zeros(len(P), bool); hipY = J[IDX['LeftUpLeg']][1]; kneeY = J[IDX['LeftLeg']][1]
    for v in comp.values():
        if P[v][:, 1].min() < kneeY + 1: pants[v] = True
    if '-v' in sys.argv: print(rel, [(len(v), P[v].min(0).round(1).tolist(), P[v].max(0).round(1).tolist()) for v in comp.values()])
    hem = kneeY + (hipY - kneeY) * .22
    N = normals(P, np.array([[c[0] for c in t] for t in T]))
    # şort: diz üstünde kes, paçayı genişlet; forma: bol kesim
    for s, sg in (('Left', 1), ('Right', -1)):
        a, b = J[IDX[s + 'UpLeg']], J[IDX[s + 'Leg']]; d = b - a
        sel = pants & (P[:, 0] * sg > 0) & (P[:, 1] < hipY + .1); t = np.clip((P[sel] - a) @ d / (d @ d), 0, 1); ax = a + t[:, None] * d; r = P[sel] - ax; r[:, 1] = 0
        P[sel] += r / np.linalg.norm(r, axis=1)[:, None] * (.10 + .32 * t)[:, None] * [.75, 0, 1]
    sh = ~pants; slack = np.clip((J[IDX['Spine1']][1] + .6 - P[:, 1]) / 3, 0, 1); arm = W[:, [IDX['LeftArm'], IDX['RightArm']]].sum(1)
    P[sh] += N[sh] * (.05 + .045 * slack[sh] + .20 * arm[sh] * (.15 if long else 1))[:, None]
    T2 = [t for t in T if not (all(pants[c[0]] for c in t) and max(P[c[0]][1] for c in t) < hem)]
    lo = pants & (P[:, 1] < hem); P[lo, 1] = hem
    # tişörtün altında kalan bel kısmı atılır
    shy = P[sh][:, 1].min(); T2 = [t for t in T2 if not (all(pants[c[0]] for c in t) and min(P[c[0]][1] for c in t) > shy + .9)]
    N = normals(P, np.array([[c[0] for c in t] for t in T2]))
    lims = {k: (P[m][:, 0].min(), P[m][:, 0].max(), P[m][:, 1].min(), P[m][:, 1].max()) for k, m in (('s', sh), ('p', np.isin(np.arange(len(P)), [c[0] for t in T2 for c in t if pants[c[0]]])))}
    if long: lims['s'] = (-1, 1, lims['s'][2], lims['s'][3])
    out_uv, out_uv1, vi, F, m = [], [], [], [], {}
    for t in T2:
        ids = [c[0] for c in t]; fn = np.cross(P[ids[1]] - P[ids[0]], P[ids[2]] - P[ids[0]]); back = fn[2] < 0; pt = pants[ids[0]]; L = lims['p' if pt else 's']; row = []
        for c in t:
            key = (c, back)
            if key not in m:
                x, y = P[c[0]][0], P[c[0]][1]; hx = max(abs(L[0]), abs(L[1])); hx = 4.2 if not pt else hx; u = np.clip((x / hx + 1) / 2, .004, .996); v = np.clip((y - L[2]) / (L[3] - L[2]), 0, 1)
                if back: u = 1 - u
                m[key] = len(vi); vi.append(c[0]); out_uv.append([u / 2 + (.5 if back else 0), (.16 + .24 * v) if pt else (.41 + .59 * v)]); out_uv1.append(U[c[1]])
            row.append(m[key])
        F.append(row)
    vi = np.array(vi); return P[vi], N[vi], np.array(out_uv), np.array(out_uv1), np.array(F), W[vi], lims
def body_shell(selv, off, uvf, dec=None):
    T = [t for t in bf if all(selv(c[0]) for c in t)]; T = [tuple((c[0], 0) for c in t) for t in T]; vi, _, F = dedupe(T); P = body[vi]; U = np.zeros((len(P), 2))
    if dec: P, F, _ = decimate(P, U, F, dec)
    ii, ww = transfer(P); N = (Nb[ii] * ww[..., None]).sum(1); N /= np.linalg.norm(N, axis=1)[:, None]
    P = P + N * off(P)[:, None]; return P, N, uvf(P), F, (Wt[ii] * ww[..., None]).sum(1)
NEUT = [.004, .004]
def sock(i): 
    n = name[i]
    if n.endswith('Leg') and not n.endswith('UpLeg'): s = 'Left' if n[0] == 'L' else 'Right'; return along(s + 'Leg', s + 'Foot', body[i]) > .17
    return n.endswith('Foot') and body[i][1] > floor + .92
ank, kn = J[IDX['LeftFoot']][1], J[IDX['LeftLeg']][1]
def sockuv(P): return np.c_[.02 + .46 * (np.arctan2(P[:, 2] - .2, np.abs(P[:, 0]) - 1.2) / 6.2832 + .5), np.clip((P[:, 1] - floor) / (kn - floor), 0, 1) * .15 + .003]
def sockoff(P): t = np.clip((kn - P[:, 1]) / (kn - ank), 0, 1); return .055 + .05 * np.exp(-((t - .19) / .035) ** 2)
def assemble(rel, long):
    P, N, U, U1, F, W, lims = kitmesh(rel, long); acc = [(P, N, U, U1, F, W)]
    p, n, u, f, w = body_shell(sock, sockoff, sockuv, 700); acc.append((p, n, u, np.tile(NEUT, (len(p), 1)), f, w))
    pos, W, U, T = proxy('clothes/shoes05/shoes05'); vi, ti, f = dedupe(T); p = pos['c']; n = normals(p, np.array([[c[0] for c in t] for t in T]))
    f = f[(p[vi][f][:, :, 1].max(1) < floor + 1.12)]
    acc.append((p[vi], n[vi], np.c_[.505 + U[ti][:, 0] * .49, U[ti][:, 1] * .152 + .003], np.tile(NEUT, (len(vi), 1)), f, W[vi]))
    if long:  # kaleci eldiveni
        g = lambda i: name[i].endswith('Hand') or 'Finger' in name[i]
        p, n, u, f, w = body_shell(g, lambda P: np.full(len(P), .10), lambda P: np.tile([.49, .155], (len(P), 1)), 1100); acc.append((p, n, u, np.tile(NEUT, (len(p), 1)), f, w))
    o = 0; FF = []
    for a in acc: FF.append(a[4] + o); o += len(a[0])
    c = lambda k: np.vstack([a[k] for a in acc]); return pack(c(0), c(1), c(2), np.vstack(FF), c(5), c(3))
MESH['kit'] = assemble('male_casualsuit04/male_casualsuit04', False)
MESH['kitgk'] = assemble('male_casualsuit02/male_casualsuit02', True)

# ---------- saç + kaş (tek alfa atlası: 2x2 saç, kaş kendi dokusu) ----------
HAIR = ['short01', 'short02', 'short04', 'afro01']; atlas = np.zeros((1024, 1024, 4), np.uint8)
def texof(rel):
    d = os.path.dirname(f'{MH}/proxies/{rel}') + '/textures'; return cv2.imread(d + '/' + [x for x in sorted(os.listdir(d)) if 'diffuse' in x or 'brow' in x or x.endswith('.png')][0], cv2.IMREAD_UNCHANGED)
def fitimg(im, w, h):
    if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
    return cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
br = proxy('eyebrows/eyebrow001/eyebrow001'); brim = fitimg(texof('eyebrows/eyebrow001/eyebrow001'), 256, 128)
CELL = [(0, 0, 512, 448), (512, 0, 512, 448), (0, 448, 512, 448), (512, 448, 512, 448)]
atlas[896:1024, 0:256] = brim
def cell(U, c): x, y, w, h = c; return np.c_[(x + np.clip(U[:, 0], .002, .998) * w) / 1024, 1 - (y + (1 - np.clip(U[:, 1], .002, .998)) * h) / 1024]
def hm(pr, c):
    pos, W, U, T = pr; vi, ti, F = dedupe(T); n = normals(pos['c'], np.array([[a[0] for a in t] for t in T])); return pos['c'][vi], pos['a'][vi], n[vi], cell(U[ti], c), F, W[vi]
brm = hm(br, (0, 896, 256, 128))
for k, h in enumerate(HAIR + [None]):
    ms = [brm]
    if h: x, y, w, hh = CELL[k]; atlas[y:y + hh, x:x + w] = fitimg(texof(f'hair/{h}/{h}'), w, hh); ms.append(hm(proxy(f'hair/{h}/{h}'), CELL[k]))
    o = 0; FF = []
    for a in ms: FF.append(a[4] + o); o += len(a[0])
    c = lambda q: np.vstack([a[q] for a in ms]); MESH[f'hair{k}'] = pack(c(0), c(2), c(3), np.vstack(FF), c(5), extra={'posA': (c(1) * .1 - [0, floor * .1, 0]).astype('<f4')})
# göz: temel ağdaki göz küreleri, dokunun ayrı köşesi
ey = [t for g in ('helper-l-eye', 'helper-r-eye') for t in split(groups[g])]; vi, ti, F = dedupe(ey); n = normals(body, np.array([[c[0] for c in t] for t in ey]))
hw = np.zeros((len(vi), len(BONES))); hw[:, IDX['Head']] = 1
c = body[vi]; side = c[:, 0] > 0; ctr = np.where(side[:, None], c[side].mean(0), c[~side].mean(0)); e = c - ctr; rad = np.linalg.norm(e, axis=1).max()
MESH['eye'] = pack(c, n[vi], np.c_[.5 + e[:, 0] / rad * .5, .5 + e[:, 1] / rad * .5], F, hw, extra={'posA': (B['a'][vi] * .1 - [0, floor * .1, 0]).astype('<f4')})

# ---------- dokular ----------
def skin(src, dst, gain=1.0):
    im = cv2.imread(src)[..., :3]; im = cv2.resize(im, (1024, 1024), interpolation=cv2.INTER_AREA); im = np.clip(im * gain, 0, 255).astype(np.uint8); cv2.imwrite(f'{OUT}/{dst}', im, [cv2.IMWRITE_JPEG_QUALITY, 86])
S = MH + '/skins/'
skin(S + 'young_caucasian_male/textures/young_lightskinned_male_diffuse.png', 'skin0.jpg'); skin(S + 'young_asian_male/textures/young_lightskinned_male_diffuse3.png', 'skin1.jpg'); skin(S + 'young_african_male/textures/young_darkskinned_male_diffuse.png', 'skin2.jpg', 1.45)
cv2.imwrite(f'{OUT}/hair.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, 88])
C = MH + '/proxies/clothes/'
nm = cv2.resize(cv2.imread(C + 'male_casualsuit04/textures/male_casualsuit04_normal.png')[..., :3], (1024, 1024), interpolation=cv2.INTER_AREA); nm[-16:, :16] = (255, 128, 128); cv2.imwrite(f'{OUT}/cloth-n.jpg', nm, [cv2.IMWRITE_JPEG_QUALITY, 88])
nm = cv2.resize(cv2.imread(C + 'male_casualsuit02/textures/male_casualsuit02_normal.png')[..., :3], (1024, 1024), interpolation=cv2.INTER_AREA); nm[-16:, :16] = (255, 128, 128); cv2.imwrite(f'{OUT}/clothgk-n.jpg', nm, [cv2.IMWRITE_JPEG_QUALITY, 86])
for a, b in (('04', 'cloth-ao'), ('02', 'clothgk-ao')):
    ao = cv2.resize(cv2.imread(C + f'male_casualsuit{a}/textures/male_casualsuit{a}_ao.png', 0), (512, 512), interpolation=cv2.INTER_AREA); ao[-10:, :10] = 255; cv2.imwrite(f'{OUT}/{b}.jpg', ao, [cv2.IMWRITE_JPEG_QUALITY, 85])
sh = cv2.imread(C + 'shoes05/textures/' + [x for x in os.listdir(C + 'shoes05/textures') if 'diffuse' in x][0]); g = cv2.cvtColor(sh[..., :3], cv2.COLOR_BGR2GRAY); cv2.imwrite(f'{OUT}/boot.jpg', cv2.resize(cv2.createCLAHE(1).apply(g), (512, 160), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 85])

# ---------- animasyon ----------
def unit(v): return v / np.linalg.norm(v)
def align(a, b):
    a, b = unit(a), unit(b); c = np.cross(a, b); s = np.linalg.norm(c); return R.identity() if s < 1e-6 else R.from_rotvec(c / s * np.arctan2(s, a @ b))
CH = {'Arm': 'ForeArm', 'ForeArm': 'Hand', 'UpLeg': 'Leg', 'Leg': 'Foot'}
legM = np.linalg.norm(J[IDX['LeftUpLeg']] - J[IDX['LeftLeg']]) * .1 + np.linalg.norm(J[IDX['LeftLeg']] - J[IDX['LeftFoot']]) * .1
solev = {s: J[IDX[s + 'Foot']] * .1 - [0, floor * .1, 0] for s in ('Left', 'Right')}
Jm = J * .1 - [0, floor * .1, 0]
def clip(cid, a, b):
    m = load(f'{SRC}/bvh/{cid}.bvh'); fr = np.arange(a, b); Q = np.zeros((len(fr), len(BONES), 4)); GR = {}
    for i, bn in enumerate(BONES):
        src = {'LeftHandFinger1': 'LeftHandIndex1', 'RightHandFinger1': 'RightHandIndex1'}.get(bn, bn); g = m['G'][src][fr]; s = 'Left' if bn.startswith('Left') else 'Right'; k = bn[len(s):] if bn.startswith(('Left', 'Right')) else ''
        if k in CH: g = g * align(J[IDX[s + CH[k]]] - J[i], m['offs'][s + CH[k]])
        elif k in ('Hand', 'HandFinger1'): g = g * align(J[IDX[s + 'Hand']] - J[IDX[s + 'ForeArm']], m['offs'][s + 'Hand'])
        GR[bn] = g
    ll = np.linalg.norm(m['offs']['LeftLeg']) + np.linalg.norm(m['offs']['LeftFoot']); h = m['P']['Hips'][fr] * (legM / ll)
    return GR, h
def fk(GR, h):
    P = np.zeros((len(h), len(BONES), 3))
    for i, bn in enumerate(BONES): P[:, i] = h if PAR[i] < 0 else P[:, PAR[i]] + GR[BONES[PAR[i]]].apply(Jm[i] - Jm[PAR[i]])
    return P
def sole(GR, P):  # tabanın en alçak noktası (topuk / burun)
    y = []
    for s in ('Left', 'Right'):
        f, t = IDX[s + 'Foot'], IDX[s + 'ToeBase']; y.append((P[:, f] + GR[s + 'Foot'].apply([0, -Jm[f][1], -.05]))[:, 1]); y.append((P[:, t] + GR[s + 'ToeBase'].apply([0, -Jm[t][1], .06]))[:, 1])
    return np.min(y, 0)
def yaw0(GR, h, k):  # k. karede öne (+z) baksın
    f = GR['Hips'][k].apply([0, 0, 1]); r = R.from_rotvec([0, -np.arctan2(f[0], f[2]), 0]); return {b: r * g for b, g in GR.items()}, r.apply(h - h[k] * [1, 0, 1])
MIR = [IDX[b.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right')] for b in BONES]
CL = {}
def store(nm, GR, h, fps, loop, **kw):
    n = len(h); Q = np.zeros((n, len(BONES), 4))
    for i, b in enumerate(BONES): Q[:, i] = (GR[b] if PAR[i] < 0 else GR[BONES[PAR[i]]].inv() * GR[b]).as_quat()
    CL[nm] = dict(q=Q, h=h, fps=fps, loop=loop, **kw)
def loopclip(nm, cid, a, b, lo, hi, N=32):
    GR, h = clip(cid, a, b); P = fk(GR, h); rel = P - h[:, None]; best = (1e9,)
    for s in range(2, len(h) - lo - 4, 2):
        for L in range(lo, min(hi, len(h) - s - 4), 2): 
            e = ((rel[s] - rel[s + L]) ** 2).sum() + 8 * (((rel[s + 3] - rel[s]) - (rel[s + L + 3] - rel[s + L])) ** 2).sum()
            if e < best[0]: best = (e, s, L)
    e, s, L = best; GR, h = yaw0(GR, h, s + L // 2); d = h[s + L] - h[s]; spd = np.linalg.norm(d[[0, 2]]) / (L / 120); th = np.arctan2(d[0], d[2])
    if nm in ('run', 'jog', 'walk'):
        r = R.from_rotvec([0, -th, 0]); GR = {b: r * g for b, g in GR.items()}; h = r.apply(h); d = h[s + L] - h[s]
    P = fk(GR, h); y = np.percentile(sole(GR, P)[s:s + L], 6); h = h - [0, y, 0]
    fz = ((P[:, IDX['LeftToeBase']] - P[:, 0]) @ unit(d * [1, 0, 1]))[s:s + L] if nm != 'idle' else np.zeros(L); ph = int(fz.argmax())
    from scipy.spatial.transform import Slerp
    t = (np.arange(N) / N * L + ph) % L; out = {}; bl = np.clip((t - (L - 14)) / 14, 0, 1)  # döngü sonunda başa yumuşat
    for b, g in GR.items():
        A = Slerp(np.arange(L + 1), g[s:s + L + 1])(t); pre = g[max(0, s - 14):s + 1]
        d0 = g[s + L] * g[s].inv(); out[b] = R.from_rotvec((d0.inv()).as_rotvec() * (t / L)[:, None]) * A
    hh = np.array([np.interp(t, np.arange(L + 1), h[s:s + L + 1, k] - (h[s, k] + (h[s + L, k] - h[s, k]) * np.arange(L + 1) / L)) for k in range(3)]).T; hh[:, 1] += h[s, 1]
    store(nm, out, hh, N / (L / 120), True, speed=float(spd), stride=float(spd * L / 120)); print(nm, cid, 'e%.3f' % e, 'L', L, 'v%.2f stride %.2f' % (spd, spd * L / 120), 'dir', np.round(unit(d), 2))
loopclip('walk', '07_01', 2, 316, 100, 150); loopclip('jog', '35_17', 2, 167, 70, 104); loopclip('run', '16_45', 2, 135, 60, 96)
loopclip('idle', '10_01', 2, 420, 260, 400, 64); loopclip('back', '69_36', 2990, 3165, 80, 150); loopclip('left', '69_42', 2835, 3010, 90, 150)
def shot(nm, cid, a, k, b, step=3, **kw):
    a = k - (k - a) // step * step; fr = slice(None, None, step); GR, h = clip(cid, a, b); GR, h = yaw0(GR, h, k - a); y = np.percentile(sole(GR, fk(GR, h)), 5); h -= [0, y, 0]
    P = fk(GR, h); off = P[k - a, IDX['RightToeBase']] - P[k - a, 0]
    store(nm, {b_: g[fr] for b_, g in GR.items()}, h[fr], 120 / step, False, key=(k - a) / 120, **kw); print(nm, len(h[fr]), 'foot@contact', np.round(off, 2))
shot('shot', '10_05', 200, 299, 400); shot('pass', '10_01', 520, 593, 680); shot('jump', '13_41', 120, 211, 330)
json_clips = []; blob = bytearray(); hdr = {'bones': BONES, 'parents': PAR, 'joints': np.round(Jm, 5).tolist(), 'mirror': MIR, 'mesh': {}, 'clips': {}, 'height': float((body[allv][:, 1].max() - floor) * .1)}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
for k, d in MESH.items(): hdr['mesh'][k] = {n: put(a) for n, a in d.items()}; print(k, len(d['pos']), 'v', len(d['idx']), 't')
for k, c in CL.items():
    q = c.pop('q'); h = c.pop('h'); hdr['clips'][k] = dict(c, n=len(h), q=put(np.round(q * 32767).astype('<i2')), h=put(h.astype('<f4')))
open(OUT + '/players.bin', 'wb').write(blob); json.dump(hdr, open(OUT + '/players.json', 'w'), separators=(',', ':')); print('yükseklik', hdr['height'])
