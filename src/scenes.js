// Sensing vignettes. The camera follows the sensor's physical mounting point.
// The colored paths and example outputs illustrate the inference, not measurements.
import * as T from 'three';
import { makeModel } from './models.js';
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
  gray,
  body,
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
  pipe,
  rod,
  fit,
  contact,
} from './studio.js';

const brass = mat(0xe5ac34, 0.28, 0.35),
  casing = mat(0x253244),
  steel = mat(0xa6b3c2, 0.3, 0.31),
  ink = solid(blue),
  amber = solid(maize),
  aqua = solid(0x1ab2d1),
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

function lockTexture(open) {
  return pic(460, 960, (c) => {
    const g = c.createLinearGradient(0, 0, 286, 944);
    g.addColorStop(0, '#052956');
    g.addColorStop(1, open ? '#167761' : '#305ece');
    plate(c, 0, 0, 460, 960, 44, g);
    c.strokeStyle = '#d5f3ff';
    c.lineWidth = 16;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(open ? 288 : 230, 321, 56, PI, 0);
    c.stroke();
    c.beginPath();
    c.moveTo(open ? 232 : 174, 321);
    c.lineTo(open ? 232 : 174, 374);
    c.stroke();
    plate(c, 139, 361, 180, 143, 23, '#f2f8ff');
    if (open) {
      c.strokeStyle = '#138270';
      c.beginPath();
      c.moveTo(187, 430);
      c.lineTo(218, 459);
      c.lineTo(273, 403);
      c.stroke();
    } else {
      circle(c, 230, 424, 21, '#16457e');
      plate(c, 220, 423, 20, 46, 8, '#16457e');
    }
    text(c, 230, 640, open ? 'Unlocked' : 'Face scan', 55, '#fff', 650, 'center');
    plate(c, 163, 913, 134, 9, 5, '#eef5ff');
  });
}
function optical() {
  return rig(
    7.378,
    5.28,
    0.111,
    -0.069,
    [-1.902, 1.257, 0.739],
    [1.308, 0.545, 0.548],
    0.041,
    ['P02', 'B05'],
    (b, [phone, bust], mount, exit) => {
      const device = group(b, -2.012, 0, 0.673);
      device.rotation.y = 0.884;
      put(device, phone, 1.574, 0, 0, 0);
      const lock = [0, 1].map((j) =>
        screen(device, 1.413, 2.998, lockTexture(j), 0, 0, 0.103 + j * 0.006),
      );
      const camera = box(device, 0.528, 0.118, 0.021, 0.031, off, 0, 1.366, 0.128);
      dot(device, 0.035, aqua, 0.148, 1.367, 0.147);
      const head = group(b, 1.44, -0.036, -0.361);
      head.rotation.y = -0.928;
      put(head, bust, 2.938, 0, 0, 0);
      head.updateMatrix();
      device.updateMatrix();
      mount.set(0.148, 1.365, 0.147).applyMatrix4(device.matrix);
      const scan = group(head);
      // Project true surface samples, so the dot grid follows cheeks and nose.
      const rays = new T.Raycaster(),
        grid = [];
      const subject = head.children[0];
      subject.updateMatrixWorld(true);
      const inv = new T.Matrix4().copy(head.matrixWorld).invert();

      for (let j = -8; j <= 9; j++)
        for (let i = -8; i <= 8; i++) {
          const a = v(i * 0.125, 0.357 + j * 0.128, 2.71).applyMatrix4(head.matrixWorld);
          rays.set(a, v(0, 0, -1).transformDirection(head.matrixWorld));
          const hit = rays.intersectObject(subject, true)[0];
          if (!hit) continue;
          const s = hit.point.clone().applyMatrix4(inv);
          s.z += 0.032;
          grid.push(s);
        }
      // One mesh for the complete dot pattern, also editable in the film.
      const dots = cloud(scan, grid, 0.023, solid(0x007baf));
      const raysGroup = group(b);
      for (const [x, y] of [
        [-0.73, 1.221],
        [0.69, 1.221],
        [0.68, -0.55],
        [-0.71, -0.55],
      ]) {
        let target = grid[0];
        for (const a of grid)
          if ((a.x - x) ** 2 + (a.y - y) ** 2 < (target.x - x) ** 2 + (target.y - y) ** 2)
            target = a;
        rod(
          raysGroup,
          mount,
          target.clone().applyMatrix4(head.matrix),
          0.009,
          transparent(0x1771bb, 0.56),
        );
      }
      const strip = box(head, 1.62, 0.025, 0.033, 0.006, aqua, 0, 0, 1.348);
      contact(b, 1.454, -1.968, -0.4, 4.921, 3.555, 0.196);
      contact(b, -1.903, -1.932, 0.674, 2.151, 2.2, 0.16);
      exit.set(0.04, 0.264, 1.127).applyMatrix4(head.matrix);
      return (t, k, u) => {
        const a = smooth(u, 0.085, 0.613);
        dots.visible = u > 0.07 && u < 0.866;
        dots.scale.setScalar(0.977 + 0.028 * a);
        strip.position.y = 1.393 - a * 1.98;
        strip.position.z = 1.181 + 0.193 * sin(a * PI);
        strip.visible = u > 0.072 && u < 0.576;
        raysGroup.visible = u > 0.048 && u < 0.624;
        lock[0].visible = u < 0.599;
        lock[1].visible = u >= 0.599;
      };
    },
  );
}
function cloud(parent, positions, radius, material) {
  const shape = new T.OctahedronGeometry(radius, 0);
  const a = shape.getAttribute('position'),
    verts = [];
  for (const p of positions)
    for (let i = 0; i < a.count; i++) verts.push(p.x + a.getX(i), p.y + a.getY(i), p.z + a.getZ(i));
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material);
}

function splitShoes(shoes) {
  let item;
  shoes.traverse((child) => {
    if (child.isMesh) item = child;
  });
  item.updateWorldMatrix(true, false);
  const g = (
    item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone()
  ).applyMatrix4(item.matrixWorld);
  const p = g.getAttribute('position');
  const out = [];
  for (const sign of [1, -1]) {
    const copy = new T.BufferGeometry();
    const ids = [];
    for (let i = 0; i < p.count; i += 3)
      if ((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) * sign >= 0) ids.push(i, i + 1, i + 2);
    for (const name of ['position', 'normal', 'uv']) {
      const source = g.getAttribute(name);
      if (!source) continue;
      const data = [];
      for (const j of ids)
        for (let n = 0; n < source.itemSize; n++) data.push(source.getComponent(j, n));
      copy.setAttribute(name, new T.Float32BufferAttribute(data, source.itemSize));
    }
    copy.computeBoundingBox();
    const c = copy.boundingBox.getCenter(v());
    copy.translate(-c.x, -copy.boundingBox.min.y, -c.z);
    const shoe = new T.Mesh(copy, item.material);
    out.push(shoe);
  }
  return out;
}
function mechanical() {
  return rig(
    8.31,
    5.868,
    0.446,
    -0.887,
    [0.834, 0.13, -0.228],
    [0.634, -0.412, 1.138],
    0.068,
    ['OBJ-sneakers', 'S3D-mpu6050_gy521'],
    (b, [pair, imu], mount, target) => {
      const shoes = splitShoes(pair);
      const feet = shoes.map((obj, j) => {
        const foot = group(b);
        obj.scale.setScalar(13.747);
        foot.add(obj);
        const tag = box(foot, 0.736, 0.128, 0.59, 0.053, steel, 0, 1.155, 0.156);
        tag.rotation.x = 0.426;
        const board = put(foot, j ? imu.clone() : imu, 0.658, 0, 1.296, 0.224);
        board.rotation.x = 0.426;
        const pulse = hoop(b, 0.885, 0.025, transparent(signal, 0.92));
        pulse.rotation.x = -PI / 2;
        return { foot, pulse, shadow: contact(b, 0, -1.383, 0, 2.81, 5.05, 0.32) };
      });
      const dial = group(b, -1.755, 1.821, -1.129);
      dial.rotation.set(-0.25, 0.744, 0, 'YXZ');
      const values = [0, 1, 2, 3, 4].map((j) =>
        screen(
          dial,
          2.31,
          0.855,
          pic(524, 194, (c) => {
            plate(c, 0, 0, 524, 194, 72, '#06274c');
            text(c, 57, 136, String(j).padStart(2, '0'), 122, '#ffcb05', 680);
            text(c, 250, 119, 'STEPS', 59, '#f4faff', 650);
          }),
          0,
          0,
          0.001 * j,
        ),
      );
      return (t, k, u) => {
        const cycle = u * 2.06;
        for (const [j, { foot, pulse, shadow }] of feet.entries()) {
          const theta = tau * cycle + j * PI;
          const raise = Math.max(0, sin(theta));
          const step = 0.882 * cos(theta);
          foot.position.set(j ? -1.055 : 1.055, -1.352 + 0.729 * raise, step);
          foot.rotation.x = 0.444 * raise * -cos(theta);
          foot.rotation.z = 0.056 * sin(theta);
          foot.updateMatrix();
          shadow.position.x = pulse.position.x = foot.position.x;
          shadow.position.z = step;
          shadow.material.opacity = 0.34 - 0.18 * raise;
          const wave = (cycle + 0.5 + j * 0.5) % 1;
          pulse.position.set(foot.position.x, -1.337, foot.position.z - 0.57);
          pulse.scale.setScalar(0.45 + 3.19 * wave);
          pulse.visible = wave < 0.361 && cycle > 0.481;
          pulse.material.opacity = 0.94 * (1 - smooth(wave, 0.1, 0.36));
          if (!j) {
            mount.set(0, 1.393, 0.25).applyMatrix4(foot.matrix);
            target.copy(mount);
          }
        }
        values.forEach((l, j) => (l.visible = j === Math.min(4, Math.floor(cycle * 2))));
      };
    },
  );
}

function radio() {
  return rig(
    9.61,
    7.263,
    0.461,
    -0.248,
    [0.493, 0.089, 0.344],
    [1.279, 0.399, -0.764],
    0.073,
    [handID, 'S3D-ti_xwr1843boost'],
    (b, [arm, board], mount, end) => {
      // A compact speaker with a woven enclosure and a level indicator.
      const speaker = group(b, -1.856, -0.107, -0.266);
      const weave = pic(480, 232, (c) => {
        c.fillStyle = '#253e59';
        c.fillRect(0, 0, 480, 232);
        for (let row = 0; row < 29; row++)
          for (let col = 0; col < 60; col++) {
            const x = col * 8 + (row % 2) * 4,
              y = 4 + row * 8;
            circle(c, x, y + 0.72, 2.8, '#436280');
            circle(c, x, y, 2.6, '#0b2137');
          }
      }).map;
      weave.wrapS = T.RepeatWrapping;
      weave.repeat.x = 2;
      const fabric = mat(0xefeef7, 0.8, 0);
      fabric.map = weave;
      disk(speaker, 1.372, 2.648, fabric);
      disk(speaker, 1.365, 0.116, casing, 0, 1.337, 0);
      disk(speaker, 1.363, 0.184, casing, 0, -1.336, 0);
      disk(speaker, 1.293, 0.125, steel, 0, 1.407, 0);
      disk(speaker, 1.25, 0.092, ink, 0, 1.454, 0);
      const glow = hoop(speaker, 1.106, 0.037, solid(0x3be5ff), 0, 1.511, 0);
      glow.rotation.x = PI / 2;
      const touch = pic(256, 256, (c) => {
        c.lineWidth = 9;
        c.strokeStyle = '#ebf8ff';
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(44, 128);
        c.lineTo(77, 128);
        c.moveTo(179, 128);
        c.lineTo(212, 128);
        c.moveTo(195.5, 111.5);
        c.lineTo(195.5, 144.5);
        c.stroke();
        circle(c, 128, 128, 10, '#ffcb05');
      });
      screen(speaker, 2.114, 2.114, touch, 0, 1.508, 0).rotation.x = -PI / 2;
      contact(b, -1.856, -1.628, -0.266, 4.732, 4.26, 0.23);
      const panel = group(b, 1.715, 0.293, -0.672);
      panel.rotation.y = -0.164;
      box(panel, 3.665, 2.223, 0.163, 0.121, casing);
      box(panel, 3.481, 2.07, 0.192, 0.091, off);
      const bars = Array.from({ length: 12 }, (_, j) =>
        box(
          panel,
          0.128,
          0.171 + j * 0.086,
          0.04,
          0.019,
          mat(j < 4 ? 0x3186c3 : 0xffcb05),
          -0.618 + j * 0.179,
          -0.479 + j * 0.043,
          0.112,
        ),
      );
      const glyph = screen(
        panel,
        0.911,
        0.817,
        pic(240, 208, (c) => {
          c.fillStyle = 'white';
          c.beginPath();
          c.moveTo(14, 65);
          c.lineTo(59, 65);
          c.lineTo(113, 26);
          c.lineTo(113, 183);
          c.lineTo(59, 142);
          c.lineTo(14, 142);
          c.fill();
          c.strokeStyle = '#70ccef';
          c.lineWidth = 13;
          for (const r of [48, 86]) {
            c.beginPath();
            c.arc(117, 103, r, -0.78, 0.78);
            c.stroke();
          }
        }),
        -1.167,
        0,
        0.135,
      );
      box(b, 3.805, 0.373, 1.484, 0.181, steel, 1.653, -0.975, -0.062);
      const tx = put(b, board, 0.104, 1.553, -0.719, 0.169);
      tx.rotation.z = -PI / 2;
      mount.set(1.553, -0.689, 0.169);
      const { node, tip } = hand(b, arm, 2.906, true);
      cuff(node, 1.1, -0.406);
      const ping = waves(b, 4, signal),
        aim = v();
      contact(b, 0, -1.782, 0, 8.249, 4.324, 0.202);
      return (t, k, u) => {
        const sweep = smooth(u, 0.094, 0.693);
        glow.material.color.setRGB(0.03, 0.33 + 0.44 * sweep, 0.84 + 0.16 * sin(t * 12));
        node.position.set(2.447 + 0.383 * sweep, -1.303, 1.911);
        node.rotation.set(-0.453, -0.225, 0.777 - 0.293 * sweep);
        aim.copy(tip).applyQuaternion(node.quaternion).add(node.position);
        ping(
          mount,
          aim,
          t * 1.257,
          0.93 * smooth(u, 0.029, 0.174) * (1 - smooth(u, 0.702, 0.882)),
          0.593,
        );
        bars.forEach((bar, j) => (bar.visible = j < 4 + Math.round(sweep * 6)));
        panel.updateMatrix();
        end.set(0.7, 0.028, 0.138).applyMatrix4(panel.matrix);
      };
    },
  );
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
  const shot = rig(
    8.226,
    6.17,
    0.122,
    -0.135,
    [-1.445, 0.911, 1.339],
    [0.82, 0.31, 0.3],
    0.62,
    ['B05'],
    (b, [bust], mount, end) => {
      const head = group(b, -1.529, 0.061, 0.036);
      put(head, bust, 3.137, 0, 0, 0);
      const device = makeModel('multimodal');
      const glasses = group(head, 0, 0.493, 0.654);
      glasses.add(device.root);
      glasses.scale.setScalar(0.635);
      device.pose(0, 0, PI / 2, 0);
      device.root.rotation.z = 0;
      const cue = device.root.children[3];
      // Look toward a reading lamp. The lens cue precedes the light command.
      const lamp = group(b, 2.011, -0.022, -0.483);
      const shade = group(lamp, -0.224, 0.936, 0.146);
      shade.rotation.x = -0.294;
      const lacquer = mat(0x0a335f, 0.24, 0.54);
      const gold = mat(0xe5ac47, 0.23, 0.64);
      disk(lamp, 1.127, 0.128, casing, 0.306, -1.928, 0);
      disk(lamp, 1.105, 0.09, gold, 0.306, -1.853, 0);
      disk(lamp, 1.064, 0.081, lacquer, 0.306, -1.788, 0);
      disk(lamp, 0.087, 3.262, gold, 0.862, -0.132, -0.016);
      disk(lamp, 0.103, 1.821, lacquer, 0.862, -0.724, -0.016);
      const a = v(0.862, 1.489, -0.016),
        bent = v(0.329, 1.768, 0.085),
        top = v(-0.224, 1.45, -0.009);
      rod(lamp, a, bent, 0.065, gold);
      rod(lamp, bent, top, 0.065, gold);
      for (const pt of [a, bent, top]) dot(lamp, 0.124, gold, ...pt.toArray());
      mesh(shade, new T.CylinderGeometry(0.468, 1.036, 1.037, 72), lacquer);
      disk(shade, 0.332, 0.103, gold, 0, 0.529, 0);
      disk(shade, 1.043, 0.06, gold, 0, -0.536, 0);
      const bulb = solid(0xa5b9c7);
      disk(shade, 1.006, 0.04, bulb, 0, -0.571, 0);
      const diffuser = dot(shade, 0.463, bulb, 0, -0.539, 0);
      diffuser.scale.y = 0.36;
      const light = new T.PointLight(0xffda97, 0, 3.63, 1.6);
      lamp.add(light);
      light.position.set(-0.224, 0.021, 0.392);
      const lightCone = transparent(0xffd775, 0);
      mesh(
        lamp,
        new T.CylinderGeometry(0.936, 1.359, 2.112, 64, 1, true),
        lightCone,
        -0.224,
        -0.728,
        0.365,
      );
      contact(b, -1.047, -2.079, 0.12, 5.377, 3.64, 0.216);
      contact(b, 2.241, -2.081, -0.535, 3.819, 2.927, 0.32);
      const aim = v(1.84, 0.667, 0.652),
        sight = v(),
        loc = v();
      const ray = rod(b, v(), v(0, 1, 0), 0.013, transparent(0x036cb8, 0.76));
      const signalRing = hoop(shade, 1.055, 0.018, transparent(0x009cff, 0.83), 0, -0.549, 0);
      signalRing.rotation.x = PI / 2;
      const cold = new T.Color(0xa5b9c7),
        warm = new T.Color(0xffe09d);
      return (t, k, u) => {
        const turn = smooth(u, 0.028, 0.496);
        head.rotation.y = 0.351 + 0.546 * turn - 0.251 * smooth(u, 0.591, 0.951);
        head.rotation.x = 0.036 - 0.153 * turn;
        head.updateMatrix();
        glasses.visible = k >= 0.823;
        mount.set(0, 0.493, 0.654).applyMatrix4(head.matrix);
        end.set(0.694, 0.554, 1.411).applyMatrix4(head.matrix);
        sight.set(-1.286, 0.851, 1.492).applyMatrix4(head.matrix);
        loc.copy(aim).sub(sight);
        ray.position.lerpVectors(sight, aim, 0.5);
        ray.scale.y = loc.length();
        ray.quaternion.setFromUnitVectors(v(0, 1, 0), loc.normalize());
        ray.visible = u > 0.232 && u < 0.643;
        const power = smooth(u, 0.444, 0.552);
        light.intensity = power * 7.2;
        bulb.color.lerpColors(cold, warm, power);
        lightCone.opacity = 0.128 * power;
        signalRing.material.opacity =
          0.88 * smooth(u, 0.278, 0.435) * (1 - smooth(u, 0.529, 0.736));
        signalRing.scale.setScalar(1 + 0.21 * power);
        cue.visible = u > 0.533;
        cue.position.x = 0.117 * sin(t * 4.57);
      };
    },
  );
  shot.dockTilt = PI / 2 + 0.08;
  shot.dockYaw = 0.184;
  return shot;
}

export function makeScene(id) {
  return { acoustic, optical, mechanical, radio, magnetic, physiological, multimodal }[id]();
}
