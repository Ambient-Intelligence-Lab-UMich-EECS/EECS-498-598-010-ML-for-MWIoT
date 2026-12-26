// Sensing vignettes. The camera follows the sensor's physical mounting point.
// The colored paths and example outputs illustrate the inference, not measurements.
import * as T from 'three';
import { apartmentScan } from './lidar.js';
import { findKeys } from './key-finder.js';
import { laundry } from './laundry.js';
import { radarPose } from './radar-pose.js';
import {
  v,
  PI,
  sin,
  cos,
  tau,
  smooth,
  blue,
  maize,
  signal,
  off,
  mat,
  solid,
  transparent,
  lightRig,
  asset,
  group,
  mesh,
  box,
  dot,
  disk,
  hoop,
  rod,
  fit,
  contact,
} from './studio.js';

const brass = mat(0xe5ac34, 0.28, 0.35),
  casing = mat(0x253244),
  steel = mat(0xa6b3c2, 0.3, 0.31),
  ink = solid(blue),
  amber = solid(maize),
  pulse = solid(0x1ca980);
const handID = 'HUM-hand_right_short';
const pic = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, alphaTest: 0.01 });
};
const screen = (p, w, h, m, ...pos) => mesh(p, new T.PlaneGeometry(w, h), m, ...pos);
function text(c, x, y, s, size, color, weight = 620, align = 'left') {
  c.font = weight + ' ' + size + 'px Inter, Arial, sans-serif';
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(s, x, y);
}
function circle(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function plate(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function rig(w, h, pitch, yaw, nodal, exit, size, models, build) {
  const root = lightRig(group()),
    base = group(root);
  const anchor = v(),
    end = v();
  const mount = v(...nodal),
    target = v(...exit);
  let animate = () => {};
  const scene = {
    root,
    anchor,
    exit: end,
    width: w,
    height: h,
    size,
    dockYaw: yaw,
    dockTilt: pitch,
  };
  scene.ready = Promise.all(models.map(asset)).then((objects) => {
    for (const o of objects) o.updateMatrixWorld(true);
    animate = build(base, objects, mount, target);
    scene.pose(0, 0, 0);
  });
  scene.pose = (time, k, u) => {
    const arc = sin(u * PI);
    base.rotation.set(
      pitch + 0.107 * (1 - k) - 0.043 * arc,
      yaw + 0.26 * (1 - k) + 0.14 * (u - 0.5),
      0.021 * arc,
      'XYZ',
    );
    animate(time, k, u);
    base.updateMatrix();
    anchor.copy(mount).applyMatrix4(base.matrix);
    end.copy(target).applyMatrix4(base.matrix);
  };
  return scene;
}
function put(p, o, width, ...pos) {
  const m = fit(o, width);
  p.add(m);
  m.position.set(...pos);
  return m;
}
// Express the skinned neutral hand in a wrist-centered frame. The fingers point up
// and the back of the hand faces the viewer. Joints curl about their own local axes.
function hand(parent, model, unit, pointing = false) {
  const node = group(parent),
    axis = group(node);
  const at = (n) => model.getObjectByName(n).getWorldPosition(v());
  const w = at('hand_r'),
    y = at('middle_01_r').sub(w).normalize();
  const x = at('pinky_01_r').sub(at('index_01_r'));
  x.addScaledVector(y, -x.dot(y)).normalize();
  const z = x.clone().cross(y).normalize();
  for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
    const curl =
      finger === 'thumb'
        ? [0.12, 0.08, 0]
        : pointing && finger !== 'index'
          ? [1.21, 1.28, 0.73]
          : [-0.145, -0.295, -0.11];
    const joints = [1, 2, 3].map((n) => model.getObjectByName(finger + '_0' + n + '_r'));
    const points = joints.map((b) => b.getWorldPosition(v()));
    const rotations = joints.map((b, j) => {
      const tangent = points[Math.min(j + 1, 2)].clone().sub(points[Math.min(j, 1)]).normalize();
      const axis = tangent.cross(z.clone().negate()).normalize();
      return axis.applyQuaternion(b.parent.getWorldQuaternion(new T.Quaternion()).invert());
    });
    joints.forEach((bone, j) =>
      bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(rotations[j], curl[j])),
    );
  }
  axis.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)).invert();
  model.position.sub(w);
  axis.add(model);
  node.scale.setScalar(unit / 0.187);
  // Local points for mounting rings, straps and emitters.
  node.updateMatrixWorld(true);
  const local = (name) => node.worldToLocal(at(name)).multiplyScalar(unit / 0.187);
  const palm = local('middle_01_r').multiplyScalar(0.59);
  const p = local('index_01_r'),
    q = local('index_02_r'),
    tip = local('index_03_r');
  tip.add(tip.clone().sub(q).multiplyScalar(0.72));
  return { node, palm, p, q, tip };
}
function waves(p, count, color = signal) {
  const rings = Array.from({ length: count }, () => hoop(p, 1, 0.036, transparent(color, 1)));
  const axis = v(0, 0, 1),
    dir = v();
  return (a, b, time, strength, radius = 0.5) => {
    dir.copy(b).sub(a).normalize();
    rings.forEach((r, i) => {
      const t = (time + i / count) % 1;
      r.position.lerpVectors(a, b, t);
      r.quaternion.setFromUnitVectors(axis, dir);
      r.scale.setScalar(0.102 + t * radius);
      r.material.opacity = Math.max(0, sin(t * PI) * strength);
      r.visible = r.material.opacity > 0.005;
    });
  };
}
function recipe(page) {
  return pic(896, 552, (c) => {
    plate(c, 0, 0, 896, 552, 9, page ? '#eff7e8' : '#fbf1db');
    const red = '#b63e2d',
      cream = '#f2cf82',
      brown = '#78401c';
    text(c, 49, 80, 'APPLE  /  CRUMBLE', 29, '#915528', 700);
    text(c, 48, 203, page ? 'Bake' : 'Slice', 100, '#152f47', 740);
    text(c, 51, 273, page ? 'until golden' : 'the apples', 49, '#152f47', 510);
    text(c, 53, 426, page ? '30 MIN' : '5 MIN', 32, '#152f47');
    for (let j = 0; j < 4; j++)
      plate(c, 52 + j * 81, 470, 68, 10, 5, j <= page ? '#c14d23' : '#d4c5a9');
    c.save();
    c.translate(647, 273);
    c.rotate(-0.29);
    circle(c, 0, 20, 199, '#00112620');
    circle(c, 0, 0, 202, '#fff');
    circle(c, 0, 0, 183, page ? '#904411' : '#ffebc2');
    if (page) {
      circle(c, 0, 0, 166, cream);
      for (let j = 0; j < 168; j++) {
        const r = 153 * Math.sqrt(j / 168),
          a = j * 2.4;
        circle(c, r * cos(a), r * sin(a), 5 + 8 * sin(1.42 * a) ** 2, j % 4 ? '#e4a34a' : brown);
      }
    } else
      for (let j = 0; j < 5; j++) {
        c.save();
        c.translate(0, (j - 2) * 51 - 27);
        c.beginPath();
        c.ellipse(0, 0, 126 - Math.abs(2 - j) * 13, 79, 0, 0, PI);
        c.fillStyle = red;
        c.fill();
        c.beginPath();
        c.ellipse(0, 0, 116 - Math.abs(2 - j) * 13, 65, 0, 0, PI);
        c.fillStyle = '#fff7ce';
        c.fill();
        c.restore();
      }
    c.restore();
  });
}
function acoustic() {
  return rig(
    7.28,
    5.534,
    0.33,
    -0.37,
    [-0.244, 1.37, -1.301],
    [-0.56, 0.455, -1.275],
    0.036,
    ['X78', handID, 'PH-food_apple_01', 'SR-dishware_cup_tea_a01'],
    (b, [laptop, arm, apple, cup]) => {
      const lap = group(b, -0.244, -1.444, -0.025);
      lap.add(laptop);
      laptop.scale.setScalar(14.04);
      laptop.traverse((o) => {
        if (o.isMesh) o.material.color.set(0x9daec3);
      });
      const display = group(lap, 0, 1.469, -1.265);
      const pages = [0, 1].map((j) => screen(display, 4.008, 2.535, recipe(j), 0, 0, 0.008 * j));
      dot(lap, 0.028, off, 0, 2.815, -1.282);
      const source = v(1.599, -1.284, -0.34);
      const mic = v(-0.244, 1.37, -1.301);
      for (let j = 0; j < 11; j++)
        for (let x of [-2.009, 2.009])
          disk(lap, 0.014, 0.012, casing, x, 0.157, -0.314 + j * 0.056);
      contact(b, -0.215, -1.461, 0, 6.504, 4.83, 0.32);
      const fruit = put(b, apple, 1.154, -2.522, -0.92, 1.233);
      fruit.rotation.z = 0.195;
      contact(b, -2.522, -1.453, 1.233, 1.863, 1.56, 0.276);
      put(b, cup, 1.19, -2.966, -0.919, -0.325);
      contact(b, -2.935, -1.451, -0.325, 1.81, 1.67, 0.27);
      const { node, palm } = hand(b, arm, 2.703);
      const emit = waves(b, 4),
        echo = waves(b, 4, 0xd39300);
      const receiver = dot(b, 0.049, amber, ...mic.toArray());
      const aim = v();
      cuff(node, 1.04, -0.406);
      return (t, k, u) => {
        const wave = smooth(u, 0.15, 0.58),
          leave = smooth(u, 0.67, 0.955);
        const x = 2.734 - 1.314 * wave + 1.18 * leave;
        node.position.set(x, -1.103 + 0.179 * sin(u * PI) - 0.16 * leave, 1.586 + 0.107 * leave);
        node.rotation.set(
          -0.413 - 0.212 * wave,
          -0.337 - 0.292 * wave,
          0.188 + 0.402 * wave - 0.334 * leave,
        );
        aim.copy(palm).applyQuaternion(node.quaternion).add(node.position);
        const strength = smooth(u, 0.03, 0.21) * (1 - 0.98 * smooth(u, 0.631, 0.84));
        emit(source, aim, t * 1.26, 0.94 * strength, 0.582);
        echo(aim, mic, t * 1.42, 0.98 * strength, 0.438);
        receiver.scale.setScalar(1 + strength * (0.6 + 0.38 * sin(17 * t)));
        const slide = smooth(u, 0.473, 0.68);
        pages[0].visible = slide < 0.999;
        pages[1].visible = slide > 0.001;
        pages[1].material.opacity = slide;
        pages[1].renderOrder = 1;
      };
    },
  );
}

function optical() {
  let map;
  const shot = rig(
    10.55,
    7.18,
    0.495,
    -0.465,
    [0, 0, 0],
    [0, 0, 0],
    0.469,
    [],
    (b, _, mount, exit) => {
      const pivot = group(b);
      map = apartmentScan(pivot, true);
      return (t, k, u) => {
        const pull = smooth(u, 0.092, 0.635);
        const progress = smooth(u, 0.112, 0.915);
        const scale = Math.pow(15.7, 1 - pull);
        const { center, x, z } = map.pose(progress, {
          radius: smooth(u, 0.113, 0.251) * (3.62 / scale + 3.23 * smooth(u, 0.474, 0.727)),
          deploy: smooth(u, 0.108, 0.429),
          seat: k > 0.859,
        });
        // Follow the laser head until the apartment occupies the entire shot.
        pivot.scale.setScalar(scale);
        pivot.rotation.y = 0.18 * pull;
        pivot.position.set(
          -x * (1 - pull) * scale,
          -(0.058 * scale * (1 - pull) + 1.139 * pull),
          -z * (1 - pull) * scale,
        );
        pivot.position.applyAxisAngle(v(0, 1, 0), pivot.rotation.y);
        pivot.updateMatrix();
        mount.copy(center).applyMatrix4(pivot.matrix);
        exit.copy(mount);
      };
    },
  );
  shot.ready = shot.ready.then(() => map.ready);
  return shot;
}

function mechanical() {
  const shot = rig(1.535, 1.164, 0.184, -0.341, [0, 0, 0], [0, 0, 0], 0.022, [], laundry);
  shot.dockTilt = PI / 2 + 0.16;
  shot.dockYaw = 0.06;
  return shot;
}

function radio() {
  const shot = rig(4.395, 2.764, 0.216, -0.766, [0, 0, 0], [0, 0, 0], 0.108, [], radarPose);
  shot.dockTilt = 1.29;
  return shot;
}

// Accessories share the wrist's frame but use the same world units as the props.
function onHand(node, x = 0, y = 0, z = 0) {
  const s = 1 / node.scale.x;
  const accessory = group(node, x * s, y * s, z * s);
  accessory.scale.setScalar(s);
  return accessory;
}
function cuff(node, width, offset) {
  const unit = onHand(node, 0, offset, -0.044);
  const knit = mat(0x24405d, 0.87, 0);
  const hem = disk(unit, 0.5 * width, 0.36, knit);
  hem.scale.z = 0.77;
  for (const y of [-0.144, 0.092, 0.137]) {
    const seam = hoop(unit, 0.494 * width, 0.015, y > 0.12 ? brass : casing, 0, y, 0);
    seam.rotation.x = PI / 2;
    seam.scale.y = 0.77;
  }
  return unit;
}
function magnetic() {
  return rig(
    8.61,
    6.43,
    0.126,
    -0.21,
    [0.615, 0.1, 0.328],
    [-0.788, 0.157, -0.2],
    0.128,
    ['X85', handID],
    (b, [tablet, arm], mount, end) => {
      const slate = group(b, -1.42, 0.319, -0.681);
      slate.rotation.set(-0.088, 0.425, -0.055, 'YXZ');
      const glass = put(slate, tablet, 4.485, 0, 0, 0);
      glass.rotation.x = PI / 2;
      const canvas = pic(1024, 644, (c) => {
        plate(c, 0, 0, 1024, 644, 7, '#f2f7fb');
        for (let j = 0; j < 10; j++)
          for (let i = 0; i < 17; i++) circle(c, 80 + i * 54, 84 + j * 54, 2.6, '#b5cadf');
        for (let i = 0; i < 3; i++)
          circle(c, 69 + i * 66, 51, 15, ['#004b88', '#ffcb05', '#bdd2e6'][i]);
        plate(c, 841, 43, 131, 15, 7, '#d0e2ee');
      });
      screen(slate, 4.06, 2.555, canvas, 0, 0, 0.074);
      contact(b, -1.51, -1.671, -0.586, 5.25, 2.264, 0.23);
      const walker = hand(b, arm, 3.274, true),
        { node, p, q, tip } = walker;
      const wrist = cuff(node, 1.285, -0.442);
      box(wrist, 0.936, 0.426, 0.178, 0.085, casing, 0, 0, 0.444);
      const copper = mat(0xf38824, 0.29, 0.38);
      for (const x of [-0.296, 0, 0.296]) {
        for (let j = 0; j < 4; j++) hoop(wrist, 0.122 - j * 0.022, 0.009, copper, x, 0, 0.542);
        dot(wrist, 0.042, amber, x, 0, 0.553);
      }
      const ring = onHand(node, ...p.clone().lerp(q, 0.51).toArray());
      ring.quaternion.setFromUnitVectors(v(0, 1, 0), q.clone().sub(p).normalize());
      const center = p.clone().lerp(q, 0.51);
      disk(ring, 0.251, 0.31, casing);
      for (let j = -5; j <= 5; j++)
        hoop(ring, 0.258, 0.022, Math.abs(j) === 5 ? brass : copper, 0, j * 0.034, 0).rotation.x =
          PI / 2;
      const shape = new T.CatmullRomCurve3(
        [
          [-1.13, -0.762],
          [-0.963, 0.035],
          [-0.739, 0.787],
          [-0.463, 0.09],
          [-0.13, -0.311],
          [0.228, 0.101],
          [0.623, 0.743],
          [0.763, -0.012],
          [1.039, -0.576],
          [1.336, -0.502],
        ].map(([x, y]) => v(x, y - 0.076, 0.098)),
        false,
        'catmullrom',
        0.35,
      );
      const segments = shape.getSpacedPoints(60);
      const draw = segments.slice(1).map((p, i) => rod(slate, segments[i], p, 0.045, ink));
      const pen = dot(slate, 0.093, amber);
      const wavesToBand = waves(b, 3, 0x087fca);
      const path = v(),
        band = v(),
        reach = v();
      slate.updateMatrix();
      end.set(0.596, 0.475, 0.095).applyMatrix4(slate.matrix);
      return (t, k, u) => {
        const progress = smooth(u, 0.055, 0.82);
        shape.getPointAt(progress, path);
        pen.position.copy(path);
        draw.forEach((o, i) => (o.visible = (i + 0.51) / draw.length <= progress));
        node.rotation.set(
          -0.16 - 0.14 * sin(PI * u),
          -0.27 + 0.23 * progress,
          0.48 - 0.267 * progress,
        );
        // The fingertip traces the stroke, at a distance from the screen.
        reach.copy(tip).applyQuaternion(node.quaternion);
        node.position
          .set(1.183 + 0.58 * path.x, 1.383 + 0.761 * path.y, 0.989 + 0.18 * sin(t * 2))
          .sub(reach);
        mount.copy(center).applyQuaternion(node.quaternion).add(node.position);
        band.set(0, -0.442, 0.502).applyQuaternion(node.quaternion).add(node.position);
        wavesToBand(
          mount,
          band,
          t * 1.181,
          smooth(u, 0, 0.168) * (1 - smooth(u, 0.82, 0.974)),
          0.516,
        );
      };
    },
  );
}

function physiological() {
  return rig(
    8.744,
    6.558,
    0.036,
    0.064,
    [0, 0.18, 0.89],
    [0.164, 0.355, 0.381],
    0.267,
    ['HUM-hand_right'],
    (b, [arm], mount, end) => {
      const { node } = hand(b, arm, 3.716);
      const strap = onHand(node, 0, -0.504, -0.085);
      const band = mat(0x132a48, 0.64, 0);
      const belt = disk(strap, 0.832, 1.029, band);
      belt.scale.z = 0.814;
      for (const j of [-1, 1]) {
        const piping = hoop(strap, 0.832, 0.021, steel, 0, j * 0.463, 0);
        piping.rotation.x = PI / 2;
        piping.scale.y = 0.814;
      }
      const face = group(strap, 0, 0, 0.721);
      box(face, 1.333, 1.528, 0.336, 0.219, steel);
      box(face, 1.265, 1.457, 0.315, 0.207, casing, 0, 0, 0.069);
      const crown = disk(face, 0.121, 0.143, brass, 0.676, 0.237, -0.011);
      crown.rotation.z = PI / 2;
      const readout = group(face);
      readout.rotation.z = PI / 2;
      const dial = pic(496, 572, (c) => {
        plate(c, 0, 0, 496, 572, 89, '#061626');
        c.save();
        c.translate(109, 140);
        c.scale(2.69, 2.69);
        c.beginPath();
        c.moveTo(0, 17);
        c.bezierCurveTo(-39, -9, -11, -24, 0, -10);
        c.bezierCurveTo(11, -24, 39, -9, 0, 17);
        c.fillStyle = '#ff735e';
        c.fill();
        c.restore();
        text(c, 442, 171, 'PULSE', 76, '#fff', 650, 'right');
        text(c, 447, 454, 'BPM', 57, '#90f8d2', 520, 'right');
        text(c, 61, 465, '72', 173, '#fff', 660);
      });
      screen(readout, 1.348, 1.174, dial, 0, 0, 0.229);
      const path = [];
      for (let j = 0; j <= 48; j++) {
        const z = j / 48,
          beat = (z * 2) % 1;
        const value =
          Math.exp(-((beat - 0.231) ** 2) / 0.012) +
          0.353 * Math.exp(-((beat - 0.466) ** 2) / 0.02);
        path.push(v(-0.517 + 1.034 * z, 0.011 + 0.182 * value, 0.235));
      }
      const curve = path.slice(1).map((p, i) => rod(readout, path[i], p, 0.017, pulse));
      const tip = dot(readout, 0.031, solid(0x8effc9));
      const beams = Array.from({ length: 3 }, (_, i) => {
        const disk = hoop(face, 0.73, 0.022, transparent(0x0ca771, 0.75), 0, 0, -0.081);
        disk.rotation.z = i * 0.2;
        return disk;
      });
      const fine = contact(b, 0.2, -2.212, -0.374, 6.98, 3.713, 0.159);
      return (t, k, u) => {
        const beat = u * 3;
        const swing = 0.154 * sin(beat * tau);
        node.rotation.set(
          0.177 + 0.154 * sin(PI * u),
          -0.297 + 0.158 * cos(PI * u * 3),
          -1.179 + swing * 0.335,
          'ZYX',
        );
        node.position.set(-0.624 + 0.12 * cos(beat * tau), -0.065 + swing, 0.121 * sin(beat * PI));
        mount.set(0, -0.504, 0.884).applyQuaternion(node.quaternion).add(node.position);
        end.copy(mount);
        const i = Math.floor(((beat * 0.5 + 0.114) % 1) * 48);
        curve.forEach((s, j) => (s.visible = j < i || j > i + 6));
        tip.position.copy(path[i]);
        beams.forEach((a, j) => {
          const f = (beat + j / 3) % 1;
          a.scale.setScalar(0.872 + 0.957 * f);
          a.material.opacity = 0.69 * sin(PI * f);
        });
        fine.material.opacity = 0.178 - swing * 0.26;
      };
    },
  );
}

function multimodal() {
  const shot = rig(0.526, 0.387, 1.087, -0.145, [0, 0, 0], [0, 0, 0], 0.0195, [], findKeys);
  shot.dockTilt = PI / 2 + 0.08;
  shot.dockYaw = 0.184;
  return shot;
}

export function makeScene(id) {
  return { acoustic, optical, mechanical, radio, magnetic, physiological, multimodal }[id]();
}
