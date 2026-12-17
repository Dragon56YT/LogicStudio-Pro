import React from 'react';
import { StudioActions, StudioUIState } from '../studioTypes';

interface ContextMenuProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ state, actions }) => {
  const { contextMenu } = state;
  if (!contextMenu.open || contextMenu.items.length === 0) {
    return <div id="context-menu" className="context-menu hidden" />;
  }

  const estH = Math.min(280, contextMenu.items.length * 36 + 16);
  const maxW = typeof window !== 'undefined' ? window.innerWidth - 230 : contextMenu.x;
  const maxH = typeof window !== 'undefined' ? window.innerHeight - estH - 8 : contextMenu.y;
  const left = Math.max(6, Math.min(maxW, contextMenu.x));
  const top = Math.max(6, Math.min(Math.max(6, maxH), contextMenu.y));

  return (
    <div id="context-menu" className="context-menu" role="menu" style={{ left, top }}>
      {contextMenu.items.map((item, idx) => (
        <button
          key={`${item.label}-${idx}`}
          type="button"
          role="menuitem"
          className={`context-item${item.danger ? ' danger' : ''}`}
          onClick={() => {
            actions.hideContextMenu();
            item.action();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
};
