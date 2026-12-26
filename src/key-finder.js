// An eyeglass view of an entryway tray. Model coordinates are in meters.
// X/Y lie in the tray, Z is the height above its lining.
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
  hoop,
  contact,
} from './studio.js';
import { readout, rounded, series } from './demo-geometry.js';

const brass = mat(0xe8b151, 0.238, 0.363);
const edge = mat(0xffdb83, 0.23, 0.306);
const silver = mat(0xbdcee0, 0.33, 0.354);
const oxblood = mat(0x8d4427, 0.672, 0.016);
const navy = mat(0x0e2b47, 0.91, 0);
const ring = v(0.061, 0.019, 0.013);

function extrude(parent, shape, height, bevel, material, x, y, z) {
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 12,
  });
  return mesh(parent, geometry, material, x, y, z + bevel);
}
function opening(shape, x, y, r) {
  const hole = new T.Path();
  hole.absarc(x, y, r, 0, tau, true);
  shape.holes.push(hole);
}
function surround(parent, w, h, r, thickness, material, z, height, b) {
  const outer = rounded(w, h, r);
  const inner = rounded(w - 2 * thickness, h - 2 * thickness, r - thickness);
  outer.holes.push(inner);
  return extrude(parent, outer, height, b, material, 0, 0, z);
}

function seam(parent, width, height, radius, z, n, material) {
  const path = rounded(width, height, radius);
  const points = path.getSpacedPoints(n);
  const dash = series(
    parent,
    new T.BoxGeometry((path.getLength() * 0.58) / n, 0.00072, 0.00053),
    material,
    n,
  );
  const m = new T.Matrix4();
  for (let i = 0; i < n; i++) {
    const a = points[i],
      b = points[i + 1];
    m.makeRotationZ(Math.atan2(b.y - a.y, b.x - a.x));
    m.setPosition((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, z);
    dash.setMatrixAt(i, m);
  }
}

function tray(top) {
  // A laminated oak edge, a thin chamfer and a recessed felt liner.
  const walnut = mat(0x976037, 0.54, 0.016);
  const oak = mat(0xd19864, 0.49, 0.03);
  const lining = mat(0x173957, 0.94, 0.008);
  extrude(top, rounded(0.414, 0.261, 0.041), 0.016, 0.003, walnut, 0, 0, -0.017);
  surround(top, 0.415, 0.262, 0.04, 0.0115, oak, -0.01, 0.024, 0.0024);
  surround(top, 0.405, 0.252, 0.036, 0.0016, brass, 0.0131, 0.00097, 0.00027);
  extrude(top, rounded(0.39, 0.237, 0.028), 0.004, 0.001, lining, 0, 0, -0.004);
  seam(top, 0.38, 0.227, 0.024, 0.0005, 146, mat(0x667c8d, 0.8, 0.02));
}

function wallet(top) {
  const holder = group(top, -0.114, -0.002, 0.0006);
  holder.name = 'Card case';
  holder.rotation.z = 0.124;
  const leather = mat(0x966049, 0.66, 0.01);
  const trim = mat(0x64392a, 0.73, 0.01);
  extrude(holder, rounded(0.111, 0.094, 0.01), 0.008, 0.0016, trim, 0, 0, 0);
  extrude(holder, rounded(0.107, 0.09, 0.008), 0.004, 0.0013, leather, 0, 0, 0.006);
  // Two overlapping card edges help disambiguate the non-target object.
  for (let i = 0; i < 2; i++) {
    const card = group(holder, 0, 0.026 - i * 0.013, 0.01 + 0.002 * i);
    extrude(
      card,
      rounded(0.096, 0.053, 0.005),
      0.0016,
      0.0004,
      i ? mat(0x6fa7b6, 0.55, 0.025) : mat(0xe7dfce, 0.6, 0.0),
      0,
      0,
      0,
    );
    box(card, 0.04, 0.002, 0.0007, 0.0002, i ? navy : brass, -0.018, 0.018, 0.0017);
  }
  const pocket = new T.Shape();
  pocket.moveTo(-0.053, 0.017);
  pocket.lineTo(-0.032, 0.017);
  pocket.bezierCurveTo(-0.024, 0.004, 0.024, 0.004, 0.032, 0.017);
  pocket.lineTo(0.053, 0.017);
  pocket.lineTo(0.053, -0.037);
  pocket.quadraticCurveTo(0.053, -0.045, 0.045, -0.045);
  pocket.lineTo(-0.045, -0.045);
  pocket.quadraticCurveTo(-0.053, -0.045, -0.053, -0.037);
  pocket.lineTo(-0.053, 0.017);
  extrude(holder, pocket, 0.004, 0.001, leather, 0, 0, 0.0136);
  const stitch = mat(0xe2bd89, 0.8, 0);
  const stitches = series(holder, new T.BoxGeometry(0.0026, 0.00068, 0.0007), stitch, 20);
  const m = new T.Matrix4();
  for (let i = 0; i < 20; i++)
    stitches.setMatrixAt(i, m.makeTranslation((i - 9.5) * 0.0048, -0.04, 0.0177));
  return holder;
}

function key(parent, angle, length, primary) {
  const handle = group(parent, 0.025 * cos(angle), 0.025 * sin(angle), primary ? 0.008 : 0.0034);
  handle.name = primary ? 'Brass house key' : 'Nickel key';
  handle.rotation.z = angle;
  const alloy = primary ? brass : silver;
  const shadow = primary ? mat(0x9a6223, 0.4, 0.21) : mat(0x6a8195, 0.4, 0.21);
  const shape = new T.Shape();
  shape.moveTo(-0.01, -0.009);
  shape.quadraticCurveTo(-0.01, -0.018, -0.001, -0.018);
  shape.lineTo(0.016, -0.018);
  shape.lineTo(0.027, -0.011);
  shape.lineTo(0.029, -0.0075);
  shape.lineTo(0.035, -0.0075);
  shape.lineTo(0.035, -0.0057);
  shape.lineTo(length - 0.005, -0.0057);
  shape.lineTo(length, -0.002);
  shape.lineTo(length, 0.001);
  // Cut the unique serrations directly into the blade profile.
  const cuts = primary
    ? [0.0048, 0.0024, 0.0062, 0.0049, 0.0019, 0.0057, 0.0029, 0.0043]
    : [0.0057, 0.0036, 0.0025, 0.0058, 0.0021, 0.0048, 0.0051, 0.0023];
  const increment = (length - 0.043) / cuts.length;
  cuts.forEach((h, i) => {
    const x = length - 0.003 - increment * i;
    shape.lineTo(x, h);
    shape.lineTo(x - increment * 0.34, h);
  });
  shape.lineTo(0.037, 0.0063);
  shape.lineTo(0.036, 0.009);
  shape.lineTo(0.028, 0.009);
  shape.lineTo(0.025, 0.013);
  shape.lineTo(0.016, 0.018);
  shape.lineTo(-0.001, 0.018);
  shape.quadraticCurveTo(-0.01, 0.018, -0.01, 0.009);
  shape.lineTo(-0.01, -0.009);
  opening(shape, 0.001, 0, 0.0063);
  extrude(handle, shape, 0.0036, 0.00048, alloy, 0, 0, 0);
  hoop(handle, 0.0078, 0.00074, primary ? edge : shadow, 0.001, 0, 0.00361);
  const link = hoop(handle, 0.008, 0.00102, primary ? edge : silver, -0.006, 0, 0.0054);
  link.rotation.x = PI / 2;
  box(
    handle,
    length - 0.042,
    0.00166,
    0.00052,
    0.00022,
    shadow,
    (0.034 + length - 0.008) * 0.5,
    -0.0028,
    0.00368,
  );
  for (let j = 0; j < 3; j++)
    box(
      handle,
      0.0009,
      0.018 - j * 0.002,
      0.00063,
      0.00027,
      shadow,
      0.011 + j * 0.0038,
      0,
      0.00377,
    );
  // Feathered contact beneath the metal is separate from the polished bevel.
  const shade = mesh(
    handle,
    new T.ShapeGeometry(shape),
    transparent(0x00182e, 0.51),
    0.001,
    -0.002,
    0.00048 - handle.position.z,
  );
  shade.renderOrder = -1;
}

function keySet() {
  const cluster = group(null, ring.x, ring.y, 0);
  cluster.name = 'Key cluster';
  key(cluster, -1.182, 0.096, false);
  key(cluster, -0.414, 0.104, true);
  const coil = [];
  for (let i = 0; i <= 140; i++) {
    const u = i / 140,
      a = tau * 1.89 * u - 1.7;
    // The band passes through all three holes, rising between them.
    coil.push(
      v(0.025 * cos(a), 0.025 * sin(a), 0.0115 + 0.0024 * (u - 0.5) + 0.0022 * cos(a - 0.3)),
    );
  }
  const band = mesh(
    cluster,
    new T.TubeGeometry(new T.CatmullRomCurve3(coil), 148, 0.0019, 10),
    edge,
  );
  band.name = 'Split ring';
  const tab = group(cluster, -0.021, 0.013, 0.005);
  tab.name = 'Amber key fob';
  tab.rotation.z = 2.602;
  const shape = new T.Shape();
  shape.moveTo(-0.01, 0);
  shape.bezierCurveTo(-0.01, -0.013, 0.017, -0.025, 0.035, -0.026);
  shape.bezierCurveTo(0.072, -0.026, 0.072, 0.026, 0.035, 0.026);
  shape.bezierCurveTo(0.017, 0.025, -0.01, 0.013, -0.01, 0);
  opening(shape, 0, 0, 0.0052);
  extrude(tab, shape, 0.0048, 0.00125, oxblood, 0, 0, 0);
  const amber = mat(0xffa316, 0.43, 0.043);
  amber.emissive.set(0xf79404);
  const leather = extrude(tab, shape, 0.0032, 0.00125, amber, 0, 0, 0.00485);
  leather.name = 'Amber leather';
  hoop(tab, 0.00624, 0.0017, edge, 0, 0, 0.00849);
  // Blind-embossed outline, with a tiny brass stud in the tip.
  const edgePath = shape.getSpacedPoints(82);
  const line = new T.CatmullRomCurve3(
    edgePath.slice(0, -1).map((q) => v(0.028 + (q.x - 0.028) * 0.911, q.y * 0.89, 0.00812)),
    true,
  );
  mesh(tab, new T.TubeGeometry(line, 96, 0.00057, 5, true), mat(0xb76109, 0.6, 0.07));
  const seal = hoop(tab, 0.0088, 0.0011, edge, 0.035, 0.001, 0.00808);
  seal.scale.y = 0.94;
  box(tab, 0.0016, 0.008, 0.001, 0.00034, oxblood, 0.037, 0, 0.00862);
  return { cluster, amber };
}

// Short corner arms leave the object unobscured after recognition.
function viewfinder(root) {
  const frame = group(root, 0, 0, 0.263);
  frame.name = 'Tracked key bounds';
  const mint = solid(0x4aface),
    outline = solid(0x063851);
  const arms = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const corner = group(frame);
      corner.name = 'AR corner';
      for (const [radius, color, z] of [
        [0.0056, outline, 0],
        [0.0032, mint, 0.0015],
      ]) {
        box(corner, 0.026, radius, 0.0008, 0.0003, color, -sx * (0.013 - radius / 2), 0, z);
        box(corner, radius, 0.026, 0.0008, 0.0003, color, 0, -sy * (0.013 - radius / 2), z);
      }
      arms.push({ corner, sx, sy });
    }
  const badge = group(frame, 0, 0, 0.003);
  badge.name = 'Keys found';
  mesh(badge, new T.ShapeGeometry(rounded(0.103, 0.034, 0.016)), solid(0x052f49));
  const words = readout(badge, 0.086, 0.026, 0xffffff, 0, 0, 0.001, (c, w, h) => {
    c.beginPath();
    c.strokeStyle = '#47f9c0';
    c.lineWidth = 24;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.moveTo(12, h * 0.54);
    c.lineTo(55, h * 0.75);
    c.lineTo(126, h * 0.245);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '700 151px Inter, Arial, sans-serif';
    c.fillText('KEYS', 180, h * 0.777);
  });
  words.update();
  const searching = new T.Color(0x99e3ff),
    locked = new T.Color(0x40ffd5);
  return (action, x, y, w, h, found) => {
    frame.visible = action > 0.03;
    const easeIn = smooth(action, 0.03, 0.12);
    frame.position.set(x, y, 0.263);
    for (const { corner, sx, sy } of arms) {
      corner.position.set((sx * w) / 2, (sy * h) / 2, 0);
      corner.scale.setScalar(easeIn);
    }
    mint.color.lerpColors(searching, locked, found);
    badge.visible = found > 0.03;
    badge.position.set(0, h / 2 + 0.016 + 0.013 * found, 0.003);
    badge.scale.setScalar(found);
  };
}

function scanner(surface) {
  const wand = group(surface, 0, 0, 0.041);
  wand.name = 'Search sweep';
  const plane = new T.PlaneGeometry(0.043, 0.218);
  plane.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      [0.08, 0.76, 1, 0, 0.08, 0.76, 1, 0.39, 0.08, 0.76, 1, 0, 0.08, 0.76, 1, 0.39],
      4,
    ),
  );
  const trail = mesh(
    wand,
    plane,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
    -0.0215,
    0,
    0,
  );
  trail.renderOrder = 4;
  box(wand, 0.0019, 0.218, 0.0008, 0.00025, solid(0x53ecfa));
  return (action) => {
    const on = smooth(action, 0.015, 0.08) * (1 - smooth(action, 0.425, 0.505));
    wand.visible = on > 0.003;
    wand.position.x = -0.187 + 0.372 * smooth(action, 0.01, 0.515);
    wand.scale.y = on;
  };
}

export function findKeys(base, _assets, mount, target) {
  const surface = group(base, 0, -0.013, 0);
  surface.rotation.x = -PI / 2;
  tray(surface);
  const cardCase = wallet(surface);
  const { cluster, amber } = keySet();
  // Compute physical bounds once; then project the corners through the head
  // pose each frame, including the moving viewpoint after recognition.
  const bounds = new T.Box3().setFromObject(cluster, true);
  const corners = [];
  for (const x of [bounds.min.x, bounds.max.x])
    for (const y of [bounds.min.y, bounds.max.y])
      for (const z of [bounds.min.z, bounds.max.z]) corners.push(v(x, y, z));
  surface.add(cluster);
  // Shadows stay on the tray's XY plane as the wearer turns.
  contact(surface, 0, -0.007, -0.018, 0.58, 0.392, 0.33).rotation.x = 0;
  contact(cardCase, 0, 0, 0.0001, 0.179, 0.164, 0.48).rotation.x = 0;
  const project = new T.Matrix4(),
    pt = v(),
    center = v(),
    focus = v(),
    span = v(),
    scope = new T.Box3();
  const scan = scanner(surface),
    trace = viewfinder(base.parent);
  const beacon = hoop(base.parent, 0.033, 0.00135, transparent(0x4cffee, 1), 0, 0, 0.215);
  beacon.name = 'Retrieval pulse';
  return (time, _progress, action) => {
    const seek = smooth(action, 0.211, 0.476),
      found = smooth(action, 0.481, 0.588);
    surface.position.x = 0.015 * (1 - 2 * seek) + 0.0035 * sin(1.8 * time);
    surface.rotation.z = -0.067 + 0.104 * seek + 0.018 * sin(time * 2.6);
    surface.updateMatrix();
    base.updateMatrix();
    mount.copy(ring).applyMatrix4(surface.matrix);
    target.copy(mount);
    project.multiplyMatrices(base.matrix, surface.matrix);
    scope.makeEmpty();
    for (const corner of corners) scope.expandByPoint(pt.copy(corner).applyMatrix4(project));
    scope.getCenter(center);
    scope.getSize(span);
    const search = pt.copy(cardCase.position).applyMatrix4(project);
    center.lerp(search, 1 - seek);
    const padding = 0.028 - 0.014 * found;
    trace(
      action,
      center.x,
      center.y,
      0.139 * (1 - seek) + seek * (span.x + padding),
      0.121 * (1 - seek) + seek * (span.y + padding),
      found,
    );
    scan(action);
    const pulse = (action - 0.492) * 4.54;
    beacon.visible = pulse > 0 && pulse < 1;
    focus.copy(ring).applyMatrix4(project);
    beacon.position.set(focus.x, focus.y, 0.215);
    if (beacon.visible) {
      beacon.scale.setScalar(0.79 + 0.8 * pulse);
      beacon.material.opacity = 0.96 * sin(PI * pulse);
    }
    amber.emissiveIntensity = 0.062 + 0.338 * found;
  };
}
