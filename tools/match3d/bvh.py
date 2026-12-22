"""CMU mocap (cgspeed BVH) okuyucu: eklem başına küresel dönüş (quaternion x,y,z,w) ve konum (metre)."""
import numpy as np
from scipy.spatial.transform import Rotation as R
SCALE = 0.056444
def load(path):
    names, parents, offs, chans, stack, end = [], [], [], [], [], False
    lines = open(path).read().split('\n'); i = 0
    while True:
        t = lines[i].split(); i += 1
        if not t: continue
        if t[0] in ('ROOT', 'JOINT'):
            names.append(t[1]); parents.append(stack[-1] if stack else -1); offs.append([0, 0, 0]); chans.append([]); stack.append(len(names) - 1)
        elif t[0] == 'End': end = True; stack.append(stack[-1])
        elif t[0] == 'OFFSET':
            if not end: offs[stack[-1]] = [float(x) for x in t[1:4]]
        elif t[0] == 'CHANNELS': chans[stack[-1]] = t[2:]
        elif t[0] == '}': stack.pop(); end = False
        elif t[0] == 'MOTION': break
    n = int(lines[i].split()[1]); ft = float(lines[i + 1].split()[2]); i += 2
    data = np.array([[float(x) for x in l.split()] for l in lines[i:i + n]])
    c = 0; G = {}; Pp = {}; offs = np.array(offs) * SCALE
    for j, nm in enumerate(names):
        pos = np.tile(offs[j], (n, 1)); order = ''; ang = []
        for ch in chans[j]:
            if ch.endswith('position'): pos[:, 'XYZ'.index(ch[0])] = data[:, c] * SCALE
            else: order += ch[0]; ang.append(data[:, c])
            c += 1
        loc = R.from_euler(order, np.array(ang).T, degrees=True) if order else R.identity(n)
        if parents[j] < 0: G[nm] = loc; Pp[nm] = pos
        else:
            p = names[parents[j]]; G[nm] = G[p] * loc; Pp[nm] = Pp[p] + G[p].apply(pos)
    return dict(names=names, parents=parents, offs=dict(zip(names, offs)), G=G, P=Pp, n=n, fps=1 / ft)
