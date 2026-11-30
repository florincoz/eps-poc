export const waypoints = {
  station: { x: -118, z: 66, label: 'Costinești Station' },
  stationWalk: { x: -115, z: -30, label: 'Station walkway' },
  parking: { x: -147, z: -64, label: 'Parking' },
  parkingWalk: { x: -147, z: -49, label: 'Parking exit' },
  dropOff: { x: -129, z: -47, label: 'Bus and drop-off' },
  railCrossing: { x: -115, z: -47, label: 'Railway crossing' },
  rail: { x: -101, z: -47, label: 'Railway entrance' },
  railServices: { x: -81, z: -44.7, label: 'Entrance concourse' },
  tickets: { x: -81, z: -48.7, label: 'Tickets & Check-in' },
  funfair: { x: -66, z: -43, label: 'Amusement Park' },
  beerHall: { x: -77, z: -34, label: 'Nibiru Beer Hall' },
  wheel: { x: -50, z: -26, label: 'Ferris Wheel' },
  sports: { x: -11, z: -24, label: 'Sports Zone' },
  roller: { x: -62, z: 4, label: 'Roller Rink' },
  rinkWalk: { x: -64, z: 15, label: 'Rink walkway' },
  firstAid: { x: -85, z: 8.5, label: 'First Aid' },
  promenadeWest: { x: -43, z: -35, label: 'Promenade' },
  food: { x: -18, z: -34, label: 'Food Corner' },
  junction: { x: 3, z: -32, label: 'Promenade crossing' },
  topUp: { x: 9, z: -36, label: 'ATM & Top-up' },
  promenadeEast: { x: 40, z: -31, label: 'East Promenade' },
  eastServices: { x: 56, z: -31, label: 'East service junction' },
  restrooms: { x: 57.4, z: -35, label: 'Toilets' },
  stage: { x: 76, z: -30, label: 'Center Stage' },
  boardwalkNorth: { x: 80, z: -14, label: 'North boardwalk' },
  boardwalk: { x: 78, z: 19, label: 'Seaside boardwalk' },
  helpDesk: { x: 70, z: 8, label: 'Help Desk' },
  boardwalkSouth: { x: 82, z: 42, label: 'South boardwalk' },
  hypeCrossing: { x: 57, z: 41, label: 'Hype Play crossing' },
  hype: { x: 57, z: 47, label: 'Hype Play' },
  seaside: { x: 94, z: 66, label: 'Seaside entrance' },
  lockers: { x: 101, z: 69.4, label: 'Lockers' },
  plaza: { x: 37, z: 17, label: 'Space Theatre plaza' },
  central: { x: 2, z: 13, label: 'Central crossing' },
  planets: { x: -37, z: 23, label: 'Planets Museum' },
  garden: { x: -40, z: 0, label: 'Planet garden path' },
  zipline: { x: -26, z: -16, label: 'Zipline' },
  arenaCrossing: { x: 15, z: 39, label: 'Arena plaza' },
  arena: { x: 15, z: 50, label: 'Nibiru Arena' },
} as const;

export type Waypoint = keyof typeof waypoints;
export type TourPoint = { x: number; z: number };

export const paths: readonly (readonly [Waypoint, Waypoint])[] = [
  ['station', 'stationWalk'], ['stationWalk', 'railCrossing'], ['railCrossing', 'dropOff'],
  ['parking', 'parkingWalk'], ['parkingWalk', 'dropOff'], ['railCrossing', 'rail'],
  ['rail', 'railServices'], ['railServices', 'tickets'], ['railServices', 'funfair'],
  ['funfair', 'beerHall'], ['funfair', 'promenadeWest'],
  ['promenadeWest', 'wheel'], ['promenadeWest', 'food'], ['food', 'junction'], ['food', 'sports'],
  ['junction', 'topUp'], ['junction', 'promenadeEast'], ['promenadeEast', 'eastServices'],
  ['eastServices', 'restrooms'], ['eastServices', 'stage'], ['stage', 'boardwalkNorth'],
  ['boardwalkNorth', 'boardwalk'], ['boardwalk', 'boardwalkSouth'], ['boardwalkSouth', 'seaside'],
  ['boardwalk', 'helpDesk'], ['seaside', 'lockers'],
  ['junction', 'central'], ['promenadeWest', 'garden'], ['garden', 'planets'], ['garden', 'roller'], ['planets', 'central'],
  ['roller', 'rinkWalk'], ['rinkWalk', 'firstAid'], ['garden', 'zipline'], ['promenadeWest', 'zipline'],
  ['central', 'plaza'], ['plaza', 'boardwalk'], ['central', 'arenaCrossing'],
  ['boardwalkSouth', 'hypeCrossing'], ['hypeCrossing', 'hype'], ['hypeCrossing', 'arenaCrossing'], ['arenaCrossing', 'arena'],
];

export const venueDestinations = {
  stage: { label: 'Center Stage', color: '#f8a4ff', facing: -0.22, signHeight: 10 },
  arena: { label: 'Nibiru Arena', color: '#ffad86', facing: Math.PI, signHeight: 12 },
  planets: { label: 'Planets Museum', color: '#afaeff', facing: 2.1, signHeight: 8 },
  wheel: { label: 'Ferris Wheel', color: '#ffd485', facing: 2.74, signHeight: 11 },
  beerHall: { label: 'Nibiru Beer Hall', color: '#f7c18e', facing: Math.PI, signHeight: 6 },
  plaza: { label: 'Space Theatre', color: '#dab0ff', facing: -2.16, signHeight: 7 },
  sports: { label: 'Sports Zone', color: '#9bd7ff', facing: Math.PI, signHeight: 5 },
  roller: { label: 'Roller Rink', color: '#fbc18c', facing: 1.77, signHeight: 5 },
  hype: { label: 'Hype Play', color: '#ffa8d9', facing: 2.9, signHeight: 7 },
  zipline: { label: 'Zipline', color: '#d6b1ff', facing: -2.94, signHeight: 10 },
} as const;

export const guestServices = {
  firstAid: { label: 'First Aid', color: '#9fe2c5', facing: 0, signHeight: 4 },
  restrooms: { label: 'Toilets', color: '#9fe2c5', facing: 0, signHeight: 4 },
  helpDesk: { label: 'Help Desk', color: '#9fe2c5', facing: 0, signHeight: 4 },
  tickets: { label: 'Tickets & Check-in', color: '#9fe2c5', facing: 0, signHeight: 4 },
  lockers: { label: 'Lockers', color: '#9fe2c5', facing: Math.PI, signHeight: 4 },
  topUp: { label: 'ATM & Top-up', color: '#9fe2c5', facing: -0.24, signHeight: 4 },
} as const;

export const destinations = { ...venueDestinations, ...guestServices };
export type TourDestination = keyof typeof destinations;

export const startPoints = {
  rail: { facing: -Math.PI / 2 + 0.09 },
  seaside: { facing: Math.atan2(12, 24) },
  station: { facing: -0.03 },
  parking: { facing: Math.PI },
  dropOff: { facing: -Math.PI / 2 },
} as const;
export type TourStart = keyof typeof startPoints;

export const tourBounds = { left: -158, right: 105, top: -72, bottom: 76 };
export const railwayCrossing = { left: -113, right: -103, z: waypoints.railCrossing.z, halfWidth: 3.4 };
export const distanceBetween = (a: TourPoint, b: TourPoint) => Math.hypot(a.x - b.x, a.z - b.z);

const neighbors = new Map<Waypoint, Waypoint[]>();
for (const [a, b] of paths) {
  neighbors.set(a, [...(neighbors.get(a) ?? []), b]);
  neighbors.set(b, [...(neighbors.get(b) ?? []), a]);
}

function buildRouteTree(destination: TourDestination) {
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
  return { distances, next };
}

const routeTrees = new Map<TourDestination, ReturnType<typeof buildRouteTree>>();

export function findRoute(
  position: TourPoint,
  destination: TourDestination,
  canReach: (point: TourPoint) => boolean,
) {
  let tree = routeTrees.get(destination);
  if (!tree) {
    tree = buildRouteTree(destination);
    routeTrees.set(destination, tree);
  }
  const { distances, next } = tree;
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

export function isStartPoint(value: string | null): value is TourStart {
  return value !== null && Object.hasOwn(startPoints, value);
}
