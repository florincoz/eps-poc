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
  { label: 'Tickets & Check-in', x: -81, z: -53, width: 7.4, depth: 3.8, height: 3.7, wall: '#69547f', trim: '#a8f0d6' },
  { label: 'ATM & Top-up', x: 8.3, z: -41, width: 5, depth: 3.8, height: 3.2, wall: '#665778', trim: '#a8f0d6' },
  { label: 'Toilets', x: 57.4, z: -40.2, width: 5.4, depth: 4.1, height: 3.2, wall: '#686a92', trim: '#a8f0d6' },
  { label: 'Help Desk', x: 70, z: 2, width: 5.4, depth: 4.1, height: 3.3, wall: '#546781', trim: '#a8f0d6' },
  { label: 'Lockers', x: 101, z: 73, width: 4.8, depth: 3.4, height: 3.2, wall: '#68557e', trim: '#a8f0d6', facesNorth: true },
  { label: 'Book Zone', x: 13, z: -19.5, width: 7, depth: 5.4, height: 3.8, wall: '#736394', trim: '#c4b0ff' },
  { label: 'Gaming Café', x: 53, z: 3, width: 10.4, depth: 7.5, height: 4.6, wall: '#67518c', trim: '#a9a0ff' },
  { label: 'Seaside Market', x: 93.5, z: -13, width: 10, depth: 11, height: 5.3, wall: '#a36a8a', trim: '#ffc38e' },
  { label: 'The Fool Comedy', x: 33, z: 29.5, width: 10.2, depth: 9.4, height: 4.4, wall: '#a75b83', trim: '#ffc4df', facesNorth: true },
  { label: 'Hype Play', x: 53, z: 65, width: 17.2, depth: 12.8, height: 6.2, wall: '#9259a8', trim: '#ffb8e8', facesNorth: true },
  { label: '', x: 69, z: 61.5, width: 7, depth: 10, height: 3.9, wall: '#b65a81', trim: '#ffc385', facesNorth: true },
  { label: 'Arena VIP', x: 34, z: 51, width: 7.7, depth: 8.2, height: 3.8, wall: '#8e577a', trim: '#ffb98c', facesNorth: true },
  { label: '', x: -1, z: 52, width: 8, depth: 8, height: 3.5, wall: '#866283', trim: '#ffb98c', facesNorth: true },
  { label: 'Bus & Drop-off', x: -126, z: -33, width: 16, depth: 6.5, height: 3.3, wall: '#626684', trim: '#bfc7f8', facesNorth: true },
  { label: 'Costinești Station', x: -128, z: 64, width: 13, depth: 6.1, height: 4.2, wall: '#777287', trim: '#c7cff6', facesNorth: true },
];

export const sportCourts = [
  { x: -17, z: -15.5, width: 11.2, depth: 14, color: '#ba786b', basketball: true },
  { x: -4.4, z: -15.5, width: 8.9, depth: 14, color: '#587eac', basketball: false },
  { x: -4.4, z: 0.5, width: 8.9, depth: 14, color: '#587eac', basketball: false },
] as const;

export const rollerRink = { x: -70, z: 5.5, radius: 6.6 };

export const ziplineTowers = [
  { x: -27, z: 1, height: 14.7 },
  { x: -8, z: 19, height: 8.9 },
] as const;
