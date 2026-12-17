import React, { useEffect, useRef, useState } from 'react';
import {
  COMPONENT_CATALOG,
  getSplitterChunks,
  normalizeRayConfig,
  syncComponentPins
} from '../../engine/catalog';
import { getComponentDoc } from '../../engine/componentDocs';
import { DEFAULT_DOOM_MAP } from '../../engine/simulator';
import {
  LogicComponent,
  PinSignal,
  RaycastMode,
  RaycastPalette,
  formatSignalHex,
  maskBits,
  toUintN
} from '../../engine/types';
import { LED_PALETTE } from '../canvasRenderer';
import { t } from '../i18n';
import { GROUP_COLORS, WIRE_COLORS, formatWireBases } from '../studioHelpers';
import { StudioActions, StudioUIState } from '../studioTypes';

interface InspectorPanelProps {
  state: StudioUIState;
  actions: StudioActions;
}

const BIT_RESTRICTED_LIST = new Set([
  'CONST_N', 'DIP_SWITCH', 'HEX_KEY_N', 'NUM_STEPPER', 'SLIDER_ADC', 'HEX_DISPLAY_N', 'DEC_DISPLAY_N', 'VU_METER_N',
  'ALU_N', 'ADDER_N', 'SUB_N', 'MULT_N', 'DIV_N', 'SHIFTER_N', 'COMP_N', 'COMP_WIN_N', 'INC_DEC_N',
  'ABS_NEG_N', 'MIN_MAX_N', 'POPCOUNT_N', 'MAC_N', 'SAT_ADDER_N', 'SQRT_N', 'CROSSBAR_2X2',
  'REG_N', 'REG_FILE_N', 'FIFO_N', 'COUNTER_N', 'MOD_COUNTER_N', 'WATCHDOG_N', 'STOPWATCH_N',
  'SHIFT_REG_N', 'PISO_N', 'SIPO_N', 'TIMER_N', 'LFSR_N', 'STACK_LIFO', 'PARITY_N',
  'BIN2GRAY_N', 'GRAY2BIN_N', 'BIN2BCD_N', 'BCD2BIN_N', 'THERM_ENC_N',
  'SPLITTER', 'MERGER', 'BIT_EXTEND', 'BUS_SLICE', 'BUS_PACK4', 'BUS_UNPACK4'
]);

const SIGNED_CAPABLE_TYPES = new Set([
  'ALU_N', 'MULT_N', 'DIV_N', 'COMP_N', 'ABS_NEG_N', 'MIN_MAX_N', 'BIT_EXTEND',
  'MAC_N', 'DEC_DISPLAY_N', 'SAT_ADDER_N', 'COMP_WIN_N', 'CLAMP_N'
]);

const COLOR_CAPABLE_TYPES = new Set([
  'LED', 'SEG7_DISPLAY', 'SEG7_MULTI', 'HEX_DISPLAY', 'HEX_DISPLAY_N', 'DEC_DISPLAY_N',
  'SEG14_DISPLAY', 'OSCOPE_XY', 'LED_BAR_4', 'LED_BAR_8', 'LCD_TEXT', 'LED_MATRIX_4X4', 'LED_MATRIX_8X8', 'VU_METER_N'
]);

export const InspectorPanel: React.FC<InspectorPanelProps> = ({ state, actions }) => {
  const selectedWire = state.selectedWireId
    ? state.wires.find(w => w.id === state.selectedWireId) || null
    : null;
  const singleCompId = state.selectedIds.length === 1 && !selectedWire ? state.selectedIds[0] : null;
  const comp: LogicComponent | null = singleCompId
    ? state.components.find(c => c.id === singleCompId) || null
    : null;

  const isVisible = Boolean(selectedWire || state.selectedIds.length > 1 || comp);
  const rayRadarRef = useRef<HTMLCanvasElement | null>(null);

  // Local draft states so 150ms liveTick updates never disrupt active typing
  const [posXDraft, setPosXDraft] = useState('0');
  const [posYDraft, setPosYDraft] = useState('0');
  const [labelDraft, setLabelDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [modBaseDraft, setModBaseDraft] = useState('10');
  const [busValDraft, setBusValDraft] = useState('0x0');
  const [tunnelTagDraft, setTunnelTagDraft] = useState('SIG');
  const [splitDraft, setSplitDraft] = useState('4,4');
  const [sliceHiDraft, setSliceHiDraft] = useState('7');
  const [sliceLoDraft, setSliceLoDraft] = useState('0');
  const [groupNameDraft, setGroupNameDraft] = useState('Bloque');
  const [ram16Drafts, setRam16Drafts] = useState<string[]>(() => new Array(16).fill('0'));

  useEffect(() => {
    if (!comp) return;
    const b = Math.max(1, Math.min(64, comp.bits || 1));
    const isFocused = (id: string) => document.activeElement?.id === id;

    if (!isFocused('insp-pos-x')) setPosXDraft(String(Math.round(comp.x)));
    if (!isFocused('insp-pos-y')) setPosYDraft(String(Math.round(comp.y)));
    if (!isFocused('insp-label')) setLabelDraft(comp.label || '');
    if (!isFocused('insp-note')) setNoteDraft(comp.noteText || '');
    if (!isFocused('insp-modbase')) setModBaseDraft(String(comp.modBase ?? (comp.type === 'WATCHDOG_N' ? 16 : 10)));
    if (!isFocused('insp-tunnel-tag')) setTunnelTagDraft(comp.tunnelTag || 'SIG');
    if (!isFocused('insp-split')) setSplitDraft(getSplitterChunks(comp).join(','));
    if (!isFocused('insp-group-name')) setGroupNameDraft(comp.groupName || 'Bloque');

    const hi = Math.max(0, Math.min(b - 1, comp.sliceHi ?? Math.min(b - 1, 7)));
    const lo = Math.max(0, Math.min(hi, comp.sliceLo ?? 0));
    if (!isFocused('insp-slice-hi')) setSliceHiDraft(String(hi));
    if (!isFocused('insp-slice-lo')) setSliceLoDraft(String(lo));

    if (!isFocused('insp-bus-val')) {
      const curVal =
        comp.type === 'HEX_KEY_N'
          ? BigInt(comp.internalState.hexVal || 0)
          : comp.type === 'SLIDER_ADC'
          ? BigInt((comp.internalState.adcVal ?? comp.internalState.value ?? 0) as number | bigint)
          : BigInt(comp.internalState.value || 0);
      setBusValDraft('0x' + toUintN(curVal, b).toString(16).toUpperCase());
    }

    if (comp.type === 'RAM_16X4' || comp.type === 'ROM_16X4') {
      const mem = comp.internalState.mem || new Array(16).fill(0);
      setRam16Drafts(prev =>
        Array.from({ length: 16 }, (_, i) => {
          const activeDataAttr = (document.activeElement as HTMLElement | null)?.dataset?.maddr;
          if (activeDataAttr === String(i)) return prev[i] ?? '0';
          return (Number(mem[i] || 0) & 15).toString(16).toUpperCase();
        })
      );
    }
  }, [comp, state.liveTick]);

  // 2D Top-Down X-Ray Radar Visualizer for RAYCAST_CORE
  useEffect(() => {
    if (!comp || comp.type !== 'RAYCAST_CORE') return;
    const cv = rayRadarRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const W = cv.width;
    const H = cv.height;
    const cell = W / 16;
    const st = comp.internalState;
    const cfg = normalizeRayConfig(comp.rayConfig);
    const map = st.rcMap && st.rcMap.length >= 256 ? st.rcMap : DEFAULT_DOOM_MAP;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    // Wall tiles 16x16
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = Number(map[y * 16 + x] || 0);
        if (v > 0) {
          if (cfg.palette === 'blueprint') ctx.fillStyle = v === 3 ? '#38bdf8' : '#1d4ed8';
          else if (cfg.palette === 'mono') ctx.fillStyle = v === 3 ? '#f8fafc' : '#64748b';
          else if (cfg.palette === 'cyber') ctx.fillStyle = v === 3 ? '#10b981' : v === 2 ? '#a855f7' : '#0ea5e9';
          else ctx.fillStyle = v === 3 ? '#10b981' : v === 2 ? '#2563eb' : v === 4 ? '#f59e0b' : '#dc2626';
          ctx.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
        } else {
          ctx.fillStyle = 'rgba(148,163,184,0.06)';
          ctx.fillRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
        }
      }
    }

    const px = typeof st.rcX === 'number' ? st.rcX : 2.5;
    const py = typeof st.rcY === 'number' ? st.rcY : 2.5;
    const ang = typeof st.rcAng === 'number' ? st.rcAng : 0.45;
    const halfFov = ((cfg.fovDeg * Math.PI) / 180) / 2;

    // 17 DDA ray samples for live FOV cone
    ctx.strokeStyle = cfg.palette === 'blueprint' ? 'rgba(56,189,248,0.48)' : 'rgba(0,245,212,0.48)';
    ctx.lineWidth = 1;
    for (let r = 0; r < 17; r++) {
      const rayA = ang - halfFov + (r / 16) * halfFov * 2;
      const dx = Math.cos(rayA);
      const dy = Math.sin(rayA);
      let d = 0.1;
      while (d < 18) {
        const tx = Math.floor(px + dx * d);
        const ty = Math.floor(py + dy * d);
        if (tx < 0 || ty < 0 || tx >= 16 || ty >= 16 || (map[ty * 16 + tx] || 0) > 0) break;
        d += 0.15;
      }
      ctx.beginPath();
      ctx.moveTo(px * cell, py * cell);
      ctx.lineTo((px + dx * d) * cell, (py + dy * d) * cell);
      ctx.stroke();
    }

    // Center ray highlight
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px * cell, py * cell);
    ctx.lineTo((px + Math.cos(ang) * Math.min(16, st.rcHitDist || 4)) * cell, (py + Math.sin(ang) * Math.min(16, st.rcHitDist || 4)) * cell);
    ctx.stroke();

    // Entity marker if enabled
    if (cfg.showEntities && (st.rcEnemyHp ?? 3) > 0 && typeof st.rcEnemyX === 'number' && typeof st.rcEnemyY === 'number') {
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(st.rcEnemyX * cell, st.rcEnemyY * cell, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player heading arrow
    ctx.save();
    ctx.translate(px * cell, py * cell);
    ctx.rotate(ang);
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-3.5, -3);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-3.5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [comp, state.liveTick]);

  const lang = state.language;

  if (!isVisible) {
    return (
      <aside id="sidebar-right" className="sidebar-right hidden">
        <div className="inspector-header">
          <span id="inspector-title">{t(lang, 'insp.title')}</span>
          <button
            id="btn-close-inspector"
            type="button"
            className="btn btn-icon"
            aria-label={t(lang, 'insp.close')}
            style={{ width: 24, height: 24 }}
            onClick={actions.clearSelection}
          >
            ✕
          </button>
        </div>
        <div id="inspector-body" className="inspector-body" />
      </aside>
    );
  }

  let titleText = t(lang, 'insp.title');
  if (selectedWire) {
    const pw = selectedWire.width || 1;
    titleText = pw > 1 ? t(lang, 'insp.busTitle', { bits: pw }) : t(lang, 'insp.wireTitle');
  } else if (state.selectedIds.length > 1) {
    titleText = t(lang, 'insp.multiTitle', { n: state.selectedIds.length });
  } else if (comp) {
    if (comp.type === 'CUSTOM_IC') {
      const def = state.customICs.find(ic => ic.id === comp.icDefId);
      titleText = def ? `IC: ${def.name}` : comp.label || 'Custom IC';
    } else {
      const meta = COMPONENT_CATALOG.find(m => m.type === comp.type);
      titleText = meta ? meta.name : comp.type;
    }
  }

  const renderWireBody = () => {
    if (!selectedWire) return null;
    const pw = selectedWire.width || 1;
    const cFrom = state.components.find(c => c.id === selectedWire.fromCompId);
    const cTo = state.components.find(c => c.id === selectedWire.toCompId);
    const bases = formatWireBases(selectedWire.signal, pw);

    return (
      <>
        <div className="insp-id-card">
          <div className="insp-id-row">
            <span style={{ color: 'var(--text-muted)' }}>
              {lang === 'en' ? 'Source → Target' : 'Origen → Destino'}
            </span>
            <span className="mono" style={{ color: 'var(--accent)', fontWeight: 700 }}>
              {pw} bit(s)
            </span>
          </div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--text-primary)' }}>
            {cFrom?.label || cFrom?.type || '?'}.{selectedWire.fromPinId} → {cTo?.label || cTo?.type || '?'}.{selectedWire.toPinId}
          </div>
        </div>

        <div className="insp-id-card mono" style={{ fontSize: 11 }}>
          <div className="insp-id-row">
            <span>Hex:</span>
            <strong id="insp-wire-hex" style={{ color: 'var(--accent)' }}>{bases.hex}</strong>
          </div>
          <div className="insp-id-row">
            <span>Dec:</span>
            <strong id="insp-wire-dec">{bases.dec}</strong>
          </div>
          <div className="insp-id-row">
            <span>{lang === 'en' ? 'Signed:' : 'Signo:'}</span>
            <strong id="insp-wire-sdec">{bases.sdec}</strong>
          </div>
          <div className="insp-id-row">
            <span>Bin:</span>
            <strong id="insp-wire-bin">{bases.bin}</strong>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">
            {lang === 'en' ? 'Custom Color & Curve' : 'Color Personalizado y Curvatura'} ({Math.round(selectedWire.curveOffset || 0)} px)
          </label>
          <div className="color-swatches">
            <button
              type="button"
              className="btn"
              style={{ height: 24, padding: '0 8px', fontSize: '10.5px' }}
              onClick={() =>
                actions.mutateCircuit(() => {
                  selectedWire.customColor = undefined;
                }, { saveHistory: true, evaluate: false })
              }
            >
              Auto
            </button>
            {WIRE_COLORS.map(col => (
              <button
                key={col}
                type="button"
                className={`swatch-btn${selectedWire.customColor === col ? ' active' : ''}`}
                style={{ background: col }}
                title={`Color ${col}`}
                onClick={() =>
                  actions.mutateCircuit(() => {
                    selectedWire.customColor = col;
                  }, { saveHistory: true, evaluate: false })
                }
              />
            ))}
          </div>
          <button
            id="insp-wire-reset"
            type="button"
            className="btn"
            style={{ marginTop: 4 }}
            onClick={() => {
              actions.mutateCircuit(() => {
                selectedWire.curveOffset = 0;
                selectedWire.waypoints = undefined;
              }, { saveHistory: true, evaluate: false });
              actions.showToast(lang === 'en' ? 'Wire routing reset' : 'Trazado del cable reiniciado');
            }}
          >
            ↺ {lang === 'en' ? 'Reset Routing (Double-click)' : 'Resetear Trazado (Doble clic)'}
          </button>
        </div>

        <div className="tool-grid two">
          <button id="insp-wire-zoom" type="button" className="btn" onClick={actions.zoomSelection}>
            🔍 {lang === 'en' ? 'Focus' : 'Enfocar'}
          </button>
          <button
            id="insp-wire-tunnel"
            type="button"
            className="btn"
            onClick={() => actions.convertWireToTunnel(selectedWire.id)}
          >
            📡 {lang === 'en' ? 'To Tunnel' : 'A Túnel'}
          </button>
        </div>
        <button id="insp-del-wire" type="button" className="btn btn-danger" onClick={actions.deleteSelection}>
          {lang === 'en' ? 'Delete Wire (Del)' : 'Eliminar Conductor (Supr)'}
        </button>
      </>
    );
  };

  const renderMultiBody = () => {
    const selectedSet = new Set(state.selectedIds);
    const scalableComps = state.components.filter(
      c => selectedSet.has(c.id) && COMPONENT_CATALOG.find(m => m.type === c.type)?.scalableBits
    );

    const applyBatchBits = (targetBits: number) => {
      actions.mutateCircuit(() => {
        for (const c of scalableComps) {
          let nextB = targetBits;
          if (c.type === 'LED_BAR_8') nextB = Math.max(4, Math.min(32, targetBits));
          else if (c.type === 'THERM_ENC_N') nextB = Math.max(4, Math.min(32, targetBits));
          else if (c.type === 'BIN2BCD_N' || c.type === 'BCD2BIN_N') nextB = Math.min(16, Math.max(4, targetBits));
          else if (BIT_RESTRICTED_LIST.has(c.type)) nextB = Math.max(4, Math.min(64, targetBits));
          c.bits = nextB;
          syncComponentPins(c, state.customICs);
        }
      }, { saveHistory: true, evaluate: true });
      actions.showToast(
        lang === 'en'
          ? `Bus width set to ${targetBits}b on ${scalableComps.length} component(s)`
          : `Ancho cambiado a ${targetBits}b en ${scalableComps.length} componente(s)`
      );
    };

    return (
      <>
        {scalableComps.length > 0 && (
          <div className="field-group">
            <label className="field-label">
              {t(lang, 'insp.batchBitsLabel')} ({scalableComps.length})
            </label>
            <div className="insp-bit-chips">
              {[4, 8, 16, 32, 64].map(w => (
                <button
                  key={w}
                  type="button"
                  className="insp-bit-chip mono"
                  onClick={() => applyBatchBits(w)}
                >
                  {w}b
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="field-group">
          <label className="field-label">{lang === 'en' ? 'Align selection' : 'Alinear selección'}</label>
          <div className="tool-grid">
            <button type="button" className="btn" title="Alinear a la izquierda" onClick={() => actions.alignSelection('left')}>⇤</button>
            <button type="button" className="btn" title="Centrar horizontalmente" onClick={() => actions.alignSelection('hcenter')}>↔</button>
            <button type="button" className="btn" title="Alinear a la derecha" onClick={() => actions.alignSelection('right')}>⇥</button>
            <button type="button" className="btn" title="Alinear arriba" onClick={() => actions.alignSelection('top')}>⤒</button>
            <button type="button" className="btn" title="Centrar verticalmente" onClick={() => actions.alignSelection('vcenter')}>↕</button>
            <button type="button" className="btn" title="Alinear abajo" onClick={() => actions.alignSelection('bottom')}>⤓</button>
            <button type="button" className="btn" title="Distribuir horizontalmente (3+)" onClick={() => actions.alignSelection('dist-h')}>⇹ Dist. H</button>
            <button type="button" className="btn" title="Distribuir verticalmente (3+)" onClick={() => actions.alignSelection('dist-v')}>⇳ Dist. V</button>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">{lang === 'en' ? 'Orientation' : 'Orientación'}</label>
          <div className="tool-grid two">
            <button id="insp-rot-multi" type="button" className="btn" onClick={() => actions.rotateSelection(1)}>⟳ {lang === 'en' ? 'Rotate (R)' : 'Rotar (R)'}</button>
            <button id="insp-flip-multi" type="button" className="btn" onClick={actions.flipSelection}>⇋ {lang === 'en' ? 'Flip (H)' : 'Voltear (H)'}</button>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">{lang === 'en' ? 'Grouping & Layout' : 'Agrupar y Organización'}</label>
          <div className="tool-grid two">
            <button id="insp-group-multi" type="button" className="btn btn-accent" onClick={() => actions.groupSelection()}>⊞ {lang === 'en' ? 'Group (Ctrl+G)' : 'Agrupar (Ctrl+G)'}</button>
            <button id="insp-ungroup-multi" type="button" className="btn" onClick={actions.ungroupSelection}>⊟ {lang === 'en' ? 'Ungroup' : 'Desagrupar'}</button>
            <button id="insp-zoom-multi" type="button" className="btn" onClick={actions.zoomSelection}>🔍 Zoom (Shift+F)</button>
            <button id="insp-tunnels-multi" type="button" className="btn" onClick={() => actions.convertLongWiresToTunnels(0, true)}>📡 {lang === 'en' ? 'Wires→Tunnel' : 'Cables→Túnel'}</button>
          </div>
        </div>

        <button id="insp-dup-multi" type="button" className="btn" onClick={actions.duplicateSelection}>
          {lang === 'en' ? 'Duplicate Selection (Ctrl+D)' : 'Duplicar Selección (Ctrl+D)'}
        </button>
        <button id="insp-del-multi" type="button" className="btn btn-danger" onClick={actions.deleteSelection}>
          {lang === 'en' ? 'Delete Selection (Del)' : 'Eliminar Selección (Supr)'}
        </button>
      </>
    );
  };

  const renderSingleBody = () => {
    if (!comp) return null;
    const meta = COMPONENT_CATALOG.find(m => m.type === comp.type);
    const doc = getComponentDoc(comp.type, lang);
    const b = Math.max(1, Math.min(64, comp.bits || 1));

    const bitOpts =
      comp.type === 'LED_BAR_8' || comp.type === 'THERM_ENC_N'
        ? [4, 8, 16, 32]
        : comp.type === 'BIN2BCD_N' || comp.type === 'BCD2BIN_N'
        ? [4, 8, 16]
        : comp.type === 'RAM_N' || comp.type === 'ROM_N' || comp.type === 'DUAL_RAM_N' || comp.type === 'PISO_N' || comp.type === 'SIPO_N'
        ? [4, 8, 16, 32, 64]
        : BIT_RESTRICTED_LIST.has(comp.type)
        ? [2, 4, 8, 16, 32, 64]
        : [1, 2, 4, 8, 16, 32, 64];

    const applyPos = () => {
      const nx = parseFloat(posXDraft);
      const ny = parseFloat(posYDraft);
      actions.mutateCircuit(() => {
        if (!Number.isNaN(nx)) comp.x = state.settings.snap ? Math.round(nx / 10) * 10 : Math.round(nx);
        if (!Number.isNaN(ny)) comp.y = state.settings.snap ? Math.round(ny / 10) * 10 : Math.round(ny);
      }, { saveHistory: true, evaluate: false });
      setPosXDraft(String(Math.round(comp.x)));
      setPosYDraft(String(Math.round(comp.y)));
    };

    const applyBitWidth = (newBits: number) => {
      actions.mutateCircuit(() => {
        comp.bits = newBits;
        syncComponentPins(comp, state.customICs);
      }, { saveHistory: true, evaluate: true, updatePinsForCompId: comp.id });
    };

    const maxU = maskBits(b);
    const curAdcU = toUintN((comp.internalState.adcVal ?? comp.internalState.value ?? 0) as PinSignal, b);
    const adcPct = maxU > 0n ? Math.round(Number((curAdcU * 1000n) / maxU) / 10) : 0;
    const adcRangeVal = maxU > 0n ? Number((curAdcU * 1000n) / maxU) : 0;

    const encPos = Number(comp.internalState.encPos || 0) & 255;
    const busCurVal =
      comp.type === 'HEX_KEY_N'
        ? BigInt(comp.internalState.hexVal || 0)
        : comp.type === 'SLIDER_ADC'
        ? BigInt((comp.internalState.adcVal ?? comp.internalState.value ?? 0) as number | bigint)
        : BigInt(comp.internalState.value || 0);

    const wiredPins = new Set<string>();
    for (const w of state.wires) {
      if (w.fromCompId === comp.id) wiredPins.add(w.fromPinId);
      if (w.toCompId === comp.id) wiredPins.add(w.toPinId);
    }

    const ab = Math.max(4, Math.min(16, comp.addrBits || 8));
    const addrOptions = Array.from(new Set([4, 5, 6, 8, 10, 12, 14, 16, ab])).sort((a, c) => a - c);

    const rayCfg = comp.type === 'RAYCAST_CORE' ? normalizeRayConfig(comp.rayConfig) : null;
    const raySt = comp.internalState;

    return (
      <>
        <div className="insp-id-card">
          <div className="insp-id-row">
            <span className="mono" style={{ color: 'var(--text-muted)' }}>
              {comp.type} · #{comp.id.slice(-5)}
            </span>
            <button
              id="insp-copy-id"
              type="button"
              className="btn"
              style={{ height: 20, fontSize: 10, padding: '0 6px' }}
              onClick={() => actions.copyText(comp.id, `ID "${comp.id}" ${lang === 'en' ? 'copied' : 'copiado'}`)}
            >
              {lang === 'en' ? 'Copy ID' : 'Copiar ID'}
            </button>
          </div>
          <div className="insp-xy-grid">
            <label>
              X{' '}
              <input
                id="insp-pos-x"
                type="number"
                step="10"
                className="input-control mono"
                value={posXDraft}
                onChange={e => setPosXDraft(e.target.value)}
                onBlur={applyPos}
                onKeyDown={e => {
                  if (e.key === 'Enter') applyPos();
                }}
              />
            </label>
            <label>
              Y{' '}
              <input
                id="insp-pos-y"
                type="number"
                step="10"
                className="input-control mono"
                value={posYDraft}
                onChange={e => setPosYDraft(e.target.value)}
                onBlur={applyPos}
                onKeyDown={e => {
                  if (e.key === 'Enter') applyPos();
                }}
              />
            </label>
          </div>
        </div>

        <details id="insp-doc-card" className="insp-details insp-doc-card" open>
          <summary>{t(lang, 'insp.docTitle')}</summary>
          <div className="insp-doc-body">
            <p className="insp-doc-summary">{doc.summary}</p>
            <p className="insp-doc-howto">
              <strong>{t(lang, 'insp.docHowTo')}:</strong> {doc.howToUse}
            </p>
            {doc.companions.length > 0 && (
              <div className="insp-doc-companions">
                <span className="insp-doc-comp-label">{t(lang, 'insp.companionsLabel')}:</span>
                <div className="insp-companion-list">
                  {doc.companions.map(cType => {
                    const cMeta = COMPONENT_CATALOG.find(m => m.type === cType);
                    const cName = cMeta ? cMeta.name : cType;
                    return (
                      <div key={cType} className="insp-companion-pill">
                        {comp.type !== 'CUSTOM_IC' && comp.type !== 'LABEL' && (
                          <button
                            type="button"
                            className="insp-comp-swap"
                            title={`${t(lang, 'insp.swapTo')}: ${cName}`}
                            onClick={() => actions.swapComponentType(comp.id, cType)}
                          >
                            ⇄ {cMeta?.badge || cType}
                          </button>
                        )}
                        <button
                          type="button"
                          className="insp-comp-add"
                          title={`${t(lang, 'insp.addCompanion')}: ${cName}`}
                          onClick={() => actions.addComponentFromLibrary(cType)}
                        >
                          +
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </details>

        {comp.type === 'LABEL' ? (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-note">{lang === 'en' ? 'Note Text' : 'Texto de la Nota'}</label>
            <input
              id="insp-note"
              type="text"
              className="input-control"
              value={noteDraft}
              onChange={e => {
                const v = e.target.value;
                setNoteDraft(v);
                actions.mutateCircuit(() => {
                  comp.noteText = v;
                }, { saveHistory: false, evaluate: false });
              }}
              onBlur={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
            />
          </div>
        ) : (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-label">{lang === 'en' ? 'Component Label' : 'Etiqueta del Componente'}</label>
            <input
              id="insp-label"
              type="text"
              className="input-control"
              placeholder="Ej: A, CLK, SALIDA"
              value={labelDraft}
              onChange={e => {
                const v = e.target.value;
                setLabelDraft(v);
                actions.mutateCircuit(() => {
                  comp.label = v;
                }, { saveHistory: false, evaluate: false });
              }}
              onBlur={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
            />
          </div>
        )}

        {comp.type === 'CUSTOM_IC' && (() => {
          const icDef = state.customICs.find(ic => ic.id === comp.icDefId);
          const inCount = icDef ? icDef.inputs.length : comp.pins.filter(p => p.dir === 'in').length;
          const outCount = icDef ? icDef.outputs.length : comp.pins.filter(p => p.dir === 'out').length;
          return (
            <div className="insp-id-card">
              <div className="insp-id-row">
                <strong style={{ color: 'var(--accent)' }}>{icDef?.name || comp.label || 'Custom IC'}</strong>
                <span className="mono" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'insp.icPinsCount', { ins: inCount, outs: outCount })}
                </span>
              </div>
              <button
                id="insp-edit-ic"
                type="button"
                className="btn btn-accent"
                onClick={() => actions.enterCustomICEditor(comp.id, false)}
              >
                {t(lang, 'insp.editIcBtn')}
              </button>
            </div>
          );
        })()}

        {comp.type === 'RAYCAST_CORE' && rayCfg && (
          <div id="insp-ray-studio" className="insp-id-card insp-ray-card">
            <div className="insp-id-row">
              <strong style={{ color: 'var(--accent)', fontSize: 11.5 }}>{t(lang, 'ray.title')}</strong>
              <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {rayCfg.mode.toUpperCase()}
              </span>
            </div>

            <div className="insp-ray-radar-wrap">
              <canvas
                ref={rayRadarRef}
                id="insp-ray-radar"
                width={144}
                height={144}
                className="insp-ray-radar"
              />
              <div className="insp-ray-telemetry mono">
                <div>POS: ({(raySt.rcX ?? 2.5).toFixed(1)}, {(raySt.rcY ?? 2.5).toFixed(1)})</div>
                <div>ANG: {Math.round((((raySt.rcAng ?? 0) * 180) / Math.PI + 360) % 360)}°</div>
                <div>DIST: {(raySt.rcHitDist ?? 4).toFixed(2)}u</div>
                <div>{rayCfg.mode === 'fps' ? `KILLS: ${raySt.rcKills ?? 0}` : `COL: ${raySt.rcColIdx ?? 0}`}</div>
                <button
                  id="insp-ray-reset-pos"
                  type="button"
                  className="btn"
                  style={{ height: 22, fontSize: 10, marginTop: 4 }}
                  onClick={() => {
                    actions.mutateCircuit(() => {
                      comp.internalState.rcX = 2.5;
                      comp.internalState.rcY = 2.5;
                      comp.internalState.rcAng = 0.45;
                      comp.internalState.rcEnemyHp = 3;
                      comp.internalState.rcEnemyX = 8.5;
                      comp.internalState.rcEnemyY = 7.5;
                      comp.internalState.rcColIdx = 0;
                    }, { saveHistory: false, evaluate: true });
                  }}
                >
                  ↺ {t(lang, 'ray.resetPos')}
                </button>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="insp-ray-mode">{t(lang, 'ray.mode')}</label>
              <select
                id="insp-ray-mode"
                className="select-control"
                value={rayCfg.mode}
                onChange={e => {
                  const mode = e.target.value as RaycastMode;
                  actions.mutateCircuit(() => {
                    comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, mode });
                  }, { saveHistory: true, evaluate: true });
                }}
              >
                <option value="fps">{t(lang, 'ray.modeFps')}</option>
                <option value="explorer">{t(lang, 'ray.modeExplorer')}</option>
                <option value="architectural">{t(lang, 'ray.modeArch')}</option>
                <option value="radar_depth">{t(lang, 'ray.modeDepth')}</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="insp-ray-palette">{t(lang, 'ray.palette')}</label>
              <select
                id="insp-ray-palette"
                className="select-control"
                value={rayCfg.palette}
                onChange={e => {
                  const palette = e.target.value as RaycastPalette;
                  actions.mutateCircuit(() => {
                    comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, palette });
                  }, { saveHistory: true, evaluate: true });
                }}
              >
                <option value="doom">DOOM Retro</option>
                <option value="cyber">Cyber Neon</option>
                <option value="blueprint">Blueprint CAD</option>
                <option value="mono">Lidar Mono</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="insp-ray-fov">
                FOV ({rayCfg.fovDeg}°)
              </label>
              <input
                id="insp-ray-fov"
                type="range"
                min={45}
                max={110}
                step={5}
                value={rayCfg.fovDeg}
                style={{ accentColor: 'var(--accent)' }}
                onChange={e => {
                  const fovDeg = Number(e.target.value);
                  actions.mutateCircuit(() => {
                    comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, fovDeg });
                  }, { saveHistory: false, evaluate: true });
                }}
                onPointerUp={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="insp-ray-speed">
                {t(lang, 'ray.moveSpeed')} ({rayCfg.moveSpeed.toFixed(2)})
              </label>
              <input
                id="insp-ray-speed"
                type="range"
                min={0.05}
                max={0.35}
                step={0.02}
                value={rayCfg.moveSpeed}
                style={{ accentColor: 'var(--accent)' }}
                onChange={e => {
                  const moveSpeed = Number(e.target.value);
                  actions.mutateCircuit(() => {
                    comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, moveSpeed });
                  }, { saveHistory: false, evaluate: false });
                }}
                onPointerUp={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="insp-ray-turn">
                {t(lang, 'ray.turnSpeed')} ({rayCfg.turnSpeed.toFixed(2)})
              </label>
              <input
                id="insp-ray-turn"
                type="range"
                min={0.03}
                max={0.2}
                step={0.01}
                value={rayCfg.turnSpeed}
                style={{ accentColor: 'var(--accent)' }}
                onChange={e => {
                  const turnSpeed = Number(e.target.value);
                  actions.mutateCircuit(() => {
                    comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, turnSpeed });
                  }, { saveHistory: false, evaluate: false });
                }}
                onPointerUp={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
              />
            </div>

            <div className="insp-ray-toggles">
              <label>
                <input
                  id="insp-ray-hud"
                  type="checkbox"
                  checked={rayCfg.showHud}
                  style={{ accentColor: 'var(--accent)' }}
                  onChange={e => {
                    const showHud = e.target.checked;
                    actions.mutateCircuit(() => {
                      comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, showHud });
                    }, { saveHistory: true, evaluate: true });
                  }}
                />
                <span>{t(lang, 'ray.showHud')}</span>
              </label>
              <label>
                <input
                  id="insp-ray-entities"
                  type="checkbox"
                  checked={rayCfg.showEntities}
                  style={{ accentColor: 'var(--accent)' }}
                  onChange={e => {
                    const showEntities = e.target.checked;
                    actions.mutateCircuit(() => {
                      comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, showEntities });
                    }, { saveHistory: true, evaluate: true });
                  }}
                />
                <span>{t(lang, 'ray.showEntities')}</span>
              </label>
              <label>
                <input
                  id="insp-ray-tex"
                  type="checkbox"
                  checked={rayCfg.texturedWalls}
                  style={{ accentColor: 'var(--accent)' }}
                  onChange={e => {
                    const texturedWalls = e.target.checked;
                    actions.mutateCircuit(() => {
                      comp.rayConfig = normalizeRayConfig({ ...comp.rayConfig, texturedWalls });
                    }, { saveHistory: true, evaluate: true });
                  }}
                />
                <span>{t(lang, 'ray.texturedWalls')}</span>
              </label>
            </div>
          </div>
        )}

        {(comp.type === 'BITS_TO_BUS' || comp.type === 'BUS_TO_BITS') && (() => {
          const nPins = Math.max(2, Math.min(64, comp.bits || 8));
          const setNPins = (nextN: number) => {
            const clamped = Math.max(2, Math.min(64, Math.round(nextN || 8)));
            actions.mutateCircuit(() => {
              comp.bits = clamped;
              syncComponentPins(comp, state.customICs);
            }, { saveHistory: true, evaluate: true, updatePinsForCompId: comp.id });
          };
          return (
            <div id="insp-bus-packer-card" className="insp-id-card">
              <div className="insp-id-row">
                <strong style={{ color: 'var(--accent)', fontSize: 11.5 }}>
                  {comp.type === 'BITS_TO_BUS' ? t(lang, 'insp.pinsCountLabel') : t(lang, 'insp.busToPinsLabel')}
                </strong>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--accent)' }}>
                  {nPins}p ↔ {nPins}b
                </span>
              </div>

              <div className="insp-npin-stepper">
                <button
                  id="insp-npins-dec"
                  type="button"
                  className="btn btn-icon"
                  aria-label="−"
                  disabled={nPins <= 2}
                  onClick={() => setNPins(nPins - 1)}
                >
                  −
                </button>
                <input
                  id="insp-npins-input"
                  type="number"
                  min={2}
                  max={64}
                  className="input-control mono"
                  style={{ textAlign: 'center', fontWeight: 800 }}
                  value={nPins}
                  onChange={e => setNPins(parseInt(e.target.value, 10) || nPins)}
                />
                <button
                  id="insp-npins-inc"
                  type="button"
                  className="btn btn-icon"
                  aria-label="+"
                  disabled={nPins >= 64}
                  onClick={() => setNPins(nPins + 1)}
                >
                  +
                </button>
              </div>

              <input
                id="insp-npins-range"
                type="range"
                min={2}
                max={64}
                step={1}
                value={nPins}
                style={{ accentColor: 'var(--accent)' }}
                onChange={e => setNPins(Number(e.target.value))}
              />

              <div className="insp-bit-chips">
                {[2, 3, 4, 5, 6, 8, 12, 16, 24, 32, 64].map(w => (
                  <button
                    key={w}
                    type="button"
                    className={`insp-bit-chip mono${nPins === w ? ' active' : ''}`}
                    onClick={() => setNPins(w)}
                  >
                    {w}
                  </button>
                ))}
              </div>

              <div className="tool-grid two">
                <button
                  id="insp-order-lsb"
                  type="button"
                  className={`btn${!comp.msbFirst ? ' btn-active' : ''}`}
                  onClick={() =>
                    actions.mutateCircuit(() => {
                      comp.msbFirst = false;
                      syncComponentPins(comp, state.customICs);
                    }, { saveHistory: true, evaluate: true, updatePinsForCompId: comp.id })
                  }
                >
                  {t(lang, 'insp.bitOrderLsb')}
                </button>
                <button
                  id="insp-order-msb"
                  type="button"
                  className={`btn${comp.msbFirst ? ' btn-active' : ''}`}
                  onClick={() =>
                    actions.mutateCircuit(() => {
                      comp.msbFirst = true;
                      syncComponentPins(comp, state.customICs);
                    }, { saveHistory: true, evaluate: true, updatePinsForCompId: comp.id })
                  }
                >
                  {t(lang, 'insp.bitOrderMsb')}
                </button>
              </div>

              {comp.type === 'BITS_TO_BUS' && (
                <button
                  id="insp-wire-switches"
                  type="button"
                  className="btn btn-accent"
                  onClick={() => actions.wireSwitchesToBusPacker(comp.id)}
                >
                  {t(lang, 'insp.wireSwitchesBtn')} ({nPins})
                </button>
              )}
            </div>
          );
        })()}

        {comp.type === 'DIP_MATRIX_4X4' && (
          <div id="insp-keypad-card" className="insp-id-card">
            <div className="insp-id-row">
              <strong style={{ color: 'var(--accent)', fontSize: 11.5 }}>
                {lang === 'en' ? '4×4 Keypad Tap Pad' : 'Teclado 4×4 Táctil'}
              </strong>
              <span className="mono" style={{ fontSize: 11 }}>
                KEY=0x{(Number(comp.internalState.keypadVal || 0) & 15).toString(16).toUpperCase()}
              </span>
            </div>
            <div className="insp-keypad-grid">
              {Array.from({ length: 16 }, (_, k) => (
                <button
                  key={k}
                  type="button"
                  className={`btn mono insp-key-btn${
                    Number(comp.internalState.keypadVal || 0) === k && comp.internalState.keypadDown ? ' btn-accent' : ''
                  }`}
                  onPointerDown={() =>
                    actions.mutateCircuit(() => {
                      comp.internalState.keypadVal = k;
                      comp.internalState.keypadDown = 1;
                    }, { saveHistory: false, evaluate: true })
                  }
                  onPointerUp={() =>
                    actions.mutateCircuit(() => {
                      comp.internalState.keypadDown = 0;
                    }, { saveHistory: false, evaluate: true })
                  }
                  onPointerLeave={() => {
                    if (comp.internalState.keypadDown) {
                      actions.mutateCircuit(() => {
                        comp.internalState.keypadDown = 0;
                      }, { saveHistory: false, evaluate: true });
                    }
                  }}
                >
                  {k.toString(16).toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}

        {meta?.scalableBits && comp.type !== 'BITS_TO_BUS' && comp.type !== 'BUS_TO_BITS' && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-bits">{lang === 'en' ? 'Bit Width (Bus 1–64b)' : 'Ancho de Bits (Bus 1–64b)'}</label>
            <div className="insp-bit-chips">
              {bitOpts.map(w => (
                <button
                  key={w}
                  type="button"
                  className={`insp-bit-chip mono${b === w ? ' active' : ''}`}
                  onClick={() => applyBitWidth(w)}
                >
                  {w}b
                </button>
              ))}
            </div>
            <select
              id="insp-bits"
              className="select-control mono"
              value={b}
              onChange={e => applyBitWidth(Number(e.target.value))}
            >
              {bitOpts.map(w => (
                <option key={w} value={w}>
                  {w} bit{w > 1 ? 's' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {(comp.type === 'MOD_COUNTER_N' || comp.type === 'WATCHDOG_N' || comp.type === 'PULSE_BURST' || comp.type === 'ONE_SHOT_MONO') && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-modbase">
              {comp.type === 'WATCHDOG_N'
                ? 'Límite Watchdog (si pin LIM=0)'
                : comp.type === 'PULSE_BURST'
                ? lang === 'en'
                  ? 'Burst Pulse Count (1–32)'
                  : 'Pulsos de Ráfaga (1–32)'
                : comp.type === 'ONE_SHOT_MONO'
                ? lang === 'en'
                  ? 'Monostable Duration (ticks)'
                  : 'Duración Monoestable (ciclos)'
                : 'Módulo Base (si pin M=0)'}
            </label>
            <input
              id="insp-modbase"
              type="number"
              min={comp.type === 'PULSE_BURST' || comp.type === 'ONE_SHOT_MONO' ? 1 : 2}
              max={comp.type === 'PULSE_BURST' ? 32 : 65535}
              className="input-control mono"
              value={modBaseDraft}
              onChange={e => setModBaseDraft(e.target.value)}
              onBlur={() => {
                const minV = comp.type === 'PULSE_BURST' || comp.type === 'ONE_SHOT_MONO' ? 1 : 2;
                const maxV = comp.type === 'PULSE_BURST' ? 32 : 65535;
                const m = Math.max(minV, Math.min(maxV, parseInt(modBaseDraft, 10) || (comp.type === 'PULSE_BURST' ? 4 : 10)));
                setModBaseDraft(String(m));
                actions.mutateCircuit(() => {
                  comp.modBase = m;
                }, { saveHistory: true, evaluate: true });
              }}
            />
          </div>
        )}

        {comp.type === 'SLIDER_ADC' && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-slider-pct">
              Deslizador ADC ({adcPct}% — {formatSignalHex(curAdcU, b)})
            </label>
            <input
              id="insp-slider-pct"
              type="range"
              min={0}
              max={1000}
              value={adcRangeVal}
              style={{ accentColor: 'var(--accent)' }}
              onChange={e => {
                const frac = Math.max(0, Math.min(1, Number(e.target.value) / 1000));
                const scaled =
                  maxU <= 1000000n
                    ? BigInt(Math.round(frac * Number(maxU)))
                    : (BigInt(Math.round(frac * 10000)) * maxU) / 10000n;
                actions.mutateCircuit(() => {
                  comp.internalState.adcVal = scaled <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(scaled) : scaled;
                  comp.internalState.value = scaled;
                }, { saveHistory: false, evaluate: true });
              }}
              onPointerUp={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
            />
          </div>
        )}

        {comp.type === 'ROTARY_ENC' && (
          <div className="field-group">
            <label className="field-label">
              Posición Encoder ({encPos} / 0x{encPos.toString(16).toUpperCase().padStart(2, '0')})
            </label>
            <div className="tool-grid two">
              <button
                id="insp-rot-dec"
                type="button"
                className="btn"
                onClick={() =>
                  actions.mutateCircuit(() => {
                    comp.internalState.encPos = (Number(comp.internalState.encPos || 0) - 1) & 255;
                  }, { saveHistory: true, evaluate: true })
                }
              >
                − Paso CCW
              </button>
              <button
                id="insp-rot-inc"
                type="button"
                className="btn"
                onClick={() =>
                  actions.mutateCircuit(() => {
                    comp.internalState.encPos = (Number(comp.internalState.encPos || 0) + 1) & 255;
                  }, { saveHistory: true, evaluate: true })
                }
              >
                + Paso CW
              </button>
            </div>
          </div>
        )}

        {comp.type === 'BUS_SLICE' && (
          <div className="field-group">
            <label className="field-label">Rango de Bits [HI : LO] (0..{b - 1})</label>
            <div className="insp-slice-row">
              <label>
                <span>Bit Alto (HI)</span>
                <input
                  id="insp-slice-hi"
                  type="number"
                  min={0}
                  max={b - 1}
                  value={sliceHiDraft}
                  className="input-control mono"
                  onChange={e => setSliceHiDraft(e.target.value)}
                  onBlur={() => {
                    let lo = Math.max(0, Math.min(b - 1, parseInt(sliceLoDraft, 10) || 0));
                    let hi = Math.max(0, Math.min(b - 1, parseInt(sliceHiDraft, 10) || 0));
                    if (lo > hi) [lo, hi] = [hi, lo];
                    setSliceLoDraft(String(lo));
                    setSliceHiDraft(String(hi));
                    actions.mutateCircuit(() => {
                      comp.sliceLo = lo;
                      comp.sliceHi = hi;
                      syncComponentPins(comp, state.customICs);
                    }, { saveHistory: true, evaluate: true });
                  }}
                />
              </label>
              <label>
                <span>Bit Bajo (LO)</span>
                <input
                  id="insp-slice-lo"
                  type="number"
                  min={0}
                  max={b - 1}
                  value={sliceLoDraft}
                  className="input-control mono"
                  onChange={e => setSliceLoDraft(e.target.value)}
                  onBlur={() => {
                    let lo = Math.max(0, Math.min(b - 1, parseInt(sliceLoDraft, 10) || 0));
                    let hi = Math.max(0, Math.min(b - 1, parseInt(sliceHiDraft, 10) || 0));
                    if (lo > hi) [lo, hi] = [hi, lo];
                    setSliceLoDraft(String(lo));
                    setSliceHiDraft(String(hi));
                    actions.mutateCircuit(() => {
                      comp.sliceLo = lo;
                      comp.sliceHi = hi;
                      syncComponentPins(comp, state.customICs);
                    }, { saveHistory: true, evaluate: true });
                  }}
                />
              </label>
            </div>
          </div>
        )}

        {['CONST_N', 'DIP_SWITCH', 'HEX_KEY_N', 'NUM_STEPPER', 'SLIDER_ADC'].includes(comp.type) && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-bus-val">{lang === 'en' ? 'Value' : 'Valor'} ({b}b Hex / Dec)</label>
            <input
              id="insp-bus-val"
              type="text"
              className="input-control mono"
              value={busValDraft}
              onChange={e => setBusValDraft(e.target.value)}
              onBlur={() => {
                const raw = busValDraft.trim();
                let parsed = 0n;
                try {
                  parsed = raw ? toUintN(BigInt(raw), b) : 0n;
                } catch {
                  parsed = 0n;
                }
                actions.mutateCircuit(() => {
                  if (comp.type === 'HEX_KEY_N') comp.internalState.hexVal = parsed;
                  else if (comp.type === 'SLIDER_ADC') {
                    comp.internalState.adcVal = parsed <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(parsed) : parsed;
                    comp.internalState.value = parsed;
                  } else comp.internalState.value = parsed;
                }, { saveHistory: true, evaluate: true });
                setBusValDraft('0x' + parsed.toString(16).toUpperCase());
              }}
              onKeyDown={e => {
                if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
              }}
            />
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }} className="mono">
              DEC: {toUintN(busCurVal, b).toString()}
            </div>
          </div>
        )}

        {comp.type === 'TUNNEL' && (
          <>
            <div className="field-group">
              <label className="field-label" htmlFor="insp-tunnel-tag">Nombre de Señal (Tag)</label>
              <input
                id="insp-tunnel-tag"
                type="text"
                className="input-control mono"
                value={tunnelTagDraft}
                onChange={e => {
                  const v = e.target.value;
                  setTunnelTagDraft(v);
                  actions.mutateCircuit(() => {
                    comp.tunnelTag = v.trim().toUpperCase() || 'SIG';
                  }, { saveHistory: false, evaluate: true });
                }}
                onBlur={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="insp-tunnel-dir">Dirección del Túnel</label>
              <select
                id="insp-tunnel-dir"
                className="select-control"
                value={comp.tunnelDir === 'in' ? 'in' : 'out'}
                onChange={e => {
                  const dir = e.target.value === 'in' ? 'in' : 'out';
                  actions.mutateCircuit(() => {
                    comp.tunnelDir = dir;
                    syncComponentPins(comp, state.customICs);
                  }, { saveHistory: true, evaluate: true, updatePinsForCompId: comp.id });
                }}
              >
                <option value="out">Emisor (TX → aire)</option>
                <option value="in">Receptor (aire → RX)</option>
              </select>
            </div>
          </>
        )}

        {(comp.type === 'SPLITTER' || comp.type === 'MERGER') && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-split">Distribución de Bits (ej: 8,8 o 16,16,16,16)</label>
            <input
              id="insp-split"
              type="text"
              className="input-control mono"
              value={splitDraft}
              onChange={e => setSplitDraft(e.target.value)}
              onBlur={() => {
                const parts = splitDraft
                  .split(',')
                  .map(x => parseInt(x.trim(), 10))
                  .filter(x => x > 0);
                if (parts.length > 0) {
                  actions.mutateCircuit(() => {
                    comp.splitWidths = parts;
                    comp.bits = Math.min(64, parts.reduce((a, c) => a + c, 0));
                    syncComponentPins(comp, state.customICs);
                  }, { saveHistory: true, evaluate: true, updatePinsForCompId: comp.id });
                }
              }}
            />
          </div>
        )}

        {SIGNED_CAPABLE_TYPES.has(comp.type) && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 12 }}>
            <input
              id="insp-signed"
              type="checkbox"
              checked={Boolean(comp.signedMode)}
              style={{ accentColor: 'var(--accent)' }}
              onChange={e => {
                const chk = e.target.checked;
                actions.mutateCircuit(() => {
                  comp.signedMode = chk;
                }, { saveHistory: true, evaluate: true });
              }}
            />
            <span>{lang === 'en' ? 'Signed Mode (Two’s Complement)' : 'Modo con Signo (Complemento a 2)'}</span>
          </label>
        )}

        {meta?.variableInputs && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-inputs">
              {comp.type === 'SEG7_MULTI' ? 'Número de Dígitos (2 a 4)' : 'Número de Entradas (2 a 4)'}
            </label>
            <select
              id="insp-inputs"
              className="select-control"
              value={comp.inputCount || 2}
              onChange={e => {
                const cnt = Number(e.target.value);
                actions.mutateCircuit(() => {
                  comp.inputCount = cnt;
                  syncComponentPins(comp, state.customICs);
                }, { saveHistory: true, evaluate: true, updatePinsForCompId: comp.id });
              }}
            >
              <option value={2}>2 {comp.type === 'SEG7_MULTI' ? 'Dígitos' : 'Entradas'}</option>
              <option value={3}>3 {comp.type === 'SEG7_MULTI' ? 'Dígitos' : 'Entradas'}</option>
              <option value={4}>4 {comp.type === 'SEG7_MULTI' ? 'Dígitos' : 'Entradas'}</option>
            </select>
          </div>
        )}

        {COLOR_CAPABLE_TYPES.has(comp.type) && (
          <div className="field-group">
            <label className="field-label">{lang === 'en' ? 'Indicator Color' : 'Color del Indicador'}</label>
            <div className="color-swatches">
              {Object.entries(LED_PALETTE).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  title={v.name}
                  className={`swatch-btn${comp.color === k ? ' active' : ''}`}
                  style={{ background: v.hex }}
                  onClick={() =>
                    actions.mutateCircuit(() => {
                      comp.color = k;
                    }, { saveHistory: true, evaluate: false })
                  }
                />
              ))}
            </div>
          </div>
        )}

        {comp.type === 'CLOCK' && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-hz">
              {lang === 'en' ? 'Own Frequency' : 'Frecuencia Propia'} ({(comp.freqHz !== null ? comp.freqHz : state.globalClockHz).toFixed(1)} Hz)
            </label>
            <input
              id="insp-hz"
              type="range"
              min={0.5}
              max={30}
              step={0.5}
              value={comp.freqHz !== null ? comp.freqHz : state.globalClockHz}
              style={{ accentColor: 'var(--accent)' }}
              onChange={e => {
                const hz = Number(e.target.value);
                actions.mutateCircuit(() => {
                  comp.freqHz = hz;
                }, { saveHistory: false, evaluate: false });
              }}
              onPointerUp={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
            />
          </div>
        )}

        {comp.type === 'PULSE_GEN' && (
          <div className="field-group">
            <label className="field-label">Secuencia Programable de 8 Bits</label>
            <div className="seq-bits-row">
              {comp.internalState.seqBits.map((sb, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`seq-bit-btn mono${sb === 1 ? ' on' : ''}`}
                  onClick={() =>
                    actions.mutateCircuit(() => {
                      comp.internalState.seqBits[idx] = comp.internalState.seqBits[idx] === 1 ? 0 : 1;
                    }, { saveHistory: true, evaluate: true })
                  }
                >
                  {sb}
                </button>
              ))}
            </div>
          </div>
        )}

        {comp.type !== 'LABEL' && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 12 }}>
            <input
              id="insp-probe"
              type="checkbox"
              checked={Boolean(comp.probe)}
              style={{ accentColor: 'var(--accent)' }}
              onChange={e => {
                const chk = e.target.checked;
                actions.mutateCircuit(() => {
                  comp.probe = chk;
                }, { saveHistory: true, evaluate: false });
              }}
            />
            <span>{lang === 'en' ? 'Show in Oscilloscope' : 'Mostrar en Osciloscopio'}</span>
          </label>
        )}

        {(comp.type === 'RAM_16X4' || comp.type === 'ROM_16X4') && (
          <div className="field-group">
            <label className="field-label">Contenido de memoria (hex, 16×4b)</label>
            <div className="mem-grid">
              {ram16Drafts.map((val, i) => (
                <label key={i} className="mem-cell">
                  <span className="mono">{i.toString(16).toUpperCase()}</span>
                  <input
                    data-maddr={i}
                    className="input-control mono"
                    maxLength={1}
                    value={val}
                    onFocus={e => e.currentTarget.select()}
                    onChange={e => {
                      const next = [...ram16Drafts];
                      next[i] = e.target.value;
                      setRam16Drafts(next);
                    }}
                    onBlur={e => {
                      const parsed = parseInt(e.target.value, 16);
                      const clamped = Number.isNaN(parsed) ? 0 : parsed & 15;
                      const hex = clamped.toString(16).toUpperCase();
                      setRam16Drafts(prev => {
                        const copy = [...prev];
                        copy[i] = hex;
                        return copy;
                      });
                      actions.mutateCircuit(() => {
                        if (!comp.internalState.mem) comp.internalState.mem = new Array(16).fill(0);
                        comp.internalState.mem[i] = clamped;
                      }, { saveHistory: true, evaluate: true });
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="tool-grid two">
              <button
                id="mem-zero"
                type="button"
                className="btn"
                onClick={() => {
                  actions.mutateCircuit(() => {
                    comp.internalState.mem = new Array(16).fill(0);
                  }, { saveHistory: true, evaluate: true });
                  setRam16Drafts(new Array(16).fill('0'));
                }}
              >
                Poner a 0
              </button>
              <button
                id="mem-count"
                type="button"
                className="btn"
                onClick={() => {
                  actions.mutateCircuit(() => {
                    comp.internalState.mem = Array.from({ length: 16 }, (_, i) => i);
                  }, { saveHistory: true, evaluate: true });
                  setRam16Drafts(Array.from({ length: 16 }, (_, i) => i.toString(16).toUpperCase()));
                }}
              >
                Cargar 0…F
              </button>
            </div>
          </div>
        )}

        {(comp.type === 'RAM_N' || comp.type === 'ROM_N' || comp.type === 'DUAL_RAM_N') && (
          <div className="field-group">
            <label className="field-label" htmlFor="insp-addrbits">{lang === 'en' ? 'Address Capacity (AddrBits)' : 'Capacidad de Direcciones (AddrBits)'}</label>
            <select
              id="insp-addrbits"
              className="select-control mono"
              value={ab}
              onChange={e => {
                const nextAb = Number(e.target.value);
                actions.mutateCircuit(() => {
                  comp.addrBits = nextAb;
                  syncComponentPins(comp, state.customICs);
                }, { saveHistory: true, evaluate: true });
              }}
            >
              {addrOptions.map(a => (
                <option key={a} value={a}>
                  {a} bits ({(1 << a).toLocaleString()} palabras)
                </option>
              ))}
            </select>
            <button
              id="insp-open-hex"
              type="button"
              className="btn btn-accent"
              style={{ marginTop: 4 }}
              onClick={() => actions.openMemoryEditor(comp.id)}
            >
              {lang === 'en' ? `Open Visual Memory Studio (${1 << ab}×${b}b)` : `Editar Memoria / Estudio Visual (${1 << ab}×${b}b)`}
            </button>
          </div>
        )}

        {comp.type === 'FSM' && comp.internalState.fsm && (
          <>
            <div className="field-group">
              <label className="field-label" htmlFor="fsm-n">Número de estados</label>
              <select
                id="fsm-n"
                className="select-control"
                value={comp.internalState.fsm.n}
                onChange={e => {
                  const n = Number(e.target.value);
                  actions.mutateCircuit(() => {
                    const f = comp.internalState.fsm!;
                    const fit = (arr: number[], def: (i: number) => number) =>
                      Array.from({ length: n }, (_, i) => (i < arr.length ? arr[i] : def(i)));
                    f.next0 = fit(f.next0, i => i).map(v => v % n);
                    f.next1 = fit(f.next1, i => (i + 1) % n).map(v => v % n);
                    f.out = fit(f.out, () => 0);
                    f.n = n;
                    if ((comp.internalState.fsmState || 0) >= n) comp.internalState.fsmState = 0;
                  }, { saveHistory: true, evaluate: true });
                }}
              >
                {[2, 3, 4, 5, 6, 7, 8].map(k => (
                  <option key={k} value={k}>
                    {k} estados
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label">Tabla de transiciones (Moore)</label>
              <div className="fsm-table">
                <div className="fsm-row head">
                  <span />
                  <span>X=0 →</span>
                  <span>X=1 →</span>
                  <span>Z</span>
                </div>
                {Array.from({ length: comp.internalState.fsm.n }, (_, i) => {
                  const f = comp.internalState.fsm!;
                  return (
                    <div key={i} className="fsm-row">
                      <span className="mono">S{i}</span>
                      <select
                        className="select-control"
                        value={f.next0[i]}
                        onChange={e =>
                          actions.mutateCircuit(() => {
                            f.next0[i] = Number(e.target.value);
                          }, { saveHistory: true, evaluate: true })
                        }
                      >
                        {Array.from({ length: f.n }, (_, k) => (
                          <option key={k} value={k}>S{k}</option>
                        ))}
                      </select>
                      <select
                        className="select-control"
                        value={f.next1[i]}
                        onChange={e =>
                          actions.mutateCircuit(() => {
                            f.next1[i] = Number(e.target.value);
                          }, { saveHistory: true, evaluate: true })
                        }
                      >
                        {Array.from({ length: f.n }, (_, k) => (
                          <option key={k} value={k}>S{k}</option>
                        ))}
                      </select>
                      <input
                        type="checkbox"
                        checked={Boolean(f.out[i])}
                        style={{ accentColor: 'var(--accent)' }}
                        onChange={e =>
                          actions.mutateCircuit(() => {
                            f.out[i] = e.target.checked ? 1 : 0;
                          }, { saveHistory: true, evaluate: true })
                        }
                      />
                    </div>
                  );
                })}
              </div>
              <button
                id="fsm-reset"
                type="button"
                className="btn"
                onClick={() =>
                  actions.mutateCircuit(() => {
                    comp.internalState.fsmState = 0;
                  }, { saveHistory: false, evaluate: true })
                }
              >
                Volver al estado S0
              </button>
            </div>
          </>
        )}

        {comp.pins.length > 0 && (
          <details className="insp-details" open>
            <summary>{lang === 'en' ? 'Live Pins' : 'Pines en Vivo'} ({comp.pins.length})</summary>
            <div className="insp-pins-list">
              {comp.pins.map(p => {
                const pw = p.width || 1;
                const valTxt = formatSignalHex(comp.pinValues[p.id] ?? 0, pw);
                const tip = doc.pinTips[p.id];
                return (
                  <div key={p.id} className="insp-pin-row" title={tip}>
                    <span className="mono">
                      {p.dir === 'in' ? '→' : '←'} <strong>{p.label || p.id}</strong>
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      <span className="insp-pin-val mono">{valTxt}</span>
                      {wiredPins.has(p.id) && (
                        <button
                          type="button"
                          className="insp-pin-cut"
                          title="Desconectar cables de este pin"
                          aria-label={`Desconectar pin ${p.label || p.id}`}
                          onClick={() => actions.disconnectPinWires(comp.id, p.id)}
                        >
                          ✕
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </details>
        )}

        {comp.groupId && (
          <div className="insp-id-card">
            <div className="insp-id-row">
              <span style={{ fontWeight: 700, color: comp.groupColor || '#00f5d4' }}>
                ⊞ {lang === 'en' ? 'Group' : 'Grupo'} ({state.components.filter(x => x.groupId === comp.groupId).length})
              </span>
            </div>
            <input
              id="insp-group-name"
              type="text"
              className="input-control"
              placeholder="Nombre del grupo"
              value={groupNameDraft}
              onChange={e => {
                const v = e.target.value;
                setGroupNameDraft(v);
                const gid = comp.groupId;
                actions.mutateCircuit(() => {
                  state.components.forEach(x => {
                    if (x.groupId === gid) x.groupName = v;
                  });
                }, { saveHistory: false, evaluate: false });
              }}
              onBlur={() => actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: false })}
            />
            <div className="color-swatches">
              {GROUP_COLORS.map(gc => (
                <button
                  key={gc}
                  type="button"
                  className={`swatch-btn${(comp.groupColor || '#00f5d4') === gc ? ' active' : ''}`}
                  style={{ background: gc }}
                  title="Color de grupo"
                  onClick={() => {
                    const gid = comp.groupId;
                    actions.mutateCircuit(() => {
                      state.components.forEach(x => {
                        if (x.groupId === gid) x.groupColor = gc;
                      });
                    }, { saveHistory: true, evaluate: false });
                  }}
                />
              ))}
            </div>
            <div className="tool-grid two">
              <button
                id="insp-group-select"
                type="button"
                className="btn"
                onClick={() => comp.groupId && actions.selectWholeGroup(comp.groupId)}
              >
                {lang === 'en' ? 'Select Group' : 'Seleccionar Grupo'}
              </button>
              <button id="insp-group-remove" type="button" className="btn" onClick={actions.ungroupSelection}>
                {lang === 'en' ? 'Ungroup' : 'Sacar del Grupo'}
              </button>
            </div>
          </div>
        )}

        {comp.type !== 'LABEL' ? (
          <div className="field-group">
            <label className="field-label">{lang === 'en' ? 'Orientation & Actions' : 'Orientación y Acciones'}</label>
            <div className="tool-grid two">
              <button id="insp-rot" type="button" className="btn" onClick={() => actions.rotateSelection(1)}>⟳ {lang === 'en' ? 'Rotate (R)' : 'Rotar (R)'}</button>
              <button id="insp-flip" type="button" className="btn" onClick={actions.flipSelection}>⇋ {lang === 'en' ? 'Flip (H)' : 'Voltear (H)'}</button>
              <button id="insp-reset-chip" type="button" className="btn" onClick={() => actions.resetChipState(comp.id)}>↺ Reset</button>
              <button id="insp-zoom-chip" type="button" className="btn" onClick={actions.zoomSelection}>🔍 Zoom</button>
            </div>
            <div className="tool-grid two">
              <button id="insp-copy-ls" type="button" className="btn" onClick={() => actions.exportChipSnippet(comp.id)}>📋 Snippet LS</button>
              <button id="insp-dup" type="button" className="btn" onClick={actions.duplicateSelection}>{lang === 'en' ? 'Duplicate' : 'Duplicar'}</button>
            </div>
          </div>
        ) : (
          <button id="insp-dup" type="button" className="btn" onClick={actions.duplicateSelection}>
            {lang === 'en' ? 'Duplicate (Ctrl+D)' : 'Duplicar (Ctrl+D)'}
          </button>
        )}

        <button id="insp-del" type="button" className="btn btn-danger" onClick={actions.deleteSelection}>
          {lang === 'en' ? 'Delete (Del)' : 'Eliminar (Supr)'}
        </button>
      </>
    );
  };

  return (
    <aside id="sidebar-right" className="sidebar-right">
      <div className="inspector-header">
        <span id="inspector-title">{titleText}</span>
        <button
          id="btn-close-inspector"
          type="button"
          className="btn btn-icon"
          aria-label={t(lang, 'insp.close')}
          style={{ width: 24, height: 24 }}
          onClick={actions.clearSelection}
        >
          ✕
        </button>
      </div>
      <div id="inspector-body" className="inspector-body">
        {selectedWire ? renderWireBody() : state.selectedIds.length > 1 ? renderMultiBody() : renderSingleBody()}
      </div>
    </aside>
  );
};
