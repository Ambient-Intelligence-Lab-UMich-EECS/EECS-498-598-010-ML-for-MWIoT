// The accelerometer is rigidly attached to the housing of a front-loader.
// Dimensions are in meters. The display is an illustrative kinematic model.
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
  group,
  mesh,
  box,
  dot,
  hoop,
  contact,
} from './studio.js';
import { series, rounded, readout, ribbon } from './demo-geometry.js';

const START = 4.3;
const RAMP = 3.83;
const G = 9.80665;
const tag = v(0.229, 0.654, 0.327);
const axisY = 0.391;
const floor = -0.443;
const originX = -0.309;

// Integrate speed to get shaft phase. Differentiate the displacement twice
// for the displayed acceleration, including the changing frequency and
// amplitude. This stays phase-locked at any playback rate or scrub position.
export function spin(time) {
  const t = time - START,
    s = Math.max(0, Math.min(1, t / RAMP));
  const step = s ** 3 * (10 + s * (-15 + 6 * s));
  const area = s ** 4 * (2.5 + s * (-3 + s));
  const rate = (30 * s * s * (1 - s) ** 2) / RAMP;
  const curvature = (60 * s * (2 * s * s - 3 * s + 1)) / (RAMP * RAMP);
  const angle = tau * (2 * t + 2 * RAMP * area + 2 * Math.max(0, t - RAMP));
  const hz = 2 + 2 * step,
    omega = tau * hz;
  const amplitude = 0.0048 + 0.00235 * step;
  const x = amplitude * cos(angle);
  const ax =
    (0.00235 * curvature - amplitude * omega * omega) * cos(angle) -
    (2 * 0.00235 * rate * omega + amplitude * tau * 2 * rate) * sin(angle);
  return { angle, hz, x, ax };
}

const steel = mat(0xa1b2c2, 0.255, 0.61);
const lightSteel = mat(0xe1e9ef, 0.27, 0.42);
const enamel = mat(0xf7f9fc, 0.37, 0.034);
const gasket = mat(0x142536, 0.61, 0);
const inset = mat(0x617991, 0.48, 0.21);
const graphite = mat(0x0a223e, 0.37, 0.09);
const light = solid(0x31f4e4);
const gold = solid(0xffc646);

function wheel(p, r, d, material, x, y, z) {
  const obj = mesh(p, new T.CylinderGeometry(r, r, d, 64), material, x, y, z);
  obj.rotation.x = PI / 2;
  return obj;
}

function rim(parent, profile, material) {
  const shape = new T.LatheGeometry(
    profile.map(([r, z]) => new T.Vector2(r, z)),
    96,
  );
  return mesh(parent, shape.rotateX(PI / 2), material, 0, axisY, 0);
}

function door(body) {
  // The aperture is a through-hole. Laundry and baffles are behind the glass
  // and inside the drum rather than printed on the front of the appliance.
  const panel = rounded(0.589, 0.657, 0.013);
  const opening = new T.Path();
  opening.absarc(0, 0, 0.205, 0, tau, true);
  panel.holes.push(opening);
  const front = new T.ExtrudeGeometry(panel, {
    depth: 0.019,
    bevelSize: 0.002,
    bevelThickness: 0.0015,
    bevelSegments: 2,
    curveSegments: 24,
  });
  mesh(body, front, enamel, 0, axisY, 0.271);
  rim(
    body,
    [
      [0.257, 0.288],
      [0.258, 0.298],
      [0.252, 0.308],
      [0.242, 0.311],
      [0.205, 0.307],
      [0.202, 0.281],
    ],
    gasket,
  );
  rim(
    body,
    [
      [0.253, 0.301],
      [0.253, 0.309],
      [0.248, 0.32],
      [0.232, 0.326],
      [0.224, 0.327],
      [0.222, 0.321],
    ],
    steel,
  );
  hoop(body, 0.254, 0.0025, lightSteel, 0, axisY, 0.307);
  hoop(body, 0.23, 0.0023, lightSteel, 0, axisY, 0.326);
  rim(
    body,
    [
      [0.226, 0.323],
      [0.222, 0.328],
      [0.209, 0.328],
      [0.2, 0.319],
      [0.191, 0.292],
      [0.191, 0.253],
    ],
    graphite,
  );
  hoop(body, 0.197, 0.003, inset, 0, axisY, 0.31);

  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 normalView;
      varying vec2 local;
      void main(){
        normalView=normalMatrix*normal;
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 normalView;
      varying vec2 local;
      void main(){
        vec3 n=normalize(normalView);
        float r=length(local);
        float rim=pow(1.-clamp(n.z,0.,1.),2.);
        float light=smoothstep(.31,.38,local.y-.47*local.x)
                     *(1.-smoothstep(.66,.89,local.y-.47*local.x));
        float edge=smoothstep(.81,1.,r);
        vec3 c=vec3(.003,.024,.078)+vec3(.076,.162,.21)*rim
             +vec3(.20,.34,.44)*light;
        gl_FragColor=vec4(c,.28+.39*edge+.12*rim);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.SphereGeometry(1, 72, 24, 0, tau, 0, PI / 2).rotateX(PI / 2);
  const pane = mesh(body, dome, glass, 0, axisY, 0.307);
  pane.scale.set(0.201, 0.201, 0.044);
  pane.renderOrder = 3;
  box(body, 0.039, 0.098, 0.025, 0.012, steel, 0.246, axisY, 0.31);
  box(body, 0.036, 0.064, 0.021, 0.009, gasket, 0.246, axisY, 0.325);
}

// A twisted, flattened bundle with a stitched edge. The drum is already
// above tumbling speed, so the laundry stays pressed against the basket.
function fabric(parent, start, end, radius, depth, width, color, seam = false) {
  const rows = 43,
    sides = 16,
    vertices = [],
    faces = [],
    edge = [];
  const shaped = (x) => Math.sign(x) * Math.abs(x) ** 0.61;
  for (let i = 0; i <= rows; i++) {
    const u = i / rows,
      angle = start + (end - start) * u;
    const fold = 0.66 * sin(6 * angle + 0.51) + 0.37 * cos(12 * angle);
    const r = radius + 0.011 * sin(6 * angle) + 0.004 * cos(13 * angle);
    const z = depth + 0.014 * sin(8 * angle) + 0.007 * sin(14 * angle);
    const taper = 0.025 + 0.975 * Math.min(1, (sin(u * PI) * 4.47) ** 0.68);
    for (let j = 0; j < sides; j++) {
      const b = (tau * j) / sides;
      const cross = shaped(cos(b)) * width * taper;
      const rise = shaped(sin(b)) * 0.46 * width * taper;
      const x = Math.min(0.193, r + cross * cos(fold) - rise * sin(fold));
      const y = z + cross * sin(fold) + rise * cos(fold) + 0.004 * sin(cross * 117 + angle * 6);
      vertices.push(x * cos(angle), x * sin(angle), y);
      if (j === 3) edge.push(v(x * cos(angle), x * sin(angle), y + 0.001));
      if (!i) continue;
      const l = (i - 1) * sides + j,
        h = (i - 1) * sides + ((j + 1) % sides);
      faces.push(l, l + sides, h, h, l + sides, h + sides);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const woven = mat(color, 0.93, 0);
  woven.side = T.DoubleSide;
  mesh(parent, geometry, woven);
  if (seam)
    mesh(
      parent,
      new T.TubeGeometry(new T.CatmullRomCurve3(edge), 46, 0.0024, 5),
      mat(0xd1edf3, 0.92, 0),
    );
}

function drum(body) {
  const rotor = group(body, 0, axisY, 0);
  rotor.name = 'Eccentric drum';
  const steelBlue = mat(0x365472, 0.4, 0.23);
  const inner = mat(0x172d48, 0.5, 0.22);
  inner.side = T.DoubleSide;
  const shell = new T.CylinderGeometry(0.2, 0.2, 0.351, 72, 1, true).rotateX(PI / 2);
  mesh(rotor, shell, inner, 0, 0, 0.075);
  wheel(rotor, 0.2, 0.016, steelBlue, 0, 0, -0.101);
  for (const r of [0.063, 0.113, 0.176]) hoop(rotor, r, 0.004, inset, 0, 0, -0.092);
  wheel(rotor, 0.041, 0.043, steel, 0, 0, -0.077);
  const holes = series(rotor, new T.CircleGeometry(0.0053, 7), gasket, 6 * 30);
  const m = new T.Matrix4();
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 30; i++) {
      const r = 0.078 + j * 0.018,
        a = (tau * (i + j * 0.5)) / 30;
      holes.setMatrixAt(30 * j + i, m.makeTranslation(r * cos(a), r * sin(a), -0.091));
    }
  for (let i = 0; i < 3; i++) {
    const angle = (tau * (i + 0.34)) / 3;
    const rib = box(
      rotor,
      0.036,
      0.051,
      0.298,
      0.017,
      steelBlue,
      0.179 * cos(angle),
      0.179 * sin(angle),
      0.077,
    );
    rib.rotation.z = angle;
  }
  fabric(rotor, -1.13, 1.05, 0.143, 0.084, 0.062, 0x6193ba);
  fabric(rotor, -0.8, 0.87, 0.117, 0.126, 0.052, 0xd3e8f3);
  fabric(rotor, -0.93, 0.44, 0.144, 0.168, 0.044, 0x137e9b, true);
  fabric(rotor, -0.66, 0.28, 0.158, 0.214, 0.028, 0xffbf3c);
  fabric(rotor, 0.057, 1.16, 0.146, 0.202, 0.037, 0x93cde4, true);
  fabric(rotor, 2.13, 3.61, 0.172, 0.071, 0.031, 0x4e6d9e);
  return rotor;
}

function cabinet(body) {
  body.name = 'Suspended housing';
  const side = mat(0xdfe7ef, 0.43, 0.082);
  box(body, 0.573, 0.794, 0.033, 0.011, inset, 0, 0.43, -0.264);
  box(body, 0.58, 0.034, 0.554, 0.012, side, 0, 0.046, 0.002);
  for (const s of [-1, 1]) box(body, 0.024, 0.795, 0.55, 0.009, side, s * 0.283, 0.432, -0.001);
  for (const r of [0.223, 0.193, 0.163]) {
    const press = hoop(body, r, 0.006, mat(0xc0cfdb, 0.44, 0.1), 0.294, 0.406, -0.003);
    press.rotation.y = PI / 2;
  }
  // Upper fascia and recessed wash drawer.
  box(body, 0.59, 0.112, 0.567, 0.008, enamel, 0, 0.777, 0.005);
  box(body, 0.597, 0.006, 0.58, 0.002, inset, 0, 0.831, 0.002);
  box(body, 0.601, 0.02, 0.591, 0.007, side, 0, 0.843, 0.003);
  box(body, 0.588, 0.006, 0.018, 0.002, inset, 0, 0.722, 0.28);
  box(body, 0.177, 0.084, 0.011, 0.006, inset, -0.195, 0.777, 0.29);
  box(body, 0.173, 0.08, 0.012, 0.006, enamel, -0.195, 0.778, 0.294);
  box(body, 0.129, 0.014, 0.012, 0.005, gasket, -0.195, 0.791, 0.297);
  box(body, 0.126, 0.006, 0.009, 0.002, steel, -0.195, 0.797, 0.304);
  wheel(body, 0.045, 0.009, gasket, -0.031, 0.775, 0.29);
  wheel(body, 0.04, 0.019, steel, -0.031, 0.775, 0.302);
  wheel(body, 0.036, 0.008, lightSteel, -0.031, 0.775, 0.315);
  box(body, 0.003, 0.012, 0.003, 0.001, graphite, -0.031, 0.802, 0.32);
  const dial = series(body, new T.BoxGeometry(0.0023, 0.006, 0.002), inset, 13);
  const pose = new T.Object3D();
  for (let j = 0; j < 13; j++) {
    const a = (j - 6) * 0.366;
    pose.position.set(-0.031 + 0.05 * sin(a), 0.775 + 0.05 * cos(a), 0.29);
    pose.rotation.z = -a;
    pose.updateMatrix();
    dial.setMatrixAt(j, pose.matrix);
  }
  box(body, 0.225, 0.075, 0.012, 0.006, graphite, 0.154, 0.779, 0.293);
  for (let j = 0; j < 5; j++)
    box(body, 0.017, 0.005, 0.002, 0.0008, j < 3 ? light : inset, 0.072 + 0.021 * j, 0.775, 0.3);
  hoop(body, 0.013, 0.0024, solid(0xd5eaff), 0.234, 0.778, 0.3);
  box(body, 0.565, 0.023, 0.054, 0.005, gasket, 0, 0.039, 0.247);
  // Access port and service hinge.
  wheel(body, 0.038, 0.006, side, 0.223, 0.127, 0.292);
  wheel(body, 0.034, 0.004, enamel, 0.223, 0.127, 0.296);
  box(body, 0.019, 0.003, 0.004, 0.001, inset, 0.223, 0.15, 0.299);
  door(body);
  const module = group(body, tag.x, tag.y, tag.z);
  module.name = 'Accelerometer';
  box(module, 0.094, 0.079, 0.008, 0.004, inset, 0, 0, -0.032);
  box(module, 0.089, 0.074, 0.033, 0.009, graphite, 0, 0, -0.014);
  box(module, 0.074, 0.06, 0.006, 0.003, mat(0x134272), 0, 0, 0.002);
  const led = dot(module, 0.0095, light, 0.018, 0.009, 0.007);
  for (let j = 0; j < 3; j++)
    box(
      module,
      0.004,
      0.012 + j * 0.006,
      0.002,
      0.001,
      solid(0xd4ebf4),
      -0.022 + 0.008 * j,
      -0.004 + 0.003 * j,
      0.006,
    );
  return led;
}

function scope(root) {
  const panel = group(root, 0.412, 0.018, 0.435);
  const bg = mesh(panel, new T.ShapeGeometry(rounded(0.608, 0.422, 0.037), 10), solid(0x082744));
  bg.name = 'Acceleration scale: ±0.5 g';
  const grid = solid(0x24516e);
  for (let j = 0; j < 5; j++)
    box(
      panel,
      0.525,
      0.0018,
      0.001,
      0,
      j === 2 ? solid(0x628399) : grid,
      0,
      -0.055 + (j - 2) * 0.055,
      0.001,
    );
  for (let j = 0; j < 9; j++)
    box(panel, 0.0015, 0.221, 0.001, 0, grid, (j - 4) * 0.0655, -0.055, 0.001);
  const read = readout(panel, 0.531, 0.098, 0xffffff, 0, 0.13, 0.004, (ctx, w, h, rpm) => {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 104px Inter, Arial, sans-serif';
    ctx.fillText(String(rpm), 0, h * 0.844);
    ctx.fillStyle = '#d2e3ed';
    ctx.font = '570 63px Inter, Arial, sans-serif';
    ctx.fillText('rpm', 218, h * 0.827);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#56e5df';
    ctx.fillText('±0.5 g', w, h * 0.827);
    ctx.textAlign = 'left';
  });
  const trace = ribbon(panel, 160, 0.0037, light);
  trace.object.name = 'Lateral acceleration';
  const cursor = dot(panel, 0.0105, gold);
  cursor.name = 'Current sample';
  // Connect the sensor to its scope in the camera plane. Its attachment
  // point follows the actual cabinet through both the roll and the orbit.
  const leader = ribbon(root, 3, 0.0016, solid(0x087591));
  const terminal = dot(root, 0.0062, light);
  const start = v();
  let previous = 0;
  return (time, rpm, show, body, base) => {
    panel.visible = leader.object.visible = terminal.visible = show > 0.001;
    if (!panel.visible) return;
    panel.scale.setScalar(show);
    panel.position.x = 0.412 - 0.304 * (1 - show);
    start.copy(tag);
    start.x += 0.046;
    start.applyMatrix4(body.matrix).applyQuaternion(base.quaternion);
    const endX = 0.108;
    const stopX = start.x + (endX - start.x) * show;
    const stopY = 0.018 + 0.104 * show;
    const elbow = Math.max(0, Math.min((stopX - start.x) * 0.36, start.y - stopY));
    leader.points[0].set(start.x, start.y, 0.462);
    leader.points[1].set(stopX - 0.063 * show - elbow, start.y, 0.462);
    leader.points[2].set(stopX - 0.063 * show, stopY, 0.462);
    leader.points[3].set(stopX, stopY, 0.462);
    leader.stroke();
    terminal.position.copy(leader.points[3]);
    terminal.scale.setScalar(show);
    if (previous !== rpm) {
      read.update(rpm);
      previous = rpm;
    }
    for (const [j, p] of trace.points.entries()) {
      const k = j / (trace.points.length - 1);
      const value = spin(time - 1.1 * (1 - k)).ax / G;
      p.set((k - 0.5) * 0.525, -0.055 + 0.22 * value, 0.007);
    }
    trace.stroke();
    cursor.position.copy(trace.points.at(-1));
    cursor.position.z = 0.01;
  };
}

export function laundry(base, _assets, mount, target) {
  const body = group(base, originX, floor, 0);
  const led = cabinet(body);
  const rotor = drum(body);
  for (const x of [-0.249, 0.249])
    for (const z of [-0.222, 0.222]) {
      const foot = mesh(
        base,
        new T.CylinderGeometry(0.031, 0.034, 0.033, 18),
        gasket,
        originX + x,
        floor + 0.0165,
        z,
      );
      contact(base, foot.position.x, floor, z, 0.13, 0.113, 0.32);
    }
  contact(base, originX, floor, 0, 0.952, 0.871, 0.355);
  const screen = scope(base.parent);
  return (time, progress) => {
    const { angle, hz, x } = spin(time);
    rotor.rotation.z = -angle;
    const roll = -1.025 * x;
    body.rotation.z = roll;
    // Compensate for the tag's offset from the pivot, so the motion of
    // the sensor itself is precisely the x(t) sampled by the trace.
    body.position.x = originX + x + tag.y * sin(roll) + tag.x * (1 - cos(roll));
    body.updateMatrix();
    mount.copy(tag).applyMatrix4(body.matrix);
    target.copy(mount);
    led.scale.setScalar(1 + 0.18 * sin(angle));
    screen(
      time,
      Math.round(hz * 60),
      smooth(progress, 0.975, 1) * (1 - smooth(time, 9.23, 9.74)),
      body,
      base,
    );
  };
}
