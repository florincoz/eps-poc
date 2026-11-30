import { useEffect, useRef, useState } from 'react';
import { CheckIcon } from '../../components/Icons';

const pipelineSteps = [
  { title: 'Reading your description', detail: 'Turning your words into a meaning vector' },
  { title: 'Matching meaning + keywords', detail: 'Blending semantic and keyword candidates' },
  { title: 'Reranking the best fits', detail: 'Ordering events by how well they answer you' },
];

const stepStartTimes = [0, 420, 900];
const minimumPlayTime = 1300;
const visibleAfterDone = 1300;

export function SearchPipeline({ isActive }: { isActive: boolean }) {
  const [activeStep, setActiveStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const wasActive = useRef(false);
  const startedAt = useRef(0);

  useEffect(() => {
    const advanceTo = (step: number) => setActiveStep((current) => Math.max(current, step));
    const timers: number[] = [];

    if (isActive) {
      wasActive.current = true;
      startedAt.current = performance.now();
      setIsVisible(true);
      setActiveStep(0);
      stepStartTimes.forEach((startTime, step) => {
        timers.push(window.setTimeout(() => advanceTo(step), startTime));
      });
    } else if (wasActive.current) {
      wasActive.current = false;
      const elapsed = performance.now() - startedAt.current;
      stepStartTimes.forEach((startTime, step) => {
        timers.push(window.setTimeout(() => advanceTo(step), Math.max(0, startTime - elapsed)));
      });
      const doneDelay = Math.max(0, minimumPlayTime - elapsed);
      timers.push(window.setTimeout(() => advanceTo(pipelineSteps.length), doneDelay));
      timers.push(window.setTimeout(() => setIsVisible(false), doneDelay + visibleAfterDone));
    }

    return () => timers.forEach(window.clearTimeout);
  }, [isActive]);

  return (
    <div className={`pipeline ${isVisible ? 'is-visible' : ''}`} aria-hidden={!isVisible}>
      <ol className="pipeline__steps">
        {pipelineSteps.map((step, index) => {
          const state = index < activeStep ? 'done' : index === activeStep ? 'active' : 'pending';
          return (
            <li key={step.title} className={`pipeline__step is-${state}`}>
              <span className="pipeline__marker">
                {state === 'done' ? <CheckIcon /> : <span className="pipeline__index">{index + 1}</span>}
              </span>
              <span className="pipeline__copy">
                <span className="pipeline__title">{step.title}</span>
                <span className="pipeline__detail">{step.detail}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
