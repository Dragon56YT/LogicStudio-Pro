import React, { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n';
import { filterCommandPaletteEntries } from '../studioHelpers';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface CommandPaletteModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'cmd-palette-modal';
  const lang = state.language;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const allEntries = useMemo(() => {
    if (!open) return [];
    return actions.getCommandPaletteEntries();
  }, [open, actions, state.components.length, lang]);

  const items = useMemo(
    () => filterCommandPaletteEntries(allEntries, query, 16),
    [allEntries, query]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(Math.max(0, items.length - 1));
    }
  }, [items.length, activeIndex]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.children[activeIndex] as HTMLElement | undefined;
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const executeItem = (idx: number) => {
    const entry = items[idx];
    if (!entry) return;
    actions.closeModal();
    entry.run();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length > 0) setActiveIndex(prev => (prev + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length > 0) setActiveIndex(prev => (prev - 1 + items.length) % items.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (items.length > 0) setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      if (items.length > 0) setActiveIndex(items.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items.length > 0) executeItem(activeIndex);
    }
  };

  const activeItem = items[activeIndex];

  return (
    <ModalShell
      id="cmd-palette-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{t(lang, 'cmd.title')}</span>}
      closeLabel={t(lang, 'common.close')}
      initialFocusRef={inputRef}
    >
      <input
        ref={inputRef}
        id="cmd-palette-input"
        type="text"
        className="input-control"
        style={{ height: 36, fontSize: 13 }}
        value={query}
        placeholder={t(lang, 'cmd.placeholder')}
        aria-label={t(lang, 'cmd.title')}
        aria-activedescendant={activeItem ? `cmd-opt-${activeItem.id}` : undefined}
        onChange={e => {
          setQuery(e.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={handleInputKeyDown}
      />
      <div
        ref={listRef}
        id="cmd-palette-list"
        role="listbox"
        aria-label={t(lang, 'cmd.title')}
        style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 290, overflowY: 'auto' }}
      >
        {items.length === 0 ? (
          <div style={{ padding: 14, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            {lang === 'en' ? `No matches for "${query}".` : `Sin comandos ni componentes que coincidan con "${query}".`}
          </div>
        ) : (
          items.map((item, idx) => (
            <button
              key={item.id}
              id={`cmd-opt-${item.id}`}
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              className={`context-item cmd-item${idx === activeIndex ? ' active' : ''}`}
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => executeItem(idx)}
            >
              <span>{item.label}</span>
              <span className="beta-badge">{item.tag}</span>
            </button>
          ))
        )}
      </div>
      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
        <span>{t(lang, 'cmd.footerHint')}</span>
        <span className="mono">{t(lang, 'cmd.resultsCount', { n: items.length })}</span>
      </div>
    </ModalShell>
  );
};
