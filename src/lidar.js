// The film and both interactive views share the same measured geometry.
// These are simulated first hits from the furnished Blender apartment, in metres.
import * as T from 'three';
import { makeModel } from './models.js';
import { v, group, disk, hoop, box, mat, solid, contact, smooth, PI, tau } from './studio.js';

const duration = 4167;
const layout = [
  'float x',
  'float y',
  'float z',
  'uchar red',
  'uchar green',
  'uchar blue',
  'ushort time_ms',
];
export function parseScan(buffer) {
  const prefix = new TextDecoder('ascii').decode(
    new Uint8Array(buffer, 0, Math.min(1024, buffer.byteLength)),
  );
  const marker = 'end_header\n';
  const start = prefix.indexOf(marker);
  const head = prefix.slice(0, start);
  const offset = start + marker.length;
  const count = Number(head.match(/^element vertex (\d+)$/m)?.[1]);
  if (
    start < 0 ||
    !head.startsWith('ply\nformat binary_little_endian 1.0\n') ||
    !head.endsWith(layout.map((field) => 'property ' + field + '\n').join('')) ||
    !count ||
    offset + 17 * count !== buffer.byteLength
  )
    throw new Error('Invalid LiDAR point file');
  const data = new DataView(buffer, offset);
  const xyz = new Float32Array(3 * count),
    rgb = new Float32Array(3 * count);
  const times = new Float32Array(count);
  const linear = new T.Color();
  for (let i = 0; i < count; i++) {
    const j = i * 3,
      b = i * 17;
    // Right-handed Z-up (Blender) to right-handed Y-up (Three.js).
    xyz[j] = data.getFloat32(b, true);
    xyz[j + 1] = data.getFloat32(b + 8, true);
    xyz[j + 2] = -data.getFloat32(b + 4, true);
    linear
      .setRGB(
        data.getUint8(b + 12) / 255,
        data.getUint8(b + 13) / 255,
        data.getUint8(b + 14) / 255,
        T.SRGBColorSpace,
      )
      .toArray(rgb, j);
    times[i] = data.getUint16(b + 15, true);
    if (
      times[i] > duration ||
      (i && times[i] < times[i - 1]) ||
      !Number.isFinite(xyz[j] + xyz[j + 1] + xyz[j + 2])
    )
      throw new Error('Invalid scan order or range');
  }
  return { xyz, rgb, times, count };
}
let loaded;
export function loadScan() {
  if (!loaded)
    loaded = fetch(new URL('./apartment.ply', import.meta.url))
      .then((r) => {
        if (!r.ok) throw new Error('Scan HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(parseScan)
      .catch((error) => {
        loaded = null;
        throw error;
      });
  return loaded;
}
export function countAt(times, fraction) {
  if (fraction <= 0) return 0;
  let lo = 0,
    hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (times[mid] <= fraction * duration) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// Path and bearing match drive() and bearing() in the Blender package.
export function robotPose(u) {
  const t = 65 + 100 * u;
  const a = smooth(t, 50, 193);
  const x = -0.8 + 1.93 * a,
    z = -0.47 + 0.259 * Math.sin(PI * a);
  const heading = Math.atan2(-0.259 * PI * Math.cos(PI * a), 1.93);
  const bearing = (-59 * PI) / 180 + 0.312 * (t <= 73 ? (t - 65) ** 2 / 16 : t - 69);
  return { x, z, heading, bearing };
}

function instrument(parent) {
  const vacuum = group(parent);
  const ceramic = mat(0xf6f8fc, 0.24, 0.12),
    dark = mat(0x101f35, 0.24, 0.4),
    feet = mat(0x243246);
  const brass = mat(0xe8af3e, 0.23, 0.55),
    status = solid(0x60dcff);
  for (const [r, h, y, m] of [
    [0.162, 0.019, 0.017, feet],
    [0.177, 0.018, 0.03, dark],
    [0.181, 0.013, 0.042, ceramic],
    [0.182, 0.017, 0.056, dark],
    [0.182, 0.01, 0.069, ceramic],
    [0.179, 0.007, 0.076, ceramic],
    [0.154, 0.0013, 0.08, mat(0xced5dd)],
    [0.152, 0.0013, 0.0804, ceramic],
  ])
    disk(vacuum, r, h, m, 0, y, 0);
  for (const [r, h, y, m] of [
    [0.18, 0.0009, 0.045, brass],
    [0.181, 0.0007, 0.066, brass],
    [0.16, 0.00056, 0.08, feet],
  ])
    hoop(vacuum, r, h, m, 0, y, 0).rotation.x = PI / 2;
  box(vacuum, 0.09, 0.013, 0.005, 0.002, feet, 0, 0.056, 0.181);
  box(vacuum, 0.053, 0.0021, 0.001, 0.0003, status, 0, 0.056, 0.184);
  box(vacuum, 0.263, 0.0007, 0.00081, 0, feet, 0, 0.0806, -0.073);
  const brushes = [];
  for (const j of [-1, 1]) {
    const x = 0.0149 * j;
    disk(vacuum, 0.0121, 0.002, dark, x, 0.082, 0.107);
    hoop(vacuum, 0.0061, 0.0008, status, x, 0.0831, 0.107).rotation.x = PI / 2;
    box(vacuum, 0.0012, 0.0008, 0.0068, 0, ceramic, x, 0.0836, 0.102);
    for (const a of [0.16, 0.332, 1.094]) {
      const node = group(vacuum);
      node.rotation.y = a * j;
      for (const [r, z, m] of [
        [0.0065, 0.182, brass],
        [0.0048, 0.183, dark],
        [0.0021, 0.184, status],
      ])
        disk(node, r, 0.0017, m, 0, 0.056, z).rotation.x = PI / 2;
    }
    const brush = group(vacuum, j * 0.102, 0.008, 0.119);
    brushes.push(brush);
    disk(brush, 0.017, 0.008, feet);
    for (let i = 0; i < 3; i++) {
      const arm = group(brush);
      arm.rotation.y = (i * tau) / 3;
      for (let k = -1; k <= 1; k++)
        box(arm, 0.0029, 0.002, 0.078, 0, dark, 0.0027 * k, 0, 0.047).rotation.y = k * 0.048;
    }
  }
  const turret = makeModel('optical');
  turret.pose(0, 0, 0, 0);
  contact(vacuum, 0, 0.001, 0, 0.476, 0.476, 0.41);
  vacuum.add(turret.root);
  turret.root.scale.setScalar(0.0299);
  turret.root.position.set(0, 0.1075, -0.031);
  return (u, seat) => {
    const { x, z, heading, bearing } = robotPose(u);
    vacuum.position.set(x, 0.001, z);
    vacuum.rotation.y = PI / 2 + heading;
    brushes.forEach((b, j) => (b.rotation.y = (j ? 1 : -1) * u * 35));
    turret.root.visible = seat;
    turret.root.rotation.y = bearing - heading;
    return { x, z, heading, bearing };
  };
}

// One 6 cm band centered on the selected elevation. Use the same rounded
// boundaries as the GPU. Cache prefix counts so a replay can seek in O(log n).
export function heightBand(xyz, height) {
  const near = Math.fround(height - 0.03),
    far = Math.fround(height + 0.03);
  const totals = new Uint32Array(xyz.length / 3 + 1);
  for (let i = 0; i < xyz.length / 3; i++) {
    const z = xyz[3 * i + 1];
    totals[i + 1] = totals[i] + Number(z >= near && z <= far);
  }
  return { near, far, totals, height };
}
function pointSet(data, sweep) {
  let band;
  const geo = new T.BufferGeometry();
  for (const [name, array, len] of [
    ['position', data.xyz, 3],
    ['tint', data.rgb, 3],
    ['capture', data.times, 1],
  ])
    geo.setAttribute(name, new T.BufferAttribute(array, len));
  const uniforms = {
    ...sweep,
    now: { value: duration },
    slice: { value: 0 },
    low: { value: 0 },
    high: { value: 0 },
    pixels: { value: 1080 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 tint;
      attribute float capture;
      uniform float now, slice, pixels, low, high, radius;
      uniform vec3 origin;
      varying vec3 color_;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        if(distance(position,origin)>radius || (slice>.5 && (position.y<low || position.y>high)))
          gl_Position=vec4(2.,2.,2.,1.);
        float px=.5*pixels*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz);
        float s=position.y<.036?.0145:.0185;
        float fresh=(1.-smoothstep(0.,110.,now-capture))*step(now,4166.);
        gl_PointSize=clamp(px*s+fresh*.85,1.28+slice,7.);
        color_=mix(tint*1.25,vec3(.75,1.,1.),.77*fresh);
        if(slice>.5)color_=mix(color_,vec3(.58,.95,1.),.21);
      }`,
    fragmentShader: `
      varying vec3 color_;
      void main(){
        vec2 d=gl_PointCoord-.5;
        if(dot(d,d)>.25)discard;
        gl_FragColor=vec4(color_,1.);
        #include <colorspace_fragment>
      }`,
  });
  const obj = new T.Points(geo, material);
  const resolution = new T.Vector2();
  obj.onBeforeRender = (renderer) => {
    uniforms.pixels.value = renderer.getDrawingBufferSize(resolution).y;
  };
  return {
    obj,
    show(u, slice, elevation) {
      const n = countAt(data.times, u);
      geo.setDrawRange(0, n);
      uniforms.now.value = duration * u;
      uniforms.slice.value = Number(slice);
      if (!slice) return n;
      if (band?.height !== elevation) band = heightBand(data.xyz, elevation);
      uniforms.low.value = band.near;
      uniforms.high.value = band.far;
      return band.totals[n];
    },
  };
}

export function apartmentScan(parent, stand = false) {
  const rig = group(parent);
  const move = instrument(rig);
  // Only the carousel needs a cutaway base against its white page.
  const base = group(rig);
  const sweep = { origin: { value: v() }, radius: { value: 10 } };
  if (stand) {
    const tint = new T.ShaderMaterial({
      uniforms: sweep,
      vertexShader: `varying vec3 p;
        void main() {
          p=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `uniform vec3 origin;
        uniform float radius;
        varying vec3 p;
        void main(){
          float depth=radius-distance(p,origin);
          if(depth<0.)discard;
          float rim=1.-smoothstep(.001,.006*radius,depth);
          vec3 shell=mix(vec3(.0019,.0095,.033),vec3(.008,.058,.115),clamp(.38*p.y,0.,1.));
          gl_FragColor=vec4(mix(shell,vec3(.09,.65,.98),rim),1.);
          #include <colorspace_fragment>
        }`,
    });
    box(base, 7.65, 0.071, 5.64, 0.029, tint, 0, -0.051, 0);
    box(base, 7.65, 2.653, 0.059, 0.02, tint, 0, 1.298, -2.821);
    box(base, 0.057, 2.653, 3.84, 0.02, tint, -3.828, 1.298, -0.936);
    for (const obj of base.children) {
      obj.geometry.translate(...obj.position.toArray());
      obj.position.set(0, 0, 0);
    }
  }
  const locating = group(rig);
  hoop(locating, 0.27, 0.011, solid(0xffcb05), 0, 0.012, 0).rotation.x = PI / 2;
  const line = new T.BufferGeometry().setFromPoints(
    Array.from({ length: 201 }, (_, j) => {
      const { x, z } = robotPose(j / 200);
      return v(x, 0.009, z);
    }),
  );
  const track = new T.Line(line, new T.LineBasicMaterial({ color: 0xffc34f }));
  rig.add(track);
  // Pick actual returns from the latest short time window. This keeps
  // the rays attached to furniture instead of drawing through a wall.
  const segments = new T.BufferGeometry();
  const beams = new T.BufferAttribute(new Float32Array(6 * 14), 3).setUsage(T.DynamicDrawUsage);
  segments.setAttribute('position', beams);
  const rays = new T.LineSegments(
    segments,
    new T.LineBasicMaterial({ color: 0x43ceff, transparent: true, opacity: 0.55 }),
  );
  rays.frustumCulled = false;
  rig.add(rays);
  let scan, points;
  const ready = loadScan().then((d) => {
    scan = d;
    points = pointSet(d, sweep);
    rig.add(points.obj);
  });
  function pose(
    u,
    { slice = false, elevation = 0.115, seat = true, deploy = 1, radius = 10 } = {},
  ) {
    const { x, z, heading } = move(u, seat);
    const center = v(x - 0.031 * Math.cos(heading), 0.11528, z + 0.031 * Math.sin(heading));
    locating.position.set(x, 0.001, z);
    locating.scale.setScalar(deploy);
    track.visible = deploy > 0;
    line.setDrawRange(0, Math.floor(200 * u) + 1);
    base.visible = deploy > 0.001;
    sweep.origin.value.copy(center);
    sweep.radius.value = radius;
    const count = points?.show(u, slice, elevation) ?? 0;
    rays.visible = !!scan && !slice && u > 0 && u < 1;
    if (rays.visible) {
      const end = countAt(scan.times, u);
      const first = countAt(scan.times, u - 0.005);
      const k = Math.min(end - first, 14);
      for (let j = 0; j < k; j++) {
        const idx = first + Math.floor((j * (end - first)) / k);
        beams.setXYZ(2 * j, center.x, center.y, center.z);
        const endPoint = v()
          .fromArray(scan.xyz, 3 * idx)
          .sub(center)
          .clampLength(0, radius)
          .add(center);
        beams.setXYZ(2 * j + 1, endPoint.x, endPoint.y, endPoint.z);
      }
      beams.needsUpdate = true;
      segments.setDrawRange(0, 2 * k);
    }
    return { center, count, x, z };
  }
  return { ready, pose, rig };
}
