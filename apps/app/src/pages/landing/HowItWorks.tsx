import { platformName } from '../../brand';
import { ArrowRightIcon } from '../../components/Icons';

const constellationPoints = [
  { x: 62, y: 38, near: true, label: 'Acoustic night' },
  { x: 168, y: 52, near: true, label: 'Jazz brunch' },
  { x: 40, y: 118, near: true },
  { x: 190, y: 128, near: true, label: 'Vinyl lounge' },
  { x: 128, y: 152, near: true },
  { x: 22, y: 30, near: false },
  { x: 224, y: 24, near: false },
  { x: 230, y: 168, near: false },
  { x: 12, y: 168, near: false },
  { x: 100, y: 14, near: false },
  { x: 250, y: 92, near: false },
  { x: 76, y: 178, near: false },
];

const rerankRows = [
  { label: 'Late-night jazz trio', score: 0.94 },
  { label: 'Acoustic sessions', score: 0.81 },
  { label: 'Soul & vinyl lounge', score: 0.72 },
  { label: 'Stadium rock tour', score: 0.31 },
];

export function HowItWorks({ onTryPrompt }: { onTryPrompt: (prompt: string) => void }) {
  return (
    <section className="how" id="how-it-works" aria-labelledby="how-title">
      <div className="section-heading">
        <p className="eyebrow">Smart search, explained</p>
        <h2 id="how-title" className="display display--section">
          You describe the feeling. <em>{platformName} does the matching.</em>
        </h2>
        <p className="section-heading__lede">
          Keyword boxes make you guess the words an organizer used. {platformName} compares the meaning of
          your description with every published event, then reranks the strongest candidates.
        </p>
      </div>

      <div className="how__grid">
        <article className="how-card">
          <span className="how-card__step mono">01</span>
          <div className="how-card__visual how-card__visual--speech" aria-hidden="true">
            <p className="speech">
              “Something <span className="speech__tag speech__tag--who">for the kids</span> on a{' '}
              <span className="speech__tag speech__tag--when">Sunday morning</span>, ideally{' '}
              <span className="speech__tag speech__tag--where">outdoors</span> and{' '}
              <span className="speech__tag speech__tag--mood">not too loud</span>”
            </p>
          </div>
          <h3>Say it the way you would say it to a friend</h3>
          <p>Mood, company, place, time, budget. Write up to 500 characters in plain language.</p>
          <button type="button" className="chip chip--action" onClick={() => onTryPrompt('Something for the kids on a Sunday morning, outdoors and not too loud')}>
            Try this description <ArrowRightIcon />
          </button>
        </article>

        <article className="how-card">
          <span className="how-card__step mono">02</span>
          <div className="how-card__visual" aria-hidden="true">
            <svg viewBox="0 0 260 190" className="constellation">
              {constellationPoints
                .filter((point) => point.near)
                .map((point, index) => (
                  <line
                    key={`line-${index}`}
                    x1="118"
                    y1="96"
                    x2={point.x}
                    y2={point.y}
                    className="constellation__link"
                    style={{ animationDelay: `${index * 0.35}s` }}
                  />
                ))}
              {constellationPoints.map((point, index) => (
                <g key={`point-${index}`}>
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={point.near ? 4 : 2.4}
                    className={point.near ? 'constellation__near' : 'constellation__far'}
                  />
                  {point.label && (
                    <text x={point.x + 8} y={point.y + 4} className="constellation__label">
                      {point.label}
                    </text>
                  )}
                </g>
              ))}
              <circle cx="118" cy="96" r="16" className="constellation__halo" />
              <circle cx="118" cy="96" r="6.5" className="constellation__query" />
            </svg>
          </div>
          <h3>Matched by meaning, backed by keywords</h3>
          <p>
            Your words become an embedding. Events with nearby meaning surface even when they never
            use your exact words, blended with classic keyword matches.
          </p>
          <button type="button" className="chip chip--action" onClick={() => onTryPrompt('A cozy evening with mellow live music')}>
            Try “a cozy evening with mellow live music” <ArrowRightIcon />
          </button>
        </article>

        <article className="how-card">
          <span className="how-card__step mono">03</span>
          <div className="how-card__visual" aria-hidden="true">
            <ol className="rerank">
              {rerankRows.map((row, index) => (
                <li key={row.label} className="rerank__row" style={{ animationDelay: `${index * 0.12}s` }}>
                  <span className="rerank__position mono">{index + 1}</span>
                  <span className="rerank__label">{row.label}</span>
                  <span className="rerank__bar">
                    <span style={{ width: `${row.score * 100}%` }} />
                  </span>
                  <span className="rerank__score mono">{row.score.toFixed(2)}</span>
                </li>
              ))}
            </ol>
          </div>
          <h3>Reranked so the best answer comes first</h3>
          <p>
            A reranking model reads each candidate against your full description and puts the
            closest fits at the top. Up to 100 ranked results per search.
          </p>
          <button type="button" className="chip chip--action" onClick={() => onTryPrompt('A late-night jazz show with a small, intimate crowd')}>
            Try “late-night jazz, intimate crowd” <ArrowRightIcon />
          </button>
        </article>
      </div>

      <p className="how__stack mono">
        Embeddings · pgvector similarity · keyword retrieval · rank fusion · reranking
      </p>
    </section>
  );
}
