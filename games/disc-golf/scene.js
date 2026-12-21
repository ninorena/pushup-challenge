// The three.js part of the disc golf game: one hole, one disc, one camera.
// It knows nothing about sets or players. `index.js` tells it what to show.
import * as THREE from "../../vendor/three/three.module.js";
import { rng } from "./course.js";

const SKY = 0xdfe7ee;
const FAIRWAY_WIDTH = 8;
const TREES = 30;
const BASKET_REST = 1.75; // the height of a disc that lies in the basket
const BASKET_TOP = 3.9;   // the height at which a disc hits the chains

function webglWorks() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

// Returns null when the device cannot draw WebGL. Adds nothing to the page.
export function createScene() {
  if (!webglWorks()) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 50, 200);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 900);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x71805c, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(30, 60, 20);
  scene.add(sun);

  const lambert = (color, more) => new THREE.MeshLambertMaterial({ color, ...more });
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = scene) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const ground = add(new THREE.PlaneGeometry(2400, 2400), lambert(0x7fa66a));
  ground.rotation.x = -Math.PI / 2;
  const fairway = add(new THREE.BufferGeometry(), lambert(0xa9cc86, { side: THREE.DoubleSide }));
  const tee = add(new THREE.BoxGeometry(3.4, 0.16, 5), lambert(0x8c8f94), 0, 0.08, 0.6);

  const basket = new THREE.Group();
  scene.add(basket);
  const metal = lambert(0xa7adb3, { side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(0.16, 0.16, 5, 8), metal, 0, 2.5, 0, basket);
  add(new THREE.CylinderGeometry(1.45, 1.2, 1, 16, 1, true), metal, 0, 1.9, 0, basket);
  add(new THREE.CylinderGeometry(1.2, 1.2, 0.08, 16), metal, 0, 1.44, 0, basket);
  add(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 16, 1, true), lambert(0xf2c14e, { side: THREE.DoubleSide }), 0, 4.8, 0, basket);

  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 6.5, 7), lambert(0x3f6b46), TREES);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.4, 1.6, 6), lambert(0x6b5540), TREES);
  scene.add(crowns, trunks);

  const disc = add(new THREE.CylinderGeometry(1, 1, 0.16, 24), lambert(0xf7f7f2));
  const shadow = add(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({ color: 0x1d2b1a, transparent: true, opacity: 0.25, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;

  let curve = null;
  let length = 40;
  let seed = "";
  let hole = null;
  let aspect = 1;
  let fogNear = 50;
  let fogFar = 200;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  // The point at fraction `t` of the fairway, moved `side` units to the right.
  function along(t, side, out) {
    curve.getPoint(t, out);
    curve.getTangent(t, a);
    out.x += -a.z * side;
    out.z += a.x * side;
    return out;
  }

  function buildFairway() {
    const steps = 28;
    const positions = [];
    const normals = [];
    const index = [];
    for (let i = 0; i <= steps; i++) {
      for (const side of [FAIRWAY_WIDTH / 2, -FAIRWAY_WIDTH / 2]) {
        along(i / steps, side, b);
        positions.push(b.x, 0.03, b.z);
        normals.push(0, 1, 0);
      }
      if (i < steps) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    fairway.geometry.dispose();
    fairway.geometry = new THREE.BufferGeometry();
    fairway.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    fairway.geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    fairway.geometry.setIndex(index);
  }

  function buildTrees() {
    const random = rng(`${seed}|trees|${hole.number}`);
    for (let i = 0; i < TREES; i++) {
      const t = i < TREES - 5 ? random() : 1.05 + random() * 0.25;
      const side = (random() < 0.5 ? -1 : 1) * (FAIRWAY_WIDTH / 2 + 4 + random() * 18);
      if (t <= 1) along(t, side, b);
      else b.set(side, 0, -length * t);
      const size = 0.8 + random() * 0.8;
      dummy.scale.setScalar(size);
      dummy.position.set(b.x, 0.8 * size, b.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 4.6 * size;
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
  }

  // Move the camera back from the middle of the hole until the tee, the
  // fairway, the basket and the top of a throw are all in the frame.
  function fitCamera() {
    if (!curve) return;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const pitch = aspect < 1 ? 0.5 : 0.34;
    const focus = curve.getPoint(0.5, new THREE.Vector3());
    const back = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const points = [];
    for (let i = 0; i <= 6; i++) {
      points.push(along(i / 6, 6, new THREE.Vector3()), along(i / 6, -6, new THREE.Vector3()));
    }
    points.push(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 7, -length));
    points.push(curve.getPoint(0.5, new THREE.Vector3()).setY(clamp(length * 0.22, 2, 16) + 2));
    let distance = length * 0.5;
    for (; distance < length * 8; distance *= 1.05) {
      camera.position.copy(focus).addScaledVector(back, distance);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      const inFrame = points.every((point) => {
        a.copy(point).project(camera);
        return a.z < 1 && Math.abs(a.x) < 0.9 && a.y > -0.9 && a.y < 0.72;
      });
      if (inFrame) break;
    }
    fogNear = distance + length * 0.7;
    fogFar = distance + length * 2.2;
  }

  const api = {
    dom: renderer.domElement,
    holeNumber: 0,

    setSize(width, height) {
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      aspect = width / height;
      fitCamera();
    },

    // Builds the hole. `bend` moves the middle of the fairway to one side.
    setHole(nextHole, courseSeed) {
      hole = nextHole;
      seed = courseSeed;
      api.holeNumber = hole.number;
      length = clamp(hole.feet / 8, 22, 95);
      curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(hole.bend * length * 0.45, 0, -length * 0.5),
        new THREE.Vector3(0, 0, -length),
      );
      buildFairway();
      buildTrees();
      tee.position.set(0, 0.08, 0.6);
      basket.position.set(0, 0, -length);
      fitCamera();
    },

    // Where the disc lies after `throws` of `par`. The last throw is in the basket.
    lie(throws, par) {
      const out = new THREE.Vector3();
      if (throws <= 0) return out.set(0, 0.3, 0);
      if (throws >= par) return out.set(0, BASKET_REST, -length);
      const random = rng(`${seed}|lie|${hole.number}|${throws}`);
      return along(throws / par, (random() * 2 - 1) * 2.4, out).setY(0.12);
    },

    place(position, color) {
      disc.position.copy(position);
      disc.rotation.set(0, 0, 0);
      if (color) disc.material.color.set(color);
    },

    // The disc at fraction `k` of a throw from `from` to `to`.
    // `into` makes the disc hit the chains and drop into the basket.
    fly(from, to, k, color, into) {
      if (color) disc.material.color.set(color);
      let end = to;
      let part = k;
      if (into) {
        end = b.copy(to).setY(BASKET_TOP);
        part = Math.min(1, k / 0.84);
      }
      const reach = from.distanceTo(end);
      disc.position.lerpVectors(from, end, part);
      disc.position.y += clamp(reach * 0.22, 2, 16) * 4 * part * (1 - part);
      a.subVectors(end, from).setY(0).normalize();
      const curl = Math.sin(Math.PI * part);
      disc.position.x += -a.z * curl * reach * 0.07;
      disc.position.z += a.x * curl * reach * 0.07;
      disc.rotation.set(0, 0, -curl * 0.45);
      if (into && k > 0.84) {
        disc.position.copy(end).lerp(to, (k - 0.84) / 0.16);
        disc.rotation.set(0, 0, 0);
      }
    },

    // 0 is a clear hole. 1 hides the whole hole in fog.
    setFog(k) {
      scene.fog.near = fogNear + (0.1 - fogNear) * k;
      scene.fog.far = fogFar + (1 - fogFar) * k;
    },

    render() {
      // A far disc is drawn larger, so that a person can follow it on a phone.
      const size = Math.max(1, camera.position.distanceTo(disc.position) / 55);
      disc.scale.set(size, 1, size);
      shadow.position.set(disc.position.x, 0.06, disc.position.z);
      shadow.scale.setScalar(size);
      shadow.visible = disc.position.y < BASKET_REST - 0.1 || disc.position.y > BASKET_REST + 0.1;
      renderer.render(scene, camera);
    },

    dispose() {
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  api.setFog(0);
  return api;
}
