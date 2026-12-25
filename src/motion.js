import {
  Group,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { makeModel } from './models.js';
import { makeScene } from './scenes.js';

const clamp = (x) => Math.max(0, Math.min(1, x));
export function ease(t) {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
}

// All times are seconds from the first close-up. The same clock drives
// labels, physical animation, manual replays, and deterministic stills.
export const timing = Object.freeze({
  open: 1.2,
  pull: 2.5,
  caption: 3.5,
  action: 4.3,
  result: 7.2,
  handoff: 9.5,
  duration: 10.6,
});
export function timeline(seconds) {
  const time = Math.max(0, Math.min(timing.duration, seconds));
  const pull = clamp((time - timing.pull) / (timing.action - timing.pull));
  return {
    time,
    phase: time < timing.caption ? 'sensor' : time < timing.result ? 'action' : 'result',
    entrance: 1 - ease(time / 1.49),
    open: ease(time / timing.open) * (1 - ease((time - timing.pull) / 0.74)),
    progress: ease(pull),
    // Close the housing first. The camera picks up speed just after it starts moving.
    zoom: ease((pull - 0.11) / 0.89),
    reveal: ease((pull - 0.32) / 0.6),
    action: clamp((time - timing.action) / (timing.handoff - timing.action)),
    transition: clamp((time - timing.handoff) / (timing.duration - timing.handoff)),
  };
}

function steer(angle, target, progress) {
  const delta = target - angle;
  return angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * progress;
}

// One reusable render target isolates each whole three-dimensional layer.
// Individual materials keep their original opacity and depth testing. The
// composite pass only handles rack focus and the edge of the expanding shot.
function compositor(renderer) {
  const buffer = new WebGLRenderTarget(1, 1, {
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const controls = {
    frameMap: { value: buffer.texture },
    alpha: { value: 1 },
    offsetUV: { value: new Vector2() },
    center: { value: new Vector2() },
    aspect: { value: 1 },
    radius: { value: 0 },
    shutter: { value: 0 },
    drift: { value: 0 },
  };
  const material = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: controls,
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D frameMap;
      uniform vec2 offsetUV, center;
      uniform float alpha, radius, aspect, shutter, drift;
      varying vec2 v;
      void main() {
        float d = length((v-center)*vec2(aspect,1.));
        float coverage = 1. - smoothstep(radius-.19, radius+.19, d);
        if (coverage <= .001) discard;
        vec4 c = texture2D(frameMap,v);
        if (offsetUV.x > 0. || shutter > 0.) {
          // Defocus grows away from the tracked detail. Integrate the
          // accelerating camera on both sides of the shutter midpoint.
          vec2 aperture = offsetUV * (.58 + .87*smoothstep(.035,.69,d));
          vec2 ray = (v-center)*shutter + vec2(drift,.12*drift);
          vec2 a = aperture * vec2(.38,.92) + ray;
          vec2 b = aperture * vec2(-.92,.38) + ray*.72;
          vec2 u = aperture * vec2(.51,-.19) + ray*.43;
          vec2 w = aperture * vec2(.19,.51) - ray*.19;
          c = c * .16
            + .08*(texture2D(frameMap,v+a)+texture2D(frameMap,v-a)
                  +texture2D(frameMap,v+b)+texture2D(frameMap,v-b))
            + .13*(texture2D(frameMap,v+u)+texture2D(frameMap,v-u)
                  +texture2D(frameMap,v+w)+texture2D(frameMap,v-w));
        }
        // Unpremultiply before display conversion so faint signals retain their color.
        gl_FragColor = vec4(c.rgb / max(c.a,.001), c.a * alpha * coverage);
        #include <colorspace_fragment>
      }`,
  });
  const pass = new Mesh(new PlaneGeometry(2, 2), material);
  pass.frustumCulled = false;
  const composite = new Scene();
  composite.add(pass);

  function render(scene, camera, opacity, blur, focus) {
    if (opacity < 0.002) return;
    if (opacity > 0.998 && blur < 0.05 && focus.radius == null && focus.shutter < 0.001) {
      renderer.clearDepth();
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(buffer);
    try {
      renderer.clear();
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    const aspect = buffer.width / buffer.height;
    const pixel = blur * renderer.getPixelRatio();
    controls.alpha.value = opacity;
    controls.offsetUV.value.set(pixel / buffer.width, pixel / buffer.height);
    controls.aspect.value = aspect;
    controls.center.value.set(0.5 + focus.x, 0.5 + focus.y);
    controls.radius.value = focus.radius ?? 2 * (aspect + 1);
    controls.shutter.value = focus.shutter;
    controls.drift.value = focus.drift;
    renderer.render(composite, camera);
  }
  return { buffer, composite, render };
}

export function makeStage(canvas, invalidate = () => {}) {
  const options = { alpha: true, antialias: true, powerPreference: 'low-power' };
  const context = canvas.getContext('webgl2', options);
  if (!context) return null;
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);
  const camera = new OrthographicCamera(-3, 3, 3, -3, 0.01, 120);
  camera.position.z = 30;
  const { buffer, composite, render } = compositor(renderer);
  const parts = new Map();
  const anchor = new Vector3();
  let aspect = 1;

  function prepare(id, kind) {
    const key = id + '/' + kind;
    if (parts.has(key)) return parts.get(key);
    const asset = kind === 'model' ? makeModel(id) : makeScene(id);
    const scene = new Scene(),
      orbit = new Group();
    orbit.add(asset.root);
    scene.add(orbit);
    const part = { asset, orbit, scene, loading: Boolean(asset.ready) };
    parts.set(key, part);
    // An asset may progressively replace its proxy inside the same group.
    if (asset.ready) {
      const loaded = () => {
        part.loading = false;
        invalidate();
      };
      Promise.resolve(asset.ready).then(loaded, (error) => {
        console.warn('Could not load full geometry for ' + id, error);
        part.failed = error;
        loaded();
      });
    }
    return part;
  }
  function available(id, kind) {
    const part = prepare(id, kind);
    if (part.failed && kind === 'model') throw part.failed;
    return !part.loading;
  }
  function ready(id) {
    return Promise.all(['model', 'scene'].map((kind) => prepare(id, kind).asset.ready));
  }
  function preload(id, kind) {
    for (const type of kind ? [kind] : ['model', 'scene']) {
      const part = prepare(id, type);
      if (part.compiled) continue;
      if (part.loading) {
        if (!part.scheduled) {
          part.scheduled = true;
          part.asset.ready.then(
            () => {
              const compile = () => {
                if (!document.hidden && !context.isContextLost()) preload(id, type);
              };
              if (window.requestIdleCallback) window.requestIdleCallback(compile);
              else setTimeout(compile, 30);
            },
            () => {},
          );
        }
        continue;
      }
      renderer.compile(composite, camera);
      renderer.compile(part.scene, camera);
      try {
        renderer.setRenderTarget(buffer);
        renderer.compile(part.scene, camera);
        part.compiled = true;
      } finally {
        renderer.setRenderTarget(null);
      }
    }
  }
  function resize(w, h) {
    if (!w || !h) return;
    aspect = w / h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    buffer.setSize(canvas.width, canvas.height);
  }
  function height(asset) {
    return Math.max(asset.height, asset.width / aspect);
  }

  // The origin of the shot appears at (x,y), in fractions of the viewport
  // measured from center. Changing the frustum preserves the lighting rig.
  function frame(h, x, y) {
    const w = h * aspect;
    camera.left = -(0.5 + x) * w;
    camera.right = (0.5 - x) * w;
    camera.top = (0.5 - y) * h;
    camera.bottom = -(0.5 + y) * h;
    camera.updateProjectionMatrix();
  }

  // Follow a physical feature into the macro shot. The incoming instrument
  // takes over at the same screen-space point before the outgoing shot ends.
  // Both cameras move fastest as the feature passes the focal plane.
  function shot(id, clock, yaw, tilt, p, direction, entering) {
    // A failed optional asset should leave the detailed instrument visible.
    if (clock.progress > 0 && prepare(id, 'scene').failed) clock = timeline(1.65);
    const { time, progress, zoom, entrance, action, reveal, open } = clock;
    const visibility = entering ? ease((p - 0.341) / 0.22) : 1 - ease((p - 0.49) / 0.156);
    if (visibility < 0.001) return;
    const lead = entering ? 0 : 0.052 * ease((time - 8.83) / (timing.handoff - 8.83));
    const approach = clamp((entering ? 1 - p : p) / 0.635);
    const flight = Math.pow(approach, 2.23);
    const magnification = (1 + lead) * Math.pow(entering ? 5.95 : 15, flight);
    const lock = lead + (1 - lead) * ease((entering ? 1 - p : p) / 0.495);
    const sweep = direction * (entering ? -1 : 1);
    const speed = Math.sin(Math.PI * p) ** 4;
    const rack = 4 * zoom * (1 - zoom);
    const orient = (part) =>
      part.orbit.rotation.set(
        0.07 * lock,
        sweep * (0.18 * lock + 0.15 * flight),
        -0.051 * sweep * lock,
      );
    const sensor = zoom < 1 ? prepare(id, 'model') : null;
    const world = progress > 0 ? prepare(id, 'scene') : null;
    const device = sensor?.asset;
    const application = world?.asset;

    let x = 0,
      y = -0.023 * entrance;
    let modelHeight = sensor ? height(device) / (1 + 0.085 * entrance) : 0;
    let roomHeight = 0,
      originX = 0,
      originY = 0;
    if (world) {
      orient(world);
      application.pose(time, progress, action);
      const wide = height(application);
      roomHeight = wide;
      if (sensor) {
        // The rigs share one physical anchor. Interpolate magnification
        // geometrically while the anchor arcs from screen center to its seat.
        const size = application.size ?? 0.04;
        const close = modelHeight * size;
        roomHeight = close * Math.pow(wide / close, zoom);
        modelHeight = roomHeight / size;
        application.root.localToWorld(anchor.copy(application.anchor));
        const arc = Math.sin(Math.PI * zoom);
        x = (anchor.x * zoom) / (wide * aspect) - 0.017 * arc;
        y = (anchor.y * zoom) / wide + 0.029 * arc;
        originX = x - anchor.x / (roomHeight * aspect);
        originY = y - anchor.y / roomHeight;
      }
    }
    if (sensor) {
      orient(sensor);
      const head = device.yaw + yaw - 0.51 * entrance + 0.157 * Math.sin(time * 0.87);
      const pitch = device.tilt + tilt - 0.11 * entrance + 0.028 * Math.sin(time * 0.8);
      device.pose(
        time,
        steer(head, application?.dockYaw ?? device.yaw + 0.41, progress),
        steer(pitch, application?.dockTilt ?? device.tilt, progress),
        open,
      );
    }

    let targetX = x,
      targetY = y;
    if (lock > 0 && world && zoom > 0.88) {
      const handoff = ease((zoom - 0.88) / 0.12);
      application.root.localToWorld(anchor.copy(application.exit ?? application.anchor));
      targetX += (originX + anchor.x / (roomHeight * aspect) - x) * handoff;
      targetY += (originY + anchor.y / roomHeight - y) * handoff;
    } else if (lock > 0 && device?.entry) {
      device.root.localToWorld(anchor.copy(device.entry));
      targetX += ((1 - zoom) * anchor.x) / (modelHeight * aspect);
      targetY += ((1 - zoom) * anchor.y) / modelHeight;
    }
    const bend = Math.sin(Math.PI * lock);
    const focus = {
      x: (1 - lock) * targetX + 0.056 * sweep * bend,
      y: (1 - lock) * targetY + 0.027 * lock - 0.043 * bend,
      shutter: 0.047 * speed + 0.026 * rack,
      drift: direction * 0.006 * speed,
    };

    function layer(part, h, cx, cy, alpha, aperture, blur) {
      if (alpha < 0.002 || aperture <= 0) return;
      frame(
        h / magnification,
        focus.x + (cx - targetX) * magnification,
        focus.y + (cy - targetY) * magnification,
      );
      if (aperture < 1) {
        const corner = Math.hypot((0.5 + Math.abs(focus.x)) * aspect, 0.5 + Math.abs(focus.y));
        focus.radius = (corner + 0.4) * aperture - 0.2;
      } else focus.radius = null;
      render(part.scene, camera, alpha, blur + 3.85 * speed, focus);
    }

    if (world) layer(world, roomHeight, originX, originY, visibility, reveal, 3.7 * (1 - reveal));
    if (sensor) {
      // Relinquish the high-detail sensor only when the smaller, mounted
      // representation has reached the same scale and screen position.
      const seated = ease((zoom - 0.88) / 0.12);
      layer(
        sensor,
        modelHeight,
        x,
        y,
        entering ? 1 : visibility * (1 - seated),
        entering ? visibility : 1,
        rack * 0.76,
      );
    }
  }

  // Scrub with draw(id, localSeconds, { next }). A manual turn can depart
  // from any instant by specifying transition (0–1) and direction (+/-1).
  function draw(id, seconds, options = {}) {
    const clock = timeline(seconds);
    const p = clamp(options.transition ?? clock.transition);
    const direction = options.direction ?? 1;
    renderer.clear();
    if (p < 1) shot(id, clock, options.yaw ?? 0, options.tilt ?? 0, p, direction, false);
    if (p > 0) shot(options.next ?? id, timeline(options.nextTime ?? 0), 0, 0, p, direction, true);
  }
  return { resize, draw, ready, preload, available };
}
