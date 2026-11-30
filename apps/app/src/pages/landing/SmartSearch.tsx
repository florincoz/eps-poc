import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CloseIcon, ReturnKeyIcon, SparkleIcon } from '../../components/Icons';
import { useTypewriter } from '../../hooks/useTypewriter';

export const maximumQueryLength = 500;

export const examplePrompts = [
  'Something family-friendly with live music in Bucharest',
  'A quiet jazz evening for two, somewhere cozy',
  'A tech meetup where I can learn about AI and meet founders',
  'Outdoor plans for the kids this weekend',
  'A rooftop party with a view and good DJs',
  'An online workshop I can join from home after work',
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function SmartSearch({
  value,
  onChange,
  onSubmit,
  isSearching,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isSearching: boolean;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const typedExample = useTypewriter(examplePrompts, value.length === 0);
  const isNearLimit = value.length > maximumQueryLength * 0.85;

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    function focusOnShortcut(event: KeyboardEvent) {
      const isSlash = event.key === '/' && !isTypingTarget(event.target);
      const isCommandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (isSlash || isCommandK) {
        event.preventDefault();
        textareaRef.current?.focus();
      }
    }
    document.addEventListener('keydown', focusOnShortcut);
    return () => document.removeEventListener('keydown', focusOnShortcut);
  }, []);

  return (
    <div
      className={`composer ${isFocused ? 'is-focused' : ''} ${isSearching ? 'is-searching' : ''}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) textareaRef.current?.focus();
      }}
    >
      <div className="composer__aurora" aria-hidden="true" />
      <div className="composer__field">
        <span className="composer__icon" aria-hidden="true">
          <SparkleIcon />
        </span>
        <div className="composer__input-wrap">
          <label htmlFor="smart-search" className="visually-hidden">
            Describe what you are looking for
          </label>
          <textarea
            id="smart-search"
            ref={textareaRef}
            className="composer__input"
            rows={1}
            value={value}
            maxLength={maximumQueryLength}
            spellCheck
            enterKeyHint="search"
            aria-describedby="smart-search-help"
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onChange={(event) => onChange(event.target.value.replace(/\n/g, ' '))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                onSubmit();
              } else if (event.key === 'Escape' && value) {
                event.preventDefault();
                onChange('');
              }
            }}
          />
          {value.length === 0 && (
            <span className="composer__placeholder" aria-hidden="true">
              {typedExample}
              <span className="composer__caret" />
            </span>
          )}
        </div>
        {value && (
          <button
            type="button"
            className="icon-button composer__clear"
            onClick={() => {
              onChange('');
              textareaRef.current?.focus();
            }}
            aria-label="Clear description"
          >
            <CloseIcon />
          </button>
        )}
        <button
          type="button"
          className="button button--primary composer__submit"
          onClick={onSubmit}
          disabled={!value.trim()}
        >
          {isSearching ? <span className="spinner spinner--dark" aria-hidden="true" /> : <ReturnKeyIcon />}
          <span>Search</span>
        </button>
      </div>
      <div className="composer__footer" id="smart-search-help">
        <span className="composer__mode">
          <span className="pulse-dot" aria-hidden="true" />
          Searches by meaning, not just keywords
        </span>
        <span className="composer__keys" aria-hidden="true">
          <kbd>/</kbd> focus <kbd>↵</kbd> search <kbd>esc</kbd> clear
        </span>
        <span className={`composer__count ${isNearLimit ? 'is-near-limit' : ''}`}>
          {value.length}/{maximumQueryLength}
        </span>
      </div>
    </div>
  );
}
