import type { EventSummaryInterface } from '../../api/interfaces/event-summary.interface';
import {
  eventSearchText,
  isMeaningfulWord,
  normalizeWord,
  splitQueryWords,
  termAppearsInText,
} from '../../utils/query-terms';

export function QueryLens({ query, events }: { query: string; events: EventSummaryInterface[] }) {
  const corpus = events.map(eventSearchText).join(' \n ');
  let literalCount = 0;
  let semanticCount = 0;

  const pieces = splitQueryWords(query).map((piece, index) => {
    if (!isMeaningfulWord(piece)) {
      return (
        <span key={index} className="lens__filler">
          {piece}
        </span>
      );
    }
    const subTerms = piece.split('-').filter(isMeaningfulWord).map(normalizeWord);
    const isLiteral = subTerms.length > 0 && subTerms.every((term) => termAppearsInText(term, corpus));
    if (isLiteral) {
      literalCount += 1;
    } else {
      semanticCount += 1;
    }
    return (
      <span
        key={index}
        className={isLiteral ? 'lens__term lens__term--literal' : 'lens__term lens__term--semantic'}
        title={isLiteral ? 'Found as written in the results' : 'Not written in the results, matched by meaning'}
      >
        {piece}
      </span>
    );
  });

  return (
    <div className="lens">
      <p className="lens__label mono">How we read your description</p>
      <p className="lens__query">{pieces}</p>
      <div className="lens__legend">
        <span className="lens__legend-item">
          <span className="lens__swatch lens__swatch--literal" /> Found as written
          {literalCount > 0 && <strong>{literalCount}</strong>}
        </span>
        <span className="lens__legend-item">
          <span className="lens__swatch lens__swatch--semantic" /> Understood by meaning
          {semanticCount > 0 && <strong>{semanticCount}</strong>}
        </span>
      </div>
    </div>
  );
}
