// The three.js part of the disc golf game: one hole, one disc, one camera.
// It knows nothing about sets or players. `index.js` tells it what to show.
import * as THREE from "../../vendor/three/three.module.js";
import { rng } from "./course.js";

const SKY = 0xdfe7ee;
const FAIRWAY_WIDTH = 8;
const TREES = 30;
const TALL = 18;    // the first trees are tall. The others are bushes.
const SHORE = 20;   // the distance from the tee line to the lagoon
const RAILS = 27;   // the distance from the tee line to the railroad
const TIES = 170;
const FEET = 8;     // the feet in one unit of the scene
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

  const ground = add(new THREE.PlaneGeometry(2400, 2400), lambert(0x8aa66b));
  ground.rotation.x = -Math.PI / 2;
  const fairway = add(new THREE.BufferGeometry(), lambert(0xa9cc86, { side: THREE.DoubleSide }));
  const path = add(new THREE.BufferGeometry(), lambert(0xcdbf9f, { side: THREE.DoubleSide }));
  const tee = add(new THREE.BoxGeometry(3.4, 0.16, 5), lambert(0x8c8f94), 0, 0.08, 0.6);

  const basket = new THREE.Group();
  scene.add(basket);
  const metal = lambert(0xa7adb3, { side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(0.16, 0.16, 5, 8), metal, 0, 2.5, 0, basket);
  add(new THREE.CylinderGeometry(1.45, 1.2, 1, 16, 1, true), metal, 0, 1.9, 0, basket);
  add(new THREE.CylinderGeometry(1.2, 1.2, 0.08, 16), metal, 0, 1.44, 0, basket);
  add(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 16, 1, true), lambert(0xf2c14e, { side: THREE.DoubleSide }), 0, 4.8, 0, basket);

  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1), lambert(0x5f7f5c, { flatShading: true }), TREES);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.4, 1, 6), lambert(0xb5a58c), TREES);
  const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 7, 7), lambert(0x3f6b46, { flatShading: true }), TREES);
  scene.add(crowns, trunks, pines);

  // The park: a lagoon on one side of the hole and a railroad on the other.
  // `park.scale.x` is 1 when the lagoon is on the right, and -1 on the left.
  const park = new THREE.Group();
  scene.add(park);
  const water = lambert(0x7fa9bd);
  const lagoon = new THREE.Group();
  park.add(lagoon);
  add(new THREE.PlaneGeometry(600, 2400), water, SHORE + 300, 0.02, 0, lagoon).rotation.x = -Math.PI / 2;
  const creek = add(new THREE.PlaneGeometry(SHORE + RAILS + 30, 1.3), lambert(0x86a9b4), (SHORE - RAILS + 30) / 2, 0.045, 0, park);
  creek.rotation.x = -Math.PI / 2;
  const inlet = add(new THREE.PlaneGeometry(SHORE + 9, 1), water, SHORE / 2 - 4.5, 0.05, 0, park);
  inlet.rotation.x = -Math.PI / 2;
  const haze = { fog: false };
  add(new THREE.BoxGeometry(40, 2, 2400), lambert(0x9fb3a6, haze), SHORE + 330, 1, 0, lagoon);
  const skyline = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lambert(0xb4c2d1, haze), 16);
  park.add(skyline);
  add(new THREE.BoxGeometry(6, 0.3, 2400), lambert(0x9a9388), -RAILS, 0.15, 0, park);
  const steel = lambert(0x4a4a4a);
  add(new THREE.BoxGeometry(0.2, 0.25, 2400), steel, -RAILS - 1.1, 0.45, 0, park);
  add(new THREE.BoxGeometry(0.2, 0.25, 2400), steel, -RAILS + 1.1, 0.45, 0, park);
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 0.12, 0.5), lambert(0x5c4a3a), TIES);
  park.add(ties);

  const disc = add(new THREE.CylinderGeometry(1, 1, 0.16, 24), lambert(0xf7f7f2));
  const shadow = add(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({ color: 0x1d2b1a, transparent: true, opacity: 0.25, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;

  let curve = null;
  let length = 40;
  let shore = SHORE;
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

  // A flat strip along the fairway: `center` units to the right of its middle.
  function buildStrip(mesh, center, width, y) {
    const steps = 28;
    const positions = [];
    const normals = [];
    const index = [];
    for (let i = 0; i <= steps; i++) {
      for (const side of [center + width / 2, center - width / 2]) {
        along(i / steps, side, b);
        positions.push(b.x, y, b.z);
        normals.push(0, 1, 0);
      }
      if (i < steps) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry();
    mesh.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    mesh.geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    mesh.geometry.setIndex(index);
  }

  // The lagoon, the railroad and the far skyline, on the correct sides.
  function buildPark() {
    park.scale.x = hole.side;
    lagoon.position.x = shore - SHORE;
    inlet.visible = hole.water === "carry";
    creek.visible = hole.creek;
    creek.position.z = -length * 0.84;
    inlet.scale.y = length * 0.16;
    inlet.position.z = -length * 0.66;
    const random = rng(`skyline|${hole.side}`);
    for (let i = 0; i < 16; i++) {
      const tall = 10 + random() * 34 + (i > 5 && i < 11 ? 30 : 0);
      dummy.scale.set(9 + random() * 6, tall, 9);
      dummy.position.set(SHORE + 345, tall / 2, -length - 30 - i * 13);
      dummy.updateMatrix();
      skyline.setMatrixAt(i, dummy.matrix);
    }
    skyline.instanceMatrix.needsUpdate = true;
    dummy.scale.setScalar(1);
    for (let i = 0; i < TIES; i++) {
      dummy.position.set(-RAILS, 0.34, 70 - i * 2.4);
      dummy.updateMatrix();
      ties.setMatrixAt(i, dummy.matrix);
    }
    ties.instanceMatrix.needsUpdate = true;
  }

  // Eucalyptus-like trees and low bushes. Most are on the railroad side.
  // None is in the lagoon or on the tracks.
  function buildTrees() {
    const random = rng(`${seed}|trees|${hole.number}`);
    for (let i = 0; i < TREES; i++) {
      const t = i < TREES - 5 ? random() : 1.05 + random() * 0.3;
      // Very few trees are along the railroad. The last tall tree can be the
      // large tree that hangs over the water of the hole.
      const guard = hole.guard && i === TALL - 1;
      const toWater = guard || random() < 0.8 ? 1 : -1;
      const offset = FAIRWAY_WIDTH / 2 + 3.5 + random() * 16;
      along(Math.min(t, 1), toWater * hole.side * offset, b);
      if (t > 1) b.z = -length * t;
      const across = clamp(b.x * hole.side, -RAILS + 5, shore - 3);
      if (!guard) b.x = across * hole.side;
      const size = guard ? 2.1 : 0.75 + random() * 0.7;
      const tall = i < TALL;
      const pine = tall && !guard && random() < 0.35;
      // Only some holes have trees on the water side.
      const few = random() < 0.5;
      const kind = hole.shoreTrees;
      const hidden = toWater > 0 && !guard && !(kind === "all"
        || (kind === "half" && t < 0.5) || (kind === "few" && t < 0.5 && few));
      if (guard) b.set((hole.guard === "right" ? 1 : -1) * 7.5, 0, -length * 0.62);
      const trunk = tall ? 5.5 * size : 0.01;
      dummy.scale.set(size, trunk, size);
      dummy.position.set(b.x, trunk / 2, b.z);
      dummy.updateMatrix();
      if (hidden) dummy.matrix.makeScale(0, 0, 0);
      trunks.setMatrixAt(i, dummy.matrix);
      if (tall) dummy.scale.set(size, size * 1.35, size);
      else dummy.scale.set(size * 0.9, size * 0.5, size * 0.9);
      dummy.position.y = tall ? trunk + 2.4 * size : 0.9 * size;
      dummy.updateMatrix();
      const crown = dummy.matrix.clone();
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, pine || hidden ? dummy.matrix : crown);
      dummy.scale.setScalar(size);
      dummy.position.y = trunk * 0.5 + 3.2 * size;
      dummy.updateMatrix();
      if (!pine || hidden) dummy.matrix.makeScale(0, 0, 0);
      pines.setMatrixAt(i, dummy.matrix);
    }
    pines.instanceMatrix.needsUpdate = true;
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

    // Builds the hole from its length, its dogleg and its water.
    setHole(nextHole, courseSeed) {
      hole = nextHole;
      seed = courseSeed;
      api.holeNumber = hole.number;
      length = clamp(hole.feet / FEET, 22, 95);
      // The control point makes the curve go through the dogleg of the real hole.
      const control = new THREE.Vector3(0, 0, -length * 0.5);
      if (hole.dogleg) {
        const u = hole.dogleg.at;
        control.x = hole.dogleg.right / FEET / (2 * u * (1 - u));
        control.z = -length * (u - u * u) / (2 * u * (1 - u));
      }
      curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), control, new THREE.Vector3(0, 0, -length));
      shore = hole.water ? SHORE : SHORE + 22;
      buildStrip(fairway, 0, FAIRWAY_WIDTH, 0.03);
      buildStrip(path, -hole.side * 8.5, 2.2, 0.04);
      buildTrees();
      buildPark();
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
      // A disc does not stop in the water that crosses holes 8 and 18.
      let t = throws / par;
      if (hole.water === "carry" && t > 0.55 && t < 0.77) t = t < 0.66 ? 0.53 : 0.79;
      return along(t, (random() * 2 - 1) * 2.4, out).setY(0.12);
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
