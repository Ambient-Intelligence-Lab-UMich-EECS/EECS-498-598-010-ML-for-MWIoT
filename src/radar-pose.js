// A side-looking mmWave array observes a squat. All lengths are in metres.
// The illustrated sparse returns and joint estimates share one articulated rig.
import * as T from 'three';
import {
  v,
  PI,
  tau,
  sin,
  cos,
  smooth,
  mat,
  solid,
  transparent,
  group,
  mesh,
  box,
  disk,
  rod,
  pipe,
  contact,
} from './studio.js';
import { readout, series } from './demo-geometry.js';

const FLOOR = -0.642,
  TX = -2,
  PERSON = 2;
const UP = v(0, 1, 0),
  SIDES = [-1, 1];
const skin = mat(0xe7a065, 0.72, 0);
const cheek = mat(0xd98958, 0.76, 0);
const hair = mat(0x212631, 0.57, 0.015);
const thread = mat(0x08635f, 0.85, 0);
const knit = mat(0x068e85, 0.82, 0);
const denim = mat(0x173259, 0.84, 0);
const cuff = mat(0x10284b, 0.84, 0);
const white = mat(0xf3f6fc, 0.66, 0.015);
const ink = mat(0x0d2949, 0.53, 0.18);
const titanium = mat(0xa0b1c1, 0.35, 0.46);
const amber = mat(0xe7a834, 0.29, 0.28);
const glow = solid(0x1ceee8);
const direction = v();

function ellipsoid(parent, material, x, y, z, rx, ry, rz) {
  const node = mesh(parent, new T.SphereGeometry(1, 20, 13), material, x, y, z);
  node.scale.set(rx, ry, rz);
  return node;
}

// Horizontal elliptical cross-sections give the clothes a continuous silhouette,
// with a tapered waist, a ribbed hem and room at the moving joints.
function profile(parent, material, sections) {
  const n = 24,
    coords = [],
    faces = [];
  for (const [j, [y, a, b = a, z = 0]] of sections.entries()) {
    for (let i = 0; i < n; i++) {
      const t = (i * tau) / n;
      coords.push(a * sin(t), y, b * cos(t) + z);
      if (!j) continue;
      const l = (j - 1) * n + i,
        r = (j - 1) * n + ((i + 1) % n);
      faces.push(l, r, r + n, l, r + n, l + n);
    }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return mesh(parent, shape, material);
}

function portrait(parent) {
  const head = group(parent, 0, 0.695, 0.026);
  head.name = 'Head';
  profile(head, skin, [
    [-0.14, 0, 0, 0.029],
    [-0.135, 0.057, 0.058, 0.029],
    [-0.107, 0.085, 0.085, 0.023],
    [-0.045, 0.117, 0.111, 0.008],
    [0.004, 0.119, 0.115],
    [0.059, 0.116, 0.111],
    [0.113, 0.087, 0.086],
    [0.143, 0, 0],
  ]);
  for (const side of SIDES) {
    ellipsoid(head, skin, 0.116 * side, -0.015, -0.001, 0.025, 0.036, 0.018);
    ellipsoid(head, cheek, 0.128 * side, -0.016, 0.008, 0.01, 0.018, 0.01);
    ellipsoid(head, hair, 0.047 * side, 0.002, 0.106, 0.01, 0.014, 0.007);
    ellipsoid(head, white, 0.047 * side + 0.003, 0.007, 0.112, 0.0035, 0.0035, 0.003);
    pipe(
      head,
      [
        [0.027 * side, 0.032, 0.114],
        [0.049 * side, 0.037, 0.105],
        [0.072 * side, 0.029, 0.088],
      ],
      0.0056,
      hair,
    );
    ellipsoid(head, hair, 0.111 * side, 0.045, -0.015, 0.018, 0.059, 0.052);
  }
  ellipsoid(head, skin, 0, -0.027, 0.117, 0.017, 0.019, 0.018);
  pipe(
    head,
    [
      [-0.023, -0.063, 0.114],
      [0, -0.071, 0.115],
      [0.023, -0.063, 0.114],
    ],
    0.0034,
    mat(0x984c3a, 0.7, 0),
  );
  ellipsoid(head, hair, 0, 0.074, -0.026, 0.137, 0.112, 0.147);
  ellipsoid(head, hair, -0.039, 0.108, 0.064, 0.104, 0.063, 0.074).rotation.z = 0.21;
  ellipsoid(head, hair, 0.073, 0.102, 0.041, 0.057, 0.055, 0.069).rotation.z = -0.18;
  return head;
}

function trainer(parent, sign) {
  const shoe = group(parent, sign * 0.192, 0, -0.026);
  shoe.rotation.y = sign * 0.147;
  box(shoe, 0.134, 0.043, 0.304, 0.02, cuff, 0, 0.023, 0.043);
  box(shoe, 0.136, 0.038, 0.304, 0.019, white, 0, 0.043, 0.043);
  ellipsoid(shoe, white, 0, 0.076, 0.067, 0.066, 0.037, 0.126);
  box(shoe, 0.125, 0.08, 0.143, 0.037, white, 0, 0.088, -0.03);
  ellipsoid(shoe, white, 0, 0.104, 0.012, 0.061, 0.044, 0.087);
  box(shoe, 0.11, 0.035, 0.012, 0.005, thread, 0, 0.106, -0.101);
  for (let j = 0; j < 3; j++) {
    const z = 0.046 + j * 0.023;
    rod(shoe, v(-0.033, 0.143 - 0.011 * j, z), v(0.033, 0.143 - 0.011 * j, z), 0.0046, titanium);
  }
  contact(parent, shoe.position.x, 0.001, 0.023, 0.304, 0.494, 0.33);
}

function personGeometry(actor) {
  const trunk = group(actor);
  trunk.name = 'Sweatshirt';
  ellipsoid(actor, denim, 0, 0, 0, 0.197, 0.112, 0.123).name = 'Pelvis';
  profile(trunk, knit, [
    [-0.024, 0.157, 0.105],
    [-0.018, 0.178, 0.122],
    [0.054, 0.188, 0.127],
    [0.107, 0.178, 0.122],
    [0.171, 0.169, 0.12],
    [0.287, 0.185, 0.129, 0.005],
    [0.38, 0.206, 0.128, 0.003],
    [0.442, 0.221, 0.117],
    [0.478, 0.186, 0.098],
    [0.505, 0.099, 0.08],
    [0.51, 0.059, 0.045],
  ]);
  profile(trunk, thread, [
    [-0.027, 0.171, 0.117],
    [-0.016, 0.183, 0.125],
    [0.017, 0.185, 0.126],
  ]);
  disk(trunk, 0.066, 0.132, skin, 0, 0.538, 0);
  profile(trunk, thread, [
    [0.481, 0.103, 0.095],
    [0.505, 0.096, 0.088],
    [0.521, 0.085, 0.073],
    [0.514, 0.061, 0.059],
  ]);
  const head = portrait(trunk);
  const hips = actor.getObjectByName('Pelvis');
  const limbs = SIDES.map((sign) => {
    trainer(actor, sign);
    const thigh = group(actor),
      calf = group(actor),
      sleeve = group(actor),
      arm = group(actor);
    const knee = ellipsoid(actor, denim, 0, 0, 0, 0.073, 0.077, 0.072);
    const elbow = ellipsoid(actor, knit, 0, 0, 0, 0.061, 0.061, 0.061);
    const shoulder = ellipsoid(actor, knit, 0, 0, 0, 0.074, 0.077, 0.074);
    profile(thigh, denim, [
      [-0.069, 0.028],
      [-0.04, 0.07],
      [0.028, 0.102],
      [0.117, 0.101],
      [0.252, 0.09],
      [0.372, 0.078],
      [0.44, 0.071],
      [0.469, 0.043],
    ]);
    profile(calf, denim, [
      [-0.027, 0.055],
      [0, 0.071],
      [0.104, 0.074],
      [0.175, 0.07],
      [0.289, 0.056],
      [0.409, 0.05],
    ]);
    profile(calf, cuff, [
      [0.372, 0.053],
      [0.419, 0.051],
      [0.427, 0.044],
    ]);
    profile(sleeve, knit, [
      [-0.032, 0.046],
      [0, 0.073],
      [0.08, 0.074],
      [0.198, 0.066],
      [0.273, 0.062],
      [0.305, 0.04],
    ]);
    profile(arm, knit, [
      [-0.017, 0.048],
      [0, 0.06],
      [0.063, 0.065],
      [0.143, 0.055],
      [0.221, 0.046],
    ]);
    profile(arm, thread, [
      [0.206, 0.049],
      [0.244, 0.047],
      [0.252, 0.041],
    ]);
    const palm = group(arm, 0, 0.248, 0);
    ellipsoid(palm, skin, 0, 0.044, 0, 0.043, 0.066, 0.034);
    ellipsoid(palm, skin, -0.035 * sign, 0.048, 0.014, 0.016, 0.036, 0.023);
    for (let j = -1; j <= 1; j++)
      ellipsoid(palm, skin, j * 0.019, 0.087, 0, 0.014, 0.029 - 0.005 * Math.abs(j), 0.028);
    return { thigh, calf, knee, sleeve, arm, elbow, shoulder };
  });

  function between(node, a, b) {
    node.position.copy(a);
    node.quaternion.setFromUnitVectors(UP, direction.subVectors(b, a).normalize());
  }
  return (pose) => {
    hips.position.copy(pose.pelvis);
    trunk.position.copy(pose.pelvis);
    trunk.rotation.x = pose.lean;
    head.rotation.x = -0.81 * pose.lean;
    head.rotation.y = 0.107;
    for (let n = 0; n < 2; n++) {
      const parts = limbs[n],
        joint = pose.sides[n];
      parts.knee.position.copy(joint.knee);
      parts.shoulder.position.copy(joint.shoulder);
      parts.elbow.position.copy(joint.elbow);
      between(parts.thigh, joint.hip, joint.knee);
      between(parts.calf, joint.knee, joint.ankle);
      between(parts.sleeve, joint.shoulder, joint.elbow);
      between(parts.arm, joint.elbow, joint.wrist);
    }
  };
}

// Forward kinematics starts at two planted feet. Each sagittal segment is
// shortened by its lateral component before applying its angle, so the
// femurs, shins, upper arms and forearms never stretch as the knees flex.
export function squat(
  action,
  pose = {
    pelvis: v(),
    neck: v(),
    sides: SIDES.map(() => ({
      ankle: v(),
      knee: v(),
      hip: v(),
      shoulder: v(),
      elbow: v(),
      wrist: v(),
    })),
  },
) {
  const depth = smooth(action, 0.09, 0.447) * (1 - smooth(action, 0.535, 0.924));
  const reach = smooth(action, 0.056, 0.376) * (1 - smooth(action, 0.591, 0.956));
  pose.lean = 0.026 + 0.524 * depth;
  const tibia = 0.062 + 0.418 * depth;
  const femur = 0.075 + 1.499 * depth;
  const kneeWidth = 0.166 + 0.042 * depth;
  const projected = (length, dx) => Math.sqrt(length ** 2 - dx ** 2);
  const shin = projected(0.432, 0.192 - kneeWidth);
  const thigh = projected(0.448, kneeWidth - 0.111);
  const kneeY = 0.106 + shin * cos(tibia),
    kneeZ = -0.026 + shin * sin(tibia);
  pose.pelvis.set(0, kneeY + thigh * cos(femur), kneeZ - thigh * sin(femur));
  pose.neck.copy(pose.pelvis);
  pose.neck.y += 0.522 * cos(pose.lean);
  pose.neck.z += 0.522 * sin(pose.lean);
  const upper = -0.181 + 1.331 * reach,
    lower = 0.264 + 1.746 * reach;
  for (let j = 0; j < 2; j++) {
    const sign = SIDES[j],
      { ankle, knee, hip, shoulder, elbow, wrist } = pose.sides[j];
    ankle.set(0.192 * sign, 0.106, -0.026);
    knee.set(kneeWidth * sign, kneeY, kneeZ);
    hip.copy(pose.pelvis);
    hip.x = sign * 0.111;
    shoulder.copy(pose.pelvis);
    shoulder.x = sign * 0.196;
    shoulder.y += 0.444 * cos(pose.lean);
    shoulder.z += 0.444 * sin(pose.lean);
    const dx = 0.065 - 0.018 * reach,
      inward = 0.013 + 0.126 * reach;
    const arm = projected(0.28, dx),
      forearm = projected(0.25, inward);
    elbow.set(sign * dx, -arm * cos(upper), arm * sin(upper)).add(shoulder);
    wrist.set(-sign * inward, -forearm * cos(lower), forearm * sin(lower)).add(elbow);
  }
  return pose;
}

function tracking(actor, pose) {
  // These are references to the very same landmarks which drive the clothes.
  const points = [pose.neck, pose.pelvis];
  const segments = [];
  for (const { hip, knee, ankle, shoulder, elbow, wrist } of pose.sides) {
    points.push(hip, knee, ankle, shoulder, elbow, wrist);
    segments.push(
      [ankle, knee],
      [knee, hip],
      [hip, pose.pelvis],
      [pose.neck, shoulder],
      [shoulder, elbow],
      [elbow, wrist],
    );
  }
  segments.push([pose.neck, pose.pelvis]);
  const inkLayer = (geometry, color, count, order, name) => {
    const material = transparent(color, 1);
    material.depthTest = false;
    const layer = series(actor, geometry, material, count);
    layer.instanceMatrix.setUsage(T.DynamicDrawUsage);
    layer.renderOrder = order;
    layer.name = name;
    return layer;
  };
  const dots = new T.SphereGeometry(1, 12, 9),
    tube = new T.CylinderGeometry(1, 1, 1, 8);
  const links = [
    inkLayer(tube, 0x05243a, segments.length, 11, 'Track contrast'),
    inkLayer(tube, 0xa4fff2, segments.length, 12, 'Tracked links'),
  ];
  const joints = [
    inkLayer(dots, 0x05243a, points.length, 13, 'Joint contrast'),
    inkLayer(dots, 0xffcb22, points.length, 14, 'Tracked joints'),
  ];
  const marker = new T.Object3D();
  const scatter = series(actor, new T.IcosahedronGeometry(0.017, 0), solid(0x008adc), 39);
  scatter.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scatter.name = 'Sparse mmWave returns';
  return (time, action) => {
    const confidence = smooth(action, 0.16, 0.32);
    for (const layer of [...links, ...joints]) {
      layer.visible = confidence > 0.002;
      layer.material.opacity = 0.995 * confidence;
    }
    segments.forEach(([a, b], j) => {
      marker.position.lerpVectors(a, b, 0.5);
      const distance = direction.subVectors(b, a).length();
      marker.quaternion.setFromUnitVectors(UP, direction.normalize());
      links.forEach((layer, i) => {
        const r = i ? 0.0115 : 0.0195;
        marker.scale.set(r, distance, r);
        marker.updateMatrix();
        layer.setMatrixAt(j, marker.matrix);
      });
    });
    marker.quaternion.identity();
    points.forEach((pt, j) => {
      marker.position.copy(pt);
      joints.forEach((layer, i) => {
        marker.scale.setScalar(i ? 0.026 : 0.039);
        marker.updateMatrix();
        layer.setMatrixAt(j, marker.matrix);
      });
    });
    for (const layer of [...links, ...joints]) layer.instanceMatrix.needsUpdate = true;
    scatter.visible = action > 0.06;
    for (let j = 0; j < scatter.count; j++) {
      const [a, b] = segments[j % segments.length];
      const angle = j * 2.4 + 0.08 * sin(time * 5 + j);
      marker.position.lerpVectors(a, b, 0.16 + 0.32 * Math.floor(j / segments.length));
      const radius = j % segments.length === 12 ? 0.189 : 0.106;
      marker.position.x += radius * cos(angle);
      marker.position.z += radius * sin(angle);
      marker.position.y += 0.036 * sin(1.32 * j + time * 1.5);
      marker.scale.setScalar(
        (0.47 + 0.49 * sin(3.1 * time + j * 1.73) ** 2) * smooth(action, 0.06, 0.148),
      );
      marker.updateMatrix();
      scatter.setMatrixAt(j, marker.matrix);
    }
    scatter.instanceMatrix.needsUpdate = true;
  };
}

function radar(base) {
  const device = group(base, TX, FLOOR + 0.982, 0);
  device.name = 'mmWave array';
  device.rotation.y = PI / 2;
  box(device, 0.454, 0.369, 0.101, 0.023, ink, 0, 0, -0.058);
  box(device, 0.435, 0.347, 0.016, 0.006, titanium, 0, 0, -0.003);
  box(device, 0.411, 0.317, 0.014, 0.005, mat(0x0a465e, 0.56, 0.04), 0, 0, 0.007);
  const patches = series(device, new T.BoxGeometry(0.059, 0.058, 0.01), amber, 12);
  const traces = series(device, new T.BoxGeometry(0.009, 0.037, 0.006), amber, 12);
  const m = new T.Matrix4();
  for (let i = 0; i < 12; i++) {
    const x = ((i % 4) - 1.5) * 0.087,
      y = 0.101 - Math.floor(i / 4) * 0.09;
    patches.setMatrixAt(i, m.makeTranslation(x, y, 0.019));
    traces.setMatrixAt(i, m.makeTranslation(x, y - 0.036, 0.018));
  }
  for (const x of [-0.188, 0.188])
    for (const y of [-0.137, 0.137]) ellipsoid(device, titanium, x, y, 0.016, 0.011, 0.011, 0.009);
  box(device, 0.086, 0.017, 0.008, 0.004, glow, 0, -0.135, 0.019);
  for (const x of [-0.224, 0.224]) {
    box(device, 0.022, 0.23, 0.117, 0.01, titanium, x, -0.081, -0.043);
    const pivot = disk(device, 0.036, 0.032, ink, x, -0.068, -0.052);
    pivot.rotation.z = PI / 2;
  }
  box(device, 0.464, 0.033, 0.083, 0.01, titanium, 0, -0.204, -0.043);
  disk(device, 0.046, 0.386, ink, 0, -0.406, -0.043);
  disk(device, 0.057, 0.069, amber, 0, -0.297, -0.043);
  disk(device, 0.077, 0.086, ink, 0, -0.583, -0.043);
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3 + 0.232;
    const foot = v(0.343 * sin(a), -0.957, 0.343 * cos(a) - 0.043);
    rod(device, v(0, -0.558, -0.043), foot, 0.027, ink);
    ellipsoid(device, ink, ...foot.toArray(), 0.046, 0.026, 0.046);
  }
  contact(base, TX - 0.048, FLOOR, 0, 0.92, 0.938, 0.273);
  return device;
}

function distanceScale(base) {
  const grid = [];
  const y = FLOOR - 0.003;
  for (let j = -4; j <= 4; j++) grid.push(j * 0.5, y, -0.67, j * 0.5, y, 0.67);
  for (let j = -2; j <= 2; j++) grid.push(-2.174, y, j * 0.333, 2.174, y, j * 0.333);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(grid, 3));
  base.add(new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0xd3e2ec })));
  const ruler = solid(0x285974);
  for (const side of SIDES) {
    const arrow = v(side * 2, FLOOR + 0.012, 0.672);
    rod(base, v(side * 0.42, arrow.y, arrow.z), arrow, 0.009, ruler);
    for (const z of [-1, 1])
      rod(base, arrow, v(side * 1.867, arrow.y, z * 0.092 + arrow.z), 0.013, ruler);
  }
  const stamp = readout(base, 0.504, 0.219, 0xffffff, 0, FLOOR + 0.017, 0.67, (c, w, h) => {
    c.font = '680 216px Inter, Arial, sans-serif';
    c.fillStyle = '#103954';
    c.textAlign = 'center';
    c.fillText('4 m', w / 2, h * 0.786);
  });
  stamp.update();
  return stamp.target;
}

export function radarPose(base, _assets, mount, target) {
  const pose = squat(0),
    actor = group(base, PERSON, FLOOR, 0);
  actor.name = 'Participant';
  const sensor = radar(base);
  const animate = personGeometry(actor);
  const mark = tracking(actor, pose);
  const distance = distanceScale(base);
  const beams = [];
  for (let i = 0; i < 4; i++) {
    const m = transparent(0x028ac8, 0.81);
    const arc = mesh(base, new T.TorusGeometry(1, 0.023, 7, 46, 1.18), m);
    arc.name = 'Wavefront';
    arc.rotation.z = -0.59;
    beams.push(arc);
  }
  const dots = series(base, new T.SphereGeometry(1, 10, 8), solid(0xdb8d01), 9);
  dots.name = 'Reflected pulses';
  const particle = new T.Object3D(),
    a = v(),
    b = v();
  mount.copy(sensor.position);
  return (time, progress, action) => {
    squat(action, pose);
    animate(pose);
    mark(time, action);
    distance.quaternion.copy(base.quaternion).invert();
    target.copy(pose.sides[0].shoulder).add(actor.position);
    const signal = smooth(progress, 0.965, 1);
    const range = PERSON - TX;
    for (let j = 0; j < beams.length; j++) {
      const arc = beams[j];
      const u = (time * 0.625 + j / beams.length) % 1;
      const r = 0.29 + u * 0.68;
      arc.position.set(TX + 0.175 + u * (range - 0.56) - r, mount.y + 0.01, 0);
      arc.scale.setScalar(r);
      arc.material.opacity = 0.81 * signal * sin(u * PI);
    }
    // Return travel is deliberately slowed to make the two directions legible.
    for (let i = 0; i < dots.count; i++) {
      const phase = (time * 0.63 + i * 0.108) % 1;
      const limb = pose.sides[i % 2];
      a.copy([limb.knee, limb.wrist, limb.shoulder][i % 3]).add(actor.position);
      b.lerpVectors(a, mount, phase);
      particle.position.copy(b);
      particle.scale.setScalar(0.026 * signal * sin(phase * PI) * smooth(action, 0.04, 0.17));
      particle.updateMatrix();
      dots.setMatrixAt(i, particle.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
}
