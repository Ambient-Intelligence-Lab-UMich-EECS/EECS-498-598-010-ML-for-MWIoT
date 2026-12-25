// Reusable components for the instrument models. XZ is the face plane and Y is the assembly axis.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI,
  tau = 2 * PI;
const flat = (color) => new T.MeshBasicMaterial({ color });
const navy = flat(0x041027),
  gold = flat(0xffca14),
  ice = flat(0x95ecff),
  cyan = flat(0x047fbc);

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
        vec3 blue = vec3(.18,.28,.42);
        vec3 silver = vec3(.9,.95,1.);
        float sky = .64 + .34*N.y - .14*N.x + .16*soft;
        vec3 c = tint * sky + shine * (silver*(light*.24 + line*.23) + edge*blue*.68
                    + blue*strip(p.x+1.1,.62)*.18 + vec3(.047,.068,.08)*strip(x+1.63,.39));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}
const metal = alloy(0x354457, 0.62),
  glass = alloy(0x091429, 0.54),
  chip = alloy(0x0c1930, 0.083);
const aluminum = alloy(0x9daab8, 0.85),
  contacts = alloy(0xffaf20, 0.53);
const edge = alloy(0x2f65a7, 0.72),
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

export {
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
  rect,
  Layer,
  texture,
};
