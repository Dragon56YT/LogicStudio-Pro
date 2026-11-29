import React, { useMemo, useRef } from 'react';
import { CATEGORIES, COMPONENT_CATALOG } from '../../engine/catalog';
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
        items = items.filter(
          it =>
            it.name.toLowerCase().includes(query) ||
            it.badge.toLowerCase().includes(query) ||
            it.type.toLowerCase().includes(query)
        );
      }

      if (items.length === 0 && (cat !== 'Mis Chips (IC)' || state.libFavsOnly || query)) continue;

      const isCollapsed = collapsedSet.has(cat) && !query && !state.libFavsOnly && state.libCatFilter === 'ALL';
      out.push({ cat, items, isCollapsed });
    }
    return out;
  }, [state.libCatFilter, state.customICs, state.libFavsOnly, favSet, query, collapsedSet]);

  return (
    <aside id="sidebar-left" className={`sidebar-left${state.libHidden ? ' collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-title-row">
          <span>Componentes</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              id="btn-lib-expand"
              type="button"
              className="sidebar-mini-btn"
              aria-label="Expandir categorías"
              title="Expandir todas las categorías"
              onClick={actions.expandAllCategories}
            >
              ▾
            </button>
            <button
              id="btn-lib-collapse"
              type="button"
              className="sidebar-mini-btn"
              aria-label="Colapsar categorías"
              title="Colapsar todas las categorías"
              onClick={actions.collapseAllCategories}
            >
              ▸
            </button>
            <button
              id="btn-lib-hide"
              type="button"
              className="sidebar-mini-btn"
              aria-label="Ocultar biblioteca"
              title="Ocultar biblioteca (tecla B)"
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
            placeholder="Buscar ALU 64b, CRC16, ADC..."
            aria-label="Buscar componentes"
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
              aria-label="Limpiar búsqueda"
              title="Limpiar búsqueda"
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
            aria-label="Filtrar categoría de componentes"
            title="Filtrar por categoría"
            onChange={e => actions.setLibCatFilter(e.target.value)}
          >
            <option value="ALL">Todas las categorías</option>
            {CATEGORIES.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            id="btn-lib-favs"
            type="button"
            className={`btn${state.libFavsOnly ? ' btn-active' : ''}`}
            title="Mostrar solo componentes favoritos"
            onClick={actions.toggleFavsOnly}
          >
            ★ Favs
          </button>
        </div>

        <div id="lib-bits-bar" className="lib-bits-bar" title="Ancho de bus predeterminado para componentes escalables">
          <span className="lib-bits-label">Bus:</span>
          {[4, 8, 16, 32, 64].map(bw => (
            <button
              key={bw}
              type="button"
              className={`lib-bit-chip mono${state.defaultBitWidth === bw ? ' active' : ''}`}
              data-bits={bw}
              aria-label={`Ancho predeterminado ${bw} bits`}
              onClick={() => actions.setDefaultBitWidth(bw)}
            >
              {bw}b
            </button>
          ))}
        </div>

        {state.recentTypes.length > 0 && (
          <div id="lib-recent-strip" className="lib-recent-strip">
            <span style={{ fontSize: '9.5px', color: 'var(--text-muted)', fontWeight: 700 }}>Recientes:</span>
            {state.recentTypes.map(t => {
              const m = COMPONENT_CATALOG.find(c => c.type === t);
              if (!m) return null;
              return (
                <button
                  key={t}
                  type="button"
                  className="lib-recent-chip mono"
                  title={`Añadir ${m.name}`}
                  onClick={() => actions.addComponentFromLibrary(t)}
                >
                  {m.badge || m.type}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div id="library-container" className="library-scroll">
        {categoriesToRender.length === 0 ? (
          <div className="lib-empty">
            {state.libFavsOnly
              ? 'No tienes favoritos aún. Pulsa ☆ en cualquier componente para fijarlo.'
              : 'Sin coincidencias en el catálogo.'}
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
                  {cat} ({items.length})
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
                      Aún no has empaquetado ningún chip IC.
                    </div>
                  ) : (
                    items.map(item => {
                      const isFav = favSet.has(item.type);
                      const thumbUrl = item.type === 'CUSTOM_IC' ? null : actions.getLibThumb(item.type);
                      return (
                        <div key={`${item.type}_${item.icDefId || ''}`} className="lib-item-card">
                          <button
                            type="button"
                            className="lib-item"
                            draggable
                            aria-label={`Añadir ${item.name}`}
                            title={`Arrastra al lienzo o haz clic para añadir ${item.name}`}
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
                          {item.type !== 'CUSTOM_IC' && (
                            <button
                              type="button"
                              className={`lib-fav-btn${isFav ? ' active' : ''}`}
                              aria-label={isFav ? `Quitar ${item.name} de favoritos` : `Marcar ${item.name} como favorito`}
                              title={isFav ? 'Quitar de favoritos' : 'Marcar como favorito'}
                              onClick={() => actions.toggleFavoriteType(item.type)}
                            >
                              {isFav ? '★' : '☆'}
                            </button>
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
