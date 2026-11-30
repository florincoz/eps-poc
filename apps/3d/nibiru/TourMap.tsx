import { useEffect, useRef } from 'react';
import type { TourProgressInterface } from './interfaces/tour-progress.interface';
import { destinations, guestServices, paths, railwayCrossing, venueDestinations, waypoints, type TourDestination, type TourPoint } from './layout';
import { rollerRink, sportCourts, venueBuildings, ziplineTowers } from './venue-details';

const mapWidth = 640;
const mapHeight = 408;
const scale = 2.02;
const mapPosition = ({ x, z }: TourPoint) => ({ x: 335 + x * scale, y: 195 + z * scale });
const serviceColor = '#9fe2c5';
const startColor = '#c8cafa';
const ziplineColor = '#a68bc7';
const venueLabels = {
  stage: [0, -14, 'Center Stage'], arena: [0, 26, 'Arena'], planets: [0, 30, 'Planets Museum'],
  wheel: [-9, 23, 'Ferris Wheel'], beerHall: [-19, 22, 'Beer Hall'], plaza: [6, -17, 'Space Theatre'],
  sports: [19, 26, 'Sports Zone'], roller: [-17, 19, 'Roller Rink'], hype: [12, 29, 'Hype Play'],
  zipline: [2, 26, 'Zipline'],
} as const satisfies Record<keyof typeof venueDestinations, readonly [number, number, string]>;

const arrivalLabels = {
  station: [0, 26, 'Train station'], parking: [8, -15, 'Parking'], dropOff: [5, -15, 'Drop-off'],
} as const;

export function TourMap({ progress, destination }: { progress: TourProgressInterface; destination: TourDestination }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    function trace(points: readonly TourPoint[]) {
      context!.beginPath();
      points.forEach((point, index) => {
        const { x, y } = mapPosition(point);
        if (index === 0) context!.moveTo(x, y);
        else context!.lineTo(x, y);
      });
      context!.stroke();
    }
    function dot(x: number, y: number, radius: number, color: string) {
      context!.fillStyle = color;
      context!.beginPath();
      context!.arc(x, y, radius, 0, Math.PI * 2);
      context!.fill();
    }
    function label(name: string, x: number, y: number, color: string) {
      context!.strokeStyle = '#202238';
      context!.lineWidth = 4.5;
      context!.strokeText(name, x, y);
      context!.fillStyle = color;
      context!.fillText(name, x, y);
    }
    const color = destinations[destination].color;
    context.fillStyle = '#202238';
    context.fillRect(0, 0, mapWidth, mapHeight);
    context.fillStyle = '#243b54';
    context.fillRect(559, 0, mapWidth - 559, mapHeight);
    context.strokeStyle = '#49647b';
    context.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const y = 30 + i * 57;
      context.beginPath();
      context.moveTo(569, y);
      context.quadraticCurveTo(595, y - 12, 625, y + 2);
      context.stroke();
    }
    context.fillStyle = '#3c3751';
    for (const building of venueBuildings) {
      const { x, y } = mapPosition(building);
      context.fillRect(x - building.width * scale / 2, y - building.depth * scale / 2, building.width * scale, building.depth * scale);
    }
    context.fillStyle = '#3f4661';
    for (const court of sportCourts) {
      const { x, y } = mapPosition(court);
      context.fillRect(x - court.width * scale / 2, y - court.depth * scale / 2, court.width * scale, court.depth * scale);
    }
    const rink = mapPosition(rollerRink);
    context.beginPath();
    context.arc(rink.x, rink.y, rollerRink.radius * scale, 0, 2 * Math.PI);
    context.fill();

    context.strokeStyle = '#514b66';
    context.lineWidth = 2;
    for (const x of [railwayCrossing.left + 2, railwayCrossing.right - 2]) trace([{ x, z: -70 }, { x, z: 77 }]);
    context.strokeStyle = ziplineColor;
    context.setLineDash([4, 4]);
    trace(ziplineTowers);
    context.setLineDash([]);

    context.lineWidth = 9;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#59536c';
    for (const [a, b] of paths) trace([waypoints[a], waypoints[b]]);
    if (progress.route.length) {
      context.strokeStyle = color;
      context.lineWidth = 5;
      trace([progress.position, ...progress.route]);
    }
    context.font = '600 16px system-ui, sans-serif';
    context.textAlign = 'center';
    for (const key of Object.keys(venueLabels) as (keyof typeof venueLabels)[]) {
      const { x, y } = mapPosition(waypoints[key]);
      const shade = key === destination ? color : '#c1bacd';
      dot(x, y, key === destination ? 7 : 4, shade);
      const [offsetX, offsetY, name] = venueLabels[key];
      label(name, x + offsetX, y + offsetY, shade);
    }
    for (const key of Object.keys(arrivalLabels) as (keyof typeof arrivalLabels)[]) {
      const { x, y } = mapPosition(waypoints[key]);
      const [offsetX, offsetY, name] = arrivalLabels[key];
      dot(x, y, 4, startColor);
      label(name, x + offsetX, y + offsetY, startColor);
    }
    for (const key of Object.keys(guestServices) as (keyof typeof guestServices)[]) {
      const { x, y } = mapPosition(waypoints[key]);
      dot(x, y, key === destination ? 7 : 4, serviceColor);
      if (key === destination) label(destinations[key].label, x - (key === 'lockers' ? 18 : 0), y + 24, serviceColor);
    }
    dot(24, 384, 4, serviceColor);
    context.textAlign = 'left';
    label('Guest services', 35, 390, serviceColor);
    context.textAlign = 'center';
    context.fillStyle = '#9bb1c5';
    context.font = '500 16px system-ui, sans-serif';
    context.save();
    context.translate(602, 202);
    context.rotate(Math.PI / 2);
    context.fillText('BLACK SEA', 0, 0);
    context.restore();
    const player = mapPosition(progress.position);
    context.save();
    context.translate(player.x, player.y);
    context.rotate(-progress.yaw);
    context.strokeStyle = '#242238';
    context.lineWidth = 3;
    context.fillStyle = '#fff4de';
    context.beginPath();
    context.moveTo(0, -12);
    context.lineTo(9, 9);
    context.lineTo(0, 5);
    context.lineTo(-9, 9);
    context.closePath();
    context.stroke();
    context.fill();
    context.restore();
  }, [progress, destination]);

  return <canvas ref={ref} className="tour-map__canvas" width={mapWidth} height={mapHeight}
    role="img" aria-label={`Venue map showing your location and the route to ${destinations[destination].label}`} />;
}
