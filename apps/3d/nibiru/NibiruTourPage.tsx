import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, ArrowUpRightIcon, CheckIcon, PinIcon } from '../../app/src/components/Icons';
import { Link } from '../../app/src/router/router';
import {
  destinations, guestServices, isDestination, isStartPoint, startPoints, venueDestinations, waypoints,
  type TourDestination, type TourStart,
} from './layout';
import { TourMap } from './TourMap';
import { startTour, tourProgress, type MoveDirection } from './tour-engine';
import './nibiru-tour.css';

const officialMap = 'https://nibiru.net/en/map';
const buttons: { direction: MoveDirection; icon: string; label: string }[] = [
  { direction: 'forward', icon: '↑', label: 'Walk forward' },
  { direction: 'left', icon: '←', label: 'Step left' },
  { direction: 'back', icon: '↓', label: 'Walk backward' },
  { direction: 'right', icon: '→', label: 'Step right' },
];

function routeInstruction(turn: number) {
  const angle = turn * 180 / Math.PI;
  if (Math.abs(angle) > 148) return 'Turn around toward';
  if (angle < -32) return 'Bear left toward';
  if (angle > 32) return 'Bear right toward';
  return 'Head toward';
}

export default function NibiruTourPage({ search }: { search: string }) {
  const parameters = new URLSearchParams(search);
  const eventId = parameters.get('event');
  const requestedStop = parameters.get('destination');
  const initialDestination = isDestination(requestedStop) ? requestedStop : 'stage';
  const requestedStart = parameters.get('entrance');
  const initialStart = isStartPoint(requestedStart) ? requestedStart : 'rail';
  const [destination, setDestination] = useState(initialDestination);
  const [start, setStart] = useState<TourStart>(initialStart);
  const [mapOpen, setMapOpen] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [available, setAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(() => tourProgress(waypoints[initialStart], startPoints[initialStart].facing, initialDestination, false));
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof startTour>>();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Nibiru in 3D · EPS';
    return () => { document.title = previousTitle; };
  }, []);

  useEffect(() => {
    if (!canvas.current) return;
    try {
      const tour = startTour(canvas.current, initialDestination, initialStart, setProgress, () => setAvailable(false));
      engine.current = tour;
      setReady(true);
      return () => {
        tour.dispose();
        engine.current = undefined;
      };
    } catch {
      setAvailable(false);
    }
  }, [initialDestination, initialStart]);

  function chooseStop(stop: TourDestination) {
    setDestination(stop);
    if (engine.current && available) engine.current.choose(stop);
    else setProgress(tourProgress(waypoints[start], startPoints[start].facing, stop, false));
  }

  function chooseStart(point: TourStart) {
    setStart(point);
    if (engine.current && available) engine.current.restart(point);
    else setProgress(tourProgress(waypoints[point], startPoints[point].facing, destination, false));
  }

  return (
    <main id="main" className="nibiru-tour" style={{ '--tour-accent': destinations[destination].color } as CSSProperties}>
      <canvas ref={canvas} className="tour-scene" tabIndex={0} aria-label="First-person 3D view of Nibiru"
        aria-describedby="tour-controls" hidden={!available} />
      <div className="tour-vignette" aria-hidden="true" />
      <header className="tour-header">
        <Link to={eventId ? `/events/${encodeURIComponent(eventId)}` : '/'} className="tour-back">
          <ArrowLeftIcon /> {eventId ? 'Back to event' : 'Back to events'}
        </Link>
        <h1>Nibiru <em>in 3D</em></h1>
        <p>Costinești, Romania</p>
      </header>

      {!available && (
        <div className="tour-unavailable">
          <h2>3D is unavailable on this device</h2>
          <p>Use the route map to explore the venue.</p>
          <button type="button" className="tour-button" onClick={() => setMapOpen(true)}>Show route map</button>
        </div>
      )}
      {available && !ready && <p className="tour-unavailable" role="status">Loading the 3D tour…</p>}

      <aside className="tour-map" aria-label="Tour map and starting point">
        <button type="button" className="tour-map__toggle" aria-expanded={mapOpen} aria-controls="tour-map-body"
          onClick={() => setMapOpen((open) => !open)}>
          <span><PinIcon /> Venue map</span><span aria-hidden="true">{mapOpen ? '−' : '+'}</span>
        </button>
        {mapOpen && (
          <div id="tour-map-body" className="tour-map__body">
            <TourMap progress={progress} destination={destination} />
            <label className="tour-map__start">
              <span>Start at</span>
              <select value={start} onChange={(event) => chooseStart(event.target.value as TourStart)}>
                {(Object.keys(startPoints) as TourStart[]).map((point) => (
                  <option key={point} value={point}>{waypoints[point].label}</option>
                ))}
              </select>
            </label>
            <a href={officialMap} target="_blank" rel="noreferrer" className="tour-map__official">Official Nibiru map <ArrowUpRightIcon /></a>
          </div>
        )}
      </aside>

      {available && <div className="tour-reticle" aria-hidden="true" />}
      <div className="tour-bottom">
        <section className="tour-guide" aria-label="Walking directions">
          <div className="tour-guide__route">
            <span className="tour-guide__arrow" aria-hidden="true">
              {progress.arrived ? <CheckIcon /> : <span style={{ transform: `rotate(${progress.turn - Math.PI / 2}rad)` }}><ArrowRightIcon /></span>}
            </span>
            <div>
              <p className="tour-guide__action" aria-live="polite">
                {progress.arrived ? 'You’ve arrived' : `${routeInstruction(progress.turn)} ${progress.nextLabel}`}
              </p>
              <p className="tour-guide__distance">
                {progress.arrived ? destinations[destination].label : `${Math.round(progress.remaining)} m to ${destinations[destination].label}`}
              </p>
            </div>
          </div>
          <div className="tour-guide__choices">
            <label>
              <span>Destination</span>
              <select value={destination} onChange={(event) => chooseStop(event.target.value as TourDestination)}>
                <optgroup label="Venue & attractions">
                  {Object.entries(venueDestinations).map(([key, stop]) => <option key={key} value={key}>{stop.label}</option>)}
                </optgroup>
                <optgroup label="Guest services">
                  {Object.entries(guestServices).map(([key, stop]) => <option key={key} value={key}>{stop.label}</option>)}
                </optgroup>
              </select>
            </label>
            {available && (
              <button type="button" className="tour-button tour-button--accent" disabled={!ready || progress.arrived}
                onClick={() => engine.current?.toggleGuidance()}>
                {progress.guided ? 'Pause walk' : 'Guide me'} {!progress.guided && <ArrowRightIcon />}
              </button>
            )}
          </div>
        </section>
        {available && (
          <div className="tour-tools">
            <p id="tour-controls"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move <span>·</span> Drag to look</p>
            <p className="tour-tools__touch">Hold arrows to move · Drag to look</p>
            <button type="button" className="tour-tools__help" aria-expanded={helpOpen} aria-controls="tour-help"
              onClick={() => setHelpOpen((open) => !open)}>Controls</button>
            {helpOpen && (
              <div id="tour-help" className="tour-help">
                <p className="tour-help__keyboard">Use WASD to walk. The up and down arrow keys move you, and left and right turn you. Hold Shift to walk faster.</p>
                <p className="tour-help__touch">Hold the on-screen arrows to walk. Drag the 3D view to turn.</p>
                <p>Select a destination and follow the markers, or use Guide me to walk there automatically.</p>
                <button type="button" className="tour-button tour-help__mouse" onClick={() => engine.current?.mouseLook()}>Lock mouse to look</button>
              </div>
            )}
          </div>
        )}
      </div>
      {available && (
        <div className="tour-touch-controls" aria-label="Touch movement controls">
          {buttons.map(({ direction, icon, label }) => (
            <button key={direction} type="button" className={`tour-touch-controls__${direction}`} aria-label={label}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                engine.current?.press(direction, true);
              }}
              onLostPointerCapture={() => engine.current?.press(direction, false)}
              onPointerUp={() => engine.current?.press(direction, false)}
              onPointerCancel={() => engine.current?.press(direction, false)}>{icon}</button>
          ))}
        </div>
      )}
      <p className="tour-note">Illustrative venue layout</p>
    </main>
  );
}
