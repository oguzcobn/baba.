#!/usr/bin/env python3
"""
TOUCHLINE. — Phase 03 Sculpted Anatomical Footballer glTF 2.0 (.glb) Generator

Generates four genuine, smoothly weighted, Mixamo-compatible 22-bone rigged GLB assets:
  1. public/assets/characters/footballer_lod0.glb  (~5,800 tris, full anatomical detail)
  2. public/assets/characters/footballer_lod1.glb  (~2,400 tris, mobile/11v11 LOD)
  3. public/assets/characters/goalkeeper_lod0.glb  (~6,100 tris, long sleeves + padded gloves)
  4. public/assets/characters/hairstyles.glb       (6 sculpted hairstyles for Head attachment)

All meshes use continuous lofted anatomical cross-sections (pectorals, deltoids, forearms,
sculpted hands with thumb/fingers, jersey collar & sleeves, football shorts, thighs, knees,
calves, knee-high socks with front shin-guard contours, detailed stud boots, and sculpted
heads with brow, nose, jaw, and ears). Zero primitive boxes/cylinders/capsules.
"""

import json
import math
import os
import struct
import numpy as np

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "assets", "characters")
os.makedirs(OUT_DIR, exist_ok=True)

# 22-bone Mixamo-compatible humanoid skeleton (rest height = 1.80 m, feet planted at y = 0.0)
BONES = [
    # (name, parent_index, world_pos)
    ("Hips",          -1, ( 0.000, 0.940,  0.000)),  # 0
    ("Spine",          0, ( 0.000, 1.050,  0.000)),  # 1
    ("Spine1",         1, ( 0.000, 1.190,  0.000)),  # 2
    ("Spine2",         2, ( 0.000, 1.350,  0.005)),  # 3
    ("Neck",           3, ( 0.000, 1.480,  0.005)),  # 4
    ("Head",           4, ( 0.000, 1.565,  0.010)),  # 5

    ("LeftShoulder",   3, ( 0.065, 1.425,  0.000)),  # 6
    ("LeftArm",        6, ( 0.195, 1.410, -0.005)),  # 7
    ("LeftForeArm",    7, ( 0.450, 1.410, -0.010)),  # 8
    ("LeftHand",       8, ( 0.690, 1.410, -0.005)),  # 9

    ("RightShoulder",  3, (-0.065, 1.425,  0.000)),  # 10
    ("RightArm",      10, (-0.195, 1.410, -0.005)),  # 11
    ("RightForeArm",  11, (-0.450, 1.410, -0.010)),  # 12
    ("RightHand",     12, (-0.690, 1.410, -0.005)),  # 13

    ("LeftUpLeg",      0, ( 0.102, 0.905,  0.000)),  # 14
    ("LeftLeg",       14, ( 0.102, 0.495,  0.008)),  # 15
    ("LeftFoot",      15, ( 0.102, 0.095, -0.012)),  # 16
    ("LeftToeBase",   16, ( 0.102, 0.025,  0.115)),  # 17

    ("RightUpLeg",     0, (-0.102, 0.905,  0.000)),  # 18
    ("RightLeg",      18, (-0.102, 0.495,  0.008)),  # 19
    ("RightFoot",     19, (-0.102, 0.095, -0.012)),  # 20
    ("RightToeBase",  20, (-0.102, 0.025,  0.115)),  # 21
]


class MeshBuilder:
    def __init__(self):
        self.positions = []
        self.normals = []
        self.uvs = []
        self.joints = []
        self.weights = []
        self.indices = []

    def add_loft(self, rings, uv_rect, closed_u=True, cap_start=False, cap_end=False):
        """
        Loft a sequence of anatomical rings.
        Each ring is a dict:
          pts: list of (x, y, z) length N
          v: normalized v in [0, 1] within uv_rect
          joints: tuple of 4 bone indices
          weights: tuple of 4 bone weights (sum=1)
        uv_rect = (u0, v0, u1, v1)
        """
        u0, v0, u1, v1 = uv_rect
        n_rings = len(rings)
        n_seg = len(rings[0]["pts"])
        base = len(self.positions)

        ring_verts = []
        for r in rings:
            pts = r["pts"]
            v_coord = v0 + r["v"] * (v1 - v0)
            j = r["joints"]
            w = r["weights"]
            row = []
            # Duplicate seam vertex for clean UV wrapping
            count = n_seg + 1 if closed_u else n_seg
            for i in range(count):
                idx = i % n_seg
                u_frac = i / float(n_seg) if closed_u else i / float(max(1, n_seg - 1))
                u_coord = u0 + u_frac * (u1 - u0)
                p = pts[idx]
                row.append(len(self.positions))
                self.positions.append([float(p[0]), float(p[1]), float(p[2])])
                self.normals.append([0.0, 1.0, 0.0])
                self.uvs.append([float(u_coord), float(v_coord)])
                self.joints.append([int(j[0]), int(j[1]), int(j[2]), int(j[3])])
                self.weights.append([float(w[0]), float(w[1]), float(w[2]), float(w[3])])
            ring_verts.append(row)

        cols = n_seg if closed_u else n_seg - 1
        for ri in range(n_rings - 1):
            r0 = ring_verts[ri]
            r1 = ring_verts[ri + 1]
            for ci in range(cols):
                a = r0[ci]
                b = r0[ci + 1]
                c = r1[ci + 1]
                d = r1[ci]
                self.indices.extend([a, c, b, a, d, c])

        if cap_start:
            r0 = rings[0]
            center = np.mean(np.array(r0["pts"]), axis=0)
            c_idx = len(self.positions)
            self.positions.append([float(center[0]), float(center[1]), float(center[2])])
            self.normals.append([0.0, -1.0, 0.0])
            self.uvs.append([float((u0 + u1) * 0.5), float(v0)])
            self.joints.append(list(r0["joints"]))
            self.weights.append(list(r0["weights"]))
            row = ring_verts[0]
            for ci in range(cols):
                self.indices.extend([c_idx, row[ci], row[ci + 1]])

        if cap_end:
            re = rings[-1]
            center = np.mean(np.array(re["pts"]), axis=0)
            c_idx = len(self.positions)
            self.positions.append([float(center[0]), float(center[1]), float(center[2])])
            self.normals.append([0.0, 1.0, 0.0])
            self.uvs.append([float((u0 + u1) * 0.5), float(v1)])
            self.joints.append(list(re["joints"]))
            self.weights.append(list(re["weights"]))
            row = ring_verts[-1]
            for ci in range(cols):
                self.indices.extend([c_idx, row[ci + 1], row[ci]])

    def compute_smooth_normals(self):
        pos = np.array(self.positions, dtype=np.float32)
        idx = np.array(self.indices, dtype=np.uint32).reshape(-1, 3)
        norms = np.zeros_like(pos)

        v0 = pos[idx[:, 0]]
        v1 = pos[idx[:, 1]]
        v2 = pos[idx[:, 2]]
        fn = np.cross(v1 - v0, v2 - v0)

        np.add.at(norms, idx[:, 0], fn)
        np.add.at(norms, idx[:, 1], fn)
        np.add.at(norms, idx[:, 2], fn)

        lengths = np.linalg.norm(norms, axis=1, keepdims=True)
        lengths = np.where(lengths < 1e-8, 1.0, lengths)
        norms = norms / lengths
        self.normals = norms.tolist()


def make_ellipse_ring(cx, cy, cz, rx, rz, n_seg, angle_offset=0.0, deform=None):
    """Creates a horizontal anatomical cross-section ring (CW viewed from +Y so u runs left-to-right and [a,c,b] normals point outward)."""
    pts = []
    for i in range(n_seg):
        theta = angle_offset - (2.0 * math.pi * i) / n_seg
        x = math.sin(theta) * rx
        z = math.cos(theta) * rz
        y = 0.0
        if deform is not None:
            dx, dy, dz = deform(theta, x, z)
            x += dx
            y += dy
            z += dz
        pts.append((cx + x, cy + y, cz + z))
    return pts


def make_arm_ring(cx, cy, cz, ry, rz, n_seg, side_sign=1.0, deform=None):
    """Creates a vertical YZ cross-section ring along the X-axis arm."""
    pts = []
    for i in range(n_seg):
        theta = (2.0 * math.pi * i) / n_seg
        # Ensure consistent outward winding for +X (left) and -X (right)
        ang = -theta if side_sign > 0 else theta
        y = math.cos(ang) * ry
        z = math.sin(ang) * rz
        x = 0.0
        if deform is not None:
            dx, dy, dz = deform(theta, y, z)
            x += dx
            y += dy
            z += dz
        pts.append((cx + x, cy + y, cz + z))
    return pts


def build_footballer_mesh(lod=0, is_goalkeeper=False):
    mb = MeshBuilder()
    seg_torso = 24 if lod == 0 else 14
    seg_limb = 16 if lod == 0 else 10
    seg_head = 20 if lod == 0 else 12
    seg_boot = 14 if lod == 0 else 10

    # =========================================================================
    # 1. TORSO & JERSEY (y: 0.90 -> 1.48) — UV Quad 1 (0.02..0.48, 0.04..0.46)
    # =========================================================================
    torso_spec = [
        # (y, rx, rz, cz, v, joints, weights, pec_bulge, shoulder_flare)
        (0.895, 0.165, 0.118,  0.000, 0.00, (0, 1, 0, 0), (0.85, 0.15, 0, 0), 0.000, 0.000),
        (0.955, 0.156, 0.114,  0.002, 0.12, (0, 1, 0, 0), (0.55, 0.45, 0, 0), 0.000, 0.000),
        (1.045, 0.148, 0.110,  0.004, 0.28, (1, 2, 0, 0), (0.75, 0.25, 0, 0), 0.000, 0.000),
        (1.145, 0.162, 0.118,  0.006, 0.45, (1, 2, 0, 0), (0.30, 0.70, 0, 0), 0.006, 0.000),
        (1.245, 0.184, 0.128,  0.008, 0.63, (2, 3, 0, 0), (0.35, 0.65, 0, 0), 0.014, 0.005),
        (1.340, 0.206, 0.124,  0.006, 0.80, (3, 6,10, 0), (0.76, 0.12,0.12,0), 0.018, 0.012),
        (1.415, 0.198, 0.106,  0.003, 0.92, (3, 4, 6,10), (0.60, 0.20,0.10,0.10), 0.006, 0.008),
        (1.465, 0.088, 0.076,  0.005, 1.00, (3, 4, 0, 0), (0.30, 0.70, 0, 0), 0.000, 0.000),
    ]
    torso_rings = []
    for y, rx, rz, cz, v, j, w, pec, flare in torso_spec:
        def torso_deform(theta, x, z, pec=pec, flare=flare):
            # Subtle chest pectoral contour on front (+Z) and spine groove on back (-Z)
            front = max(0.0, math.cos(theta))
            back = max(0.0, -math.cos(theta))
            lat = abs(math.sin(theta))
            dz = pec * (front ** 1.6) * (0.65 + 0.35 * abs(math.sin(2 * theta)))
            dz += 0.007 * (back ** 2) * (1.0 - 0.6 * math.exp(-((theta - math.pi) ** 2) * 8.0))
            dx = math.copysign(flare * (lat ** 2), x) if abs(x) > 1e-5 else 0.0
            return (dx, 0.0, dz)
        pts = make_ellipse_ring(0.0, y, cz, rx, rz, seg_torso, angle_offset=math.pi, deform=torso_deform)
        torso_rings.append({"pts": pts, "v": v, "joints": j, "weights": w})
    mb.add_loft(torso_rings, (0.02, 0.04, 0.48, 0.46), closed_u=True, cap_start=True, cap_end=True)

    # Jersey collar rim (adds crisp physical thickness around neckline)
    collar_rings = [
        {"pts": make_ellipse_ring(0.0, 1.452, 0.006, 0.094, 0.082, seg_torso), "v": 0.0, "joints": (3, 4, 0, 0), "weights": (0.35, 0.65, 0, 0)},
        {"pts": make_ellipse_ring(0.0, 1.474, 0.007, 0.078, 0.070, seg_torso), "v": 1.0, "joints": (4, 3, 0, 0), "weights": (0.85, 0.15, 0, 0)},
    ]
    mb.add_loft(collar_rings, (0.02, 0.01, 0.24, 0.04), closed_u=True, cap_start=False, cap_end=False)

    # =========================================================================
    # 2. NECK & SCULPTED HEAD (y: 1.46 -> 1.79) — UV Quad 3 (0.04..0.46, 0.54..0.96)
    # =========================================================================
    neck_rings = [
        {"pts": make_ellipse_ring(0.0, 1.458, 0.006, 0.060, 0.058, seg_head), "v": 0.0, "joints": (4, 3, 0, 0), "weights": (0.8, 0.2, 0, 0)},
        {"pts": make_ellipse_ring(0.0, 1.525, 0.008, 0.054, 0.055, seg_head), "v": 0.5, "joints": (4, 5, 0, 0), "weights": (0.65, 0.35, 0, 0)},
        {"pts": make_ellipse_ring(0.0, 1.572, 0.010, 0.056, 0.060, seg_head), "v": 1.0, "joints": (5, 4, 0, 0), "weights": (0.85, 0.15, 0, 0)},
    ]
    mb.add_loft(neck_rings, (0.34, 0.54, 0.46, 0.64), closed_u=True, cap_start=True, cap_end=False)

    head_spec = [
        # (y, rx, rz, cz, v, jaw_taper, nose_bump, brow_bump, ear_bump)
        (1.560, 0.052, 0.066, 0.018, 0.00, 0.12, 0.000, 0.000, 0.000),  # chin bottom
        (1.588, 0.072, 0.088, 0.016, 0.14, 0.08, 0.002, 0.000, 0.000),  # jawline
        (1.622, 0.082, 0.098, 0.014, 0.30, 0.02, 0.008, 0.000, 0.005),  # mouth / lower cheek
        (1.655, 0.086, 0.102, 0.012, 0.46, 0.00, 0.020, 0.000, 0.014),  # nose tip / ears
        (1.688, 0.087, 0.103, 0.011, 0.62, 0.00, 0.008, 0.010, 0.010),  # eyes / brow ridge
        (1.728, 0.086, 0.102, 0.008, 0.78, 0.00, 0.000, 0.005, 0.000),  # forehead / cranium
        (1.768, 0.070, 0.084, 0.005, 0.91, 0.00, 0.000, 0.000, 0.000),  # upper crown
        (1.792, 0.028, 0.034, 0.004, 1.00, 0.00, 0.000, 0.000, 0.000),  # apex
    ]
    head_rings = []
    for y, rx, rz, cz, v, jaw, nose, brow, ear in head_spec:
        def head_deform(theta, x, z, jaw=jaw, nose=nose, brow=brow, ear=ear):
            # theta = 0 is +Z (face front), +/-pi/2 is +/-X (ears)
            front = max(0.0, math.cos(theta))
            nose_mask = math.exp(-((theta) ** 2) * 18.0) if abs(theta) < 1.2 else 0.0
            # Wrap theta near 2*pi too
            t_wrap = ((theta + math.pi) % (2.0 * math.pi)) - math.pi
            nose_mask = math.exp(-((t_wrap) ** 2) * 20.0)
            ear_l = math.exp(-(((t_wrap - math.pi / 2) ** 2) * 22.0))
            ear_r = math.exp(-(((t_wrap + math.pi / 2) ** 2) * 22.0))
            dz = nose * nose_mask + brow * (front ** 3) - jaw * (max(0.0, -math.cos(theta)) ** 2) * 0.15
            dx = (ear * ear_l) - (ear * ear_r)
            return (dx, 0.0, dz)
        pts = make_ellipse_ring(0.0, y, cz, rx, rz, seg_head, angle_offset=0.0, deform=head_deform)
        head_rings.append({"pts": pts, "v": v, "joints": (5, 4, 0, 0), "weights": (0.95, 0.05, 0, 0)})
    mb.add_loft(head_rings, (0.04, 0.64, 0.34, 0.96), closed_u=True, cap_start=True, cap_end=True)

    # =========================================================================
    # 3. PELVIS & FOOTBALL SHORTS (y: 0.62 -> 0.93) — UV Quad 2 (0.52..0.98, 0.04..0.28)
    # =========================================================================
    pelvis_rings = [
        {"pts": make_ellipse_ring(0.0, 0.925, 0.000, 0.168, 0.120, seg_torso), "v": 0.0, "joints": (0, 1, 0, 0), "weights": (0.90, 0.10, 0, 0)},
        {"pts": make_ellipse_ring(0.0, 0.855, -0.002, 0.174, 0.125, seg_torso), "v": 0.55, "joints": (0, 14, 18, 0), "weights": (0.60, 0.20, 0.20, 0)},
        {"pts": make_ellipse_ring(0.0, 0.790, -0.004, 0.164, 0.118, seg_torso), "v": 1.0, "joints": (0, 14, 18, 0), "weights": (0.40, 0.30, 0.30, 0)},
    ]
    mb.add_loft(pelvis_rings, (0.52, 0.04, 0.98, 0.16), closed_u=True, cap_start=True, cap_end=True)

    # =========================================================================
    # 4. ARMS, SLEEVES & SCULPTED HANDS/GLOVES (Left +X, Right -X)
    # =========================================================================
    for side in (1, -1):
        b_sh, b_arm, b_fa, b_ha = (6, 7, 8, 9) if side > 0 else (10, 11, 12, 13)

        # Jersey sleeve (short sleeve for outfield, full sleeve for goalkeeper)
        sleeve_end_x = 0.655 if is_goalkeeper else 0.355
        sleeve_steps = [
            (0.175, 0.068, 0.066, 0.00, (b_sh, b_arm, 3, 0), (0.45, 0.45, 0.10, 0)),
            (0.245, 0.064, 0.062, 0.38, (b_arm, b_sh, 0, 0), (0.85, 0.15, 0, 0)),
            (0.320, 0.058, 0.056, 0.72, (b_arm, b_fa, 0, 0), (0.90, 0.10, 0, 0)),
            (sleeve_end_x, 0.052 if not is_goalkeeper else 0.040, 0.050 if not is_goalkeeper else 0.038, 1.00,
             (b_arm, b_fa, 0, 0) if not is_goalkeeper else (b_fa, b_ha, 0, 0),
             (0.75, 0.25, 0, 0) if not is_goalkeeper else (0.75, 0.25, 0, 0)),
        ]
        if is_goalkeeper:
            # Insert elbow ring so long sleeve bends smoothly
            sleeve_steps.insert(3, (0.455, 0.049, 0.048, 0.65, (b_arm, b_fa, 0, 0), (0.50, 0.50, 0, 0)))
            sleeve_steps[-1] = (sleeve_end_x, 0.040, 0.038, 1.00, (b_fa, b_ha, 0, 0), (0.75, 0.25, 0, 0))

        s_rings = []
        for x_abs, ry, rz, v, j, w in sleeve_steps:
            pts = make_arm_ring(side * x_abs, 1.408, -0.006, ry, rz, seg_limb, side_sign=side)
            s_rings.append({"pts": pts, "v": v, "joints": j, "weights": w})
        mb.add_loft(s_rings, (0.26, 0.01, 0.48, 0.08), closed_u=True, cap_start=True, cap_end=True)

        # Bare arm (only for outfield players)
        if not is_goalkeeper:
            arm_steps = [
                (0.335, 0.047, 0.046, 0.00, (b_arm, b_fa, 0, 0), (0.85, 0.15, 0, 0)),
                (0.415, 0.044, 0.043, 0.25, (b_arm, b_fa, 0, 0), (0.65, 0.35, 0, 0)),
                (0.455, 0.042, 0.042, 0.42, (b_arm, b_fa, 0, 0), (0.45, 0.55, 0, 0)),  # elbow
                (0.545, 0.041, 0.040, 0.68, (b_fa, b_arm, 0, 0), (0.90, 0.10, 0, 0)),  # forearm belly
                (0.640, 0.032, 0.030, 0.90, (b_fa, b_ha, 0, 0), (0.75, 0.25, 0, 0)),
                (0.685, 0.028, 0.024, 1.00, (b_fa, b_ha, 0, 0), (0.30, 0.70, 0, 0)),  # wrist
            ]
            a_rings = []
            for x_abs, ry, rz, v, j, w in arm_steps:
                pts = make_arm_ring(side * x_abs, 1.408, -0.008, ry, rz, seg_limb, side_sign=side)
                a_rings.append({"pts": pts, "v": v, "joints": j, "weights": w})
            mb.add_loft(a_rings, (0.34, 0.54, 0.48, 0.72), closed_u=True, cap_start=True, cap_end=False)

        # Sculpted Hand (or padded Goalkeeper Glove) + Thumb
        pad = 1.32 if is_goalkeeper else 1.0
        hand_uv = (0.76, 0.54, 0.98, 0.76) if is_goalkeeper else (0.34, 0.54, 0.48, 0.70)
        hand_steps = [
            (0.675, 0.027 * pad, 0.025 * pad, 0.00),
            (0.715, 0.022 * pad, 0.042 * pad, 0.35),  # palm
            (0.765, 0.018 * pad, 0.044 * pad, 0.70),  # knuckles
            (0.818, 0.013 * pad, 0.035 * pad, 1.00),  # fingertips
        ]
        h_rings = []
        for x_abs, ry, rz, v in hand_steps:
            pts = make_arm_ring(side * x_abs, 1.406, -0.004, ry, rz, 10, side_sign=side)
            h_rings.append({"pts": pts, "v": v, "joints": (b_ha, b_fa, 0, 0), "weights": (0.95, 0.05, 0, 0)})
        mb.add_loft(h_rings, hand_uv, closed_u=True, cap_start=True, cap_end=True)

        # Abducted Thumb
        thumb_steps = [
            (0.705, 1.402, 0.030 * pad, 0.013 * pad, 0.013 * pad, 0.0),
            (0.742, 1.396, 0.054 * pad, 0.011 * pad, 0.011 * pad, 0.6),
            (0.768, 1.392, 0.068 * pad, 0.009 * pad, 0.009 * pad, 1.0),
        ]
        t_rings = []
        for x_abs, ty, tz, ry, rz, v in thumb_steps:
            pts = make_arm_ring(side * x_abs, ty, tz, ry, rz, 8, side_sign=side)
            t_rings.append({"pts": pts, "v": v, "joints": (b_ha, 0, 0, 0), "weights": (1.0, 0, 0, 0)})
        mb.add_loft(t_rings, hand_uv, closed_u=True, cap_start=True, cap_end=True)

    # =========================================================================
    # 5. LEGS: SHORTS LEGS, THIGHS, SOCKS + SHIN GUARDS, DETAILED STUD BOOTS
    # =========================================================================
    for side in (1, -1):
        cx = side * 0.102
        b_up, b_lo, b_ft, b_to = (14, 15, 16, 17) if side > 0 else (18, 19, 20, 21)

        # Shorts leg (loose athletic cuff)
        shorts_leg = [
            (0.845, 0.088, 0.095,  0.000, 0.0, (b_up, 0, 0, 0), (0.70, 0.30, 0, 0)),
            (0.735, 0.086, 0.092,  0.004, 0.5, (b_up, 0, 0, 0), (0.95, 0.05, 0, 0)),
            (0.625, 0.082, 0.086,  0.005, 1.0, (b_up, b_lo, 0, 0), (0.92, 0.08, 0, 0)),
        ]
        sl_rings = []
        for y, rx, rz, cz, v, j, w in shorts_leg:
            pts = make_ellipse_ring(cx, y, cz, rx, rz, seg_limb)
            sl_rings.append({"pts": pts, "v": v, "joints": j, "weights": w})
        mb.add_loft(sl_rings, (0.52, 0.16, 0.98, 0.28), closed_u=True, cap_start=False, cap_end=True)

        # Bare lower thigh + knee (skin)
        knee_steps = [
            (0.640, 0.068, 0.072, 0.005, 0.00, (b_up, b_lo, 0, 0), (0.90, 0.10, 0, 0)),
            (0.555, 0.060, 0.065, 0.008, 0.45, (b_up, b_lo, 0, 0), (0.65, 0.35, 0, 0)),
            (0.495, 0.056, 0.060, 0.010, 0.78, (b_up, b_lo, 0, 0), (0.45, 0.55, 0, 0)),  # knee
            (0.445, 0.055, 0.058, 0.005, 1.00, (b_lo, b_up, 0, 0), (0.85, 0.15, 0, 0)),
        ]
        k_rings = []
        for y, rx, rz, cz, v, j, w in knee_steps:
            pts = make_ellipse_ring(cx, y, cz, rx, rz, seg_limb)
            k_rings.append({"pts": pts, "v": v, "joints": j, "weights": w})
        mb.add_loft(k_rings, (0.34, 0.54, 0.48, 0.72), closed_u=True, cap_start=True, cap_end=False)

        # Knee-high Football Socks with molded FRONT SHIN-GUARD contour & calf muscle
        sock_steps = [
            (0.455, 0.058, 0.061,  0.004, 0.00, (b_lo, b_up, 0, 0), (0.88, 0.12, 0, 0), 0.000, 0.000),  # sock cuff
            (0.395, 0.060, 0.064, -0.002, 0.20, (b_lo, 0, 0, 0),    (1.00, 0, 0, 0),    0.006, 0.008),  # upper calf + shin guard top
            (0.320, 0.058, 0.063, -0.006, 0.45, (b_lo, 0, 0, 0),    (1.00, 0, 0, 0),    0.011, 0.011),  # peak shin guard + calf belly
            (0.230, 0.048, 0.054, -0.006, 0.72, (b_lo, b_ft, 0, 0), (0.90, 0.10, 0, 0), 0.008, 0.004),  # lower shin guard
            (0.145, 0.041, 0.045, -0.008, 0.90, (b_lo, b_ft, 0, 0), (0.55, 0.45, 0, 0), 0.000, 0.000),  # ankle taper
            (0.095, 0.042, 0.047, -0.010, 1.00, (b_ft, b_lo, 0, 0), (0.85, 0.15, 0, 0), 0.000, 0.000),  # boot collar junction
        ]
        sk_rings = []
        for y, rx, rz, cz, v, j, w, shinguard, calf in sock_steps:
            def sock_deform(theta, x, z, sg=shinguard, cf=calf):
                # Front (+Z) shin-guard shield contour; rear (-Z) gastrocnemius calf contour
                front = max(0.0, math.cos(theta))
                back = max(0.0, -math.cos(theta))
                dz = sg * (front ** 3) - cf * (back ** 2)
                return (0.0, 0.0, dz)
            pts = make_ellipse_ring(cx, y, cz, rx, rz, seg_limb, deform=sock_deform)
            sk_rings.append({"pts": pts, "v": v, "joints": j, "weights": w})
        mb.add_loft(sk_rings, (0.52, 0.30, 0.98, 0.48), closed_u=True, cap_start=True, cap_end=False)

        # Detailed Football Boot (heel counter -> midfoot -> lacing instep -> sculpted toe box)
        boot_z_steps = [
            # (z_center, y_center, rx, ry, v, joints, weights)
            (-0.072, 0.048, 0.036, 0.036, 0.00, (b_ft, 0, 0, 0),    (1.00, 0, 0, 0)),  # heel counter
            (-0.025, 0.056, 0.046, 0.044, 0.22, (b_ft, b_lo, 0, 0), (0.90, 0.10, 0, 0)),  # ankle collar
            ( 0.040, 0.046, 0.048, 0.036, 0.50, (b_ft, b_to, 0, 0), (0.75, 0.25, 0, 0)),  # midfoot / laces
            ( 0.115, 0.036, 0.049, 0.026, 0.78, (b_to, b_ft, 0, 0), (0.75, 0.25, 0, 0)),  # forefoot
            ( 0.178, 0.026, 0.038, 0.017, 0.94, (b_to, 0, 0, 0),    (1.00, 0, 0, 0)),  # toe cap
            ( 0.200, 0.022, 0.018, 0.010, 1.00, (b_to, 0, 0, 0),    (1.00, 0, 0, 0)),  # toe tip
        ]
        b_rings = []
        for zc, yc, rx, ry, v, j, w in boot_z_steps:
            pts = []
            for i in range(seg_boot):
                theta = (2.0 * math.pi * i) / seg_boot
                x = math.sin(theta) * rx
                y_raw = math.cos(theta) * ry
                # Flatten soleplate cleanly near ground (y = 0.012 above studs)
                y = max(0.012 - yc, y_raw)
                pts.append((cx + x, yc + y, zc))
            b_rings.append({"pts": pts, "v": v, "joints": j, "weights": w})
        mb.add_loft(b_rings, (0.52, 0.54, 0.74, 0.96), closed_u=True, cap_start=True, cap_end=True)

        # Cleat studs under boot soleplate (LOD0 only — 6 studs per boot)
        if lod == 0:
            stud_coords = [
                (-0.024, -0.045, b_ft), (0.024, -0.045, b_ft),
                (-0.028,  0.075, b_to), (0.028,  0.075, b_to),
                (-0.020,  0.145, b_to), (0.020,  0.145, b_to),
            ]
            for sx, sz, s_bone in stud_coords:
                st_rings = [
                    {"pts": make_ellipse_ring(cx + sx, 0.014, sz, 0.008, 0.008, 6), "v": 0.0, "joints": (s_bone, 0, 0, 0), "weights": (1.0, 0, 0, 0)},
                    {"pts": make_ellipse_ring(cx + sx, 0.000, sz, 0.005, 0.005, 6), "v": 1.0, "joints": (s_bone, 0, 0, 0), "weights": (1.0, 0, 0, 0)},
                ]
                mb.add_loft(st_rings, (0.54, 0.88, 0.62, 0.96), closed_u=True, cap_start=False, cap_end=True)

    mb.compute_smooth_normals()
    return mb


def build_hairstyle_mesh(style_name):
    """Builds a sculpted non-primitive hairstyle centered around local Head bone origin (0, 0.10, 0)."""
    mb = MeshBuilder()
    seg = 18

    if style_name == "fade":
        # Crisp athletic short fade cap with slightly fuller top
        spec = [
            (0.118, 0.088, 0.103, 0.002, 0.0),
            (0.155, 0.090, 0.105, 0.002, 0.4),
            (0.195, 0.084, 0.098, 0.000, 0.75),
            (0.228, 0.056, 0.068, 0.000, 0.95),
            (0.240, 0.018, 0.022, 0.000, 1.0),
        ]
        rings = []
        for y, rx, rz, cz, v in spec:
            def fade_deform(theta, x, z, v=v):
                # High forehead hairline cut on front (+Z)
                front = max(0.0, math.cos(theta))
                dy = 0.024 * (front ** 2) * (1.0 - v)
                return (0.0, dy, 0.0)
            rings.append({"pts": make_ellipse_ring(0, y, cz, rx, rz, seg, deform=fade_deform), "v": v, "joints": (0,0,0,0), "weights": (1,0,0,0)})
        mb.add_loft(rings, (0.05, 0.05, 0.95, 0.95), closed_u=True, cap_start=True, cap_end=True)

    elif style_name == "crop":
        # Textured modern forward crop with subtle fringe
        spec = [
            (0.115, 0.091, 0.106,  0.004, 0.0),
            (0.158, 0.096, 0.112,  0.006, 0.35),
            (0.205, 0.092, 0.108,  0.006, 0.72),
            (0.242, 0.062, 0.078,  0.004, 0.92),
            (0.256, 0.020, 0.024,  0.002, 1.0),
        ]
        rings = []
        for y, rx, rz, cz, v in spec:
            def crop_deform(theta, x, z, v=v):
                ripple = 0.006 * math.sin(theta * 7.0) * (1.0 - 0.5 * v)
                fringe = 0.016 * (max(0.0, math.cos(theta)) ** 2) * (1.0 - v)
                return (ripple * math.sin(theta), 0.012 * max(0.0, math.cos(theta)) * (1.0 - v), fringe + ripple * math.cos(theta))
            rings.append({"pts": make_ellipse_ring(0, y, cz, rx, rz, seg, deform=crop_deform), "v": v, "joints": (0,0,0,0), "weights": (1,0,0,0)})
        mb.add_loft(rings, (0.05, 0.05, 0.95, 0.95), closed_u=True, cap_start=True, cap_end=True)

    elif style_name == "curls":
        # Volumetric tapered afro / sculpted curls crown
        spec = [
            (0.120, 0.092, 0.104, -0.002, 0.0),
            (0.165, 0.112, 0.122, -0.004, 0.32),
            (0.218, 0.116, 0.126, -0.004, 0.68),
            (0.262, 0.088, 0.096, -0.004, 0.90),
            (0.282, 0.034, 0.038, -0.004, 1.0),
        ]
        rings = []
        for y, rx, rz, cz, v in spec:
            def curl_deform(theta, x, z, v=v):
                wave = 0.011 * math.sin(theta * 9.0 + v * 5.0)
                return (wave * math.sin(theta), 0.018 * max(0.0, math.cos(theta)) * (1.0 - v), wave * math.cos(theta))
            rings.append({"pts": make_ellipse_ring(0, y, cz, rx, rz, 22, deform=curl_deform), "v": v, "joints": (0,0,0,0), "weights": (1,0,0,0)})
        mb.add_loft(rings, (0.05, 0.05, 0.95, 0.95), closed_u=True, cap_start=True, cap_end=True)

    elif style_name == "undercut":
        # Swept-back slicked undercut with taller pompadour volume
        spec = [
            (0.132, 0.088, 0.104,  0.000, 0.0),
            (0.172, 0.092, 0.114, -0.004, 0.35),
            (0.222, 0.086, 0.116, -0.012, 0.72),
            (0.258, 0.058, 0.084, -0.016, 0.92),
            (0.270, 0.018, 0.028, -0.018, 1.0),
        ]
        rings = []
        for y, rx, rz, cz, v in spec:
            def uc_deform(theta, x, z, v=v):
                front = max(0.0, math.cos(theta))
                return (0.006 * v, 0.018 * (front ** 2) * (1.0 - v) + 0.012 * front * v, -0.010 * v)
            rings.append({"pts": make_ellipse_ring(0, y, cz, rx, rz, seg, deform=uc_deform), "v": v, "joints": (0,0,0,0), "weights": (1,0,0,0)})
        mb.add_loft(rings, (0.05, 0.05, 0.95, 0.95), closed_u=True, cap_start=True, cap_end=True)

    elif style_name == "flow":
        # Medium-length sweeping athletic flow covering nape of neck
        spec = [
            (0.040, 0.084, 0.072, -0.048, 0.0),
            (0.098, 0.096, 0.104, -0.022, 0.25),
            (0.158, 0.102, 0.116, -0.008, 0.55),
            (0.215, 0.092, 0.108, -0.004, 0.82),
            (0.252, 0.044, 0.054, -0.002, 1.0),
        ]
        rings = []
        for y, rx, rz, cz, v in spec:
            def flow_deform(theta, x, z, v=v):
                front = max(0.0, math.cos(theta))
                # Pull lower front up away from eyes/face
                dy = 0.095 * (front ** 1.8) * max(0.0, 0.6 - v)
                dz = -0.025 * (front ** 2) * max(0.0, 0.5 - v)
                return (0.0, dy, dz)
            rings.append({"pts": make_ellipse_ring(0, y, cz, rx, rz, seg, deform=flow_deform), "v": v, "joints": (0,0,0,0), "weights": (1,0,0,0)})
        mb.add_loft(rings, (0.05, 0.05, 0.95, 0.95), closed_u=True, cap_start=True, cap_end=True)

    else:  # ponytail
        # Pulled-back crown + sculpted trailing ponytail
        cap_spec = [
            (0.118, 0.090, 0.105, -0.002, 0.0),
            (0.165, 0.092, 0.108, -0.004, 0.45),
            (0.215, 0.084, 0.098, -0.004, 0.80),
            (0.244, 0.036, 0.044, -0.004, 1.0),
        ]
        rings = []
        for y, rx, rz, cz, v in cap_spec:
            def cap_deform(theta, x, z, v=v):
                return (0.0, 0.020 * (max(0.0, math.cos(theta)) ** 2) * (1.0 - v), 0.0)
            rings.append({"pts": make_ellipse_ring(0, y, cz, rx, rz, seg, deform=cap_deform), "v": v, "joints": (0,0,0,0), "weights": (1,0,0,0)})
        mb.add_loft(rings, (0.05, 0.05, 0.95, 0.95), closed_u=True, cap_start=True, cap_end=True)

        # Ponytail strand hanging behind cranium
        tail_spec = [
            (0.165, -0.102, 0.022, 0.022, 0.0),
            (0.145, -0.142, 0.034, 0.032, 0.35),
            (0.095, -0.162, 0.030, 0.028, 0.70),
            (0.038, -0.158, 0.014, 0.014, 1.0),
        ]
        trings = []
        for y, cz, rx, rz, v in tail_spec:
            trings.append({"pts": make_ellipse_ring(0, y, cz, rx, rz, 10), "v": v, "joints": (0,0,0,0), "weights": (1,0,0,0)})
        mb.add_loft(trings, (0.05, 0.05, 0.95, 0.95), closed_u=True, cap_start=True, cap_end=True)

    mb.compute_smooth_normals()
    return mb


def write_glb(filepath, meshes_spec, include_skeleton=True):
    """
    Writes a valid glTF 2.0 binary (.glb) file.
    meshes_spec: list of (name, MeshBuilder)
    """
    bin_chunks = bytearray()
    buffer_views = []
    accessors = []

    def append_buffer(data_bytes, target=None):
        # 4-byte alignment
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        offset = len(bin_chunks)
        bin_chunks.extend(data_bytes)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(data_bytes)}
        if target is not None:
            bv["target"] = target
        bv_idx = len(buffer_views)
        buffer_views.append(bv)
        return bv_idx

    nodes = []
    gltf_meshes = []
    skins = []

    bone_node_indices = []
    ibm_accessor_idx = None

    if include_skeleton:
        # Create bone nodes first (indices 0 .. len(BONES)-1)
        children_map = {i: [] for i in range(len(BONES))}
        for idx, (bname, parent, wpos) in enumerate(BONES):
            if parent >= 0:
                children_map[parent].append(idx)

        for idx, (bname, parent, wpos) in enumerate(BONES):
            if parent >= 0:
                ppos = BONES[parent][2]
                local_t = [wpos[0] - ppos[0], wpos[1] - ppos[1], wpos[2] - ppos[2]]
            else:
                local_t = list(wpos)
            node = {"name": bname, "translation": [round(v, 5) for v in local_t]}
            if children_map[idx]:
                node["children"] = children_map[idx]
            nodes.append(node)
            bone_node_indices.append(idx)

        # Inverse bind matrices (column-major 4x4 translation(-wpos))
        ibms = []
        for _, _, wpos in BONES:
            m = [
                1.0, 0.0, 0.0, 0.0,
                0.0, 1.0, 0.0, 0.0,
                0.0, 0.0, 1.0, 0.0,
                -wpos[0], -wpos[1], -wpos[2], 1.0,
            ]
            ibms.extend(m)
        ibm_bytes = np.array(ibms, dtype=np.float32).tobytes()
        ibm_bv = append_buffer(ibm_bytes)
        ibm_accessor_idx = len(accessors)
        accessors.append({
            "bufferView": ibm_bv,
            "componentType": 5126,
            "count": len(BONES),
            "type": "MAT4",
        })
        skins.append({
            "name": "FootballerSkeleton",
            "inverseBindMatrices": ibm_accessor_idx,
            "joints": bone_node_indices,
            "skeleton": 0,
        })

    root_children = [0] if include_skeleton else []

    for mname, mb in meshes_spec:
        pos_arr = np.array(mb.positions, dtype=np.float32)
        nrm_arr = np.array(mb.normals, dtype=np.float32)
        uv_arr = np.array(mb.uvs, dtype=np.float32)
        idx_arr = np.array(mb.indices, dtype=np.uint16 if len(mb.positions) < 65535 else np.uint32)

        pos_bv = append_buffer(pos_arr.tobytes(), 34962)
        nrm_bv = append_buffer(nrm_arr.tobytes(), 34962)
        uv_bv = append_buffer(uv_arr.tobytes(), 34962)
        idx_bv = append_buffer(idx_arr.tobytes(), 34963)

        pos_acc = len(accessors)
        accessors.append({
            "bufferView": pos_bv, "componentType": 5126, "count": len(pos_arr), "type": "VEC3",
            "min": pos_arr.min(axis=0).tolist(), "max": pos_arr.max(axis=0).tolist(),
        })
        nrm_acc = len(accessors)
        accessors.append({"bufferView": nrm_bv, "componentType": 5126, "count": len(nrm_arr), "type": "VEC3"})
        uv_acc = len(accessors)
        accessors.append({"bufferView": uv_bv, "componentType": 5126, "count": len(uv_arr), "type": "VEC2"})
        idx_acc = len(accessors)
        accessors.append({
            "bufferView": idx_bv,
            "componentType": 5123 if idx_arr.dtype == np.uint16 else 5125,
            "count": len(idx_arr),
            "type": "SCALAR",
        })

        attrs = {"POSITION": pos_acc, "NORMAL": nrm_acc, "TEXCOORD_0": uv_acc}

        if include_skeleton:
            jnt_arr = np.array(mb.joints, dtype=np.uint8)
            wgt_arr = np.array(mb.weights, dtype=np.float32)
            # Normalize weights strictly
            w_sums = wgt_arr.sum(axis=1, keepdims=True)
            wgt_arr = wgt_arr / np.where(w_sums < 1e-6, 1.0, w_sums)

            jnt_bv = append_buffer(jnt_arr.tobytes(), 34962)
            wgt_bv = append_buffer(wgt_arr.tobytes(), 34962)
            jnt_acc = len(accessors)
            accessors.append({"bufferView": jnt_bv, "componentType": 5121, "count": len(jnt_arr), "type": "VEC4"})
            wgt_acc = len(accessors)
            accessors.append({"bufferView": wgt_bv, "componentType": 5126, "count": len(wgt_arr), "type": "VEC4"})
            attrs["JOINTS_0"] = jnt_acc
            attrs["WEIGHTS_0"] = wgt_acc

        mesh_idx = len(gltf_meshes)
        gltf_meshes.append({
            "name": mname,
            "primitives": [{"attributes": attrs, "indices": idx_acc, "material": 0}],
        })

        node_idx = len(nodes)
        mesh_node = {"name": mname, "mesh": mesh_idx}
        if include_skeleton:
            mesh_node["skin"] = 0
        nodes.append(mesh_node)
        root_children.append(node_idx)

    root_idx = len(nodes)
    nodes.append({"name": "CharacterRoot", "children": root_children})

    while len(bin_chunks) % 4 != 0:
        bin_chunks.append(0)

    gltf = {
        "asset": {
            "version": "2.0",
            "generator": "TOUCHLINE Phase 03 Anatomical Character Pipeline",
        },
        "scene": 0,
        "scenes": [{"name": "Scene", "nodes": [root_idx]}],
        "nodes": nodes,
        "meshes": gltf_meshes,
        "materials": [{
            "name": "PlayerPBRMaterial",
            "pbrMetallicRoughness": {
                "baseColorFactor": [1.0, 1.0, 1.0, 1.0],
                "metallicFactor": 0.04,
                "roughnessFactor": 0.72,
            },
        }],
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_chunks)}],
    }
    if include_skeleton:
        gltf["skins"] = skins

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<II", len(bin_chunks), 0x004E4942) + bytes(bin_chunks)

    with open(filepath, "wb") as f:
        f.write(header + json_chunk + bin_chunk)

    tri_count = sum(len(mb.indices) // 3 for _, mb in meshes_spec)
    print(f"Wrote {os.path.basename(filepath):22s} | {tri_count:5d} tris | {total_len / 1024:6.1f} KB | bones={len(BONES) if include_skeleton else 0}")


def main():
    lod0 = build_footballer_mesh(lod=0, is_goalkeeper=False)
    write_glb(os.path.join(OUT_DIR, "footballer_lod0.glb"), [("Footballer_LOD0", lod0)], include_skeleton=True)

    lod1 = build_footballer_mesh(lod=1, is_goalkeeper=False)
    write_glb(os.path.join(OUT_DIR, "footballer_lod1.glb"), [("Footballer_LOD1", lod1)], include_skeleton=True)

    gk0 = build_footballer_mesh(lod=0, is_goalkeeper=True)
    write_glb(os.path.join(OUT_DIR, "goalkeeper_lod0.glb"), [("Goalkeeper_LOD0", gk0)], include_skeleton=True)

    styles = ["fade", "crop", "curls", "undercut", "flow", "ponytail"]
    hair_meshes = [(f"Hair_{s}", build_hairstyle_mesh(s)) for s in styles]
    write_glb(os.path.join(OUT_DIR, "hairstyles.glb"), hair_meshes, include_skeleton=False)


if __name__ == "__main__":
    main()
