import { useEffect, useState } from 'react';

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function useTypewriter(phrases: string[], isActive: boolean): string {
  const [text, setText] = useState('');

  useEffect(() => {
    if (!isActive || phrases.length === 0) {
      return;
    }
    if (prefersReducedMotion()) {
      setText(phrases[0]);
      return;
    }

    let phraseIndex = 0;
    let characterCount = 0;
    let isDeleting = false;
    let timer = 0;

    function tick() {
      const phrase = phrases[phraseIndex];
      if (!isDeleting) {
        characterCount += 1;
        setText(phrase.slice(0, characterCount));
        if (characterCount >= phrase.length) {
          isDeleting = true;
          timer = window.setTimeout(tick, 2400);
          return;
        }
        timer = window.setTimeout(tick, 34 + Math.random() * 46);
        return;
      }
      characterCount = Math.max(0, characterCount - 3);
      setText(phrase.slice(0, characterCount));
      if (characterCount === 0) {
        isDeleting = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
        timer = window.setTimeout(tick, 380);
        return;
      }
      timer = window.setTimeout(tick, 16);
    }

    setText('');
    timer = window.setTimeout(tick, 500);
    return () => window.clearTimeout(timer);
  }, [isActive, phrases]);

  return text;
}
