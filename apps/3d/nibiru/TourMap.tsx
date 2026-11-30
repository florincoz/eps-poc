import { useEffect, useRef } from 'react';
import type { TourProgressInterface } from './interfaces/tour-progress.interface';
import { destinations, paths, waypoints, type TourDestination, type TourPoint } from './layout';
import { rollerRink, sportCourts, venueBuildings } from './venue-details';

const mapWidth = 640;
const mapHeight = 408;
const scale = 2.38;
const mapPosition = ({ x, z }: TourPoint) => ({ x: 280 + x * scale, y: 184 + z * scale });

export function TourMap({ progress, destination }: { progress: TourProgressInterface; destination: TourDestination }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    function trace(points: TourPoint[]) {
      context!.beginPath();
      points.forEach((point, index) => {
        const { x, y } = mapPosition(point);
        if (index === 0) context!.moveTo(x, y);
        else context!.lineTo(x, y);
      });
      context!.stroke();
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
    context.font = '600 18px system-ui, sans-serif';
    context.textAlign = 'center';
    const labels = {
      stage: [0, -15, 'Center Stage'], arena: [0, 28, 'Arena'], planets: [0, 29, 'Planets Museum'],
      wheel: [0, 29, 'Ferris Wheel'], beerHall: [-7, 27, 'Beer Hall'], plaza: [6, -18, 'Space Theatre'],
      sports: [10, 46, 'Sports Zone'], roller: [-8, 27, 'Roller Rink'], hype: [13, 30, 'Hype Play'],
    } as const;
    for (const key of Object.keys(labels) as TourDestination[]) {
      const { x, y } = mapPosition(waypoints[key]);
      context.fillStyle = key === destination ? color : '#c1bacd';
      context.beginPath();
      context.arc(x, y, key === destination ? 7 : 4, 0, Math.PI * 2);
      context.fill();
      const [offsetX, offsetY, name] = labels[key];
      context.lineWidth = 5;
      context.strokeStyle = '#202238';
      context.strokeText(name, x + offsetX, y + offsetY);
      context.fillText(name, x + offsetX, y + offsetY);
    }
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
