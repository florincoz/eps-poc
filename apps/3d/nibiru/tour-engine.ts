import * as THREE from 'three';
import type { TourProgressInterface } from './interfaces/tour-progress.interface';
import { destinations, distanceBetween, entrances, findRoute, waypoints, type TourDestination, type TourEntrance, type TourPoint } from './layout';
import { createWorld } from './world';

export type MoveDirection = 'forward' | 'back' | 'left' | 'right';

const moveKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];
const eyeHeight = 1.72;
const arrivalRadius = 2.9;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const facing = (position: TourPoint, target: TourPoint) => Math.atan2(position.x - target.x, position.z - target.z);

export function tourProgress(
  position: TourPoint,
  yaw: number,
  destination: TourDestination,
  guided: boolean,
  canReach: (point: TourPoint) => boolean = () => true,
): TourProgressInterface {
  const target = waypoints[destination];
  const arrived = distanceBetween(position, target) <= arrivalRadius;
  const route = arrived ? [] : findRoute(position, destination, canReach);
  const next = route.find((point) => distanceBetween(position, point) > 2.6) ?? target;
  let remaining = 0;
  let previous = position;
  for (const point of route) {
    remaining += distanceBetween(previous, point);
    previous = point;
  }
  return { position: { ...position }, yaw, route, nextLabel: next.label, turn: wrap(yaw - facing(position, next)), remaining, arrived, guided };
}

export function startTour(
  canvas: HTMLCanvasElement,
  destination: TourDestination,
  entrance: TourEntrance,
  onProgress: (progress: TourProgressInterface) => void,
  onContextLost: () => void,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.setClearColor('#241d3d');
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const { scene, animate, canWalk } = createWorld();
  const camera = new THREE.PerspectiveCamera(67, 1, 0.12, 550);
  camera.rotation.order = 'YXZ';
  const player: TourPoint = { x: waypoints[entrance].x, z: waypoints[entrance].z };
  let yaw = entrances[entrance].facing;
  let pitch = 0.035;
  let aimAtArrival = false;
  let selected = destination;
  let guided = false;
  let lastDraw = 0;
  let lastStatus = -Infinity;
  let animation = 0;
  let pointer: number | null = null;
  let previousX = 0;
  let previousY = 0;
  const keys = new Set<string>();
  const pressed = new Set<MoveDirection>();
  const events = new AbortController();
  const { signal } = events;

  const arrow = new THREE.Shape([
    new THREE.Vector2(-0.66, -0.26), new THREE.Vector2(0, 0.35), new THREE.Vector2(0.66, -0.26),
    new THREE.Vector2(0.66, -0.5), new THREE.Vector2(0, 0.05), new THREE.Vector2(-0.66, -0.5),
  ]);
  const guidanceMaterial = new THREE.MeshBasicMaterial({ color: destinations[selected].color, side: THREE.DoubleSide, toneMapped: false });
  const breadcrumbs = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2), guidanceMaterial, 75);
  breadcrumbs.frustumCulled = false;
  scene.add(breadcrumbs);
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), guidanceMaterial);
  scene.add(beacon);
  const stamp = new THREE.Object3D();

  function canReach(point: TourPoint) {
    const steps = Math.ceil(distanceBetween(player, point) / 0.5);
    for (let step = 1; step <= steps; step++) {
      if (!canWalk(THREE.MathUtils.lerp(player.x, point.x, step / steps), THREE.MathUtils.lerp(player.z, point.z, step / steps))) return false;
    }
    return true;
  }
  let progress = tourProgress(player, yaw, selected, guided, canReach);

  function refreshProgress() {
    progress = tourProgress(player, yaw, selected, guided, canReach);
    if (progress.arrived && guided) {
      guided = false;
      aimAtArrival = true;
      progress.guided = false;
    }
    onProgress(progress);
    guidanceMaterial.color.set(destinations[selected].color);
    beacon.visible = !progress.arrived;
    beacon.position.set(waypoints[selected].x, destinations[selected].signHeight * 0.48, waypoints[selected].z);
    let count = 0;
    const trail = [player, ...progress.route];
    for (let index = 1; index < trail.length && count < 75; index++) {
      const start = trail[index - 1];
      const end = trail[index];
      const length = distanceBetween(start, end);
      stamp.rotation.y = facing(start, end);
      for (let offset = 2.2; offset < length - 0.35 && count < 75; offset += 3.25) {
        stamp.position.set(THREE.MathUtils.lerp(start.x, end.x, offset / length), 0.084, THREE.MathUtils.lerp(start.z, end.z, offset / length));
        stamp.updateMatrix();
        breadcrumbs.setMatrixAt(count++, stamp.matrix);
      }
    }
    breadcrumbs.count = count;
    breadcrumbs.instanceMatrix.needsUpdate = true;
  }

  function look(dx: number, dy: number) {
    aimAtArrival = false;
    yaw = wrap(yaw - dx * 0.0038);
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0038, -0.8, 0.8);
  }
  function stopGuidedWalk() {
    guided = false;
    aimAtArrival = false;
  }
  function resetInput() {
    keys.clear();
    pressed.clear();
    pointer = null;
    stopGuidedWalk();
  }
  function move(dx: number, dz: number) {
    if (canWalk(player.x + dx, player.z + dz)) {
      player.x += dx;
      player.z += dz;
      return;
    }
    if (canWalk(player.x + dx, player.z)) player.x += dx;
    if (canWalk(player.x, player.z + dz)) player.z += dz;
  }
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.fov = camera.aspect < 0.9 ? 76 : 67;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }

  function draw(time: number) {
    animation = requestAnimationFrame(draw);
    const delta = Math.min(0.05, (time - (lastDraw || time)) / 1000);
    lastDraw = time;
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp') || pressed.has('forward')) -
      Number(keys.has('KeyS') || keys.has('ArrowDown') || pressed.has('back'));
    const right = Number(keys.has('KeyD') || pressed.has('right')) - Number(keys.has('KeyA') || pressed.has('left'));
    const rotate = Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'));
    if (forward || right || rotate) {
      stopGuidedWalk();
      const magnitude = Math.max(1, Math.hypot(forward, right));
      const step = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 12 : 7.6) * delta / magnitude;
      yaw = wrap(yaw + rotate * delta * 1.75);
      move((right * Math.cos(yaw) - forward * Math.sin(yaw)) * step,
        (-right * Math.sin(yaw) - forward * Math.cos(yaw)) * step);
    } else if (guided) {
      const next = progress.route.find((point) => distanceBetween(player, point) > 1.5) ?? waypoints[selected];
      const remaining = distanceBetween(player, next);
      if (remaining > 0.1) {
        const targetYaw = facing(player, next);
        const turn = wrap(targetYaw - yaw);
        yaw = wrap(yaw + turn * Math.min(1, delta * 4.4));
        pitch = THREE.MathUtils.lerp(pitch, 0.035, delta * 2.5);
        if (Math.abs(turn) < 0.95) {
          const step = Math.min(remaining, delta * 8.2);
          move((next.x - player.x) * step / remaining, (next.z - player.z) * step / remaining);
        }
      }
    } else if (aimAtArrival) {
      const turn = wrap(destinations[selected].facing - yaw);
      yaw = wrap(yaw + turn * Math.min(1, delta * 3.5));
      pitch = THREE.MathUtils.lerp(pitch, 0.19, delta * 2.5);
      if (Math.abs(turn) < 0.015 && Math.abs(pitch - 0.19) < 0.025) aimAtArrival = false;
    }
    const guideChanged = player.x !== progress.position.x || player.z !== progress.position.z ||
      yaw !== progress.yaw || guided !== progress.guided;
    if (guideChanged && time - lastStatus >= 115) {
      lastStatus = time;
      refreshProgress();
    }
    camera.position.set(player.x, eyeHeight, player.z);
    camera.rotation.set(pitch, yaw, 0);
    beacon.rotation.y = time / 1300;
    animate(time / 1000);
    renderer.render(scene, camera);
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') stopGuidedWalk();
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || !moveKeys.includes(event.code)) return;
    event.preventDefault();
    keys.add(event.code);
  }, { signal });
  window.addEventListener('keyup', (event) => keys.delete(event.code), { signal });
  window.addEventListener('blur', resetInput, { signal });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    onContextLost();
  }, { signal });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null || document.pointerLockElement === canvas) return;
    canvas.focus({ preventScroll: true });
    pointer = event.pointerId;
    previousX = event.clientX;
    previousY = event.clientY;
    canvas.setPointerCapture(pointer);
  }, { signal });
  canvas.addEventListener('pointermove', (event) => {
    if (document.pointerLockElement === canvas) {
      look(event.movementX, event.movementY);
    } else if (event.pointerId === pointer) {
      look(event.clientX - previousX, event.clientY - previousY);
      previousX = event.clientX;
      previousY = event.clientY;
    }
  }, { signal });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(eventName, (event) => {
      if ((event as PointerEvent).pointerId === pointer) pointer = null;
    }, { signal });
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  refreshProgress();
  animation = requestAnimationFrame(draw);

  return {
    choose(destination: TourDestination) {
      selected = destination;
      stopGuidedWalk();
      refreshProgress();
    },
    restart(entrance: TourEntrance) {
      resetInput();
      player.x = waypoints[entrance].x;
      player.z = waypoints[entrance].z;
      yaw = entrances[entrance].facing;
      pitch = 0.035;
      refreshProgress();
    },
    toggleGuidance() {
      if (progress.arrived) return;
      guided = !guided;
      aimAtArrival = false;
      refreshProgress();
    },
    press(direction: MoveDirection, active: boolean) {
      if (active) pressed.add(direction);
      else pressed.delete(direction);
    },
    mouseLook() {
      canvas.focus({ preventScroll: true });
      void canvas.requestPointerLock?.()?.catch(() => {});
    },
    dispose() {
      events.abort();
      observer.disconnect();
      cancelAnimationFrame(animation);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return;
        if (object instanceof THREE.InstancedMesh) object.dispose();
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          materials.add(material);
          if ('map' in material && material.map instanceof THREE.Texture) textures.add(material.map);
        }
      });
      for (const texture of textures) texture.dispose();
      for (const material of materials) material.dispose();
      for (const geometry of geometries) geometry.dispose();
      renderer.dispose();
    },
  };
}
