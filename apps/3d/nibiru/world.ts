import * as THREE from 'three';
import { distanceBetween, paths, railwayCrossing, tourBounds, waypoints, type TourPoint } from './layout';
import { nibiruPlanetShader } from './nibiru-planet';
import { rollerRink, sportCourts, venueBuildings, ziplineTowers } from './venue-details';

type Obstacle = { x: number; z: number; halfWidth: number; halfDepth: number };
type Shape = 'box' | 'pole' | 'sphere' | 'foliage' | 'roof' | 'disc';

const ink = '#241e38';
const cream = '#e6bca6';
const pink = '#f589d0';
const gold = '#ffc278';
const violet = '#9f8bff';

function noise(seed: number) {
  const value = Math.sin(seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function makePrimitives(scene: THREE.Scene) {
  const shapes = {
    box: new THREE.BoxGeometry(),
    pole: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    sphere: new THREE.SphereGeometry(0.5, 24, 16),
    foliage: new THREE.IcosahedronGeometry(0.5, 1),
    roof: new THREE.ConeGeometry(0.5, 1, 4).rotateY(Math.PI / 4),
    disc: new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2),
  };
  const matte = new THREE.MeshStandardMaterial({ roughness: 0.81 });
  const light = new THREE.MeshBasicMaterial();
  const groups = new Map<string, { shape: Shape; glow: boolean; transforms: THREE.Matrix4[]; colors: THREE.Color[] }>();
  const object = new THREE.Object3D();

  function add(shape: Shape, color: string, x: number, y: number, z: number, width: number, height: number, depth: number,
    rotation: number | THREE.Quaternion = 0, glow = false) {
    const key = `${shape}-${glow}`;
    const group = groups.get(key) ?? { shape, glow, transforms: [], colors: [] };
    object.position.set(x, y, z);
    object.scale.set(width, height, depth);
    if (typeof rotation === 'number') object.rotation.set(0, rotation, 0);
    else object.quaternion.copy(rotation);
    object.updateMatrix();
    group.transforms.push(object.matrix.clone());
    group.colors.push(new THREE.Color(color));
    groups.set(key, group);
  }

  function flush() {
    for (const { shape, glow, transforms, colors } of groups.values()) {
      const mesh = new THREE.InstancedMesh(shapes[shape], glow ? light : matte, transforms.length);
      transforms.forEach((matrix, index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, colors[index]);
      });
      scene.add(mesh);
    }
  }

  return { add, flush };
}

function lettering(
  parent: THREE.Object3D,
  text: string,
  x: number, y: number, z: number,
  width: number, height: number,
  color = '#fff2df',
  rotation = 0,
  background = '',
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(96, Math.round(1024 * height / width));
  const context = canvas.getContext('2d')!;
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = color;
    context.lineWidth = 4;
    context.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
  }
  context.font = `800 ${Math.round(canvas.height * 0.64)}px system-ui`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, canvas.width / 2, canvas.height * 0.53, canvas.width * 0.88);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: Boolean(background) }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotation;
  parent.add(mesh);
}

function addSky(scene: THREE.Scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 30, 18), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 skyDirection;
      ${nibiruPlanetShader}
      void main() {
        vec3 direction = normalize(skyDirection);
        float height = max(direction.y, 0.0);
        float horizon = pow(1.0 - height, 8.0);
        vec3 dusk = mix(vec3(0.11, 0.10, 0.27), vec3(0.015, 0.018, 0.08), smoothstep(0.0, 0.68, height));
        float sunset = pow(max(0.0, dot(direction, normalize(vec3(0.1, 0.02, -1.0)))), 8.0);
        dusk += horizon * vec3(0.17, 0.12, 0.17) + sunset * horizon * vec3(0.56, 0.21, 0.12);
        vec2 starGrid = vec2(atan(direction.z, direction.x), asin(direction.y)) * 330.0;
        float random = fract(sin(dot(floor(starGrid), vec2(127.1, 311.7))) * 43758.5453);
        float star = (1.0 - smoothstep(0.04, 0.19, length(fract(starGrid) - 0.5))) * step(0.975, random);
        dusk += star * smoothstep(0.11, 0.55, height) * 0.76;
        gl_FragColor = vec4(paintNibiruPlanet(dusk, skyDirection), 1.0);
      }
    `,
  }));
  sky.renderOrder = -2;
  scene.add(sky);
}

export function createWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#655478', 0.007);
  addSky(scene);
  scene.add(new THREE.HemisphereLight('#e4d4ff', '#8d5e73', 2.0));
  const sun = new THREE.DirectionalLight('#ffd6b1', 2.25);
  sun.position.set(4, 12, -26);
  scene.add(sun);
  const blueLight = new THREE.DirectionalLight('#797bff', 0.85);
  blueLight.position.set(12, 7, 25);
  scene.add(blueLight);

  const { add, flush } = makePrimitives(scene);
  const obstacles: Obstacle[] = [];
  function block(x: number, z: number, width: number, depth: number) {
    obstacles.push({ x, z, halfWidth: width / 2 + 0.35, halfDepth: depth / 2 + 0.35 });
  }
  function box(color: string, x: number, y: number, z: number, width: number, height: number, depth: number, rotation = 0, glow = false) {
    add('box', color, x, y, z, width, height, depth, rotation, glow);
  }
  const up = new THREE.Vector3(0, 1, 0);
  function beam(color: string, from: THREE.Vector3, to: THREE.Vector3, thickness: number, glow = false) {
    const direction = to.clone().sub(from);
    const length = direction.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.normalize());
    const center = from.clone().lerp(to, 0.5);
    add('box', color, center.x, center.y, center.z, thickness, length, thickness, rotation, glow);
  }
  function strip(a: TourPoint, b: TourPoint, width: number, color: string, y = 0.018) {
    box(color, (a.x + b.x) / 2, y, (a.z + b.z) / 2, width, 0.026,
      distanceBetween(a, b) + width * 0.96, Math.atan2(b.x - a.x, b.z - a.z));
  }
  function lamp(x: number, z: number, color = gold) {
    add('pole', '#35243a', x, 1.66, z, 0.12, 3.3, 0.12);
    add('foliage', color, x, 3.4, z, 0.28, 0.32, 0.28, 0, true);
    add('disc', '#b99586', x, 0.044, z, 1.85, 1, 1.85);
  }
  function signpost(x: number, z: number, rotation: number, signs: string[]) {
    add('pole', ink, x, 1.64, z, 0.14, 3.28, 0.14);
    for (const [index, sign] of signs.entries()) {
      const y = 3 - index * 0.46;
      box(ink, x, y, z, 3.7, 0.42, 0.14, rotation);
      lettering(scene, sign, x + Math.sin(rotation) * 0.08, y, z + Math.cos(rotation) * 0.08,
        3.7, 0.42, '#fff0da', rotation, ink);
    }
  }
  function tree(x: number, z: number, scale: number, seed: number) {
    add('pole', '#594134', x, 1.1 * scale, z, 0.23 * scale, 2.2 * scale, 0.23 * scale);
    add('disc', '#333945', x + 0.5, 0.027, z + 0.35, 3 * scale, 1, 2.2 * scale);
    for (let crown = 0; crown < 3; crown++) {
      add('foliage', ['#3c594b', '#51664c', '#526951'][crown], x + (crown - 1) * scale * 0.54,
        (2.7 + (crown % 2) * 0.65) * scale, z + (noise(seed + crown) - 0.5) * scale,
        2.15 * scale, 2.2 * scale, 2 * scale, seed);
    }
  }
  function addBuilding({ label, x, z, width, depth, height, wall, trim, facesNorth }: (typeof venueBuildings)[number]) {
    const direction = facesNorth ? -1 : 1;
    const front = z + direction * depth / 2;
    const entryWidth = Math.min(width * 0.29, 4.2);
    const signHeight = 0.7;
    const signY = height - 0.57;
    const lintelY = Math.min(2.54, signY - signHeight / 2 - 0.22);
    const doorHeight = lintelY - 0.09;
    const windowHeight = Math.min(1.48, lintelY - 0.96);
    const windowY = 0.8 + windowHeight / 2;
    box(wall, x, height / 2, z, width, height, depth);
    box('#362741', x, height + 0.18, z, width + 0.5, 0.42, depth + 0.52);
    box(trim, x, height - 0.14, front + direction * 0.22, width + 0.4, 0.1, 0.12, 0, true);
    box(ink, x, doorHeight / 2, front + direction * 0.03, entryWidth, doorHeight, 0.11);
    box(trim, x, lintelY, front + direction * 0.11, entryWidth + 0.56, 0.1, 0.32);
    for (const side of [-1, 1]) {
      const bay = x + side * width * 0.32;
      const windowWidth = width * 0.23;
      box(ink, bay, windowY, front + direction * 0.04, windowWidth, windowHeight, 0.11);
      box('#a87894', bay, windowY, front + direction * 0.11, windowWidth - 0.18, windowHeight - 0.18, 0.07, 0, true);
      box(ink, bay, windowY, front + direction * 0.15, 0.08, windowHeight - 0.18, 0.06);
      box(trim, x + side * (width / 2 - 0.18), (height - 0.2) / 2, front + direction * 0.1, 0.16, height - 0.2, 0.15);
    }
    if (label) lettering(scene, label.toUpperCase(), x, signY, front + direction * 0.29, width * 0.8, signHeight, trim,
      facesNorth ? Math.PI : 0, ink);
    block(x, z, width, depth);
  }

  function addCourt({ x, z, width, depth, color, basketball }: (typeof sportCourts)[number]) {
    const lines = '#e1c3b5';
    box('#73566d', x, 0.045, z, width + 0.38, 0.09, depth + 0.38);
    box(color, x, 0.105, z, width, 0.14, depth);
    box(lines, x, 0.181, z, width, 0.012, 0.08);
    for (const edge of [-1, 1]) {
      const sideX = x + edge * (width / 2 - 0.25);
      const sideZ = z + edge * (depth / 2 - 0.3);
      box(lines, sideX, 0.181, z, 0.07, 0.013, depth - 0.6);
      box(lines, x, 0.181, sideZ, width - 0.5, 0.013, 0.065);
      for (let wire = 0; wire <= 3; wire++) {
        const y = 0.35 + wire * 0.42;
        box('#59667d', x + edge * width / 2, y, z, 0.075, 0.035, depth);
        box('#59667d', x, y, z + edge * depth / 2, width, 0.035, 0.075);
      }
      for (const pointZ of [-1, 0, 1]) box('#3b435c', x + edge * width / 2, 1.05, z + pointZ * depth / 2, 0.14, 2.1, 0.13);
      if (basketball) {
        box('#402f48', x, 1.58, sideZ, 0.11, 3.16, 0.11);
        box('#f1d7c8', x, 2.85, sideZ - edge * 0.23, 1.4, 0.78, 0.09);
        box('#ff9c7c', x, 2.58, sideZ - edge * 0.51, 0.52, 0.07, 0.65, 0, true);
      }
    }
    if (basketball) {
      add('disc', lines, x, 0.188, z, 3.1, 1, 3.1);
      add('disc', color, x, 0.192, z, 2.89, 1, 2.89);
    } else {
      box('#546580', x, 0.63, z, width, 0.82, 0.065);
      box(lines, x, 1.04, z, width, 0.075, 0.073);
    }
    block(x, z, width, depth);
  }
  function kiosk(x: number, z: number, title: string, color: string, facing = 0) {
    const face = Math.cos(facing);
    box('#b4989f', x, 1.57, z, 5.1, 3.12, 3.7, facing);
    box(ink, x, 3.23, z, 5.55, 0.25, 4.15, facing);
    box(color, x, 3.04, z + face * 2.09, 5.35, 0.12, 0.08, facing, true);
    box('#44334c', x, 1.78, z + face * 1.88, 3.9, 1.43, 0.08, facing);
    box('#e4aa7e', x, 1.19, z + face * 2.01, 4.05, 0.14, 0.49, facing);
    for (let i = -3; i <= 3; i++) {
      box(i % 2 ? '#fff0d6' : color, x + i * 0.69, 2.75, z + face * 2.3, 0.69, 0.09, 0.9);
      box(i % 2 ? '#fff0d6' : color, x + i * 0.69, 2.65, z + face * 2.73, 0.69, 0.22, 0.06);
    }
    if (title) lettering(scene, title, x, 3.48, z + face * 2.08, 4.8, 0.62, color, facing, ink);
    block(x, z, 5.1, 4.1);
  }
  function gate(x: number, z: number, rotation: number, color: string, subtitle: string) {
    const toWorld = (side: number, forward: number) => ({
      x: x + side * Math.cos(rotation) + forward * Math.sin(rotation),
      z: z - side * Math.sin(rotation) + forward * Math.cos(rotation),
    });
    for (const side of [-5.5, 5.5]) {
      const column = toWorld(side, 0);
      box(ink, column.x, 3, column.z, 1.45, 6, 1.55, rotation);
      for (const edge of [-0.76, 0.76]) {
        const lightEdge = toWorld(side, edge);
        box(color, lightEdge.x, 2.98, lightEdge.z, 0.17, 5.7, 0.075, rotation, true);
      }
      block(column.x, column.z, 1.5, 1.5);
    }
    box(ink, x, 6.05, z, 12.5, 1.7, 1.8, rotation);
    box(color, x, 6.94, z, 12.6, 0.1, 1.82, rotation, true);
    const front = toWorld(0, 0.92);
    lettering(scene, 'N I B I R U', front.x, 6.13, front.z, 10.8, 1.52, '#fff1de', rotation);
    lettering(scene, subtitle, front.x, 5.06, front.z, 6.2, 0.51, color, rotation, ink);
  }
  function stage(x: number, z: number, size: number, rotation: number, title: string, light: string) {
    const toWorld = (side: number, forward: number) => ({
      x: x + (side * Math.cos(rotation) + forward * Math.sin(rotation)) * size,
      z: z + (-side * Math.sin(rotation) + forward * Math.cos(rotation)) * size,
    });
    const part = (color: string, side: number, height: number, forward: number, width: number, depthY: number, depth: number, glow = false) => {
      const point = toWorld(side, forward);
      box(color, point.x, height * size, point.z, width * size, depthY * size, depth * size, rotation, glow);
    };
    part('#34243f', 0, 0.65, 0, 31, 1.3, 11);
    part('#3d2850', 0, 4.6, -3.9, 28, 8.6, 2.1);
    part(ink, 0, 8.9, 0, 31, 0.6, 11);
    part(light, 0, 9.24, 5.32, 31, 0.16, 0.1, true);
    part(light, 0, 1.32, 5.52, 31, 0.1, 0.08, true);
    for (const side of [-14.5, 14.5]) {
      part(ink, side, 4.6, 4.7, 1.04, 8.6, 1.04);
      part(light, side, 4.6, 5.26, 0.12, 8, 0.07, true);
    }
    for (let screen = -2; screen <= 2; screen++) {
      part('#48285c', screen * 4.9, 4.8, -2.73, 4.45, 5.2, 0.14, true);
      for (let line = 0; line < 9; line++) {
        part(line % 3 === 0 ? light : '#744b9e', screen * 4.9, 2.6 + line * 0.51, -2.64, 4.2 - (line % 3) * 0.23, 0.035, 0.08, true);
      }
    }
    for (let lightIndex = -6; lightIndex <= 6; lightIndex++) {
      part(lightIndex % 2 ? light : '#fff0cb', lightIndex * 2.11, 8.32, 5.21, 0.28, 0.23, 0.11, true);
    }
    const fascia = toWorld(0, 5.55);
    lettering(scene, title, fascia.x, 9.92 * size, fascia.z, 16 * size, 1.2 * size, '#fff2de', rotation, ink);
    block(x, z, 31 * size, 11 * size);
  }

  box('#556452', -59, -0.19, 0, 326, 0.35, 350);
  box('#b08b7c', 119.5, -0.18, 0, 31, 0.31, 350);
  box('#315873', 226, -0.23, 0, 182, 0.33, 350);
  for (let wave = 0; wave < 125; wave++) {
    const x = 135 + noise(wave + 2) * 92;
    const z = (noise(wave + 65) - 0.5) * 310;
    box(wave % 2 ? '#9ab2c1' : '#6e8ba4', x, -0.055, z, 0.08 + noise(wave) * 0.18, 0.008,
      1 + noise(wave + 88) * 11, 0.02);
  }
  box('#8b7882', -128, 0.004, -48, 41, 0.04, 9);
  box('#777285', -135, 0.016, -63, 32, 0.05, 22);
  for (let line = 0; line < 9; line++) {
    box('#c3abb4', -145 + line * 3.4, 0.047, -63, 0.06, 0.012, 8.8);
  }
  for (let index = 0; index < 7; index++) {
    const x = -143.3 + index * 3.4;
    const color = ['#9f7b98', '#7186a1', '#b1a4af'][index % 3];
    box(color, x, 0.63, -63, 1.8, 0.78, 3.85);
    box('#54516c', x, 1.1, -63.15, 1.61, 0.36, 1.92);
    for (const side of [-1, 1]) for (const axle of [-1.21, 1.21]) {
      box(ink, x + side * 0.85, 0.28, -63 + axle, 0.26, 0.48, 0.62);
    }
    block(x, -63, 1.8, 3.85);
  }
  for (const x of [-138, -129, -120]) {
    box('#b87c98', x, 1.7, -42.7, 7.2, 2.65, 2.3);
    box('#5c637d', x, 2, -43.88, 6.55, 0.95, 0.08);
    box('#caa6ac', x, 3.07, -42.7, 6.9, 0.14, 2.12);
    for (const axle of [-1.95, 1.95]) {
      add('foliage', ink, x + axle, 0.54, -43.91, 0.84, 0.84, 0.28);
    }
    block(x, -42.7, 7.2, 2.3);
  }
  for (const railway of [-111, -105]) {
    for (const track of [-1.5, 1.5]) box('#5e515e', railway + track, 0.023, 0, 0.17, 0.1, 148);
    for (let tie = -70; tie < 74; tie += 1.4) box('#7c696e', railway, 0.006, tie, 3.9, 0.05, 0.24);
  }
  strip({ x: 2, z: -6.4 }, { x: 48, z: -6.4 }, 10, '#a68b92');

  for (const [a, b] of paths) {
    const start = waypoints[a];
    const end = waypoints[b];
    strip(start, end, 7.6, '#97818a');
    strip(start, end, 6.75, '#c1a298', 0.037);
    const distance = distanceBetween(start, end);
    const dx = (end.x - start.x) / distance;
    const dz = (end.z - start.z) / distance;
    const rotation = Math.atan2(dx, dz);
    for (let offset = 3; offset < distance; offset += 3.35) {
      box('#ad918e', start.x + dx * offset, 0.055, start.z + dz * offset, 6.69, 0.005, 0.038, rotation);
    }
    for (let offset = 9; offset < distance - 4; offset += 12) {
      lamp(start.x + dx * offset - dz * 4.1, start.z + dz * offset + dx * 4.1);
    }
  }
  const crossingWidth = railwayCrossing.right - railwayCrossing.left;
  box('#aa919c', railwayCrossing.left + crossingWidth / 2, 0.06, railwayCrossing.z, crossingWidth, 0.029, 5.6);
  for (const side of [-1, 1]) {
    box('#f3c8a5', railwayCrossing.left + crossingWidth / 2, 0.079, railwayCrossing.z + side * 2.8, crossingWidth, 0.008, 0.13);
  }
  for (const x of [railwayCrossing.left, railwayCrossing.right]) {
    for (const [from, to] of [[-73, railwayCrossing.z - railwayCrossing.halfWidth], [railwayCrossing.z + railwayCrossing.halfWidth, 76]]) {
      box('#655565', x, 0.98, (from + to) / 2, 0.09, 0.08, to - from);
      box('#655565', x, 0.59, (from + to) / 2, 0.09, 0.055, to - from);
      for (let z = from + 0.24; z < to; z += 5) box('#7a6678', x, 0.55, z, 0.13, 1.16, 0.13);
    }
  }
  for (const point of [waypoints.funfair, waypoints.junction, waypoints.central, waypoints.plaza, waypoints.arenaCrossing]) {
    add('disc', '#c1a298', point.x, 0.058, point.z, 12.8, 1, 12.8);
    add('disc', '#b39898', point.x, 0.061, point.z, 4, 1, 4);
  }
  gate(-91, -47, -Math.PI / 2, pink, 'RAILWAY ENTRANCE');
  gate(90.5, 59, 0.46, violet, 'SEASIDE ENTRANCE');
  stage(79, -43, 0.98, 0, 'CENTER STAGE', pink);
  stage(15, 65, 1.43, Math.PI, 'NIBIRU ARENA', '#ff9d84');

  signpost(-69, -47.7, -1.35, ['↑  PROMENADE', '→  BEER HALL']);
  signpost(-120.4, 57, 0, ['↑  NIBIRU ENTRANCE', '←  TRAIN STATION']);
  signpost(-150.3, -57, Math.PI, ['↑  PARKING EXIT']);
  signpost(-125, -50.7, -1.57, ['↑  RAILWAY CROSSING']);
  signpost(-42, -30, -1.55, ['↑  CENTER STAGE', '→  PLANETS MUSEUM']);
  signpost(6.8, -27.2, 0.45, ['↑  CENTER STAGE', '→  NIBIRU ARENA']);
  signpost(77, 38, 0.1, ['↑  CENTER STAGE', '←  NIBIRU ARENA']);

  box('#9d7488', -77, 2.1, -22, 19, 4.2, 13);
  box('#432f4d', -77, 4.25, -22, 20, 0.55, 14);
  box('#6b4254', -77, 2.36, -28.56, 18.6, 3.7, 0.11);
  box('#493446', -77, 1.47, -28.7, 4.2, 2.9, 0.18);
  box('#e5b285', -77, 2.77, -28.82, 4.27, 0.13, 0.15, 0, true);
  for (const x of [-83, -79.9, -74.1, -71]) {
    box('#3d293c', x, 1.62, -28.71, 2.32, 1.48, 0.16);
    box('#d48e6e', x, 1.63, -28.81, 2, 1.16, 0.08, 0, true);
    box('#57404e', x, 1.63, -28.87, 0.08, 1.16, 0.08);
    box('#6a4957', x, 0.9, -28.94, 2.43, 0.14, 0.37);
  }
  for (let support = -8; support <= 8; support += 4) {
    box('#e2a579', -77 + support, 2.46, -28.73, 0.25, 4.1, 0.2, 0, true);
  }
  lettering(scene, 'NIBIRU BEER HALL', -77, 3.38, -28.93, 15.6, 1.22, gold, Math.PI, ink);
  block(-77, -22, 19, 13);

  for (let i = 0; i < 6; i++) {
    kiosk(-33 + i * 7.1, -41.5 + i * 0.09, ['GELATO', 'PIZZA', 'STREET FOOD', 'COFFEE', '', 'GRILL'][i], [pink, gold, violet][i % 3]);
  }
  kiosk(16, -40.9, 'NOODLES', pink);
  for (let i = 0; i < 4; i++) {
    kiosk(23 + i * 8.6, -40.2, ['', 'FOOD CORNER', '', 'HANGOUT'][i], [gold, violet, pink][i % 3]);
  }
  for (let i = 0; i < 5; i++) {
    kiosk(14 + i * 7.7, -11.4, ['', 'FOOD COURT', '', '', ''][i], [gold, pink, violet][i % 3]);
    kiosk(14 + i * 7.7, -1.3, ['', 'FASHION STREET', '', 'DESIGN', ''][i], [violet, pink, gold][i % 3], Math.PI);
  }
  for (let i = 0; i < 4; i++) kiosk(91.5 + i * 0.6, 3.5 + i * 7.8, ['', 'SEASIDE CAFÉ', '', ''][i], [pink, gold, violet][i % 3], Math.PI);
  for (const building of venueBuildings) addBuilding(building);
  box('#a8f0d6', -85, 4.65, -3, 1.24, 0.28, 0.18, 0, true);
  box('#a8f0d6', -85, 4.65, -3, 0.28, 1.24, 0.18, 0, true);
  for (const court of sportCourts) addCourt(court);

  const { x: rinkX, z: rinkZ, radius: rinkRadius } = rollerRink;
  add('disc', '#c99a84', rinkX, 0.05, rinkZ, rinkRadius * 2, 1, rinkRadius * 2);
  add('disc', '#8a647e', rinkX, 0.06, rinkZ, (rinkRadius - 0.4) * 2, 1, (rinkRadius - 0.4) * 2);
  for (let index = 0; index < 14; index++) {
    const angle = index * Math.PI / 7;
    const x = rinkX + Math.sin(angle) * (rinkRadius - 0.16);
    const z = rinkZ + Math.cos(angle) * (rinkRadius - 0.16);
    box(pink, x, 0.76, z, 0.095, 1.52, 0.095);
    box(cream, x, 1.42, z, 2.81, 0.05, 0.055, angle);
  }
  lettering(scene, 'ROLLER RINK', -66, 2.1, 3, 3.9, 0.67, '#fbd1a8', Math.PI / 2, ink);

  box('#a378a6', 59.5, 0.064, 54.1, 23.2, 0.075, 5.7);
  for (let cell = 0; cell < 12; cell++) {
    box(cell % 2 ? '#f2b199' : '#804d85', 48.7 + cell * 1.95, 0.11, 54.1, 1.9, 0.035, 5.7);
  }
  for (const [dx, dz, size, color] of [[-6, 0, 3.5, pink], [-0.5, -0.7, 2.2, violet], [5.7, 0.7, 2.8, gold]] as const) {
    add('foliage', color, 60 + dx, size / 2 + 0.32, 53.5 + dz, size, size, size);
    add('disc', '#b894a2', 60 + dx, 0.14, 53.5 + dz, size + 0.8, 1, size + 0.8);
  }
  for (let row = 0; row < 3; row++) {
    for (let tent = 0; tent < 9; tent++) {
      const x = -70 + tent * 6.2;
      const z = -68 - row * 8;
      add('roof', ['#c477a1', '#8371a2', '#b68a8b'][(tent + row) % 3], x, 1.75, z, 5.7, 2.9, 5.7);
      box('#4e3f58', x, 0.63, z, 3.7, 1.25, 3.7);
    }
  }

  for (const [x, z, size, color] of [
    [-55, 15, 7.8, '#efad78'], [-47, 33, 7.3, '#c685ad'], [-31, 35, 5.5, '#a898fa'],
    [-24, 26, 4.2, '#d986bd'], [-30, 10.8, 5.8, '#e89972'], [-66, 27, 5.3, '#87afd2'],
  ] as const) {
    add('disc', '#383e46', x, 0.028, z, size * 1.16, 1, size * 1.13);
    add('sphere', color, x, size * 0.61, z, size, size, size, 0.2);
    const rings = new THREE.Mesh(new THREE.TorusGeometry(size * 0.64, 0.08, 6, 50),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.8 }));
    rings.position.set(x, size * 0.61, z);
    rings.rotation.set(1.17, 0.18, 0.1);
    scene.add(rings);
    block(x, z, size * 0.82, size * 0.82);
  }
  lettering(scene, 'PLANETS MUSEUM', -46, 2.1, 21, 6.6, 0.92, '#dfd6ff', 1, ink);
  for (const { x, z, height } of ziplineTowers) {
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) box('#5d4e6b', x + side * 1.28, height / 2, z + end * 1.28, 0.22, height, 0.22);
      for (let y = 0.8; y + 3.2 < height; y += 3.2) {
        beam('#8e75ad', new THREE.Vector3(x + side * 1.28, y, z - 1.28),
          new THREE.Vector3(x + side * 1.28, y + 2.98, z + 1.28), 0.13);
        beam('#8e75ad', new THREE.Vector3(x - 1.28, y, z + side * 1.28),
          new THREE.Vector3(x + 1.28, y + 2.98, z + side * 1.28), 0.13);
      }
      box('#574569', x + side * 1.42, height - 0.94, z, 0.1, 0.11, 2.74);
    }
    box(ink, x, height - 1.58, z, 3.18, 0.27, 3.18);
    box('#d6b1ff', x, height - 1.55, z - 1.62, 3.2, 0.08, 0.07, 0, true);
    box('#a286ac', x, 0.05, z, 3.8, 0.1, 3.8);
    block(x, z, 3, 3);
  }
  const cableStart = new THREE.Vector3(ziplineTowers[0].x, ziplineTowers[0].height - 0.3, ziplineTowers[0].z);
  const cableEnd = new THREE.Vector3(ziplineTowers[1].x, ziplineTowers[1].height - 0.3, ziplineTowers[1].z);
  let previousCablePoint = cableStart;
  for (let segment = 1; segment <= 6; segment++) {
    const ratio = segment / 6;
    const point = cableStart.clone().lerp(cableEnd, ratio);
    point.y -= 0.8 * Math.sin(Math.PI * ratio);
    beam('#d6b1ff', previousCablePoint, point, 0.055, true);
    previousCablePoint = point;
  }
  lettering(scene, 'ZIPLINE', -27, 3.75, -0.41, 3.05, 0.68, '#e3c7ff', Math.PI, ink);

  const theatre = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#ac6b98', roughness: 0.57 }));
  theatre.position.set(49, 0.26, 25);
  scene.add(theatre);
  const domeLines = new THREE.LineSegments(new THREE.WireframeGeometry(theatre.geometry),
    new THREE.LineBasicMaterial({ color: '#ffc2df', transparent: true, opacity: 0.44 }));
  domeLines.position.copy(theatre.position);
  scene.add(domeLines);
  lettering(scene, 'SPACE THEATRE', 49, 2.3, 17.8, 7.6, 0.96, '#ffd2ee', Math.PI, ink);
  block(49, 25, 13.2, 13.2);

  const wheel = addFerrisWheel(scene);
  block(-53, -16, 13.5, 6);
  add('disc', '#8e667f', -61, 0.025, -53, 10, 1, 10);
  add('pole', '#774e76', -61, 2.6, -53, 0.74, 5.2, 0.74);
  add('roof', '#ee91ba', -61, 5.1, -53, 14, 2.65, 14, Math.PI / 4);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const x = -61 + Math.sin(angle) * 3.6;
    const z = -53 + Math.cos(angle) * 3.6;
    add('pole', gold, x, 2.48, z, 0.075, 3.6, 0.075, 0, true);
    add('sphere', i % 2 ? pink : violet, x, 0.78, z, 0.95, 0.8, 0.57);
  }
  block(-61, -53, 8, 8);
  for (const [x, z] of [[-51, -55], [-45, -55], [-39, -55], [67, 48], [74, 51]]) {
    add('roof', '#d58d9c', x, 3.3, z, 5.8, 2.85, 5.8);
    for (const dx of [-1.65, 1.65]) for (const dz of [-1.65, 1.65]) add('pole', cream, x + dx, 1.16, z + dz, 0.15, 2.35, 0.15);
  }
  for (let i = 0; i < 14; i++) {
    const z = -52 + i * 8.8;
    tree(102 + noise(i) * 2.1, z, 0.94 + noise(i + 40) * 0.8, i);
    if (i % 2 === 0) tree(-96 - noise(i) * 4, z + 9, 0.82 + noise(i + 12) * 0.5, i + 70);
  }
  for (let i = 0; i < 86; i++) {
    const x = -94 + noise(i + 200) * 185;
    const z = -57 + noise(i + 78) * 128;
    const nearPath = paths.some(([a, b]) => {
      const start = waypoints[a];
      const end = waypoints[b];
      return distanceBetween(start, { x, z }) + distanceBetween(end, { x, z }) < distanceBetween(start, end) + 2.2;
    });
    if (!nearPath && !obstacles.some((area) => Math.abs(x - area.x) < area.halfWidth + 2 && Math.abs(z - area.z) < area.halfDepth + 2)) {
      tree(x, z, 0.78 + noise(i + 140) * 0.53, i);
    }
  }
  for (let i = 0; i < 34; i++) {
    const z = -61 + 4.1 * i;
    box('#a48091', 105, 0.7, z, 0.19, 1.4, 0.19);
    box('#856f83', 105, 1.09, z + 2.05, 0.1, 0.1, 4.15);
  }
  for (let i = 0; i < 17; i++) {
    const z = -65 + 4.2 * i;
    if (Math.abs(z + 47) < 6) continue;
    box('#7d566b', -94, 1, z, 0.18, 2, 0.18);
    box('#67495c', -94, 0.85, z + 2.1, 0.09, 0.07, 4.16);
    box('#67495c', -94, 1.55, z + 2.1, 0.09, 0.07, 4.16);
  }
  flush();
  return {
    scene,
    animate: (seconds: number) => { wheel.rotation.z = seconds * 0.085; },
    canWalk(x: number, z: number) {
      return x > tourBounds.left && x < tourBounds.right && z > tourBounds.top && z < tourBounds.bottom
        && (x < railwayCrossing.left || x > railwayCrossing.right || Math.abs(z - railwayCrossing.z) < railwayCrossing.halfWidth)
        && !obstacles.some((area) => Math.abs(x - area.x) < area.halfWidth && Math.abs(z - area.z) < area.halfDepth);
    },
  };
}

function addFerrisWheel(scene: THREE.Scene) {
  const supportFrame = new THREE.Group();
  supportFrame.position.set(-53, 0, -16);
  supportFrame.rotation.y = -0.66;
  scene.add(supportFrame);
  const wheel = new THREE.Group();
  wheel.position.y = 13.5;
  supportFrame.add(wheel);
  const rimMaterial = new THREE.MeshBasicMaterial({ color: '#faca9b' });
  const roseMaterial = new THREE.MeshBasicMaterial({ color: '#f586ce' });
  const supportMaterial = new THREE.MeshStandardMaterial({ color: '#926b92', roughness: 0.66 });
  for (const [radius, thickness, material] of [[11.7, 0.12, rimMaterial], [10.9, 0.08, roseMaterial]] as const) {
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(radius, thickness, 7, 72), material));
  }
  const spokeGeometry = new THREE.BoxGeometry(0.075, 11.6, 0.075).translate(0, 5.8, 0);
  const carGeometry = new THREE.SphereGeometry(0.66, 10, 8);
  const spokes = new THREE.InstancedMesh(spokeGeometry, rimMaterial, 16);
  const cars = [
    new THREE.InstancedMesh(carGeometry, rimMaterial, 8),
    new THREE.InstancedMesh(carGeometry, roseMaterial, 8),
  ];
  const transform = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * Math.PI * 2;
    transform.position.set(0, 0, 0);
    transform.rotation.z = angle;
    transform.scale.setScalar(1);
    transform.updateMatrix();
    spokes.setMatrixAt(i, transform.matrix);
    transform.position.set(11.75 * Math.sin(-angle), 11.75 * Math.cos(angle), 0);
    transform.rotation.z = 0;
    transform.scale.set(1, 0.78, 1.15);
    transform.updateMatrix();
    cars[i % 2].setMatrixAt(Math.floor(i / 2), transform.matrix);
  }
  wheel.add(spokes, ...cars);
  for (const side of [-1, 1]) {
    const support = new THREE.Mesh(new THREE.BoxGeometry(0.45, 14.6, 0.65), supportMaterial);
    support.position.set(side * 2.4, 6.75, 0);
    support.rotation.z = side * 0.34;
    supportFrame.add(support);
  }
  return wheel;
}
