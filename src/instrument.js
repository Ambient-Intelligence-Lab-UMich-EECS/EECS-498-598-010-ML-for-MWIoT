// A parametric watch. XZ is the face plane and Y is the assembly axis.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI,
  tau = 2 * PI;
const flat = (color) => new T.MeshBasicMaterial({ color });
const navy = flat(0x041027),
  gold = flat(0xffca14),
  ice = flat(0x95ecff),
  cyan = flat(0x13b8ff);

// Analytic studio lighting. Broad blue softboxes and narrow strip lights
// reflected in the curved bevels give motion cues without a downloaded HDRI.
function alloy(color, spec = 1) {
  return new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) }, shine: { value: spec } },
    vertexShader: `
      varying vec3 n;
      varying vec3 p;
      void main() {
        n = normalMatrix * normal;
        vec4 v = modelViewMatrix * vec4(position, 1.);
        p = v.xyz;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float shine;
      varying vec3 n;
      varying vec3 p;
      float strip(float x, float w) { return exp(-x*x/(w*w)); }
      void main() {
        vec3 N = normalize(n);
        vec3 r = reflect(vec3(0,0,-1),N);
        float edge = pow(1.-max(N.z,0.),3.);
        float x = p.x + r.x*.72 + p.y*.11;
        float soft = .09 + .75*strip(x+.45,.86) + .37*strip(x-1.45,.6) + .52*max(N.y,0.);
        float light = .42*strip(x+1.83,.26) + .68*strip(x-.51,.14)
                    + .32*strip(x-2.,.12) + .11*strip(x+.15,.55);
        float line = strip(r.y-.76,.12)*(.52+.5*sin(5.2*x)) + strip(r.y+.36,.06)*.3;
        vec3 blue = vec3(.06,.33,1.);
        vec3 silver = vec3(.65,.84,1.);
        vec3 c = tint * soft + shine * (silver*(light*.51 + line) + edge*blue*1.8
          + blue*strip(p.x+1.1,.25)*.38 + vec3(.06,.20,.58)*strip(x+1.5,.25));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}
const metal = alloy(0x182e57, 0.62),
  glass = alloy(0x091429, 0.54),
  chip = alloy(0x0c1930, 0.083);
const aluminum = alloy(0x5981c4, 0.85),
  contacts = alloy(0xffaf20, 0.53);
const edge = alloy(0x197bef, 1.6),
  ceramic = alloy(0x12274b, 0.21);

function rect(w, h, r, hole = false) {
  const a = w / 2,
    b = h / 2;
  const path = hole ? new T.Path() : new T.Shape();
  path.moveTo(-a + r, -b);
  path.lineTo(a - r, -b);
  path.absarc(a - r, -b + r, r, -PI / 2, 0);
  path.lineTo(a, b - r);
  path.absarc(a - r, b - r, r, 0, PI / 2);
  path.lineTo(-a + r, b);
  path.absarc(-a + r, b - r, r, PI / 2, PI);
  path.lineTo(-a, -b + r);
  path.absarc(-a + r, -b + r, r, PI, PI * 1.5);
  return path;
}

// Batch the many small components by material once per layer.
class Layer extends T.Group {
  batches = new Map();
  part(geo, mat, x = 0, y = 0, z = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    if (!this.batches.has(mat)) this.batches.set(mat, []);
    this.batches.get(mat).push(g);
  }
  body(w, d, r, h, mat, y, bevel = 0.013, inset = 0, x = 0, z = 0) {
    const shape = rect(w - 2 * bevel, d - 2 * bevel, r - bevel);
    if (inset)
      shape.holes.push(
        rect(w - 2 * inset + 2 * bevel, d - 2 * inset + 2 * bevel, r - inset + bevel, true),
      );
    const g = new T.ExtrudeGeometry(shape, {
      depth: h - 2 * bevel,
      bevelEnabled: !!bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 4,
      curveSegments: 12,
    });
    g.rotateX(-PI / 2);
    this.part(g, mat, x, y - h / 2 + bevel, z);
  }
  box(w, h, d, mat, x, y, z) {
    this.part(new T.BoxGeometry(w, h, d), mat, x, y, z);
  }
  disc(r, h, mat, y, x = 0, z = 0) {
    this.part(new T.CylinderGeometry(r, r, h, r < 0.1 ? 12 : 72), mat, x, y, z);
  }
  ring(r, width, mat, y, x = 0, z = 0) {
    this.part(new T.TorusGeometry(r, width, 8, r < 0.1 ? 16 : 80).rotateX(-PI / 2), mat, x, y, z);
  }
  face(w, r, y, material) {
    const g = new T.ShapeGeometry(rect(w, w, r), 24);
    const { position, uv } = g.attributes;
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / w + 0.5);
    this.part(g.rotateX(-PI / 2), material, 0, y, 0);
  }
  finish() {
    for (const [mat, batch] of this.batches) this.add(new T.Mesh(mergeGeometries(batch), mat));
    this.batches.clear();
    return this;
  }
}

function texture(n, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const c = canvas.getContext('2d');
  c.translate(n / 2, n / 2);
  draw(c);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map });
}

function display() {
  const top = new Layer();
  top.body(3, 3, 0.69, 0.21, metal, -0.015, 0.057);
  top.body(3.012, 3.012, 0.696, 0.022, edge, 0.037, 0.006);
  top.body(3.008, 3.008, 0.7, 0.016, ice, 0.052, 0.004);
  top.body(3.01, 3.01, 0.701, 0.144, glass, 0.105, 0.069);
  top.body(2.896, 2.896, 0.64, 0.01, cyan, 0.176, 0.003);
  top.face(
    2.872,
    0.632,
    0.182,
    texture(1024, (c) => {
      c.rotate(-PI / 4);
      const g = c.createRadialGradient(0, -20, 0, 0, 0, 660);
      g.addColorStop(0, '#061529');
      g.addColorStop(0.72, '#03112f');
      g.addColorStop(0.94, '#003473');
      g.addColorStop(1, '#166fff');
      c.fillStyle = g;
      c.fillRect(-760, -760, 1520, 1520);
      c.strokeStyle = '#1255a2a8';
      c.lineWidth = 1.7;
      c.beginPath();
      for (let i = -700; i <= 700; i += 35) {
        c.moveTo(i, -720);
        c.lineTo(i, 720);
        c.moveTo(-720, i);
        c.lineTo(720, i);
      }
      c.stroke();
      for (let i = -560; i <= 560; i += 140)
        for (let j = -560; j <= 560; j += 140) {
          c.fillStyle = '#59c1ff90';
          c.fillRect(i - 2, j - 2, 4, 4);
        }
      const gloss = c.createLinearGradient(200, -440, 0, 350);
      gloss.addColorStop(0, '#a2d0ff69');
      gloss.addColorStop(0.38, '#5ea6ff0d');
      gloss.addColorStop(0.381, '#ffffff00');
      gloss.addColorStop(1, '#0560e425');
      c.fillStyle = gloss;
      c.fillRect(-760, -760, 1520, 1520);
    }),
  );
  // Live oscilloscope trace, evaluated on the display surface.
  const pulse = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 pos;
    void main(){pos=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 pos;
      uniform float time;
      // Distance to a polyline keeps even the steep part of the
      // trace crisp on a tilted display or a small viewport.
      float segment(vec2 p, vec2 a, vec2 b) {
        vec2 v = b-a;
        return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
      }
      void main() {
        vec2 p = vec2(pos.x+pos.y, pos.y-pos.x)*.70710678;
        vec2 q=vec2(fract(p.x*3.1+.5+.162*time)-.5,p.y*1.53);
        float d=segment(q,vec2(-.51,0.),vec2(-.28,0.));
        d=min(d,segment(q,vec2(-.28,0.),vec2(-.214,.048)));
        d=min(d,segment(q,vec2(-.214,.048),vec2(-.164,.0)));
        d=min(d,segment(q,vec2(-.164,0.),vec2(-.09,0.)));
        d=min(d,segment(q,vec2(-.09,0.),vec2(-.057,-.082)));
        d=min(d,segment(q,vec2(-.057,-.082),vec2(.019,.362)));
        d=min(d,segment(q,vec2(.019,.362),vec2(.038,-.196)));
        d=min(d,segment(q,vec2(.038,-.196),vec2(.095,0.)));
        d=min(d,segment(q,vec2(.095,0.),vec2(.162,0.)));
        d=min(d,segment(q,vec2(.162,0.),vec2(.239,.091)));
        d=min(d,segment(q,vec2(.239,.091),vec2(.324,0.)));
        d=min(d,segment(q,vec2(.324,0.),vec2(.51,0.)));
        float bright=1.-smoothstep(.395,.59,abs(p.x));
        float core = 1.-smoothstep(.007,.018,d);
        float light=core+.62*exp(-d*37.);
        gl_FragColor=vec4(mix(vec3(1.,.58,.0),vec3(1.,.89,.16),core),bright*light);
      }`,
  });
  top.face(2.87, 0.633, 0.186, pulse);
  top.update = (t) => (pulse.uniforms.time.value = t);
  return top.finish();
}

function board() {
  const mid = new Layer();
  mid.body(2.98, 2.98, 0.65, 0.084, edge, -0.015, 0.018);
  mid.body(2.985, 2.985, 0.654, 0.032, contacts, -0.025, 0.008);
  mid.face(
    2.94,
    0.632,
    0.03,
    texture(1024, (c) => {
      c.fillStyle = '#06255c';
      c.fillRect(-512, -512, 1024, 1024);
      for (let i = 0; i < 4; i++) {
        c.rotate(PI / 2);
        for (let j = -9; j <= 9; j++) {
          let x = j * 19,
            y = 212 + (j % 4) * 13,
            dx = x * 0.87;
          c.beginPath();
          c.moveTo(x, 125);
          c.lineTo(x, y);
          c.lineTo(x + dx, y + Math.abs(dx));
          c.lineTo(x + dx, 488 - 12 * (j % 3));
          c.strokeStyle = j % 3 ? '#3783e1' : '#00ceff';
          c.lineWidth = j % 3 ? 2 : 5;
          c.shadowBlur = 12;
          c.shadowColor = '#338eff';
          c.stroke();
          c.beginPath();
          c.arc(x + dx, 488 - 12 * (j % 3), 4, 0, tau);
          c.fillStyle = '#bdedff';
          c.fill();
        }
      }
      c.shadowBlur = 0;
      const sh = c.createRadialGradient(0, 0, 170, 0, 0, 350);
      sh.addColorStop(0, '#000214e6');
      sh.addColorStop(1, '#01133500');
      c.fillStyle = sh;
      c.fillRect(-512, -512, 1024, 1024);
    }),
  );
  mid.body(1.12, 1.12, 0.088, 0.135, chip, 0.141, 0.028);
  mid.body(0.99, 0.99, 0.055, 0.015, ceramic, 0.213, 0.005);
  mid.disc(0.03, 0.008, metal, 0.226, -0.404, 0.403);
  for (let side = 0; side < 4; side++) {
    const a = (side * PI) / 2,
      C = Math.cos(a),
      S = Math.sin(a);
    const loc = (x, z) => [C * x + S * z, C * z - S * x];
    function box(x, z, y, w, d, h, mat) {
      const [u, v] = loc(x, z);
      mid.box(side % 2 ? d : w, h, side % 2 ? w : d, mat, u, y, v);
    }
    for (let j = -8; j <= 8; j++) {
      box(j * 0.057, 0.584, 0.074, 0.028, 0.137, 0.048, contacts);
      box(j * 0.057, 0.54, 0.123, 0.029, 0.034, 0.078, contacts);
    }
    const [x, z] = loc(1.125, 1.125);
    mid.disc(0.107, 0.012, contacts, 0.039, x, z);
    mid.disc(0.061, 0.017, navy, 0.045, x, z);
    mid.ring(0.086, 0.009, gold, 0.05, x, z);
    for (const [u, v, w, d] of [
      [-0.91, 1.13, 0.24, 0.28],
      [-0.53, 0.93, 0.3, 0.22],
      [0.74, 1.05, 0.22, 0.23],
      [0.33, 1.24, 0.25, 0.135],
    ]) {
      box(u, v, 0.096, w, d, 0.104, chip);
      for (let j = -2; j <= 2; j++)
        for (const dir of [-1, 1])
          box(u + (j * w) / 5, v + dir * (d / 2 + 0.015), 0.078, 0.026, 0.065, 0.06, aluminum);
    }
    for (let j = 0; j < 9; j++) {
      const x = j * 0.132 - 0.63,
        z = j % 2 ? 1.12 : 1.32;
      box(x, z, 0.085, 0.061, 0.146, 0.064, j % 3 === 0 ? metal : contacts);
      box(x, z, 0.092, 0.068, 0.077, 0.074, j % 3 ? aluminum : chip);
    }
    for (let j = -4; j <= 4; j++) {
      const [u, v] = loc(j * 0.064, 0.822);
      mid.disc(0.019, 0.012, j % 3 === 0 ? ice : contacts, 0.044, u, v);
    }
  }
  return mid.finish();
}

function housing() {
  const base = new Layer();
  base.body(3.075, 3.075, 0.71, 0.28, metal, -0.16, 0.112);
  base.body(3.096, 3.096, 0.72, 0.37, metal, 0.001, 0.062, 0.19);
  base.body(3.099, 3.099, 0.721, 0.021, edge, 0.121, 0.008, 0.16);
  base.body(3.047, 3.047, 0.7, 0.015, aluminum, 0.183, 0.005, 0.1);
  base.body(2.79, 2.79, 0.562, 0.07, chip, -0.024, 0.019);
  base.disc(1.136, 0.028, navy, 0.027);
  base.ring(1.046, 0.021, contacts, 0.06);
  base.disc(0.92, 0.122, metal, 0.092);
  base.ring(0.85, 0.07, aluminum, 0.143);
  base.disc(0.777, 0.065, chip, 0.132);
  base.ring(0.71, 0.012, cyan, 0.168);
  base.ring(0.67, 0.007, ice, 0.168);
  base.disc(0.315, 0.033, metal, 0.174);
  base.ring(0.268, 0.019, glass, 0.192);
  base.disc(0.245, 0.036, flat(0x00478c), 0.19);
  base.ring(0.217, 0.008, cyan, 0.21);
  base.disc(0.157, 0.043, navy, 0.197);
  const glowMat = texture(128, (c) => {
    let g = c.createRadialGradient(0, 0, 1, 0, 0, 64);
    g.addColorStop(0, '#fbffff');
    g.addColorStop(0.18, '#00eeff');
    g.addColorStop(0.45, '#0099ff80');
    g.addColorStop(1, '#0077ff00');
    c.fillStyle = g;
    c.fillRect(-64, -64, 128, 128);
  });
  glowMat.transparent = true;
  glowMat.blending = T.AdditiveBlending;
  glowMat.depthWrite = false;
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    const x = Math.sin(a),
      z = Math.cos(a);
    base.disc(0.152, 0.14, ceramic, 0.07, x * 1.47, z * 1.47);
    base.disc(0.091, 0.011, aluminum, 0.147, x * 1.47, z * 1.47);
    base.box(0.023, 0.006, 0.123, navy, x * 1.47, 0.155, z * 1.47);
    base.box(0.123, 0.006, 0.023, navy, x * 1.47, 0.155, z * 1.47);
    base.disc(0.121, 0.037, cyan, 0.176, x * 0.492, z * 0.492);
    base.box(0.13, 0.016, 0.13, flat(0xffffff), x * 0.492, 0.202, z * 0.492);
    base.part(
      new T.PlaneGeometry(0.97, 0.97).rotateX(-PI / 2),
      glowMat,
      x * 0.492,
      0.214,
      z * 0.492,
    );
  }
  base.update = (t) => (glowMat.opacity = 0.76 + 0.24 * Math.sin(t * 3.4));
  // Crown and ridges along the right edge.
  function knob(r, h, mat, x) {
    base.part(new T.CylinderGeometry(r, r, h, 64).rotateZ(PI / 2), mat, x, -0.042, -0.414);
  }
  knob(0.244, 0.137, glass, 1.589);
  knob(0.2, 0.062, metal, 1.678);
  knob(0.184, 0.023, gold, 1.716);
  knob(0.16, 0.017, metal, 1.732);
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48;
    base.part(
      new T.BoxGeometry(0.129, 0.016, 0.031).rotateX(a),
      metal,
      1.613,
      -0.042 + 0.239 * Math.cos(a),
      -0.414 + 0.239 * Math.sin(a),
    );
  }

  const key = new T.ExtrudeGeometry(rect(0.501, 0.135, 0.067), {
    depth: 0.034,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 4,
  });
  base.part(key.rotateY(PI / 2), gold, 1.55, -0.054, 0.405);
  for (let i = 0; i < 6; i++)
    base.part(
      new T.CylinderGeometry(0.032, 0.02, 0.015, 12).rotateX(PI / 2),
      navy,
      -0.26 + i * 0.105,
      -0.05,
      1.55,
    );
  return base.finish();
}

export function makeInstrument(view) {
  const root = new T.Group();
  const single = { assignments: board, readings: display, project: housing }[view];
  const parts = single ? [single()] : [display(), board(), housing()];
  parts.forEach((p) => root.add(p));
  const closed = view === 'syllabus';
  let rim;
  if (!single) {
    rim = new Layer();
    rim.body(3.045, 3.045, 0.69, 0.341, metal, 0.057, 0.032, 0.13);
    rim.body(3.047, 3.047, 0.69, 0.028, glass, 0.155, 0.009, 0.13);
    rim.finish();
    root.add(rim);
  }
  function pose(t, yaw, tilt, open) {
    if (closed) open = 0;
    const gap = 0.285 + open * (1.345 + 0.066 * Math.cos(t * 1.12));
    if (!single) {
      parts[0].position.y = gap + (1 - open) * 0.053;
      parts[2].position.y = -gap;
      rim.visible = open < 0.26;
      rim.scale.y = Math.max(0.001, 1 - open / 0.26);
      rim.position.y = -gap + 0.173 + 0.112 * rim.scale.y;
    }
    root.rotation.set(tilt, yaw, 0, 'XYZ');
    root.position.y = 0.046 * Math.sin(0.88 * t);
    for (const part of parts) part.update?.(t);
  }
  return { root, pose };
}
