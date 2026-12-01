import { ArrowRightIcon } from '../../components/Icons';

const searchExamples = [
  'Something outdoors with young kids in Bucharest',
  'A good meal with local wine in Brașov',
  'A hands-on art class I can join from home',
];

export function SearchExamples({ onTryPrompt }: { onTryPrompt: (prompt: string) => void }) {
  return (
    <section className="search-examples" id="how-it-works" aria-labelledby="search-examples-title">
      <h2 id="search-examples-title" className="display display--section">
        Try a different <em>search</em>
      </h2>
      <div className="search-examples__prompts">
        {searchExamples.map((prompt) => (
          <button key={prompt} type="button" className="chip chip--action" onClick={() => onTryPrompt(prompt)}>
            {prompt} <ArrowRightIcon />
          </button>
        ))}
      </div>
    </section>
  );
}
