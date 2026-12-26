import * as T from 'three';
import { mesh, v } from './studio.js';

// Keep many repeated marks (perforations, antenna patches, joint markers)
// in a single draw call. Instances in a moving rig have no static bounds.
export function series(parent, geometry, material, count) {
  const object = new T.InstancedMesh(geometry, material, count);
  object.frustumCulled = false;
  parent.add(object);
  return object;
}

export function rounded(width, height, radius) {
  const x = width / 2,
    y = height / 2,
    r = Math.min(x, y, radius);
  const shape = new T.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return shape;
}

// A fixed-size label. A front-facing strip of text is rasterized separately
// from the animated geometry so its proportions stay stable while the rig turns.
export function readout(parent, w, h, materialColor, x, y, z, paint) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = Math.round((c.width * h) / w);
  const ctx = c.getContext('2d');
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new T.MeshBasicMaterial({
    color: materialColor,
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const target = mesh(parent, new T.PlaneGeometry(w, h), material, x, y, z);
  target.renderOrder = 7;
  function update(value) {
    ctx.clearRect(0, 0, c.width, c.height);
    paint(ctx, c.width, c.height, value);
    texture.needsUpdate = true;
  }
  return { target, update };
}

// A line whose width is expressed in world units, including on platforms
// where WebGL only allows single-pixel lines.
export function ribbon(parent, segments, halfWidth, material) {
  const pos = new T.BufferAttribute(new Float32Array((segments + 1) * 6), 3);
  pos.setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', pos);
  const indices = [];
  for (let i = 0; i < segments; i++) {
    const k = i * 2;
    indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  geometry.setIndex(indices);
  material.side = T.DoubleSide;
  const object = mesh(parent, geometry, material);
  object.frustumCulled = false;
  const points = Array.from({ length: segments + 1 }, () => v());
  const stroke = () => {
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        a = points[Math.max(0, i - 1)],
        b = points[Math.min(segments, i + 1)];
      const dx = b.x - a.x,
        dy = b.y - a.y,
        scale = halfWidth / Math.max(1e-8, Math.hypot(dx, dy));
      pos.setXYZ(i * 2, p.x + dy * scale, p.y - dx * scale, p.z);
      pos.setXYZ(i * 2 + 1, p.x - dy * scale, p.y + dx * scale, p.z);
    }
    pos.needsUpdate = true;
  };
  return { object, points, stroke };
}
