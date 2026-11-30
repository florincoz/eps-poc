type VenueBuilding = {
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  wall: string;
  trim: string;
  facesNorth?: boolean;
};

export const venueBuildings: readonly VenueBuilding[] = [
  { label: 'First Aid', x: -85, z: -3, width: 10, depth: 12, height: 3.8, wall: '#80648b', trim: '#f5c1dc' },
  { label: 'Book Zone', x: 13, z: -19.5, width: 7, depth: 5.4, height: 3.8, wall: '#736394', trim: '#c4b0ff' },
  { label: 'Gaming Café', x: 53, z: 3, width: 10.4, depth: 7.5, height: 4.6, wall: '#67518c', trim: '#a9a0ff' },
  { label: 'Seaside Market', x: 93.5, z: -13, width: 10, depth: 11, height: 5.3, wall: '#a36a8a', trim: '#ffc38e' },
  { label: 'The Fool Comedy', x: 33, z: 29.5, width: 10.2, depth: 9.4, height: 4.4, wall: '#a75b83', trim: '#ffc4df', facesNorth: true },
  { label: 'Hype Play', x: 53, z: 65, width: 17.2, depth: 12.8, height: 6.2, wall: '#9259a8', trim: '#ffb8e8', facesNorth: true },
  { label: '', x: 69, z: 61.5, width: 7, depth: 10, height: 3.9, wall: '#b65a81', trim: '#ffc385', facesNorth: true },
  { label: 'Arena VIP', x: 34, z: 51, width: 7.7, depth: 8.2, height: 3.8, wall: '#8e577a', trim: '#ffb98c', facesNorth: true },
  { label: '', x: -1, z: 52, width: 8, depth: 8, height: 3.5, wall: '#866283', trim: '#ffb98c', facesNorth: true },
  { label: 'Bus Station', x: -126, z: -33, width: 16, depth: 6.5, height: 3.3, wall: '#626684', trim: '#bfc7f8', facesNorth: true },
];

export const sportCourts = [
  { x: -17, z: -15.5, width: 11.2, depth: 14, color: '#ba786b', basketball: true },
  { x: -4.4, z: -15.5, width: 8.9, depth: 14, color: '#587eac', basketball: false },
  { x: -4.4, z: 0.5, width: 8.9, depth: 14, color: '#587eac', basketball: false },
] as const;

export const rollerRink = { x: -70, z: 5.5, radius: 6.6 };
