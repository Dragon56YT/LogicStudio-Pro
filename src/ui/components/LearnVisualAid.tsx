import React, { useState } from 'react';
import type { LearningLesson } from '../../engine/lessons';
import type { LanguageCode } from '../i18n';

interface LearnVisualAidProps {
  lesson: LearningLesson;
  lang: LanguageCode;
}

const SEG_COORDS: Array<[string, number, number, number, number]> = [
  ['a', 18, 6, 46, 6],
  ['b', 48, 8, 48, 30],
  ['c', 48, 34, 48, 56],
  ['d', 18, 58, 46, 58],
  ['e', 16, 34, 16, 56],
  ['f', 16, 8, 16, 30],
  ['g', 18, 32, 46, 32]
];

const BCD_MAP = [
  0b1111110, 0b0110000, 0b1101101, 0b1111001, 0b0110011,
  0b1011011, 0b1011111, 0b1110000, 0b1111111, 0b1111011
];

export const LearnVisualAid: React.FC<LearnVisualAidProps> = ({ lesson, lang }) => {
  const [bitA, setBitA] = useState(1);
  const [bitB, setBitB] = useState(0);
  const [sel, setSel] = useState(1);
  const [dffQ, setDffQ] = useState(0);
  const [cntVal, setCntVal] = useState(5);
  const [faultPos, setFaultPos] = useState(3);
  const [rgbR, setRgbR] = useState(7);
  const [rgbG, setRgbG] = useState(2);
  const [rgbB, setRgbB] = useState(3);
  const [fovDeg, setFovDeg] = useState(70);

  const v = lesson.visualId;
  const en = lang === 'en';

  if (v === 'bits' || v === 'not') {
    const out = v === 'not' ? (bitA ? 0 : 1) : bitA;
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>{en ? 'Interactive Signal Lab' : 'Laboratorio Interactivo'}</span>
          <button type="button" className="btn btn-accent" style={{ height: 22, fontSize: 10.5 }} onClick={() => setBitA(a => (a ? 0 : 1))}>
            {en ? `Toggle A (${bitA})` : `Cambiar A (${bitA})`}
          </button>
        </div>
        <svg viewBox="0 0 280 74" className="learn-visual-svg">
          <rect x="8" y="21" width="46" height="32" rx="6" fill="var(--bg-input)" stroke={bitA ? '#00f5d4' : '#475569'} strokeWidth="2" />
          <text x="31" y="41" textAnchor="middle" fill={bitA ? '#00f5d4' : '#94a3b8'} fontSize="13" fontWeight="800">A={bitA}</text>
          <line x1="54" y1="37" x2="112" y2="37" stroke={bitA ? '#00f5d4' : '#475569'} strokeWidth="3" />
          {v === 'not' ? (
            <>
              <polygon points="112,18 156,37 112,56" fill="var(--bg-panel-solid)" stroke="var(--accent)" strokeWidth="2" />
              <circle cx="161" cy="37" r="5" fill="var(--bg-panel-solid)" stroke="var(--accent)" strokeWidth="2" />
              <line x1="166" y1="37" x2="220" y2="37" stroke={out ? '#10b981' : '#475569'} strokeWidth="3" />
            </>
          ) : (
            <line x1="112" y1="37" x2="220" y2="37" stroke={out ? '#00f5d4' : '#475569'} strokeWidth="3" />
          )}
          <circle cx="242" cy="37" r="17" fill={out ? 'rgba(0,245,212,0.28)' : 'var(--bg-input)'} stroke={out ? '#00f5d4' : '#475569'} strokeWidth="2" />
          <text x="242" y="41" textAnchor="middle" fill={out ? '#00f5d4' : '#94a3b8'} fontSize="12" fontWeight="800">{out ? 'ON 1' : '0'}</text>
        </svg>
      </div>
    );
  }

  if (v === 'and_or' || v === 'xor' || v === 'half_adder') {
    const outAnd = bitA & bitB;
    const outOr = bitA | bitB;
    const outXor = bitA ^ bitB;
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>{en ? 'Click inputs to test truth table' : 'Pulsa A y B para probar la tabla en vivo'}</span>
          <span style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn" style={{ height: 22, fontSize: 10.5 }} onClick={() => setBitA(x => x ^ 1)}>
              A = {bitA}
            </button>
            <button type="button" className="btn" style={{ height: 22, fontSize: 10.5 }} onClick={() => setBitB(x => x ^ 1)}>
              B = {bitB}
            </button>
          </span>
        </div>
        <div className="learn-truth-mini mono">
          {v === 'and_or' && (
            <>
              <span className={outAnd ? 'lit' : ''}>AND = {outAnd}</span>
              <span className={outOr ? 'lit' : ''}>OR = {outOr}</span>
            </>
          )}
          {v === 'xor' && (
            <span className={outXor ? 'lit' : ''}>XOR(A,B) = {outXor} {bitA !== bitB ? (en ? '(Different!)' : '(¡Distintos!)') : (en ? '(Equal)' : '(Iguales)')}</span>
          )}
          {v === 'half_adder' && (
            <>
              <span>{bitA} + {bitB} =</span>
              <span className={outAnd ? 'lit' : ''}>Carry(AND)={outAnd}</span>
              <span className={outXor ? 'lit' : ''}>Sum(XOR)={outXor}</span>
              <strong style={{ color: 'var(--accent)' }}>({(outAnd << 1) | outXor}₁₀)</strong>
            </>
          )}
        </div>
      </div>
    );
  }

  if (v === 'mux') {
    const outVal = sel ? bitB : bitA;
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>{en ? 'Interactive MUX Selector' : 'Desvío Interactivo MUX 2:1'}</span>
          <span style={{ display: 'flex', gap: 5 }}>
            <button type="button" className="btn" style={{ height: 22, fontSize: 10.5 }} onClick={() => setBitA(x => x ^ 1)}>D0={bitA}</button>
            <button type="button" className="btn" style={{ height: 22, fontSize: 10.5 }} onClick={() => setBitB(x => x ^ 1)}>D1={bitB}</button>
            <button type="button" className="btn btn-accent" style={{ height: 22, fontSize: 10.5 }} onClick={() => setSel(s => s ^ 1)}>SEL={sel}</button>
          </span>
        </div>
        <svg viewBox="0 0 280 76" className="learn-visual-svg">
          <line x1="28" y1="22" x2="108" y2="26" stroke={sel === 0 ? '#00f5d4' : '#475569'} strokeWidth={sel === 0 ? 3 : 1.5} />
          <line x1="28" y1="54" x2="108" y2="50" stroke={sel === 1 ? '#00f5d4' : '#475569'} strokeWidth={sel === 1 ? 3 : 1.5} />
          <text x="14" y="25" fill="var(--text-primary)" fontSize="10" fontWeight="700">D0:{bitA}</text>
          <text x="14" y="57" fill="var(--text-primary)" fontSize="10" fontWeight="700">D1:{bitB}</text>
          <polygon points="108,12 164,22 164,54 108,64" fill="var(--bg-panel-solid)" stroke="var(--accent)" strokeWidth="2" />
          <line x1="112" y1={sel === 0 ? 26 : 50} x2="160" y2="38" stroke="#00f5d4" strokeWidth="2.5" strokeDasharray="4 2" />
          <text x="136" y="72" textAnchor="middle" fill="#f59e0b" fontSize="10" fontWeight="800">SEL={sel}</text>
          <line x1="164" y1="38" x2="232" y2="38" stroke={outVal ? '#00f5d4' : '#475569'} strokeWidth="3" />
          <text x="252" y="42" textAnchor="middle" fill="var(--accent)" fontSize="12" fontWeight="800">Y={outVal}</text>
        </svg>
      </div>
    );
  }

  if (v === 'dff') {
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>{en ? 'Edge-Triggered Memory D → Q' : 'Captura en Flanco ↑ (D → Q)'}</span>
          <span style={{ display: 'flex', gap: 5 }}>
            <button type="button" className="btn" style={{ height: 22, fontSize: 10.5 }} onClick={() => setBitA(x => x ^ 1)}>D = {bitA}</button>
            <button type="button" className="btn btn-accent" style={{ height: 22, fontSize: 10.5 }} onClick={() => setDffQ(bitA)}>
              {en ? 'Pulse CLK ↑' : 'Pulso CLK ↑'}
            </button>
          </span>
        </div>
        <div className="learn-truth-mini mono">
          <span>D={bitA}</span>
          <span>──[CLK ↑]──▶</span>
          <span className={dffQ ? 'lit' : ''}>Q={dffQ} ({en ? 'Stored' : 'Memorizado'})</span>
        </div>
      </div>
    );
  }

  if (v === 'bcd_7seg') {
    const mask = BCD_MAP[cntVal % 10];
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>{en ? 'BCD → 7-Segment Preview' : 'Vista Previa BCD → 7 Segmentos'}</span>
          <button type="button" className="btn btn-accent" style={{ height: 22, fontSize: 10.5 }} onClick={() => setCntVal(c => (c + 1) % 10)}>
            {en ? `Digit ${cntVal % 10} (+1)` : `Dígito ${cntVal % 10} (+1)`}
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <svg viewBox="0 0 64 64" width="52" height="52">
            {SEG_COORDS.map(([name, x1, y1, x2, y2], idx) => {
              const on = Boolean((mask >> (6 - idx)) & 1);
              return (
                <line
                  key={name}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={on ? '#00f5d4' : 'rgba(148,163,184,0.22)'}
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              );
            })}
          </svg>
          <span className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            Bin: {(cntVal % 10).toString(2).padStart(4, '0')} → Dec: {cntVal % 10}
          </span>
        </div>
      </div>
    );
  }

  if (v === 'hamming') {
    const encoded = 0b1011010; // payload 0x9 with parity
    const corrupted = faultPos > 0 ? encoded ^ (1 << (faultPos - 1)) : encoded;
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>{en ? 'Click any bit to inject/clear error' : 'Pulsa un bit para simular interferencia 1b'}</span>
          <button type="button" className="btn" style={{ height: 22, fontSize: 10.5 }} onClick={() => setFaultPos(0)}>
            {en ? 'Clean Link' : 'Sin fallo'}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
          {[7, 6, 5, 4, 3, 2, 1].map(pos => {
            const bitV = (corrupted >> (pos - 1)) & 1;
            const isBad = faultPos === pos;
            return (
              <button
                key={pos}
                type="button"
                className={`seq-bit-btn mono${isBad ? ' fault' : bitV ? ' on' : ''}`}
                style={{ width: 28 }}
                onClick={() => setFaultPos(cur => (cur === pos ? 0 : pos))}
              >
                {bitV}
              </button>
            );
          })}
          <span className="mono" style={{ fontSize: 11, color: faultPos ? 'var(--warn)' : 'var(--accent)', marginLeft: 6 }}>
            SYN={faultPos} → D=0x9 ✔
          </span>
        </div>
      </div>
    );
  }

  if (v === 'vga_rgb332') {
    const byte = ((rgbR & 7) << 5) | ((rgbG & 7) << 2) | (rgbB & 3);
    const css = `rgb(${rgbR * 36}, ${rgbG * 36}, ${rgbB * 85})`;
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>RGB332 Color Mixer (1 Byte = 8 bits)</span>
          <span className="mono" style={{ color: 'var(--accent)' }}>0x{byte.toString(16).toUpperCase().padStart(2, '0')}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ width: 32, height: 32, borderRadius: 6, background: css, border: '1px solid #fff' }} />
          <label className="mono" style={{ fontSize: 10.5 }}>
            R({rgbR}) <input type="range" min={0} max={7} value={rgbR} onChange={e => setRgbR(Number(e.target.value))} style={{ width: 58 }} />
          </label>
          <label className="mono" style={{ fontSize: 10.5 }}>
            G({rgbG}) <input type="range" min={0} max={7} value={rgbG} onChange={e => setRgbG(Number(e.target.value))} style={{ width: 58 }} />
          </label>
          <label className="mono" style={{ fontSize: 10.5 }}>
            B({rgbB}) <input type="range" min={0} max={3} value={rgbB} onChange={e => setRgbB(Number(e.target.value))} style={{ width: 48 }} />
          </label>
        </div>
      </div>
    );
  }

  if (v === 'raycaster') {
    const halfRad = ((fovDeg * Math.PI) / 180) / 2;
    return (
      <div className="learn-visual-box" id="learn-visual-aid">
        <div className="learn-visual-head">
          <span>{en ? '2D DDA Raycast Cone Preview' : 'Cómo funciona un Raycaster (Vista 2D → 3D)'}</span>
          <label className="mono" style={{ fontSize: 10.5 }}>
            FOV {fovDeg}° <input type="range" min={45} max={110} step={5} value={fovDeg} onChange={e => setFovDeg(Number(e.target.value))} style={{ width: 70 }} />
          </label>
        </div>
        <svg viewBox="0 0 280 78" className="learn-visual-svg">
          <rect x="200" y="10" width="22" height="58" fill="#2563eb" rx="2" />
          <rect x="228" y="16" width="16" height="46" fill="#0ea5e9" rx="2" />
          <text x="255" y="42" fontSize="9.5" fill="var(--text-muted)">3D</text>
          {Array.from({ length: 9 }, (_, i) => {
            const a = -halfRad + (i / 8) * halfRad * 2;
            const ex = 26 + Math.cos(a) * 155;
            const ey = 39 + Math.sin(a) * 155;
            return <line key={i} x1="26" y1="39" x2={ex} y2={Math.max(6, Math.min(72, ey))} stroke="rgba(0,245,212,0.5)" strokeWidth="1.2" />;
          })}
          <circle cx="26" cy="39" r="5" fill="#00f5d4" />
        </svg>
      </div>
    );
  }

  // Visual badge fallback for counter / bus_alu / rom_ascii / splitter / piso_sipo
  return (
    <div className="learn-visual-box" id="learn-visual-aid">
      <div className="learn-visual-head">
        <span>{en ? 'Architecture Flow' : 'Flujo de Señales del Bloque'}</span>
        <span className="mono" style={{ fontSize: 10.5, color: 'var(--accent)' }}>{v.toUpperCase()}</span>
      </div>
      <div className="learn-truth-mini mono">
        {v === 'counter' && 'CLK ↑ ──▶ [Q3..Q0 + 1] ──▶ Hex 0..F'}
        {v === 'bus_alu' && 'A[7:0] + B[7:0] ──▶ ADDER_N ──▶ Y[7:0]'}
        {v === 'rom_ascii' && 'Counter[3:0] ──▶ ROM[ADDR] ──▶ ASCII[7:0]'}
        {v === 'splitter' && '0xA5 (8b) ──▶ [4b|4b] ──▶ 0xA, 0x5 ──▶ 0xA5'}
        {v === 'piso_sipo' && 'Data[N] ──▶ PISO ──(1 cable)──▶ SIPO ──▶ Data[N]'}
      </div>
    </div>
  );
};
