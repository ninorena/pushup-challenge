// The three.js part of the disc golf game: one hole, one disc, one camera.
// It knows nothing about sets or players. `index.js` tells it what to show.
import * as THREE from "../../vendor/three/three.module.js";
import { rng } from "./course.js";

const SKY = 0xdfe7ee;
const FAIRWAY_WIDTH = 8;
const SIGN_FAIRWAY_WIDTH = 3; // a hole that is traced from its tee sign
const SIGN_TREE_SIZE = 0.6;   // smaller trees, so that the path and the fairway show
const CREEK_WIDTH = 6;      // feet, when the sign data gives no `creekWidth`
const CREEKS = 2;           // the most creeks on one tee sign
const BUILDINGS = 2;        // the most buildings on one tee sign
const BRIDGES = 2;          // the most footbridges on one tee sign
const REEDS = 1400;         // the most reeds on one tee sign
const REED_DENSITY = 3.5;   // reeds in each square unit of an outline
const TREES = 30;
const TALL = 18;    // the first trees are tall. The others are bushes.
const SHORE = 20;   // the distance from the tee line to the lagoon
const RAILS = 27;   // the distance from the tee line to the railroad
const RAIL_GAP = 4; // the least distance from the tee line to the first rail of a tee sign
const TIES = 170;
const FEET = 8;     // the feet in one unit of the scene
const BASKET_REST = 1.75; // the height of a disc that lies in the basket
const BASKET_TOP = 3.9;   // the height at which a disc hits the chains
const CHAINS = 21;
const SPARKS = 40;

function webglWorks() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

// A point of a tee sign: [feet to the right of the tee line, feet along it].
const at = (point) => new THREE.Vector3(point[0] / FEET, 0, -point[1] / FEET);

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
  const camera = new THREE.PerspectiveCamera(40, 1, 2, 900);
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
  const flat = (color) => add(new THREE.BufferGeometry(), lambert(color, { side: THREE.DoubleSide }));

  const ground = add(new THREE.PlaneGeometry(2400, 2400), lambert(0x8aa66b));
  ground.rotation.x = -Math.PI / 2;
  const fairway = flat(0xa9cc86);
  const path = flat(0xcdbf9f);
  const tee = add(new THREE.BoxGeometry(3.4, 0.16, 5), lambert(0x8c8f94), 0, 0.08, 0.6);

  // The parts that only a hole from a tee sign has: the real shore, its bank,
  // the yellow borders of the path, ponds, creeks and buildings.
  const shoreWater = flat(0x7fa9bd);
  const bank = flat(0xc9b78f);
  const edges = [flat(0xd9c84a), flat(0xd9c84a)];
  const ponds = add(new THREE.BufferGeometry(), lambert(0x7fa9bd), 0, 0.035, 0);
  const creeks = Array.from({ length: CREEKS }, () => flat(0x86a9b4));
  const buildings = Array.from({ length: BUILDINGS }, () => {
    const building = new THREE.Group();
    scene.add(building);
    add(new THREE.BoxGeometry(2.3, 1.3, 4.1), lambert(0xcfc6b4), 0, 0.65, 0, building);
    add(new THREE.BoxGeometry(2.7, 0.18, 4.5), lambert(0x80858a), 0, 1.39, 0, building);
    return building;
  });
  // A footbridge is a thin, flat, wooden box, scaled to its length.
  const bridges = Array.from({ length: BRIDGES }, () => add(new THREE.BoxGeometry(1, 0.14, 1), lambert(0x9b7653)));
  // Reeds are thin, tall cones that fill an outline, so that the water mostly does not show.
  const reeds = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 1, 5).translate(0, 0.5, 0), lambert(0xffffff), REEDS);
  reeds.frustumCulled = false;
  scene.add(reeds);
  const reedColors = [new THREE.Color(0xa6a86a), new THREE.Color(0x8c9a5c), new THREE.Color(0xbfae7a)];
  const signOnly = [shoreWater, bank, ...edges, ponds, ...creeks, ...buildings, ...bridges, reeds];

  // The basket: a pole, a tray, a yellow band, and chains from the band to the pole.
  const basket = new THREE.Group();
  scene.add(basket);
  const metal = lambert(0xa7adb3, { side: THREE.DoubleSide });
  const band = lambert(0xf2c14e, { side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(0.13, 0.13, 5, 8), metal, 0, 2.5, 0, basket);
  add(new THREE.CylinderGeometry(0.75, 0.85, 0.1, 12), metal, 0, 0.05, 0, basket);
  add(new THREE.CylinderGeometry(1.45, 1.2, 0.9, 20, 1, true), metal, 0, 1.9, 0, basket);
  add(new THREE.CylinderGeometry(1.2, 1.2, 0.08, 20), metal, 0, 1.44, 0, basket);
  add(new THREE.TorusGeometry(1.45, 0.06, 6, 24), metal, 0, 2.35, 0, basket).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(1.55, 1.55, 0.45, 20, 1, true), band, 0, 4.78, 0, basket);
  add(new THREE.TorusGeometry(1.55, 0.06, 6, 24), band, 0, 5, 0, basket).rotation.x = Math.PI / 2;
  const chains = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4), lambert(0xd9dde1), CHAINS);
  basket.add(chains);

  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1), lambert(0x5f7f5c, { flatShading: true }), TREES);
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.6, 1), lambert(0x71906a, { flatShading: true }), TREES * 2);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.4, 1, 6), lambert(0xb5a58c), TREES);
  const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 7, 7), lambert(0x3f6b46, { flatShading: true }), TREES);
  const shade = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x1d2b1a, transparent: true, opacity: 0.16, depthWrite: false }),
    TREES,
  );
  scene.add(shade, crowns, puffs, trunks, pines);

  // The post next to the tee, with the number of the real hole.
  const post = new THREE.Group();
  scene.add(post);
  const postCanvas = document.createElement("canvas");
  postCanvas.width = 128;
  postCanvas.height = 160;
  const postTexture = new THREE.CanvasTexture(postCanvas);
  postTexture.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 6), metal, 0, 1.2, 0, post);
  add(new THREE.PlaneGeometry(1.4, 1.75), new THREE.MeshBasicMaterial({ map: postTexture }), 0, 2.6, 0.12, post);

  // The park: a lagoon on one side of the hole and a railroad on the other.
  // `park.scale.x` is 1 when the lagoon is on the right, and -1 on the left.
  const park = new THREE.Group();
  scene.add(park);
  const water = lambert(0x7fa9bd);
  const lagoon = new THREE.Group();
  park.add(lagoon);
  const lagoonPlane = add(new THREE.PlaneGeometry(600, 2400), water, SHORE + 300, 0.02, 0, lagoon);
  lagoonPlane.rotation.x = -Math.PI / 2;
  const creek = add(new THREE.PlaneGeometry(SHORE + RAILS + 30, 1.3), lambert(0x86a9b4), (SHORE - RAILS + 30) / 2, 0.045, 0, park);
  creek.rotation.x = -Math.PI / 2;
  const inlet = add(new THREE.PlaneGeometry(SHORE + 9, 1), water, SHORE / 2 - 4.5, 0.05, 0, park);
  inlet.rotation.x = -Math.PI / 2;
  const haze = { fog: false };
  add(new THREE.BoxGeometry(40, 2, 2400), lambert(0x9fb3a6), SHORE + 330, 1, 0, lagoon);
  const skyline = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lambert(0xb4c2d1, haze), 16);
  park.add(skyline);
  // `railroad.position.x` moves the railroad to where a tee sign shows it.
  const railroad = new THREE.Group();
  park.add(railroad);
  add(new THREE.BoxGeometry(6, 0.3, 2400), lambert(0x9a9388), -RAILS, 0.15, 0, railroad);
  const steel = lambert(0x4a4a4a);
  add(new THREE.BoxGeometry(0.2, 0.25, 2400), steel, -RAILS - 1.1, 0.45, 0, railroad);
  add(new THREE.BoxGeometry(0.2, 0.25, 2400), steel, -RAILS + 1.1, 0.45, 0, railroad);
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 0.12, 0.5), lambert(0x5c4a3a), TIES);
  railroad.add(ties);

  const disc = add(new THREE.CylinderGeometry(1, 1, 0.16, 24), lambert(0xf7f7f2));
  const shadow = add(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({ color: 0x1d2b1a, transparent: true, opacity: 0.25, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;

  // The gold sparks of the moment when the week is complete.
  const sparks = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ color: 0xf2c14e, size: 0.8, transparent: true, depthWrite: false, fog: false }),
  );
  sparks.geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(SPARKS * 3), 3));
  sparks.frustumCulled = false;
  sparks.visible = false;
  scene.add(sparks);
  const sparkWays = [];
  for (let i = 0, random = rng("sparks"); i < SPARKS; i++) {
    const turn = random() * Math.PI * 2;
    const rise = 0.25 + random() * 0.75;
    const out = Math.sqrt(1 - rise * rise) * (0.5 + random() * 0.5);
    sparkWays.push(new THREE.Vector3(Math.cos(turn) * out, rise, Math.sin(turn) * out));
  }

  let curve = null;
  let length = 40;
  let shore = SHORE;
  let seed = "";
  let hole = null;
  let traced = null; // the tee sign data of the hole, when it has that
  let aspect = 1;
  let fogNear = 50;
  let fogFar = 200;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0);

  function put(mesh, index, x, y, z, sx, sy, sz) {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }

  // The chains go from the yellow band down to the pole: an outer ring and an inner ring.
  for (let i = 0; i < CHAINS; i++) {
    const outer = i < 14;
    const turn = (i / (outer ? 14 : 7)) * Math.PI * 2;
    const top = outer ? 1.4 : 0.8;
    a.set(Math.cos(turn) * top, 4.6, Math.sin(turn) * top);
    b.set(Math.cos(turn) * 0.22, 2.35, Math.sin(turn) * 0.22);
    dummy.position.addVectors(a, b).multiplyScalar(0.5);
    dummy.scale.set(1, a.distanceTo(b), 1);
    dummy.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
    dummy.updateMatrix();
    chains.setMatrixAt(i, dummy.matrix);
  }
  dummy.quaternion.identity();

  // The point at fraction `t` of the fairway, moved `side` units to the right.
  function along(t, side, out) {
    curve.getPoint(t, out);
    curve.getTangent(t, a);
    out.x += -a.z * side;
    out.z += a.x * side;
    return out;
  }

  function setGeometry(mesh, positions, index) {
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry();
    mesh.geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    mesh.geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((n, i) => (i % 3 === 1 ? 1 : 0)), 3));
    mesh.geometry.setIndex(index);
  }

  // A flat strip along a line of points: `center` units to the right of the line.
  function ribbon(mesh, points, center, width, y) {
    const positions = [];
    const index = [];
    const last = points.length - 1;
    for (let i = 0; i <= last; i++) {
      a.subVectors(points[Math.min(last, i + 1)], points[Math.max(0, i - 1)]).setY(0).normalize();
      for (const side of [center + width / 2, center - width / 2]) {
        positions.push(points[i].x - a.z * side, y, points[i].z + a.x * side);
      }
      if (i < last) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    setGeometry(mesh, positions, index);
  }

  // The parts that come from the tee sign of the hole: the walking path with
  // its yellow borders, the real line of the shore, ponds, creeks and buildings.
  // `waterSide` is 1 when the lagoon is on the right of the shore line, and -1
  // on the left.
  function buildTraced() {
    const width = traced.pathWidth / FEET;
    const pathLine = new THREE.CatmullRomCurve3(traced.path.map(at)).getPoints(72);
    ribbon(path, pathLine, 0, width, 0.04);
    ribbon(edges[0], pathLine, -width / 2, 0.22, 0.05);
    ribbon(edges[1], pathLine, width / 2, 0.22, 0.05);

    const waterSide = traced.waterSide || 1;
    shoreWater.visible = bank.visible = Boolean(traced.shore);
    if (traced.shore) {
      const shoreLine = new THREE.CatmullRomCurve3(traced.shore.map(at)).getPoints(48);
      shoreLine.unshift(shoreLine[0].clone().setZ(150));
      shoreLine.push(shoreLine[shoreLine.length - 1].clone().setZ(-400));
      ribbon(bank, shoreLine, -0.4 * waterSide, 0.8, 0.025);
      const positions = [];
      const index = [];
      shoreLine.forEach((point, i) => {
        positions.push(point.x, 0.035, point.z, 250 * waterSide, 0.035, point.z);
        // The triangles must face up, so the order turns when the water is on the left.
        if (i && waterSide > 0) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
        if (i && waterSide < 0) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
      });
      setGeometry(shoreWater, positions, index);
    }

    // A pond is a polygon of points from the sign. The shape is drawn flat,
    // so that [right, along] becomes the point at(right, along).
    ponds.geometry.dispose();
    ponds.geometry = new THREE.ShapeGeometry((traced.ponds || []).map(
      (outline) => new THREE.Shape(outline.map(([right, ahead]) => new THREE.Vector2(right / FEET, ahead / FEET))),
    )).rotateX(-Math.PI / 2);
    ponds.visible = Boolean(traced.ponds);

    creeks.forEach((creek, i) => {
      const line = traced.creeks?.[i];
      creek.visible = Boolean(line);
      if (!line) return;
      ribbon(creek, new THREE.CatmullRomCurve3(line.map(at)).getPoints(40), 0, (traced.creekWidth || CREEK_WIDTH) / FEET, 0.038);
    });

    const places = traced.buildings || (traced.building ? [traced.building] : []);
    buildings.forEach((building, i) => {
      building.visible = Boolean(places[i]);
      if (places[i]) building.position.copy(at(places[i]));
    });

    bridges.forEach((bridge, i) => {
      const ends = traced.bridges?.[i];
      bridge.visible = Boolean(ends);
      if (!ends) return;
      a.copy(at(ends[0]));
      b.copy(at(ends[1]));
      bridge.position.addVectors(a, b).multiplyScalar(0.5).setY(0.12);
      bridge.scale.set(0.9, 1, a.distanceTo(b));
      bridge.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0);
    });

    buildReeds();
  }

  // Each outline of `reeds` is filled with reeds at places from the seeded
  // random numbers. The total stays at REEDS or less.
  function buildReeds() {
    const random = rng(`reeds|${hole.number}`);
    let count = 0;
    for (const { outline, height } of traced.reeds || []) {
      const rights = outline.map((point) => point[0] / FEET);
      const aheads = outline.map((point) => point[1] / FEET);
      const [r0, r1] = [Math.min(...rights), Math.max(...rights)];
      const [a0, a1] = [Math.min(...aheads), Math.max(...aheads)];
      let area = 0;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) area += rights[j] * aheads[i] - rights[i] * aheads[j];
      const want = Math.abs(area / 2) * REED_DENSITY;
      for (let placed = 0, tries = 0; placed < want && count < REEDS && tries < want * 4; tries++) {
        const right = r0 + random() * (r1 - r0);
        const ahead = a0 + random() * (a1 - a0);
        if (!inside(outline, right * FEET, ahead * FEET)) continue;
        const tall = height * (0.7 + random() * 0.45);
        put(reeds, count, right, 0.03, -ahead, 0.8 + random() * 0.6, tall, 0.8 + random() * 0.6);
        reeds.setColorAt(count, reedColors[Math.floor(random() * reedColors.length)]);
        count++;
        placed++;
      }
    }
    for (let i = count; i < REEDS; i++) reeds.setMatrixAt(i, nothing);
    reeds.instanceMatrix.needsUpdate = true;
    if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true;
    reeds.visible = count > 0;
  }

  // True when the sign point [right, ahead] is inside a polygon of sign points.
  function inside(outline, right, ahead) {
    let found = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ri, ai] = outline[i];
      const [rj, aj] = outline[j];
      if ((ai > ahead) !== (aj > ahead) && right < (rj - ri) * (ahead - ai) / (aj - ai) + ri) found = !found;
    }
    return found;
  }

  // True when a point of the hole is in the lagoon, a pond, reeds or a creek of the tee sign.
  function wet(point) {
    const right = point.x * FEET;
    const ahead = -point.z * FEET;
    const shoreLine = traced.shore;
    if (shoreLine) {
      let edge = shoreLine[ahead < shoreLine[0][1] ? 0 : shoreLine.length - 1][0];
      for (let i = 1; i < shoreLine.length; i++) {
        const [r1, a1] = shoreLine[i - 1];
        const [r2, a2] = shoreLine[i];
        if ((ahead - a1) * (ahead - a2) <= 0 && a1 !== a2) {
          edge = r1 + (r2 - r1) * (ahead - a1) / (a2 - a1);
          break;
        }
      }
      if ((right - edge) * (traced.waterSide || 1) > 0) return true;
    }
    for (const outline of [...(traced.ponds || []), ...(traced.reeds || []).map((reed) => reed.outline)]) {
      if (inside(outline, right, ahead)) return true;
    }
    const reach = (traced.creekWidth || CREEK_WIDTH) / 2 + 2;
    for (const line of traced.creeks || []) {
      for (let i = 1; i < line.length; i++) {
        const [r1, a1] = line[i - 1];
        const [r2, a2] = line[i];
        const dr = r2 - r1;
        const da = a2 - a1;
        const k = clamp(((right - r1) * dr + (ahead - a1) * da) / (dr * dr + da * da || 1), 0, 1);
        if (Math.hypot(right - r1 - dr * k, ahead - a1 - da * k) < reach) return true;
      }
    }
    return false;
  }

  // The number of the real hole on the post next to the tee.
  function drawPost() {
    const text = String(hole.courseHole);
    const c = postCanvas.getContext("2d");
    c.fillStyle = "#1f63c4";
    c.fillRect(0, 0, 128, 160);
    c.strokeStyle = "#ffffff";
    c.lineWidth = 8;
    c.strokeRect(7, 7, 114, 146);
    c.fillStyle = "#ffffff";
    c.font = `bold ${text.length > 1 ? 78 : 100}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 64, 86);
    postTexture.needsUpdate = true;
    post.position.set(-hole.side * 2.8, 0, 0.8);
  }

  // The lagoon, the railroad and the far skyline, on the correct sides.
  function buildPark() {
    park.scale.x = hole.side;
    lagoon.position.x = shore - SHORE;
    lagoonPlane.visible = !traced;
    inlet.visible = !traced && hole.water === "carry";
    creek.visible = !traced && hole.creek;
    // The railroad is RAILS from the tee line, or where the tee sign shows it.
    // `rails` is the first rail. It stays at least RAIL_GAP from the tee.
    if (traced?.rails) {
      const first = Math.sign(traced.rails) * Math.max(RAIL_GAP, Math.abs(traced.rails) / FEET);
      railroad.position.x = (first + Math.sign(traced.rails) * 3) * hole.side + RAILS;
    } else {
      railroad.position.x = 0;
    }
    creek.position.z = -length * 0.84;
    inlet.scale.y = length * 0.16;
    inlet.position.z = -length * 0.66;
    const random = rng(`skyline|${hole.side}`);
    for (let i = 0; i < 16; i++) {
      const tall = 10 + random() * 34 + (i > 5 && i < 11 ? 30 : 0);
      put(skyline, i, SHORE + 345, tall / 2, -length - 30 - i * 13, 9 + random() * 6, tall, 9);
    }
    skyline.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < TIES; i++) put(ties, i, -RAILS, 0.34, 70 - i * 2.4, 1, 1, 1);
    ties.instanceMatrix.needsUpdate = true;
  }

  // One tree. `kind`: "e" a tall eucalyptus, "o" a wide oak, "p" a pine,
  // "b" a bush, or null for no tree.
  function setTree(i, x, z, size, kind) {
    for (const mesh of [trunks, crowns, pines, shade]) mesh.setMatrixAt(i, nothing);
    puffs.setMatrixAt(i * 2, nothing);
    puffs.setMatrixAt(i * 2 + 1, nothing);
    if (!kind) return;
    if (kind === "b") {
      put(crowns, i, x, 0.9 * size, z, size * 0.9, size * 0.5, size * 0.9);
      put(shade, i, x, 0.035, z, size * 2.6, 1, size * 2.6);
      return;
    }
    const oak = kind === "o";
    const trunk = (oak ? 3 : 5.5) * size;
    put(trunks, i, x, trunk / 2, z, size, trunk, size);
    put(shade, i, x, 0.035, z, size * (oak ? 4 : 3.2), 1, size * (oak ? 4 : 3.2));
    if (kind === "p") {
      put(pines, i, x, trunk * 0.5 + 3.2 * size, z, size, size, size);
      return;
    }
    // A crown is one large part and two small parts, so that no two trees look the same.
    const turn = i * 2.4;
    const wide = oak ? 1.3 : 1;
    put(crowns, i, x, trunk + (oak ? 1.9 : 2.4) * size, z, size * wide, size * (oak ? 0.95 : 1.35), size * wide);
    put(puffs, i * 2, x + Math.cos(turn) * 1.8 * size * wide, trunk + 1.1 * size, z + Math.sin(turn) * 1.8 * size * wide, size * 0.62, size * 0.66, size * 0.62);
    put(puffs, i * 2 + 1, x - Math.cos(turn) * 1.3 * size, trunk + (oak ? 2.6 : 4.1) * size, z - Math.sin(turn) * 1.3 * size, size * 0.55, size * 0.6, size * 0.55);
  }

  // The trees of a hole from a tee sign are at the places on the sign. The
  // seed of the week moves each tree a small distance.
  function buildTracedTrees() {
    const random = rng(`${seed}|trees|${hole.number}`);
    for (let i = 0; i < TREES; i++) {
      const tree = traced.trees[i];
      if (!tree) {
        setTree(i, 0, 0, 1, null);
        continue;
      }
      const x = (tree[0] + (random() * 2 - 1) * 5) / FEET;
      const z = -(tree[1] + (random() * 2 - 1) * 5) / FEET;
      setTree(i, x, z, tree[2] * SIGN_TREE_SIZE * (0.92 + random() * 0.16), tree[3]);
    }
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
      setTree(i, b.x, b.z, size, hidden ? null : !tall ? "b" : pine ? "p" : "e");
    }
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

    // Builds the hole from its length, its dogleg and its water. A hole with
    // `sign` data is built from its tee sign.
    setHole(nextHole, courseSeed) {
      hole = nextHole;
      seed = courseSeed;
      traced = hole.sign || null;
      api.holeNumber = hole.number;
      length = clamp(hole.feet / FEET, 22, 95);
      // The control point makes the curve go through the dogleg of the real hole.
      // On a tee sign, the fairway goes through the `fairway` points, or is straight.
      const control = new THREE.Vector3(0, 0, -length * 0.5);
      if (hole.dogleg && !traced) {
        const u = hole.dogleg.at;
        control.x = hole.dogleg.right / FEET / (2 * u * (1 - u));
        control.z = -length * (u - u * u) / (2 * u * (1 - u));
      }
      curve = traced?.fairway
        ? new THREE.CatmullRomCurve3(traced.fairway.map(at), false, "centripetal")
        : new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), control, new THREE.Vector3(0, 0, -length));
      shore = hole.water ? SHORE : SHORE + 22;
      const line = curve.getPoints(28);
      ribbon(fairway, line, 0, traced ? SIGN_FAIRWAY_WIDTH : FAIRWAY_WIDTH, 0.03);
      for (const part of signOnly) part.visible = Boolean(traced);
      path.material.color.set(traced ? 0xb4b7b6 : 0xcdbf9f); // the path on a tee sign is grey
      if (traced) {
        buildTraced();
        buildTracedTrees();
      } else {
        ribbon(path, line, -hole.side * 8.5, 2.2, 0.04);
        buildTrees();
      }
      for (const mesh of [trunks, crowns, puffs, pines, shade]) mesh.instanceMatrix.needsUpdate = true;
      buildPark();
      drawPost();
      tee.position.set(0, 0.08, 0.6);
      basket.position.set(0, 0, -length);
      api.burst(1);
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
      if (!traced && hole.water === "carry" && t > 0.55 && t < 0.77) t = t < 0.66 ? 0.53 : 0.79;
      const side = (random() * 2 - 1) * (traced ? 0.9 : 2.4);
      // On a tee sign of a hole whose throw carries the water (8, 10 and 18),
      // each throw goes on to the first dry place past the water, and past
      // the throw before it (Nick, 2026-12-22).
      if (traced && hole.water === "carry") {
        let carried = 0;
        for (let k = 1; k <= throws; k++) {
          carried = Math.max(k / par, carried + 0.06);
          while (carried < 0.95 && wet(along(carried, 0, out))) carried += 0.02;
        }
        t = Math.min(carried, 0.95);
      }
      along(t, side, out);
      // On a tee sign, a disc that would stop in water stops at the nearest dry place.
      for (let step = 1; traced && wet(out) && step <= 30; step++) {
        const near = t + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 0.02;
        along(clamp(near, 0.02, 0.95), side, out);
      }
      return out.setY(0.12);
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

    // Gold sparks from the basket at fraction `k` of the moment. 1 hides them.
    burst(k) {
      sparks.visible = k > 0 && k < 1;
      if (!sparks.visible) return;
      const positions = sparks.geometry.attributes.position;
      const reach = 9 * (1 - (1 - k) ** 2);
      sparkWays.forEach((way, i) => {
        positions.setXYZ(i, way.x * reach, BASKET_TOP + 1 + way.y * reach - 6 * k * k, -length + way.z * reach);
      });
      positions.needsUpdate = true;
      sparks.material.opacity = 1 - k * k;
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
      postTexture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  api.setFog(0);
  return api;
}
