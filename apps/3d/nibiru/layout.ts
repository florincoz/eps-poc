export const waypoints = {
  rail: { x: -101, z: -47, label: 'Railway entrance' },
  funfair: { x: -66, z: -43, label: 'Amusement Park' },
  beerHall: { x: -77, z: -34, label: 'Nibiru Beer Hall' },
  wheel: { x: -50, z: -26, label: 'Ferris Wheel' },
  sports: { x: -11, z: -24, label: 'Sports Zone' },
  roller: { x: -62, z: 4, label: 'Roller Rink' },
  promenadeWest: { x: -43, z: -35, label: 'Promenade' },
  food: { x: -18, z: -34, label: 'Food Corner' },
  junction: { x: 3, z: -32, label: 'Promenade crossing' },
  promenadeEast: { x: 40, z: -31, label: 'East Promenade' },
  stage: { x: 76, z: -30, label: 'Center Stage' },
  boardwalkNorth: { x: 80, z: -14, label: 'North boardwalk' },
  boardwalk: { x: 78, z: 19, label: 'Seaside boardwalk' },
  boardwalkSouth: { x: 82, z: 42, label: 'South boardwalk' },
  hypeCrossing: { x: 57, z: 41, label: 'Hype Play crossing' },
  hype: { x: 57, z: 47, label: 'Hype Play' },
  seaside: { x: 94, z: 66, label: 'Seaside entrance' },
  plaza: { x: 37, z: 17, label: 'Space Theatre plaza' },
  central: { x: 2, z: 13, label: 'Central crossing' },
  planets: { x: -37, z: 23, label: 'Planets Museum' },
  garden: { x: -40, z: 0, label: 'Planet garden path' },
  arenaCrossing: { x: 15, z: 39, label: 'Arena plaza' },
  arena: { x: 15, z: 50, label: 'Nibiru Arena' },
} as const;

export type Waypoint = keyof typeof waypoints;
export type TourPoint = { x: number; z: number };

export const paths: readonly (readonly [Waypoint, Waypoint])[] = [
  ['rail', 'funfair'], ['funfair', 'beerHall'], ['funfair', 'promenadeWest'],
  ['promenadeWest', 'wheel'], ['promenadeWest', 'food'], ['food', 'junction'], ['food', 'sports'],
  ['junction', 'promenadeEast'], ['promenadeEast', 'stage'], ['stage', 'boardwalkNorth'],
  ['boardwalkNorth', 'boardwalk'], ['boardwalk', 'boardwalkSouth'], ['boardwalkSouth', 'seaside'],
  ['junction', 'central'], ['promenadeWest', 'garden'], ['garden', 'planets'], ['garden', 'roller'], ['planets', 'central'],
  ['central', 'plaza'], ['plaza', 'boardwalk'], ['central', 'arenaCrossing'],
  ['boardwalkSouth', 'hypeCrossing'], ['hypeCrossing', 'hype'], ['hypeCrossing', 'arenaCrossing'], ['arenaCrossing', 'arena'],
];

export const destinations = {
  stage: { label: 'Center Stage', color: '#f8a4ff', facing: -0.22, signHeight: 10 },
  arena: { label: 'Nibiru Arena', color: '#ffad86', facing: Math.PI, signHeight: 12 },
  planets: { label: 'Planets Museum', color: '#afaeff', facing: 2.1, signHeight: 8 },
  wheel: { label: 'Ferris Wheel', color: '#ffd485', facing: 2.74, signHeight: 11 },
  beerHall: { label: 'Nibiru Beer Hall', color: '#f7c18e', facing: Math.PI, signHeight: 6 },
  plaza: { label: 'Space Theatre', color: '#dab0ff', facing: -2.16, signHeight: 7 },
  sports: { label: 'Sports Zone', color: '#9bd7ff', facing: Math.PI, signHeight: 5 },
  roller: { label: 'Roller Rink', color: '#fbc18c', facing: 1.77, signHeight: 5 },
  hype: { label: 'Hype Play', color: '#ffa8d9', facing: 2.9, signHeight: 7 },
} as const;

export type TourDestination = keyof typeof destinations;
export type TourEntrance = 'rail' | 'seaside';

export const entrances = {
  rail: { label: 'Railway entrance', facing: -Math.PI / 2 + 0.09 },
  seaside: { label: 'Seaside entrance', facing: Math.atan2(12, 24) },
};

export const tourBounds = { left: -109, right: 105, top: -62, bottom: 76 };
export const distanceBetween = (a: TourPoint, b: TourPoint) => Math.hypot(a.x - b.x, a.z - b.z);

const neighbors = new Map<Waypoint, Waypoint[]>();
for (const [a, b] of paths) {
  neighbors.set(a, [...(neighbors.get(a) ?? []), b]);
  neighbors.set(b, [...(neighbors.get(b) ?? []), a]);
}

export function findRoute(
  position: TourPoint,
  destination: TourDestination,
  canReach: (point: TourPoint) => boolean,
) {
  const distances = new Map<Waypoint, number>([[destination, 0]]);
  const next = new Map<Waypoint, Waypoint>();
  const pending = new Set(neighbors.keys());

  while (pending.size) {
    const current = [...pending].reduce((best, waypoint) =>
      (distances.get(waypoint) ?? Infinity) < (distances.get(best) ?? Infinity) ? waypoint : best);
    pending.delete(current);
    for (const neighbor of neighbors.get(current) ?? []) {
      const cost = (distances.get(current) ?? Infinity) + distanceBetween(waypoints[current], waypoints[neighbor]);
      if (cost < (distances.get(neighbor) ?? Infinity)) {
        distances.set(neighbor, cost);
        next.set(neighbor, current);
      }
    }
  }

  const approaches = paths.map(([a, b]) => {
    const start = waypoints[a];
    const end = waypoints[b];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const progress = Math.max(0, Math.min(1, ((position.x - start.x) * dx + (position.z - start.z) * dz) / (dx * dx + dz * dz)));
    const point = { x: start.x + dx * progress, z: start.z + dz * progress };
    const costA = distanceBetween(point, start) + distances.get(a)!;
    const costB = distanceBetween(point, end) + distances.get(b)!;
    return { point, waypoint: costA < costB ? a : b, distance: distanceBetween(position, point), cost: Math.min(costA, costB) };
  }).sort((a, b) => a.distance - b.distance || a.cost - b.cost);

  const nearest = approaches.find(({ point }) => canReach(point)) ?? approaches[0];
  const reachable = approaches.filter(({ point, distance }) => distance <= nearest.distance + 2 && canReach(point));
  const entry = reachable.reduce((best, approach) =>
    approach.distance + approach.cost < best.distance + best.cost ? approach : best, reachable[0] ?? nearest);
  const route = [{ ...entry.point, label: 'Marked path' }];
  for (let node: Waypoint | undefined = entry.waypoint; node; node = next.get(node)) {
    route.push(waypoints[node]);
  }
  return route;
}

export function isDestination(value: string | null): value is TourDestination {
  return value !== null && Object.hasOwn(destinations, value);
}
