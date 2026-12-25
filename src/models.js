// The seven exhibits are built from geometry, with separate parts for each physical motion.
// Dimensions are illustrative. Open distances exaggerate the otherwise invisible structures.
import * as T from 'three';
import { makeInstrument } from './instrument.js';
import {
  PI,
  tau,
  flat,
  navy,
  gold,
  ice,
  cyan,
  alloy,
  metal,
  glass,
  chip,
  aluminum,
  contacts,
  edge,
  ceramic,
  Layer,
} from './parts.js';

const copper = alloy(0xe96c21, 0.3),
  rubber = alloy(0x172338, 0.08),
  silver = alloy(0xb3c9d9, 0.63),
  black = flat(0x020817),
  pcb = alloy(0x093963, 0.12),
  trace = flat(0x4c87b1),
  blue = flat(0x307de3);
const vec = (x, y, z) => new T.Vector3(x, y, z);
const repeat = (n, draw) => {
  for (let j = 0; j < n; j++) draw((tau * j) / n, j);
};
const light = (color, opacity) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: T.NormalBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
function lathe(layer, profile, mat, x = 0, y = 0, z = 0, start = 0, arc = tau) {
  layer.part(
    new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      Math.max(5, Math.ceil((96 * arc) / tau)),
      start,
      arc,
    ),
    mat,
    x,
    y,
    z,
  );
}
function casing(layer, r, h, y, mat, x = 0, z = 0, b = 0.028) {
  b = Math.min(b, h * 0.45);
  const end = y + h / 2,
    bottom = y - h / 2;
  lathe(
    layer,
    [
      [0, bottom],
      [r - b, bottom],
      [r - 0.22 * b, bottom + 0.23 * b],
      [r, bottom + b],
      [r, end - b],
      [r - 0.22 * b, end - 0.23 * b],
      [r - b, end],
      [0, end],
    ],
    mat,
    x,
    0,
    z,
  );
}
function radial(layer, angle, r, y, w, h, d, mat) {
  layer.part(
    new T.BoxGeometry(w, h, d).rotateY(angle),
    mat,
    Math.sin(angle) * r,
    y,
    Math.cos(angle) * r,
  );
}
function bolt(layer, x, y, z, r = 0.057) {
  layer.disc(r * 1.3, 0.012, black, y, x, z);
  layer.disc(r, 0.019, silver, y + 0.006, x, z);
  layer.part(new T.CylinderGeometry(0.52 * r, 0.52 * r, 0.003, 6), chip, x, y + 0.017, z);
}
function route(layer, points, mat = trace, w = 0.015, y = 0.01) {
  for (let j = 1; j < points.length; j++) {
    const [x, z] = points[j - 1],
      [u, v] = points[j];
    layer.part(
      new T.BoxGeometry(w, 0.006, Math.hypot(u - x, v - z) + w * 0.4).rotateY(
        Math.atan2(u - x, v - z),
      ),
      mat,
      (x + u) * 0.5,
      y,
      (z + v) * 0.5,
    );
  }
}
function ic(layer, x, y, z, w, d, pins = 6) {
  layer.box(w + 0.04, 0.019, d + 0.04, navy, x, y, z);
  layer.box(w, 0.082, d, chip, x, y + 0.044, z);
  layer.disc(0.024, 0.002, aluminum, y + 0.086, x - w * 0.34, z - d * 0.31);
  for (let j = 0; j < pins; j++)
    for (const sign of [-1, 1]) {
      const t = (j - (pins - 1) / 2) / pins;
      layer.box((w / pins) * 0.48, 0.036, 0.068, contacts, x + t * w, y + 0.02, z + (sign * d) / 2);
      layer.box(0.068, 0.036, (d / pins) * 0.48, contacts, x + (sign * w) / 2, y + 0.02, z + t * d);
    }
}
function assemble(parts, yaw, tilt, height, width, update, lean = 0) {
  const root = new T.Group();
  for (const part of parts) root.add(part.finish());
  function pose(t, y, p, open) {
    root.rotation.set(p, y, lean, 'ZXY');
    root.position.y = 0.04 * Math.sin(t * 0.9);
    update(t, open);
  }
  return { root, pose, yaw, tilt, height, width };
}

function acoustic() {
  const baffle = new Layer(),
    cone = new Layer(),
    motor = new Layer(),
    board = new Layer();
  // Machined, vented basket and mounting flange.
  const flange = [
    [1.36, -0.13],
    [1.69, -0.13],
    [1.745, -0.08],
    [1.745, 0.012],
    [1.705, 0.05],
    [1.38, 0.05],
    [1.36, -0.13],
  ];
  lathe(baffle, flange, metal);
  baffle.ring(1.713, 0.016, silver, 0.043);
  baffle.ring(1.746, 0.012, edge, -0.042);
  baffle.ring(1.73, 0.013, gold, -0.096);
  baffle.ring(1.534, 0.018, navy, 0.055);
  repeat(8, (a) => {
    bolt(baffle, 1.614 * Math.sin(a), 0.055, 1.614 * Math.cos(a), 0.06);
    lathe(
      baffle,
      [
        [0.72, -0.66],
        [0.86, -0.66],
        [1.59, -0.12],
        [1.38, -0.12],
        [0.72, -0.66],
      ],
      aluminum,
      0,
      0,
      0,
      a - 0.107,
      0.214,
    );
  });
  // Rubber surround, pressed cone with concentric ribs and a convex dust cap.
  baffle.ring(1.367, 0.14, rubber, 0.055);
  baffle.ring(1.5, 0.018, glass, 0.095);
  baffle.ring(1.244, 0.018, chip, 0.112);
  casing(cone, 1.265, 0.07, -0.212, chip);
  lathe(
    cone,
    [
      [1.315, 0.061],
      [1.23, 0.111],
      [1.15, 0.089],
      [0.93, -0.004],
      [0.6, -0.105],
      [0.2, -0.186],
      [0, -0.19],
    ],
    alloy(0x142b4d, 0.34),
  );
  for (let j = 0; j < 7; j++)
    cone.ring(0.72 + j * 0.057, 0.009, j % 2 ? rubber : ceramic, -0.072 + j * 0.019);
  cone.ring(0.57, 0.026, black, -0.072);
  cone.ring(0.54, 0.011, gold, -0.054);
  lathe(
    cone,
    [
      [0.537, -0.08],
      [0.513, -0.018],
      [0.42, 0.079],
      [0.26, 0.146],
      [0.117, 0.175],
      [0, 0.18],
    ],
    glass,
  );
  // Copper conductor and permanent magnet.
  casing(cone, 0.56, 0.295, -0.362, chip);
  for (let j = 0; j < 8; j++) cone.ring(0.55, 0.019, copper, -0.236 - j * 0.037);
  casing(motor, 0.82, 0.072, -0.02, aluminum);
  casing(motor, 0.91, 0.19, -0.159, rubber);
  casing(motor, 0.854, 0.076, -0.278, metal);
  motor.ring(0.867, 0.014, ice, -0.257);
  motor.ring(0.91, 0.012, metal, -0.165);
  repeat(5, (_, j) => motor.ring(0.34 + j * 0.086, 0.03, copper, 0.024));
  // The lower board has eight top-port MEMS microphones, exposed pads and traces.
  casing(board, 1.58, 0.106, -0.052, pcb);
  board.ring(1.58, 0.012, cyan, -0.046);
  board.ring(1.516, 0.008, contacts, 0.004);
  board.ring(1.037, 0.009, trace, 0.005);
  board.ring(0.88, 0.017, metal, 0.004);
  ic(board, 0, 0.007, 0, 0.75, 0.75, 9);
  repeat(8, (a, j) => {
    const x = 1.24 * Math.sin(a),
      z = 1.24 * Math.cos(a);
    radial(board, a, 1.24, 0.015, 0.36, 0.022, 0.38, navy);
    radial(board, a, 1.24, 0.044, 0.314, 0.031, 0.33, contacts);
    radial(board, a, 1.24, 0.098, 0.29, 0.092, 0.307, silver);
    board.ring(0.066, 0.012, metal, 0.146, x, z);
    board.disc(0.051, 0.012, black, 0.148, x, z);
    radial(board, a, 0.779, 0.008, 0.016, 0.009, 0.614, trace);
    radial(board, a + 0.067, 0.78, 0.008, 0.012, 0.01, 0.611, contacts);
    radial(board, a + 0.199, 1.31, 0.035, 0.048, 0.049, 0.092, j % 2 ? gold : ice);
    radial(board, a + 0.39, 0.976, 0.029, 0.136, 0.05, 0.084, chip);
    bolt(board, 1.353 * Math.sin(a + 0.39), 0.004, 1.353 * Math.cos(a + 0.39), 0.048);
  });
  repeat(80, (a, j) =>
    radial(board, a, 1.476, 0.009, 0.014, 0.006, j % 5 ? 0.033 : 0.079, j % 5 ? aluminum : gold),
  );
  const waves = Array.from({ length: 4 }, () => {
    const wave = new T.Mesh(
      new T.TorusGeometry(1, 0.006, 5, 112).rotateX(-PI / 2),
      light(0x1580b2, 0.65),
    );
    baffle.add(wave);
    return wave;
  });
  return assemble(
    [baffle, cone, motor, board],
    -0.5,
    0.748,
    5.016,
    4.66,
    (t, k) => {
      const top = 0.54 + 0.78 * k + 0.025 * k * Math.cos(t * 1.53);
      baffle.position.y = top;
      cone.position.y = top + 0.021 * Math.sin(t * 8.6);
      motor.position.y = top - 0.67 - 0.4 * k;
      board.position.y = -0.61 - 0.89 * k;
      waves.forEach((w, j) => {
        const phase = (t * 0.52 + j / 4) % 1;
        w.scale.setScalar(0.3 + phase * 1.304);
        w.position.y = 0.174 + phase * 0.262;
        w.material.opacity = 0.86 * Math.sin(phase * PI);
      });
    },
    -0.235,
  );
}

// An interference coating gives the convex lens a blue-violet grazing reflection.
// The same five assemblies appear in the close-up and on the robot's turret.
// +Z is the optical axis. Separate apertures share a rotating bearing.
function optical() {
  const lid = new Layer(),
    rotor = new Layer(),
    motor = new Layer(),
    board = new Layer(),
    mount = new Layer();
  const pearl = alloy(0xeaf1f8, 0.19),
    sapphire = alloy(0x05386f, 0.46);
  casing(lid, 1.411, 0.177, 0, pearl);
  lid.disc(1.412, 0.077, metal, -0.097);
  lid.ring(1.411, 0.021, ice, -0.074);
  lid.disc(1.17, 0.053, navy, 0.101);
  lid.ring(1.104, 0.012, contacts, 0.131);
  lid.ring(0.77, 0.022, ice, 0.129);
  repeat(48, (a, j) =>
    radial(
      lid,
      a,
      0.939,
      0.134,
      0.028,
      0.014,
      j % 6 === 0 ? 0.175 : 0.082,
      j % 6 === 0 ? gold : edge,
    ),
  );
  for (let j = -3; j <= 3; j++)
    lid.box(
      0.134 + 0.371 * Math.sin(j * 0.495 + 1.417) ** 2,
      0.017,
      0.047,
      pearl,
      0,
      0.139,
      j * 0.109,
    );

  casing(rotor, 1.216, 0.651, 0, glass);
  rotor.disc(1.281, 0.069, metal, 0.326);
  rotor.disc(1.243, 0.036, metal, -0.322);
  rotor.ring(1.217, 0.012, silver, 0.292);
  rotor.ring(1.218, 0.011, blue, -0.288);
  rotor.disc(1.061, 0.018, ceramic, 0.361);
  rotor.ring(0.994, 0.011, contacts, 0.372);
  rotor.disc(0.409, 0.031, rubber, 0.378);
  rotor.disc(0.243, 0.054, aluminum, 0.399);
  repeat(72, (a, j) =>
    radial(rotor, a, 0.869, 0.375, 0.013, 0.009, j % 6 === 0 ? 0.152 : 0.077, contacts),
  );
  repeat(4, (a) => bolt(rotor, 0.551 * Math.sin(a + 0.4), 0.379, 0.551 * Math.cos(a + 0.4), 0.046));
  repeat(42, (a, j) => {
    if (j > 3 && j < 39) radial(rotor, a, 1.215, 0, 0.037, 0.416, 0.01, metal);
  });
  for (const sign of [-1, 1]) {
    const angle = sign * 0.271;
    const put = (g, z, m) =>
      rotor.part(g.rotateY(angle), m, z * Math.sin(angle), 0, z * Math.cos(angle));
    for (const [d, r, h, m] of [
      [1.184, 0.311, 0.11, aluminum],
      [1.259, 0.279, 0.084, navy],
      [1.314, 0.231, 0.048, sapphire],
      [1.349, 0.164, 0.034, glass],
    ]) {
      put(new T.CylinderGeometry(r, r, h, 52).rotateX(PI / 2), d, m);
    }
    put(new T.TorusGeometry(0.205, 0.012, 8, 64), 1.342, sign < 0 ? gold : ice);
    put(new T.SphereGeometry(0.147, 32, 16).scale(1, 1, 0.28), 1.372, sign < 0 ? gold : sapphire);
    put(
      new T.SphereGeometry(0.087, 24, 12).scale(1, 1, 0.33),
      1.386,
      sign < 0 ? flat(0xfff2ac) : glass,
    );
    put(new T.SphereGeometry(0.026, 12, 8).translate(-0.061, 0.083, 0), 1.412, ice);
  }
  casing(motor, 1.048, 0.089, -0.083, metal);
  motor.disc(0.399, 0.181, silver, 0.014);
  motor.disc(0.292, 0.155, rubber, 0.083);
  motor.ring(0.498, 0.018, contacts, 0.012);
  motor.ring(0.865, 0.017, contacts, -0.064);
  repeat(16, (a) => {
    radial(motor, a, 0.71, 0.004, 0.194, 0.149, 0.335, copper);
    for (let k = -2; k <= 2; k++)
      radial(motor, a, 0.71 + k * 0.055, 0.007, 0.199, 0.156, 0.019, contacts);
  });
  casing(board, 1.251, 0.103, 0, pcb);
  board.ring(1.22, 0.011, contacts, 0.053);
  board.ring(0.837, 0.016, trace, 0.055);
  board.disc(0.334, 0.098, chip, 0.099);
  repeat(8, (a, i) => {
    radial(board, a, 0.602, 0.102, 0.242, 0.089, 0.248, chip);
    for (let k = -1; k <= 1; k++) {
      radial(board, a + k * 0.076, 0.853, 0.06, 0.019, 0.009, 0.245, contacts);
      radial(board, a + k * 0.076, 1.025, 0.073, 0.032, 0.044, 0.107, aluminum);
    }
    if (i % 2 === 0)
      bolt(board, 1.065 * Math.sin(a + 0.31), 0.053, 1.065 * Math.cos(a + 0.31), 0.052);
  });
  casing(mount, 1.461, 0.162, 0, metal);
  mount.ring(1.46, 0.019, contacts, 0.029);
  mount.disc(1.535, 0.078, pearl, -0.114);
  mount.disc(1.431, 0.081, navy, -0.169);
  mount.disc(0.598, 0.074, rubber, 0.114);
  mount.disc(0.277, 0.215, aluminum, 0.16);
  mount.ring(1.044, 0.019, silver, 0.091);
  repeat(12, (a) => radial(mount, a, 1.269, 0.101, 0.103, 0.037, 0.15, glass));
  return assemble([lid, rotor, motor, board, mount], -0.29, 0.323, 5.63, 4.61, (t, open) => {
    lid.position.y = 0.755 + 1.203 * open;
    rotor.position.y = 0.261 + 0.475 * open;
    motor.position.y = -0.247 - 0.07 * open;
    board.position.y = -0.509 - 0.581 * open;
    mount.position.y = -0.721 - 1.134 * open;
    rotor.rotation.y = 0.142 * Math.sin(t * 1.591);
    motor.rotation.y = 0.127 * t;
  });
}

function mechanical() {
  const base = new Layer(),
    anchor = new Layer(),
    shuttle = new Layer(),
    motor = new Layer(),
    weight = new Layer();
  // A cutaway silicon die, with a perforated proof mass and differential capacitors.
  base.body(3.883, 2.998, 0.227, 0.284, metal, -0.152, 0.047);
  base.body(3.826, 2.941, 0.189, 0.043, contacts, -0.057, 0.013);
  base.body(3.765, 2.901, 0.164, 0.072, pcb, -0.004, 0.017);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 15; j++) {
      base.box(0.12, 0.197, 0.117, contacts, (j - 7) * 0.219, -0.163, 1.47 * s);
    }
    for (let j = 0; j < 11; j++) {
      base.box(0.108, 0.184, 0.129, contacts, s * 1.909, -0.163, (j - 5) * 0.217);
    }
    bolt(base, s * 1.66, 0.041, 1.24, 0.067);
    bolt(base, s * 1.66, 0.041, -1.24, 0.067);
  }
  base.body(2.47, 2.48, 0.122, 0.102, rubber, 0.071, 0.018, 0, -0.423, 0);
  base.box(2.229, 0.046, 2.23, glass, -0.423, 0.128, 0);
  ic(base, 1.329, 0.053, 0.838, 0.61, 0.439, 6);
  for (let j = 0; j < 7; j++) {
    route(
      base,
      [
        [0.462, 0.58 - 0.083 * j],
        [0.84, 0.58 - 0.083 * j],
        [1.175, 0.919 - 0.083 * j],
      ],
      trace,
      0.024,
      0.042,
    );
    base.box(0.087, 0.052, 0.19, silver, -0.996 + 0.176 * j, 0.186, 1.007);
  }
  anchor.body(2.47, 2.482, 0.159, 0.214, aluminum, 0, 0.036, 0.142);
  anchor.body(2.394, 2.403, 0.129, 0.046, metal, 0.118, 0.012, 0.076);
  anchor.box(2.159, 0.052, 2.158, chip, -0.071, 0, 0);
  for (const side of [1, -1]) {
    anchor.box(0.151, 0.098, 1.546, contacts, 0.993 * side, 0.03, 0);
    for (let j = 0; j < 13; j++) {
      anchor.box(0.381, 0.068, 0.05, silver, 0.785 * side, 0.059, (j - 6) * 0.116);
      shuttle.box(0.391, 0.081, 0.041, contacts, 0.626 * side, 0.066, (j - 6) * 0.116 + 0.055);
    }
    for (const sign of [-1, 1]) {
      const x = sign * 0.307,
        z = side * 0.66;
      route(
        anchor,
        [
          [x, z],
          [x, z + side * 0.073],
          [x + 0.16 * sign, z + 0.073 * side],
          [x + 0.16 * sign, z + 0.146 * side],
          [x - 0.151 * sign, z + 0.146 * side],
          [x - 0.151 * sign, z + 0.221 * side],
          [x, z + 0.221 * side],
          [x, side * 1.1],
        ],
        contacts,
        0.048,
        0.083,
      );
    }
  }
  shuttle.body(0.96, 1.43, 0.071, 0.093, aluminum, 0.061, 0.019);
  shuttle.box(0.731, 0.028, 1.219, metal, 0, 0.117, 0);
  for (let x = -1; x <= 1; x++)
    for (let z = -2; z <= 2; z++) {
      shuttle.disc(0.068, 0.014, chip, 0.13, x * 0.21, z * 0.226);
      shuttle.ring(0.062, 0.007, trace, 0.14, x * 0.21, z * 0.226);
    }
  // Cutaway eccentric rotating mass motor.
  casing(motor, 0.59, 0.595, 0, metal);
  motor.ring(0.581, 0.021, silver, 0.29);
  motor.disc(0.45, 0.03, ceramic, 0.305);
  for (let j = 0; j < 5; j++) motor.ring(0.219 + 0.047 * j, 0.023, copper, 0.321);
  motor.disc(0.095, 0.517, silver, 0.392);
  lathe(
    weight,
    [
      [0.087, 0.016],
      [0.557, 0.016],
      [0.558, 0.176],
      [0.477, 0.21],
      [0.087, 0.21],
      [0.087, 0.016],
    ],
    contacts,
    0,
    0,
    0,
    -1.38,
    2.76,
  );
  weight.disc(0.199, 0.215, metal, 0.12);
  weight.disc(0.098, 0.229, silver, 0.123);
  motor.add(weight);
  return assemble(
    [base, anchor, shuttle, motor],
    -0.485,
    0.786,
    4.899,
    5.64,
    (t, k) => {
      base.parent.position.y += 0.38 * k;
      const gap = 0.704 * k;
      base.position.y = -0.46 - gap;
      anchor.position.set(-0.423, -0.14 + gap * 0.62, 0);
      shuttle.position.copy(anchor.position);
      shuttle.position.x += 0.055 * Math.sin(8 * t);
      shuttle.position.y += k * (0.47 + 0.048 * Math.sin(t * 1.7));
      motor.position.set(1.387 + 0.398 * k + 0.014 * Math.sin(8 * t), -0.109 + gap * 0.208, -0.282);
      weight.position.y = 0.36 + 0.478 * k;
      weight.rotation.y = t * 8;
    },
    0.064,
  );
}

function radio() {
  const board = new Layer(),
    array = new Layer(),
    scan = new Layer(),
    sweep = new Layer();
  board.body(3.829, 2.917, 0.213, 0.164, glass, -0.071, 0.031);
  board.body(3.836, 2.929, 0.215, 0.032, cyan, -0.027, 0.009);
  board.body(3.776, 2.889, 0.2, 0.076, pcb, 0.023, 0.014);
  for (let j = 0; j < 10; j++)
    route(
      board,
      [
        [-0.987 + j * 0.089, 0.548],
        [-0.987 + j * 0.089, -0.433],
        [-0.519 + j * 0.089, -0.901],
      ],
      j % 3 ? trace : contacts,
      0.023,
      0.068,
    );
  ic(board, -0.558, 0.088, 0.475, 1.138, 1.071, 12);
  ic(board, 0.585, 0.088, 0.485, 0.574, 0.67, 7);
  for (const side of [-1, 1])
    for (const back of [-1, 1]) {
      bolt(board, side * 1.633, 0.067, back * 1.183, 0.086);
    }
  board.body(0.562, 0.726, 0.08, 0.224, silver, 0.14, 0.03, 0, 1.328, 0.507);
  for (let j = 0; j < 9; j++) {
    board.box(0.125, 0.039, 0.14, contacts, -1.019 + 0.199 * j, 0.079, 1.19);
    board.box(0.178, 0.058, 0.098, j % 3 ? aluminum : contacts, -1.483, 0.107, j * 0.138 - 0.613);
  }
  // Independent feed lines to two banks of radar antenna patches.
  array.body(3.564, 1.916, 0.19, 0.163, metal, -0.093, 0.021);
  array.body(3.466, 1.843, 0.152, 0.072, ceramic, 0.021, 0.015);
  for (let j = 0; j < 7; j++) {
    const x = (j - 3) * 0.442,
      mat = j < 3 ? contacts : aluminum;
    for (let r = 0; r < 3; r++) {
      const z = 0.239 - r * 0.389;
      array.box(0.316, 0.013, 0.294, navy, x, 0.061, z);
      array.box(0.304, 0.024, 0.282, mat, x, 0.078, z);
      array.box(0.066, 0.018, 0.129, mat, x, 0.077, z + 0.183);
    }
    route(
      array,
      [
        [x, 0.413],
        [x, 0.52],
        [x * 0.77, 0.683],
        [x * 0.77, 0.793],
      ],
      mat,
      0.035,
      0.071,
    );
    array.disc(0.041, 0.015, j < 3 ? gold : ice, 0.077, x * 0.77, 0.79);
  }
  const arc = 1.85;
  for (let j = 0; j < 5; j++) {
    const radius = 0.693 + 0.462 * j;
    scan.part(
      new T.TorusGeometry(radius, 0.015, 6, 72, arc).rotateZ(PI * 0.5 - arc / 2).rotateX(-PI / 2),
      light(0x026b9f, 0.95 - j * 0.069),
    );
    for (let a = -4; a <= 4; a++) {
      const theta = (a * arc) / 8;
      scan.disc(0.016, 0.012, ice, 0, Math.sin(theta) * radius, -Math.cos(theta) * radius);
    }
  }
  const fan = light(0x16afd1, 0.12);
  for (let j = 1; j <= 5; j++) {
    sweep.part(new T.RingGeometry(0.085, 2.565, 39, 1, PI / 2, 0.064 * j).rotateX(-PI / 2), fan);
  }
  sweep.box(0.021, 0.014, 2.55, ice, 0, 0, -1.275);
  const hits = [
    [-0.901, -1.63],
    [0.48, -1.286],
    [1.518, -1.726],
  ].map(([x, z]) => {
    const point = new Layer();
    point.disc(0.059, 0.02, gold, 0);
    point.ring(0.133, 0.011, gold, 0);
    point.position.set(x, 0, z);
    scan.add(point.finish());
    return point;
  });
  scan.add(sweep.finish());
  array.add(scan.finish());
  return assemble(
    [board, array],
    -0.347,
    0.695,
    5.684,
    6.06,
    (t, k) => {
      board.parent.position.y += 0.09;
      board.position.y = -0.503 - 0.87 * k;
      board.position.z = 0.246;
      array.position.set(0, -0.107 + 0.186 * k, -0.03);
      scan.position.set(0, 0.139, -0.267);
      scan.scale.setScalar(0.847);
      scan.rotation.x = 0.56 + 0.052 * Math.sin(t);
      const a = 0.85 * Math.sin(t * 1.58);
      sweep.rotation.y = -a;
      for (const p of hits)
        p.scale.setScalar(
          0.541 + 0.655 * Math.exp(-13 * Math.abs(a - Math.atan2(p.position.x, -p.position.z))),
        );
    },
    -0.107,
  );
}

// Local transmitting coil above a wrist receiver. Field curves show the shape of
// a dipole field, with a shared brightness cycle to indicate a changing drive.
function magnetic() {
  const ring = new Layer(),
    wrist = new Layer(),
    coils = new Layer();
  lathe(
    ring,
    [
      [0.846, -0.295],
      [1.052, -0.295],
      [1.121, -0.227],
      [1.121, 0.234],
      [1.052, 0.293],
      [0.846, 0.293],
      [0.797, 0.226],
      [0.797, -0.231],
      [0.846, -0.295],
    ],
    metal,
  );
  for (const sign of [-1, 1]) {
    ring.ring(1.09, 0.061, aluminum, 0.284 * sign);
    ring.ring(1.118, 0.026, ice, 0.317 * sign);
    ring.ring(1.068, 0.029, contacts, 0.345 * sign);
    ring.ring(0.837, 0.023, glass, 0.288 * sign);
  }
  const winding = alloy(0xf68c38, 0.32);
  for (let j = -5; j <= 5; j++) ring.ring(1.147, 0.026, j % 2 ? copper : winding, j * 0.05);
  const field = light(0x047bb4, 0.52);
  const core = light(0x135caa, 0.67);
  repeat(10, (a, j) => {
    const r = 1.952;
    const control = [
      [0.094, -1.04],
      [0.37, -1.155],
      [1.73, -0.869],
      [r, -0.3],
      [r, 0.3],
      [1.715, 0.859],
      [0.337, 1.159],
      [0.096, 1.041],
      [0.092, 0.207],
      [0.092, -0.481],
    ];
    const spline = new T.CatmullRomCurve3(
      control.map(([radius, h]) => vec(radius * Math.sin(a), h, radius * Math.cos(a))),
      true,
    );
    ring.part(new T.TubeGeometry(spline, 64, 0.007, 4, true), j % 2 ? field : core);
  });
  wrist.body(3.501, 1.849, 0.539, 0.327, metal, -0.182, 0.065);
  wrist.body(3.486, 1.836, 0.525, 0.036, cyan, -0.131, 0.009);
  wrist.body(3.383, 1.733, 0.514, 0.134, pcb, -0.014, 0.032);
  for (let j = -1; j <= 1; j++) {
    const x = j * 1.038;
    for (let i = 0; i < 8; i++)
      coils.ring(0.472 - i * 0.039, 0.018, i % 2 ? contacts : copper, 0.051, x, 0);
    coils.disc(0.152, 0.044, metal, 0.051, x, 0);
    coils.ring(0.116, 0.017, aluminum, 0.08, x, 0);
    coils.disc(0.058, 0.016, cyan, 0.082, x, 0);
    for (const sign of [1, -1]) {
      wrist.box(0.37, 0.042, 0.1, chip, x, 0.061, 0.592 * sign);
      wrist.box(0.179, 0.045, 0.052, silver, x, 0.069, 0.59 * sign);
    }
  }
  for (const sign of [-1, 1]) {
    wrist.body(1.597, 0.844, 0.233, 0.166, rubber, -0.19, 0.05, 0, 0, 1.183 * sign);
    wrist.box(1.279, 0.059, 0.092, glass, 0, -0.105, 1.423 * sign);
    wrist.box(0.884, 0.04, 0.069, navy, 0, -0.098, 1.233 * sign);
  }
  return assemble(
    [wrist, coils, ring],
    -0.429,
    0.63,
    5.733,
    5.44,
    (t, k) => {
      wrist.parent.position.y -= 0.151 * k;
      wrist.position.set(0.095, -0.592 - 0.873 * k, 0.111);
      coils.position.copy(wrist.position);
      coils.position.y += 0.085 + 0.333 * k;
      ring.position.set(
        0.329 * k * Math.sin(t * 1.527),
        0.545 + 0.457 * k + 0.078 * Math.cos(t * 1.53),
        -0.067,
      );
      ring.rotation.set(0.11 + 0.087 * Math.cos(t), 0.04 * t, 0.377 + 0.147 * Math.sin(t * 1.51));
      field.opacity = 0.316 + 0.167 * Math.sin(t * 3.09);
      core.opacity = 0.524 + 0.163 * Math.sin(t * 3.09);
    },
    -0.083,
  );
}

function glasses() {
  const front = new Layer(),
    lenses = new Layer(),
    hud = new Layer(),
    arms = new Layer(),
    camera = new Layer();
  // Build in the same XZ plane as the other exhibits, then turn to face the viewer.
  const tint = alloy(0x005c86, 0.55);
  tint.transparent = true;
  tint.depthWrite = false;
  tint.fragmentShader = tint.fragmentShader.replace('vec4(c, 1.)', 'vec4(c, .58)');
  tint.side = T.DoubleSide;
  for (const side of [-1, 1]) {
    const x = side * 1.098;
    front.body(2.028, 1.508, 0.502, 0.226, glass, 0, 0.043, 0.147, x, 0);
    front.body(1.85, 1.319, 0.417, 0.041, aluminum, 0.063, 0.013, 0.057, x, 0);
    front.body(2.153, 0.274, 0.108, 0.237, metal, 0.009, 0.036, 0, side * 1.172, -0.654);
    lenses.body(1.801, 1.288, 0.407, 0.054, tint, 0.011, 0.024, 0, x, 0);
    lenses.body(1.816, 1.299, 0.41, 0.052, edge, 0.018, 0.015, 0.04, x, 0);
    for (let i = 0; i < 5; i++)
      front.disc(0.029, 0.016, navy, 0.131, side * (1.59 + i * 0.081), -0.656);
    // Sculpted temples turn from the brow piece towards the ears.
    const hinge = side * 2.09;
    arms.body(0.282, 0.44, 0.11, 1.063, glass, -0.563, 0.049, 0, hinge, -0.579);
    arms.body(0.282, 0.44, 0.11, 0.055, contacts, -1.103, 0.014, 0, hinge, -0.579);
    arms.body(0.268, 0.356, 0.074, 1.004, metal, -1.628, 0.032, 0, hinge, -0.595);
    const bend = new T.CatmullRomCurve3([
      vec(hinge, -2.045, -0.594),
      vec(hinge, -2.473, -0.58),
      vec(hinge * 0.953, -2.882, -0.46),
      vec(hinge * 0.874, -3.215, -0.104),
      vec(hinge * 0.864, -3.447, 0.119),
    ]);
    arms.part(new T.TubeGeometry(bend, 32, 0.111, 12), rubber);
    arms.part(new T.SphereGeometry(0.112, 16, 8), rubber, hinge * 0.864, -3.45, 0.12);
    arms.box(0.034, 0.361, 0.105, cyan, side * 2.224, -0.573, -0.595);
    arms.box(0.035, 0.116, 0.075, ice, side * 2.22, -0.221, -0.595);
    front.body(0.124, 0.443, 0.054, 0.188, aluminum, -0.092, 0.031, 0, side * 0.19, 0.167);
  }
  front.body(0.751, 0.272, 0.106, 0.233, metal, 0, 0.037, 0, 0, -0.444);
  front.body(0.581, 0.109, 0.051, 0.207, glass, 0, 0.013, 0, 0, -0.176);
  const cx = -2.029,
    cz = -0.535;
  casing(camera, 0.234, 0.219, 0.105, metal, cx, cz);
  camera.ring(0.182, 0.017, silver, 0.215, cx, cz);
  camera.disc(0.17, 0.02, black, 0.22, cx, cz);
  camera.ring(0.127, 0.012, cyan, 0.237, cx, cz);
  camera.disc(0.081, 0.023, blue, 0.231, cx, cz);
  camera.disc(0.034, 0.017, ice, 0.25, cx - 0.041, cz - 0.046);
  front.disc(0.072, 0.015, ice, 0.136, 2.059, -0.583);
  ic(arms, 1.958, -0.298, -0.571, 0.261, 0.254, 4);
  // A turn arrow, distance ticks and a path in the waveguide.
  route(
    hud,
    [
      [0.806, 0.307],
      [0.806, -0.083],
      [1.347, -0.083],
    ],
    gold,
    0.09,
  );
  route(
    hud,
    [
      [1.154, -0.29],
      [1.371, -0.083],
      [1.154, 0.121],
    ],
    gold,
    0.084,
  );
  for (let j = 0; j < 5; j++)
    hud.box(j === 0 ? 0.142 : 0.057, 0.013, 0.026, ice, 1.099 + j * 0.118, 0.018, 0.341);
  for (const x of [0.481, 1.716])
    for (const z of [-0.383, 0.401]) {
      route(
        hud,
        [
          [x, z * 0.661],
          [x, z],
          [x + (x > 1 ? -0.143 : 0.143), z],
        ],
        ice,
        0.025,
      );
    }
  const rig = assemble([front, lenses, arms, hud, camera], -0.68, 2.154, 5.054, 7.581, (t, k) => {
    const pivot = 1.039;
    front.position.y = pivot;
    camera.position.y = pivot + 0.35 * k;
    arms.position.y = pivot - 0.348 * k;
    lenses.position.y = pivot + 0.461 * k;
    hud.position.y = pivot + 0.08 + k * (0.836 + 0.055 * Math.sin(t * 2.44));
    hud.position.x = 0.089 * Math.sin(t * 2.44);
  });
  const move = rig.pose;
  rig.pose = (t, y, p, k) => {
    move(t, y, p, k);
    rig.root.rotation.set(p, y, 0.097, 'YXZ');
  };
  return rig;
}

const factories = {
  acoustic,
  optical,
  mechanical,
  radio,
  magnetic,
  physiological: () => ({
    ...makeInstrument('physiological'),
    yaw: -PI / 4,
    tilt: 0.46,
    height: 5.69,
    width: 5.57,
  }),
  multimodal: glasses,
};
export function makeModel(id) {
  return factories[id]();
}
