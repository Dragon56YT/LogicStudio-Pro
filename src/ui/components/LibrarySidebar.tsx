import React, { useMemo, useRef, useState } from 'react';
import { CATEGORIES, COMPONENT_CATALOG } from '../../engine/catalog';
import { getComponentDoc } from '../../engine/componentDocs';
import { t, translateCategory } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';

interface LibrarySidebarProps {
  state: StudioUIState;
  actions: StudioActions;
}

interface LibEntry {
  type: string;
  icDefId?: string;
  badge: string;
  name: string;
  scalableBits?: boolean;
  defaultBits?: number;
}

export const LibrarySidebar: React.FC<LibrarySidebarProps> = ({ state, actions }) => {
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [infoType, setInfoType] = useState<string | null>(null);

  const lang = state.language;
  const query = state.libSearch.trim().toLowerCase();
  const favSet = useMemo(() => new Set(state.favoriteTypes), [state.favoriteTypes]);
  const collapsedSet = useMemo(() => new Set(state.collapsedCats), [state.collapsedCats]);

  const categoriesToRender = useMemo(() => {
    const out: Array<{ cat: string; items: LibEntry[]; isCollapsed: boolean }> = [];
    for (const cat of CATEGORIES) {
      if (state.libCatFilter !== 'ALL' && cat !== state.libCatFilter) continue;

      let items: LibEntry[] = [];
      if (cat === 'Mis Chips (IC)') {
        items = state.customICs.map(ic => ({
          type: 'CUSTOM_IC',
          icDefId: ic.id,
          badge: 'IC',
          name: ic.name
        }));
      } else {
        items = COMPONENT_CATALOG.filter(c => c.cat === cat);
      }

      if (state.libFavsOnly) {
        items = items.filter(it => favSet.has(it.type));
      }

      if (query) {
        items = items.filter(it => {
          if (
            it.name.toLowerCase().includes(query) ||
            it.badge.toLowerCase().includes(query) ||
            it.type.toLowerCase().includes(query)
          ) {
            return true;
          }
          if (it.type !== 'CUSTOM_IC') {
            const d = getComponentDoc(it.type, lang);
            return (
              d.summary.toLowerCase().includes(query) ||
              d.tags.some(tg => tg.toLowerCase().includes(query))
            );
          }
          return false;
        });
      }

      if (items.length === 0 && (cat !== 'Mis Chips (IC)' || state.libFavsOnly || query)) continue;

      const isCollapsed = collapsedSet.has(cat) && !query && !state.libFavsOnly && state.libCatFilter === 'ALL';
      out.push({ cat, items, isCollapsed });
    }
    return out;
  }, [state.libCatFilter, state.customICs, state.libFavsOnly, favSet, query, collapsedSet, lang]);

  const activeDoc = infoType ? getComponentDoc(infoType, lang) : null;
  const activeMeta = infoType ? COMPONENT_CATALOG.find(c => c.type === infoType) : null;

  return (
    <aside id="sidebar-left" className={`sidebar-left${state.libHidden ? ' collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-title-row">
          <span>{t(lang, 'lib.title')}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              id="btn-lib-expand"
              type="button"
              className="sidebar-mini-btn"
              aria-label={t(lang, 'lib.expandAll')}
              title={t(lang, 'lib.expandAll')}
              onClick={actions.expandAllCategories}
            >
              ▾
            </button>
            <button
              id="btn-lib-collapse"
              type="button"
              className="sidebar-mini-btn"
              aria-label={t(lang, 'lib.collapseAll')}
              title={t(lang, 'lib.collapseAll')}
              onClick={actions.collapseAllCategories}
            >
              ▸
            </button>
            <button
              id="btn-lib-hide"
              type="button"
              className="sidebar-mini-btn"
              aria-label={t(lang, 'lib.hide')}
              title={`${t(lang, 'lib.hide')} (B)`}
              onClick={() => actions.setLibraryHidden(true)}
            >
              «
            </button>
          </span>
        </div>

        <div className="search-box">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={searchRef}
            id="component-search"
            type="text"
            className="input-control"
            value={state.libSearch}
            placeholder={t(lang, 'lib.searchPlaceholder')}
            aria-label={t(lang, 'lib.searchAria')}
            onChange={e => actions.setLibSearch(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                actions.setLibSearch('');
                e.currentTarget.blur();
              }
            }}
          />
          {state.libSearch && (
            <button
              id="btn-clear-search"
              type="button"
              className="search-clear-btn"
              aria-label={t(lang, 'lib.clearSearch')}
              title={t(lang, 'lib.clearSearch')}
              onClick={() => {
                actions.setLibSearch('');
                searchRef.current?.focus();
              }}
            >
              ✕
            </button>
          )}
        </div>

        <div className="lib-filter-row">
          <select
            id="lib-cat-filter"
            className="select-control"
            value={state.libCatFilter}
            aria-label={t(lang, 'lib.filterCatAria')}
            title={t(lang, 'lib.filterCatAria')}
            onChange={e => actions.setLibCatFilter(e.target.value)}
          >
            <option value="ALL">{t(lang, 'lib.allCats')}</option>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>
                {translateCategory(c, lang)}
              </option>
            ))}
          </select>
          <button
            id="btn-lib-favs"
            type="button"
            className={`btn${state.libFavsOnly ? ' btn-active' : ''}`}
            title={t(lang, 'lib.favsTitle')}
            onClick={actions.toggleFavsOnly}
          >
            {t(lang, 'lib.favsBtn')}
          </button>
        </div>

        <div id="lib-bits-bar" className="lib-bits-bar" title={t(lang, 'settings.bitsDesc')}>
          <span className="lib-bits-label">{t(lang, 'lib.busLabel')}</span>
          {[4, 8, 16, 32, 64].map(bw => (
            <button
              key={bw}
              type="button"
              className={`lib-bit-chip mono${state.defaultBitWidth === bw ? ' active' : ''}`}
              data-bits={bw}
              aria-label={`${bw} bits`}
              onClick={() => actions.setDefaultBitWidth(bw)}
            >
              {bw}b
            </button>
          ))}
        </div>

        {state.recentTypes.length > 0 && (
          <div id="lib-recent-strip" className="lib-recent-strip">
            <span style={{ fontSize: '9.5px', color: 'var(--text-muted)', fontWeight: 700 }}>
              {t(lang, 'lib.recentLabel')}
            </span>
            {state.recentTypes.map(typeId => {
              const m = COMPONENT_CATALOG.find(c => c.type === typeId);
              if (!m) return null;
              return (
                <button
                  key={typeId}
                  type="button"
                  className="lib-recent-chip mono"
                  title={m.name}
                  onClick={() => actions.addComponentFromLibrary(typeId)}
                >
                  {m.badge || m.type}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activeDoc && (
        <div id="lib-doc-popover" className="lib-doc-popover">
          <div className="lib-doc-pop-head">
            <strong>{activeMeta?.name || activeDoc.type}</strong>
            <button
              id="btn-close-lib-doc"
              type="button"
              className="lib-ic-btn"
              aria-label={t(lang, 'common.close')}
              onClick={() => setInfoType(null)}
            >
              ✕
            </button>
          </div>
          <p className="lib-doc-pop-text">{activeDoc.summary}</p>
          <p className="lib-doc-pop-tip">{activeDoc.howToUse}</p>
          {activeDoc.companions.length > 0 && (
            <div className="lib-doc-pop-comps">
              {activeDoc.companions.map(cType => {
                const cm = COMPONENT_CATALOG.find(x => x.type === cType);
                return (
                  <button
                    key={cType}
                    type="button"
                    className="lib-recent-chip mono"
                    title={`${t(lang, 'insp.addCompanion')}: ${cm?.name || cType}`}
                    onClick={() => actions.addComponentFromLibrary(cType)}
                  >
                    + {cm?.badge || cType}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div id="library-container" className="library-scroll">
        {categoriesToRender.length === 0 ? (
          <div className="lib-empty">
            {state.libFavsOnly ? t(lang, 'lib.emptyFavs') : t(lang, 'lib.emptySearch')}
          </div>
        ) : (
          categoriesToRender.map(({ cat, items, isCollapsed }) => (
            <div key={cat} className="lib-category">
              <button
                type="button"
                className="lib-cat-header"
                aria-expanded={!isCollapsed}
                onClick={() => actions.toggleCategoryCollapsed(cat)}
              >
                <span>
                  {translateCategory(cat, lang)} ({items.length})
                </span>
                <span className={`chev${isCollapsed ? '' : ' open'}`}>▸</span>
              </button>
              {!isCollapsed && (
                <div className="lib-cat-grid">
                  {items.length === 0 ? (
                    <div
                      style={{
                        gridColumn: 'span 2',
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        textAlign: 'center',
                        padding: 8
                      }}
                    >
                      {t(lang, 'lib.emptyCustomICs')}
                    </div>
                  ) : (
                    items.map(item => {
                      const isFav = favSet.has(item.type);
                      const thumbUrl = item.type === 'CUSTOM_IC' ? null : actions.getLibThumb(item.type);
                      const itemDoc = item.type === 'CUSTOM_IC' ? null : getComponentDoc(item.type, lang);
                      return (
                        <div key={`${item.type}_${item.icDefId || ''}`} className="lib-item-card">
                          <button
                            type="button"
                            className="lib-item"
                            draggable
                            aria-label={item.name}
                            title={itemDoc ? `${item.name} — ${itemDoc.summary}` : item.name}
                            onDragStart={e => {
                              e.dataTransfer?.setData(
                                'text/plain',
                                item.icDefId ? `CUSTOM:${item.icDefId}` : item.type
                              );
                            }}
                            onClick={() => actions.addComponentFromLibrary(item.type, item.icDefId)}
                          >
                            {item.scalableBits && (
                              <span className="lib-item-width mono">
                                {state.defaultBitWidth || item.defaultBits || 8}b
                              </span>
                            )}
                            {thumbUrl ? (
                              <img className="lib-thumb" src={thumbUrl} alt="" draggable={false} />
                            ) : (
                              <span className="lib-item-badge mono">{item.badge}</span>
                            )}
                            <span className="lib-item-name">{item.name}</span>
                          </button>

                          {item.type === 'CUSTOM_IC' && item.icDefId ? (
                            <div className="lib-ic-actions">
                              <button
                                id={`btn-lib-edit-ic-${item.icDefId}`}
                                type="button"
                                className="lib-ic-btn"
                                aria-label={t(lang, 'lib.editIcAria', { name: item.name })}
                                title={t(lang, 'lib.editIcTitle')}
                                onClick={() => actions.enterCustomICEditor(item.icDefId!, true)}
                              >
                                ✎
                              </button>
                              <button
                                id={`btn-lib-del-ic-${item.icDefId}`}
                                type="button"
                                className="lib-ic-btn danger"
                                aria-label={t(lang, 'lib.deleteIcAria', { name: item.name })}
                                title={t(lang, 'lib.deleteIcTitle')}
                                onClick={() => actions.deleteCustomIC(item.icDefId!)}
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                className={`lib-fav-btn${isFav ? ' active' : ''}`}
                                aria-label={`${isFav ? '★' : '☆'} ${item.name}`}
                                title={item.name}
                                onClick={() => actions.toggleFavoriteType(item.type)}
                              >
                                {isFav ? '★' : '☆'}
                              </button>
                              <button
                                type="button"
                                className={`lib-info-btn${infoType === item.type ? ' active' : ''}`}
                                data-info-type={item.type}
                                aria-label={`${t(lang, 'lib.infoBtnAria')}: ${item.name}`}
                                title={itemDoc?.summary || item.name}
                                onClick={e => {
                                  e.stopPropagation();
                                  setInfoType(cur => (cur === item.type ? null : item.type));
                                }}
                              >
                                ?
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
