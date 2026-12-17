import React, { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface ProjectsModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'projects-modal';
  const lang = state.language;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  useEffect(() => {
    if (open) {
      setNewName('');
      setRenamingId(null);
      setRenameDraft('');
    }
  }, [open]);

  const handleSaveCurrent = () => {
    const trimmed = newName.trim() || state.activeProjectName || 'Proyecto 1';
    actions.createProjectFromCurrent(trimmed);
    setNewName('');
  };

  const handleCreateBlank = () => {
    const trimmed = newName.trim() || 'Nuevo Proyecto';
    actions.createBlankProject(trimmed);
    setNewName('');
  };

  const commitRename = (id: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      actions.renameProject(id, trimmed);
    }
    setRenamingId(null);
  };

  const formatDate = (ts: string | number) => {
    try {
      return new Date(ts).toLocaleString(lang === 'en' ? 'en-US' : 'es-ES', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  return (
    <ModalShell
      id="projects-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>📁 {t(lang, 'proj.modalTitle')}</span>}
      closeLabel={t(lang, 'proj.closeLabel')}
      maxWidth={680}
      initialFocusRef={inputRef}
      footer={
        <>
          {state.activeProjectId && (
            <button
              id="btn-proj-update-active"
              type="button"
              className="btn"
              onClick={() => actions.saveActiveProject()}
            >
              💾 {t(lang, 'proj.saveOverwriteBtn')}
            </button>
          )}
          <button type="button" className="btn btn-accent" onClick={actions.closeModal}>
            {t(lang, 'common.close')}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{t(lang, 'proj.subtitle')}</p>

      <div className="proj-active-banner">
        <div>
          <span className="proj-active-kicker">{t(lang, 'proj.activeLabel')}</span>
          <strong id="proj-active-name">{state.activeProjectName}</strong>
        </div>
        {state.hasUnsavedProjectChanges && (
          <span className="proj-unsaved-note">● {t(lang, 'proj.unsavedBadge')}</span>
        )}
      </div>

      <div className="proj-create-row">
        <input
          ref={inputRef}
          id="proj-new-name"
          type="text"
          maxLength={64}
          className="input-control"
          placeholder={t(lang, 'proj.newNamePlaceholder')}
          value={newName}
          onChange={e => setNewName(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSaveCurrent();
            }
          }}
        />
        <button
          id="btn-proj-save-current"
          type="button"
          className="btn btn-accent"
          onClick={handleSaveCurrent}
        >
          {t(lang, 'proj.saveCurrentBtn')}
        </button>
        <button
          id="btn-proj-new-blank"
          type="button"
          className="btn"
          onClick={handleCreateBlank}
        >
          {t(lang, 'proj.createNewBtn')}
        </button>
      </div>

      <div id="projects-list" className="proj-list">
        {state.projects.length === 0 ? (
          <div className="proj-empty">{t(lang, 'proj.empty')}</div>
        ) : (
          state.projects.map(proj => {
            const isActive = proj.id === state.activeProjectId;
            const isRenaming = renamingId === proj.id;
            return (
              <div key={proj.id} className={`proj-row${isActive ? ' active' : ''}`} data-project-id={proj.id}>
                <div className="proj-row-main">
                  {isRenaming ? (
                    <input
                      id={`proj-rename-input-${proj.id}`}
                      type="text"
                      maxLength={64}
                      className="input-control"
                      style={{ height: 26, fontSize: 12 }}
                      value={renameDraft}
                      autoFocus
                      onChange={e => setRenameDraft(e.target.value)}
                      onBlur={() => commitRename(proj.id)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitRename(proj.id);
                        } else if (e.key === 'Escape') {
                          e.stopPropagation();
                          setRenamingId(null);
                        }
                      }}
                    />
                  ) : (
                    <div className="proj-title-line">
                      <strong className="proj-title-text">{proj.name}</strong>
                      {isActive && <span className="proj-active-tag mono">· {t(lang, 'proj.activeTag')}</span>}
                    </div>
                  )}
                  <div className="proj-meta mono">
                    {t(lang, 'proj.metaComps', {
                      c: proj.componentCount,
                      w: proj.wireCount,
                      ics: proj.customIcCount
                    })}{' '}
                    · {formatDate(proj.updatedAt)}
                  </div>
                </div>

                <div className="proj-row-actions">
                  {!isActive && (
                    <button
                      type="button"
                      className="btn btn-accent"
                      style={{ height: 26, fontSize: 11 }}
                      onClick={() => actions.openProject(proj.id)}
                    >
                      {t(lang, 'proj.openBtn')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn"
                    style={{ height: 26, fontSize: 11 }}
                    onClick={() => {
                      setRenamingId(proj.id);
                      setRenameDraft(proj.name);
                    }}
                  >
                    {t(lang, 'proj.renameBtn')}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ height: 26, fontSize: 11 }}
                    onClick={() => actions.duplicateProject(proj.id)}
                  >
                    {t(lang, 'proj.dupBtn')}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ height: 26, fontSize: 11 }}
                    onClick={() => actions.exportProjectLsPro(proj.id)}
                  >
                    {t(lang, 'proj.exportBtn')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ height: 26, fontSize: 11 }}
                    aria-label={`${t(lang, 'proj.delBtn')} ${proj.name}`}
                    onClick={() => actions.deleteProject(proj.id)}
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </ModalShell>
  );
};
