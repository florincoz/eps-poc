import { useMemo } from 'react';

function createSeededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export function Starfield({ count = 140, seed = 7 }: { count?: number; seed?: number }) {
  const stars = useMemo(() => {
    const random = createSeededRandom(seed);
    return Array.from({ length: count }, (_, index) => ({
      id: index,
      x: random() * 100,
      y: random() * 100,
      radius: random() < 0.9 ? 0.6 + random() * 0.6 : 1.3 + random() * 0.8,
      opacity: 0.25 + random() * 0.7,
      twinkles: random() < 0.22,
      delay: random() * 6,
    }));
  }, [count, seed]);

  return (
    <svg className="starfield" aria-hidden="true" preserveAspectRatio="none">
      {stars.map((star) => (
        <circle
          key={star.id}
          cx={`${star.x}%`}
          cy={`${star.y}%`}
          r={star.radius}
          fill="#fff"
          opacity={star.opacity}
          className={star.twinkles ? 'starfield__twinkle' : undefined}
          style={star.twinkles ? { animationDelay: `${star.delay}s` } : undefined}
        />
      ))}
    </svg>
  );
}
