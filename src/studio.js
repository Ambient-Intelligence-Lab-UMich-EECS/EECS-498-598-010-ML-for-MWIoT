// A transparent product stage. Luminaires are outside the rotating object.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const library = new Map();
export const v = (...p) => new T.Vector3(...p);
export const { PI, sin, cos } = Math;
export const tau = PI * 2;
export const smooth = (x, min = 0, max = 1) => {
  const u = Math.min(1, Math.max(0, (x - min) / (max - min)));
  return u * u * (3 - 2 * u);
};
export const blue = 0x00274c,
  maize = 0xffcb05,
  signal = 0x0074c1,
  gray = 0x9da1a7,
  body = 0xa1a6b0,
  off = 0x1d2128;
export const mat = (color, roughness = 0.42, metalness = 0.06) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
export const solid = (color) => new T.MeshBasicMaterial({ color });
export const transparent = (color, opacity) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide,
  });
export function lightRig(root) {
  root.add(new T.HemisphereLight(0xf2f7ff, 0xc4c8d1, 1.74));
  for (const [color, power, x, y, z] of [
    [0xfff9f1, 2.08, -4, 7, 3],
    [0xedf5ff, 1.51, 3, 1, -3],
    [0xe7f3ff, 0.631, 3, 0.6, 4],
  ]) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    root.add(l);
  }
  return root;
}
export async function asset(id) {
  if (!library.has(id))
    library.set(id, loader.loadAsync(new URL('./models/' + id + '.glb', import.meta.url).href));
  const { scene } = await library.get(id);
  const prototype = clone(scene);
  prototype.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.frustumCulled = false;
    if (id.startsWith('HUM-') || id === 'B05') {
      o.material = mat(body, 0.71, 0);
      o.material.side = T.DoubleSide;
    } else {
      if (o.material.metalness != null) o.material.metalness = Math.min(0.31, o.material.metalness);
      if (o.material.roughness != null)
        o.material.roughness = Math.min(0.89, Math.max(0.24, o.material.roughness));
    }
  });
  return prototype;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  parent?.add(node);
  node.position.set(x, y, z);
  return node;
}
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const node = new T.Mesh(geometry, typeof material === 'number' ? mat(material) : material);
  parent.add(node);
  node.position.set(x, y, z);
  return node;
}
export const box = (parent, w, h, d, r, material, ...p) =>
  mesh(
    parent,
    r ? new RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d),
    material,
    ...p,
  );
export const dot = (parent, r, material, ...p) =>
  mesh(parent, new T.SphereGeometry(r, 24, 16), material, ...p);
export const disk = (parent, r, h, material, ...p) =>
  mesh(parent, new T.CylinderGeometry(r, r, h, 64), material, ...p);
export const hoop = (parent, r, w, material, ...p) =>
  mesh(parent, new T.TorusGeometry(r, w, 8, 96), material, ...p);
export function pipe(parent, points, r, material) {
  const path = new T.CatmullRomCurve3(points.map((a) => (Array.isArray(a) ? v(...a) : a)));
  return mesh(parent, new T.TubeGeometry(path, Math.max(12, points.length * 4), r, 7), material);
}
export function rod(parent, a, b, r, material) {
  const delta = b.clone().sub(a);
  const node = mesh(parent, new T.CylinderGeometry(r, r, delta.length(), 10), material);
  node.position.lerpVectors(a, b, 0.5);
  node.quaternion.setFromUnitVectors(v(0, 1, 0), delta.normalize());
  return node;
}
export function fit(asset, width) {
  const bounds = new T.Box3().setFromObject(asset, true);
  const size = bounds.getSize(v()),
    center = bounds.getCenter(v());
  const container = new T.Group();
  container.add(asset);
  asset.position.sub(center);
  container.scale.setScalar(width / size.x);
  return container;
}
// Contact shadows have a feathered edge that ends in fully transparent pixels.
let falloff;
export function contact(parent, x, y, z, w, d, power = 0.175) {
  if (!falloff) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    const c = canvas.getContext('2d');
    const g = c.createRadialGradient(96, 96, 0, 96, 96, 96);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.48, '#ffffff88');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 192, 192);
    falloff = new T.CanvasTexture(canvas);
  }
  const material = transparent(0x0b2e50, power);
  material.map = falloff;
  const shadow = mesh(parent, new T.PlaneGeometry(w, d), material, x, y, z);
  shadow.rotation.x = -PI / 2;
  shadow.renderOrder = -5;
  return shadow;
}
