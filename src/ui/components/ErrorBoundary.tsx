import React from 'react';
import { exportLsProData, parseCircuitImport } from '../../engine/types';
import { detectInitialLanguage, LANG_KEY, t } from '../i18n';
import { AUTOSAVE_KEY, LEGACY_AUTOSAVE_KEY, readStorageWithFallback } from '../studioHelpers';
import { ACTIVE_PROJECT_KEY } from '../projectManager';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || String(error || 'Unknown error')
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('LogicStudio Pro UI ErrorBoundary caught:', error, info.componentStack);
  }

  private getLang() {
    try {
      return detectInitialLanguage(localStorage.getItem(LANG_KEY));
    } catch {
      return 'es' as const;
    }
  }

  private handleRestore = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private handleDownloadBackup = () => {
    try {
      const raw = readStorageWithFallback(AUTOSAVE_KEY, LEGACY_AUTOSAVE_KEY);
      let payload = raw || '';
      if (raw) {
        try {
          const parsed = parseCircuitImport(raw);
          payload = exportLsProData({
            components: parsed.components,
            wires: parsed.wires,
            customICs: parsed.customICs,
            projectName: 'backup_recovery'
          });
        } catch {
          // Keep raw string if already text-recoverable
        }
      } else {
        payload = exportLsProData({ components: [], wires: [], customICs: [], projectName: 'empty_backup' });
      }
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'logicstudio_recovery_v1.lspro';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // ignore download error
    }
  };

  private handleCleanReset = () => {
    try {
      localStorage.removeItem(AUTOSAVE_KEY);
      localStorage.removeItem(LEGACY_AUTOSAVE_KEY);
      localStorage.removeItem(ACTIVE_PROJECT_KEY);
    } catch {
      // ignore storage error
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('autostart', '1');
      window.location.href = url.toString();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = this.getLang();
    return (
      <div id="error-boundary-screen" className="error-boundary-screen" role="alert">
        <div className="error-boundary-card">
          <div className="error-boundary-badge mono">LogicStudio Pro 1.0</div>
          <h1>{t(lang, 'err.title')}</h1>
          <p>{t(lang, 'err.desc')}</p>
          {this.state.errorMessage && (
            <pre className="error-boundary-detail mono">{this.state.errorMessage}</pre>
          )}
          <div className="error-boundary-actions">
            <button id="btn-err-restore" type="button" className="btn btn-accent" onClick={this.handleRestore}>
              {t(lang, 'err.restoreBtn')}
            </button>
            <button id="btn-err-backup" type="button" className="btn" onClick={this.handleDownloadBackup}>
              {t(lang, 'err.backupBtn')}
            </button>
            <button id="btn-err-reset" type="button" className="btn btn-danger" onClick={this.handleCleanReset}>
              {t(lang, 'err.resetBtn')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
