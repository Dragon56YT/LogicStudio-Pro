import { createComponent } from './catalog';
import { evaluateCircuitDeterministic } from './simulator';
import { LogicComponent, Wire, bit, genId, isSignalNonZero, toUintN } from './types';

export type LessonTrack = 'fundamentos' | 'combinacional' | 'secuencial' | 'sistemas';

export interface LearningLesson {
  id: string;
  num: number;
  track: LessonTrack;
  visualId: string;
  title: string;
  titleEn: string;
  level: 'Básico' | 'Intermedio' | 'Avanzado';
  summary: string;
  summaryEn: string;
  theory: string[];
  theoryEn: string[];
  goalText: string;
  goalTextEn: string;
  tip: string;
  tipEn: string;
  buildStarter: () => { components: LogicComponent[]; wires: Wire[] };
  check: (components: LogicComponent[], wires: Wire[]) => { ok: boolean; feedback: string };
}

export function getLocalizedLesson(lesson: LearningLesson, lang: 'es' | 'en') {
  if (lang === 'en') {
    return {
      ...lesson,
      title: lesson.titleEn,
      summary: lesson.summaryEn,
      theory: lesson.theoryEn,
      goalText: lesson.goalTextEn,
      tip: lesson.tipEn
    };
  }
  return lesson;
}

function makeWire(a: LogicComponent, pa: string, b: LogicComponent, pb: string, width = 1): Wire {
  return { id: genId('w'), fromCompId: a.id, fromPinId: pa, toCompId: b.id, toPinId: pb, signal: 0, width };
}

export const LEARNING_LESSONS: LearningLesson[] = [
  {
    id: 'lesson_01_bits',
    num: 1,
    track: 'fundamentos',
    visualId: 'bits',
    title: 'Los Bits (0 y 1) e Interruptores',
    titleEn: 'Bits (0 & 1) and Switches',
    level: 'Básico',
    summary: 'Entiende cómo la electricidad representa ceros (apagado) y unos (encendido).',
    summaryEn: 'Understand how digital hardware represents zeros (OFF) and ones (ON).',
    theory: [
      'Un bit es la unidad mínima de información: solo puede valer 0 (bajo/apagado) o 1 (alto/encendido).',
      'En el simulador, los Interruptores (SWITCH) generan 0 o 1 al hacer clic sobre ellos.',
      'Los cables brillan en color vivo cuando transportan un 1 y se oscurecen cuando llevan un 0.'
    ],
    theoryEn: [
      'A bit is the smallest unit of information: it holds only 0 (LOW / OFF) or 1 (HIGH / ON).',
      'In LogicStudio, a SWITCH maintains a steady 0 or 1 until you click it.',
      'Glowing wires carry a logic 1, while dim wires carry 0.'
    ],
    goalText: 'Conecta el Interruptor al LED y enciéndelo para que el LED reciba un 1 lógico.',
    goalTextEn: 'Wire the Switch to the LED and turn it ON so the LED receives logic 1.',
    tip: 'Arrastra desde el pin derecho del Interruptor hasta el pin izquierdo del LED, y pulsa el Interruptor para activarlo.',
    tipEn: 'Drag from the Switch right pin to the LED left pin, then click the Switch to toggle it to 1.',
    buildStarter: () => {
      const sw = createComponent('SWITCH', -140, 0, { label: 'Entrada', initialValue: 0, noAnim: true });
      const led = createComponent('LED', 120, 0, { label: 'Salida', color: 'cyan', noAnim: true });
      return { components: [sw, led], wires: [] };
    },
    check: (comps, wires) => {
      const leds = comps.filter(c => c.type === 'LED');
      if (leds.length === 0) return { ok: false, feedback: 'Añade un componente LED al lienzo.' };
      if (wires.length === 0) return { ok: false, feedback: 'Aún no has conectado ningún cable al LED.' };
      const lit = leds.some(l => bit(l.pinValues.in0) === 1);
      return lit
        ? { ok: true, feedback: '¡Perfecto! El LED está encendido recibiendo un 1 lógico.' }
        : { ok: false, feedback: 'El cable está puesto, pero el LED recibe 0. Haz clic en el Interruptor para ponerlo a 1.' };
    }
  },
  {
    id: 'lesson_02_not',
    num: 2,
    track: 'fundamentos',
    visualId: 'not',
    title: 'La Puerta NOT (Inversor)',
    titleEn: 'The NOT Gate (Inverter)',
    level: 'Básico',
    summary: 'La operación más sencilla: convierte 0 en 1 y 1 en 0.',
    summaryEn: 'The simplest logic operator: flips 0 to 1 and 1 to 0.',
    theory: [
      'La puerta NOT (o inversor) tiene una entrada y una salida.',
      'Su salida siempre es lo contrario de su entrada: si entra 0, sale 1; si entra 1, sale 0.',
      'El pequeño círculo en la punta del triángulo indica negación lógica.'
    ],
    theoryEn: [
      'A NOT gate (inverter) takes 1 input bit and outputs its logical complement.',
      'If input is 0, output is 1; if input is 1, output is 0.',
      'The small bubble at the tip of a gate symbol always means inversion.'
    ],
    goalText: 'Usa una puerta NOT entre un Interruptor (en 0) y un LED para que el LED quede encendido.',
    goalTextEn: 'Wire a NOT gate between a Switch (set to 0) and an LED so the LED turns ON.',
    tip: 'Conecta SWITCH → NOT → LED y deja el interruptor apagado (0).',
    tipEn: 'Connect NOT output to LED input and keep the Switch OFF (0).',
    buildStarter: () => {
      const sw = createComponent('SWITCH', -200, 0, { label: 'A', initialValue: 0, noAnim: true });
      const notG = createComponent('NOT', -20, 0, { label: 'NOT', noAnim: true });
      const led = createComponent('LED', 160, 0, { label: '¬A', color: 'emerald', noAnim: true });
      return { components: [sw, notG, led], wires: [makeWire(sw, 'out', notG, 'in0')] };
    },
    check: (comps, wires) => {
      const notG = comps.find(c => c.type === 'NOT');
      const leds = comps.filter(c => c.type === 'LED');
      if (!notG || leds.length === 0) return { ok: false, feedback: 'Necesitas una puerta NOT y un LED.' };
      const drivenByNot = wires.some(w => w.fromCompId === notG.id && leds.some(l => l.id === w.toCompId));
      if (!drivenByNot) return { ok: false, feedback: 'Conecta la salida del NOT al LED.' };
      return bit(notG.pinValues.out) === 1
        ? { ok: true, feedback: '¡Genial! Como entra un 0, la puerta NOT saca un 1 e ilumina el LED.' }
        : { ok: false, feedback: 'Ahora entra un 1 al NOT y saca 0. Apaga el interruptor para comprobar la inversión.' };
    }
  },
  {
    id: 'lesson_03_and_or',
    num: 3,
    track: 'fundamentos',
    visualId: 'and_or',
    title: 'Puertas AND y OR (Condiciones)',
    titleEn: 'AND & OR Gates (Logic Conditions)',
    level: 'Básico',
    summary: 'Combina dos señales: «todas deben cumplirse» (AND) o «basta con una» (OR).',
    summaryEn: 'Combine signals: "all inputs must be true" (AND) vs "at least one" (OR).',
    theory: [
      'La puerta AND saca 1 únicamente cuando TODAS sus entradas son 1.',
      'La puerta OR saca 1 cuando AL MENOS UNA de sus entradas vale 1.',
      'Con ellas puedes construir cerraduras de seguridad o alarmas con múltiples sensores.'
    ],
    theoryEn: [
      'An AND gate outputs 1 only when ALL inputs are 1 simultaneously.',
      'An OR gate outputs 1 whenever AT LEAST ONE input is 1.',
      'Combine them to model security interlocks, alarms, or access rules.'
    ],
    goalText: 'Logra que el circuito active la salida usando una puerta AND (ambos interruptores en 1).',
    goalTextEn: 'Turn both Switches ON (1) to unlock the AND gate output.',
    tip: 'Activa Llave A=1 y Llave B=1 para ver cómo responde la AND.',
    tipEn: 'Click Key B to set both Key A = 1 and Key B = 1.',
    buildStarter: () => {
      const a = createComponent('SWITCH', -220, -40, { label: 'Llave A', initialValue: 1, noAnim: true });
      const b = createComponent('SWITCH', -220, 40, { label: 'Llave B', initialValue: 0, noAnim: true });
      const andG = createComponent('AND', -40, 0, { label: 'AND', noAnim: true });
      const led = createComponent('LED', 140, 0, { label: 'Abrir', color: 'amber', noAnim: true });
      return {
        components: [a, b, andG, led],
        wires: [makeWire(a, 'out', andG, 'in0'), makeWire(b, 'out', andG, 'in1'), makeWire(andG, 'out', led, 'in0')]
      };
    },
    check: (comps) => {
      const andG = comps.find(c => c.type === 'AND');
      if (!andG) return { ok: false, feedback: 'Coloca una puerta AND en el lienzo.' };
      if (bit(andG.pinValues.in0) === 1 && bit(andG.pinValues.in1) === 1 && bit(andG.pinValues.out) === 1) {
        return { ok: true, feedback: '¡Correcto! Con ambas entradas en 1, AND devuelve 1.' };
      }
      return { ok: false, feedback: 'Activa ambos interruptores (Llave A = 1 y Llave B = 1) para desbloquear la puerta AND.' };
    }
  },
  {
    id: 'lesson_04_xor',
    num: 4,
    track: 'fundamentos',
    visualId: 'xor',
    title: 'La Puerta XOR (Detector de Diferencia)',
    titleEn: 'The XOR Gate (Difference Detector)',
    level: 'Básico',
    summary: 'Descubre la puerta clave para sumar en binario y comparar dos bits.',
    summaryEn: 'Meet the core gate behind binary addition, parity, and bit comparison.',
    theory: [
      'XOR significa «OR exclusivo»: saca 1 si las dos entradas son DISTINTAS (0 y 1, o 1 y 0).',
      'Si las dos entradas son iguales (0 y 0, o 1 y 1), XOR saca 0.',
      'Es la pieza fundamental para sumar dígitos binarios sin acarreo.'
    ],
    theoryEn: [
      'XOR ("Exclusive OR") outputs 1 whenever its two inputs DIFFER (0/1 or 1/0).',
      'If both inputs match (0/0 or 1/1), XOR outputs 0.',
      'This exact behavior computes single-bit addition without carry!'
    ],
    goalText: 'Construye con una XOR un circuito donde las entradas sean distintas para encender el LED.',
    goalTextEn: 'Make the XOR inputs differ (one 1, one 0) so the LED lights up.',
    tip: 'Conecta los dos interruptores a XOR y cambia uno de ellos para que no coincidan.',
    tipEn: 'Toggle one of the two switches so Bit A ≠ Bit B.',
    buildStarter: () => {
      const a = createComponent('SWITCH', -220, -40, { label: 'Bit A', initialValue: 1, noAnim: true });
      const b = createComponent('SWITCH', -220, 40, { label: 'Bit B', initialValue: 1, noAnim: true });
      const x = createComponent('XOR', -40, 0, { label: 'XOR', noAnim: true });
      const led = createComponent('LED', 140, 0, { label: 'Distintos', color: 'violet', noAnim: true });
      return {
        components: [a, b, x, led],
        wires: [makeWire(a, 'out', x, 'in0'), makeWire(b, 'out', x, 'in1'), makeWire(x, 'out', led, 'in0')]
      };
    },
    check: (comps) => {
      const x = comps.find(c => c.type === 'XOR');
      if (!x) return { ok: false, feedback: 'Añade una puerta XOR.' };
      return bit(x.pinValues.out) === 1
        ? { ok: true, feedback: '¡Bien! Al tener entradas distintas (1 y 0), XOR produce un 1.' }
        : { ok: false, feedback: 'Actualmente las entradas son iguales. Cambia uno de los interruptores.' };
    }
  },
  {
    id: 'lesson_05_half_adder',
    num: 5,
    track: 'combinacional',
    visualId: 'half_adder',
    title: 'Cómo Sumar en Binario (Semisumador)',
    titleEn: 'Binary Addition (Half Adder)',
    level: 'Intermedio',
    summary: 'Une una XOR y una AND para sumar dos bits y calcular 1 + 1 = 10 (en binario = 2).',
    summaryEn: 'Combine an XOR and an AND gate to add 2 bits and compute 1 + 1 = 10₂ (decimal 2).',
    theory: [
      'En binario: 0+0=00, 0+1=01, 1+0=01, y 1+1=10 (2 en decimal).',
      'El bit de la derecha (SUMA) sigue exactamente la tabla de la puerta XOR.',
      'El bit de la izquierda o acarreo (CARRY) solo se activa con 1+1, es decir, ¡una puerta AND!'
    ],
    theoryEn: [
      'In binary arithmetic: 0+0=00, 0+1=01, 1+0=01, and 1+1=10 (2 in decimal).',
      'The SUM bit matches the XOR truth table.',
      'The CARRY bit is 1 only when both A and B are 1 — an AND gate!'
    ],
    goalText: 'Conecta A=1 y B=1 a un semisumador (XOR + AND) y verifica Suma=0, Carry=1.',
    goalTextEn: 'Wire A and B into both XOR (Sum) and AND (Carry) with A=1, B=1.',
    tip: 'Conecta A y B tanto a XOR (Suma) como a AND (Carry).',
    tipEn: 'Connect A and B to both pins of the AND gate.',
    buildStarter: () => {
      const a = createComponent('SWITCH', -240, -50, { label: 'A', initialValue: 1, noAnim: true });
      const b = createComponent('SWITCH', -240, 50, { label: 'B', initialValue: 1, noAnim: true });
      const xorG = createComponent('XOR', -40, -50, { label: 'Suma', noAnim: true });
      const andG = createComponent('AND', -40, 50, { label: 'Carry', noAnim: true });
      const lSum = createComponent('LED', 140, -50, { label: 'S (1)', color: 'cyan', noAnim: true });
      const lCar = createComponent('LED', 140, 50, { label: 'C (2)', color: 'amber', noAnim: true });
      return {
        components: [a, b, xorG, andG, lSum, lCar],
        wires: [
          makeWire(a, 'out', xorG, 'in0'),
          makeWire(b, 'out', xorG, 'in1'),
          makeWire(xorG, 'out', lSum, 'in0'),
          makeWire(andG, 'out', lCar, 'in0')
        ]
      };
    },
    check: (comps) => {
      const xorG = comps.find(c => c.type === 'XOR');
      const andG = comps.find(c => c.type === 'AND');
      if (!xorG || !andG) return { ok: false, feedback: 'Necesitas una XOR y una AND.' };
      const sum0 = bit(xorG.pinValues.out) === 0;
      const car1 = bit(andG.pinValues.out) === 1;
      if (sum0 && car1) return { ok: true, feedback: '¡Exacto! 1 + 1 en binario da 10 (Carry=1, Suma=0).' };
      return { ok: false, feedback: 'Conecta A y B a las dos entradas de la puerta AND y activa A=1, B=1.' };
    }
  },
  {
    id: 'lesson_06_mux',
    num: 6,
    track: 'combinacional',
    visualId: 'mux',
    title: 'Multiplexor 2:1 (Selector de Datos)',
    titleEn: '2:1 Multiplexer (Data Selector)',
    level: 'Intermedio',
    summary: 'Elige qué señal pasa a la salida usando un pin selector SEL.',
    summaryEn: 'Route one of multiple input signals to an output using a selector bit SEL.',
    theory: [
      'Un multiplexor (MUX) actúa como un desvío ferroviario digital.',
      'Si el pin inferior S vale 0, deja pasar la entrada D0. Si S vale 1, deja pasar D1.',
      'Los MUX permiten que varios cables compartan un mismo destino en una CPU.'
    ],
    theoryEn: [
      'A Multiplexer (MUX) acts like a programmable railway switch for data.',
      'When SEL=0 it routes D0 to OUT; when SEL=1 it routes D1 to OUT.',
      'MUX blocks are everywhere in CPUs: choosing ALU operands, jump targets, and buses.'
    ],
    goalText: 'Configura D0=0, D1=1 y cambia el selector SEL a 1 para dirigir D1 al LED.',
    goalTextEn: 'Wire SEL to the bottom selector pin of MUX_2 and set SEL=1 (with D1=1).',
    tip: 'Conecta el tercer interruptor al pin inferior "sel" del MUX_2.',
    tipEn: 'Connect the SEL switch to the bottom "sel" pin and turn it ON.',
    buildStarter: () => {
      const d0 = createComponent('SWITCH', -240, -60, { label: 'D0=0', initialValue: 0, noAnim: true });
      const d1 = createComponent('SWITCH', -240, 20, { label: 'D1=1', initialValue: 1, noAnim: true });
      const sel = createComponent('SWITCH', -240, 110, { label: 'SEL', initialValue: 0, noAnim: true });
      const mux = createComponent('MUX_2', -20, 0, { label: 'MUX 2:1', bits: 1, noAnim: true });
      const led = createComponent('LED', 170, 0, { label: 'Salida Y', color: 'cyan', noAnim: true });
      return {
        components: [d0, d1, sel, mux, led],
        wires: [makeWire(d0, 'out', mux, 'd0'), makeWire(d1, 'out', mux, 'd1'), makeWire(mux, 'out', led, 'in0')]
      };
    },
    check: (comps) => {
      const mux = comps.find(c => c.type === 'MUX_2');
      if (!mux) return { ok: false, feedback: 'Coloca un MUX_2 en el lienzo.' };
      if (bit(mux.pinValues.sel) === 1 && bit(mux.pinValues.out) === 1) {
        return { ok: true, feedback: '¡Perfecto! El selector en 1 dejó pasar D1=1 hacia la salida.' };
      }
      return { ok: false, feedback: 'Conecta SEL al pin inferior del MUX y pon SEL=1 (con D1=1).' };
    }
  },
  {
    id: 'lesson_07_memory_dff',
    num: 7,
    track: 'secuencial',
    visualId: 'dff',
    title: 'Memoria Digital: Flip-Flop D y Reloj',
    titleEn: 'Digital Memory: D Flip-Flop & Clock',
    level: 'Intermedio',
    summary: 'Guarda 1 bit de memoria que solo se actualiza cuando el reloj sube de 0 a 1.',
    summaryEn: 'Store 1 bit of state that captures input D only on a rising clock edge.',
    theory: [
      'A diferencia de las puertas lógicas, un Flip-Flop D RECUERDA el último valor aunque cambie la entrada.',
      'Solo captura el valor del pin D en el instante exacto en que CLK sube de 0 a 1 (flanco de subida).',
      'Toda la memoria caché y registros de un procesador están hechos de millones de Flip-Flops.'
    ],
    theoryEn: [
      'Unlike combinational gates, a D Flip-Flop REMEMBERS state even after input D changes.',
      'D is sampled exclusively at the exact rising edge of CLK (0 → 1).',
      'CPU registers, pipelines, and SRAM caches are built from millions of flip-flops.'
    ],
    goalText: 'Guarda un 1 dentro del Flip-Flop D usando D=1 y dando un pulso en CLK.',
    goalTextEn: 'Capture 1 inside the D Flip-Flop with D=1 by pressing the CLK button.',
    tip: 'Pon Dato=1, pulsa el botón CLK una vez, luego pon Dato=0 y observa que Q ¡sigue recordando el 1!',
    tipEn: 'Set D=1, press the CLK button once, then set D=0 and watch Q hold the stored 1!',
    buildStarter: () => {
      const d = createComponent('SWITCH', -220, -40, { label: 'Dato D', initialValue: 1, noAnim: true });
      const clk = createComponent('BUTTON', -220, 45, { label: 'Pulso CLK', noAnim: true });
      const dff = createComponent('D_FF', -20, 0, { label: 'Memoria 1b', noAnim: true });
      const led = createComponent('LED', 170, -15, { label: 'Q Guardado', color: 'emerald', noAnim: true });
      return {
        components: [d, clk, dff, led],
        wires: [makeWire(d, 'out', dff, 'd'), makeWire(clk, 'out', dff, 'clk'), makeWire(dff, 'q', led, 'in0')]
      };
    },
    check: (comps) => {
      const dff = comps.find(c => c.type === 'D_FF');
      if (!dff) return { ok: false, feedback: 'Añade un Flip-Flop D (D_FF).' };
      return bit(dff.pinValues.q) === 1
        ? { ok: true, feedback: '¡Memoria grabada! Q almacena 1 gracias al flanco de subida del reloj.' }
        : { ok: false, feedback: 'Con Dato D = 1, haz clic en el pulsador CLK para capturar el bit en Q.' };
    }
  },
  {
    id: 'lesson_08_counter',
    num: 8,
    track: 'secuencial',
    visualId: 'counter',
    title: 'Contadores Automáticos y Display Hex',
    titleEn: 'Binary Counters & Hex Displays',
    level: 'Avanzado',
    summary: 'Combina un Reloj (CLOCK), un Contador de 4 bits y un Display Hexadecimal.',
    summaryEn: 'Combine a CLOCK, a 4-bit binary counter, and a Hex display (0..F).',
    theory: [
      'Un Contador avanza +1 en cada flanco de subida de su reloj mientras el pin EN (Enable) valga 1.',
      '4 bits permiten contar de 0 a 15 (0x0 hasta 0xF en sistema hexadecimal).',
      'Activa el reloj automático o usa el botón Paso en la barra superior para verlo contar.'
    ],
    theoryEn: [
      'A synchronous Counter increments +1 on each rising CLK edge while Enable (EN) is 1.',
      '4 bits count from 0 to 15 (0x0 to 0xF in hexadecimal).',
      'Watch the Hex display advance in real time or use the manual Step button.'
    ],
    goalText: 'Haz que el contador alcance un valor mayor que 0 y se vea en el Display.',
    goalTextEn: 'Wire HIGH to EN so the 4-bit counter increments above 0.',
    tip: 'Conecta HIGH al pin "en" del contador y el Reloj al pin "clk".',
    tipEn: 'Connect Enable=1 to the "en" pin of COUNTER_4.',
    buildStarter: () => {
      const clk = createComponent('CLOCK', -240, -35, { label: 'Reloj', freqHz: 2, noAnim: true });
      const en = createComponent('HIGH', -240, 45, { label: 'Enable=1', noAnim: true });
      const cnt = createComponent('COUNTER_4', -40, 0, { label: 'Contador 4b', noAnim: true });
      const hex = createComponent('HEX_DISPLAY', 160, 0, { label: 'Display 0..F', color: 'cyan', noAnim: true });
      return {
        components: [clk, en, cnt, hex],
        wires: [
          makeWire(clk, 'out', cnt, 'clk'),
          makeWire(cnt, 'q3', hex, 'd3'),
          makeWire(cnt, 'q2', hex, 'd2'),
          makeWire(cnt, 'q1', hex, 'd1'),
          makeWire(cnt, 'q0', hex, 'd0')
        ]
      };
    },
    check: (comps) => {
      const cnt = comps.find(c => c.type === 'COUNTER_4');
      if (!cnt) return { ok: false, feedback: 'Coloca un COUNTER_4 en el lienzo.' };
      const val = (bit(cnt.pinValues.q3) << 3) | (bit(cnt.pinValues.q2) << 2) | (bit(cnt.pinValues.q1) << 1) | bit(cnt.pinValues.q0);
      return val > 0
        ? { ok: true, feedback: `¡Excelente! El contador está funcionando (valor actual: ${val}).` }
        : { ok: false, feedback: 'Conecta "Enable=1" al pin EN del contador y deja correr el reloj (o pulsa Paso).' };
    }
  },
  {
    id: 'lesson_09_bus_alu',
    num: 9,
    track: 'combinacional',
    visualId: 'bus_alu',
    title: 'Buses Multi-Bit (8–64b) y Sumador ALU',
    titleEn: 'Multi-Bit Buses (8–64b) & ALU Adder',
    level: 'Avanzado',
    summary: 'Agrupa muchos bits en un solo cable grueso (Bus) para operar números enteros.',
    summaryEn: 'Bundle 8–64 bits into a single thick bus wire for integer math.',
    theory: [
      'En lugar de dibujar 16 o 64 cables separados, un Bus transporta un número completo en un único cable grueso.',
      'Los bloques terminados en _N (CONST_N, ADDER_N, ALU_N, DEC_DISPLAY_N) permiten cambiar su ancho de 1 a 64 bits.',
      'Los pines cuadrados indican siempre que transportan un bus multi-bit.'
    ],
    theoryEn: [
      'Instead of routing 16 or 64 separate wires, a Bus carries a full word in one thick cable.',
      'Scalable _N chips (CONST_N, ADDER_N, ALU_N, DEC_DISPLAY_N) adapt from 1 to 64 bits.',
      'Square pin connectors always denote a multi-bit bus.'
    ],
    goalText: 'Suma dos buses de 8 bits usando ADDER_N para obtener una suma mayor de 10 en el display decimal.',
    goalTextEn: 'Wire both 8-bit numbers to ADDER_N so the decimal display shows a sum greater than 10.',
    tip: 'Conecta Número B al pin B de ADDER_N; puedes ajustar los valores con − y +.',
    tipEn: 'Connect Number B to pin "b" of ADDER_N.',
    buildStarter: () => {
      const a = createComponent('NUM_STEPPER', -240, -50, { label: 'Número A', bits: 8, initialValue: 7n, noAnim: true });
      const b = createComponent('NUM_STEPPER', -240, 50, { label: 'Número B', bits: 8, initialValue: 5n, noAnim: true });
      const add = createComponent('ADDER_N', -20, 0, { label: 'Sumador 8b', bits: 8, noAnim: true });
      const disp = createComponent('DEC_DISPLAY_N', 190, 0, { label: 'Resultado', bits: 8, color: 'emerald', noAnim: true });
      return {
        components: [a, b, add, disp],
        wires: [makeWire(a, 'out', add, 'a', 8), makeWire(add, 'y', disp, 'd', 8)]
      };
    },
    check: (comps) => {
      const disp = comps.find(c => c.type === 'DEC_DISPLAY_N');
      if (!disp) return { ok: false, feedback: 'Añade un DEC_DISPLAY_N para ver el resultado.' };
      const val = Number(disp.pinValues.d ?? 0);
      return isSignalNonZero(disp.pinValues.d) && val > 10
        ? { ok: true, feedback: `¡Impecable! El bus de 8 bits transporta el valor decimal ${val}.` }
        : { ok: false, feedback: 'Conecta "Número B" al pin B del Sumador para que calcule A + B > 10.' };
    }
  },
  {
    id: 'lesson_10_rom_ascii',
    num: 10,
    track: 'sistemas',
    visualId: 'rom_ascii',
    title: 'Memorias ROM y Programación desde 0',
    titleEn: 'ROM Lookup Tables & ASCII Output',
    level: 'Avanzado',
    summary: 'Almacena datos o texto en una memoria ROM y léelos con un contador.',
    summaryEn: 'Store firmware or ASCII text inside a ROM and scan it sequentially.',
    theory: [
      'Una ROM (Read-Only Memory) es una tabla donde cada dirección (0, 1, 2…) guarda un dato fijo.',
      'Haz clic derecho en una ROM_N → "Editar Memoria (Hex)" para editar bytes, ver código ASCII o pintar mapas.',
      'Conectando un Contador al pin ADDR recorres automáticamente toda la memoria paso a paso.'
    ],
    theoryEn: [
      'A ROM stores fixed words indexed by an address bus (0x00, 0x01, 0x02...).',
      'Right-click any ROM_N to open the Visual Memory Studio (Hex, RGB332, Synth, Guide).',
      'Wiring a counter to ADDR scans the entire memory word by word.'
    ],
    goalText: 'Lee la ROM de saludo recorriendo sus posiciones y observa los caracteres ASCII en la Consola.',
    goalTextEn: 'Run simulation (or step clocks) so the ROM prints ASCII characters to TEXT_CONSOLE.',
    tip: 'Pulsa Paso o activa la simulación para leer el texto almacenado.',
    tipEn: 'Ensure simulation is running or click Step 3 times to stream text from ROM.',
    buildStarter: () => {
      const clk = createComponent('CLOCK', -260, -40, { label: 'Reloj', freqHz: 3, noAnim: true });
      const hi = createComponent('HIGH', -260, 40, { noAnim: true });
      const cnt = createComponent('COUNTER_N', -110, 0, { label: 'Dir 0..7', bits: 4, noAnim: true });
      const msg = 'HOLA CPU';
      const rom = createComponent('ROM_N', 60, 0, {
        label: 'ROM Texto',
        bits: 8,
        addrBits: 4,
        mem: Array.from({ length: 16 }, (_, i) => BigInt(i < msg.length ? msg.charCodeAt(i) : 32)),
        noAnim: true
      });
      const lcd = createComponent('TEXT_CONSOLE', 250, 0, { label: 'Consola', noAnim: true });
      evaluateCircuitDeterministic([clk, hi, cnt, rom, lcd], [], 0, 2, []);
      return {
        components: [clk, hi, cnt, rom, lcd],
        wires: [
          makeWire(clk, 'out', cnt, 'clk'),
          makeWire(hi, 'out', cnt, 'en'),
          makeWire(hi, 'out', cnt, 'up'),
          makeWire(cnt, 'q', rom, 'addr', 4),
          makeWire(rom, 'q', lcd, 'char', 8),
          makeWire(hi, 'out', lcd, 'we'),
          makeWire(clk, 'out', lcd, 'clk')
        ]
      };
    },
    check: (comps) => {
      const con = comps.find(c => c.type === 'TEXT_CONSOLE');
      const lines = (con?.internalState.textLines || []).join('');
      return lines.length >= 2
        ? { ok: true, feedback: `¡Brillante! La ROM ya escribió "${lines.slice(0, 12)}" en la consola hardware.` }
        : { ok: false, feedback: 'Inicia la simulación o pulsa Paso 3 veces para que la ROM envíe caracteres a la Consola.' };
    }
  },
  {
    id: 'lesson_11_decoders',
    num: 11,
    track: 'combinacional',
    visualId: 'bcd_7seg',
    title: 'Decodificador BCD a 7 Segmentos',
    titleEn: 'BCD to 7-Segment Display Decoder',
    level: 'Intermedio',
    summary: 'Traduce un número binario de 4 bits (0..9) en los 7 segmentos luminosos de un dígito.',
    summaryEn: 'Convert a 4-bit BCD digit (0..9) into the 7 glowing bars a..g of a classic display.',
    theory: [
      'Un display de 7 segmentos se enciende activando por separado sus segmentos a, b, c, d, e, f y g.',
      'El decodificador BCD_7SEG convierte automáticamente 4 bits (D3..D0) en las 7 señales combinacionales.',
      'Por ejemplo, el dígito 8 enciende todos los segmentos; el 1 solo enciende b y c.'
    ],
    theoryEn: [
      'A 7-segment LED forms digits by energizing individual segments a through g.',
      'BCD_7SEG turns 4 binary bits (D3..D0) into all 7 segment outputs automatically.',
      'Digit 8 lights all 7 segments; digit 1 lights only segments b and c.'
    ],
    goalText: 'Conecta los pines faltantes de BCD_7SEG al SEG7_DISPLAY y muestra cualquier dígito mayor que 0.',
    goalTextEn: 'Finish wiring BCD_7SEG to SEG7_DISPLAY and select a digit greater than 0.',
    tip: 'Une a→a, b→b... g→g (ya faltan pocos cables) y cambia el HEX_KEY a 5, 8 ó 9.',
    tipEn: 'Connect the missing e/f/g wires and click the Hex Keypad above 0.',
    buildStarter: () => {
      const key = createComponent('HEX_KEY', -230, 0, { label: 'Dígito', initialValue: 5, noAnim: true });
      key.internalState.hexVal = 5;
      const bcd = createComponent('BCD_7SEG', -30, 0, { label: 'BCD→7Seg', noAnim: true });
      const disp = createComponent('SEG7_DISPLAY', 170, 0, { label: '7Seg', color: 'cyan', noAnim: true });
      return {
        components: [key, bcd, disp],
        wires: [
          makeWire(key, 'd3', bcd, 'd3'),
          makeWire(key, 'd2', bcd, 'd2'),
          makeWire(key, 'd1', bcd, 'd1'),
          makeWire(key, 'd0', bcd, 'd0'),
          makeWire(bcd, 'a', disp, 'a'),
          makeWire(bcd, 'b', disp, 'b'),
          makeWire(bcd, 'c', disp, 'c'),
          makeWire(bcd, 'd', disp, 'd')
        ]
      };
    },
    check: (comps, wires) => {
      const bcd = comps.find(c => c.type === 'BCD_7SEG');
      const disp = comps.find(c => c.type === 'SEG7_DISPLAY');
      if (!bcd || !disp) return { ok: false, feedback: 'Necesitas BCD_7SEG y SEG7_DISPLAY.' };
      const segs = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
      const wiredCount = segs.filter(s =>
        wires.some(w => w.fromCompId === bcd.id && w.toCompId === disp.id && w.toPinId === s)
      ).length;
      if (wiredCount < 7) {
        return { ok: false, feedback: `Faltan segmentos por conectar (${wiredCount}/7 conectados, une e, f y g).` };
      }
      const litSegs = segs.filter(s => bit(disp.pinValues[s]) === 1).length;
      return litSegs >= 2
        ? { ok: true, feedback: `¡Genial! Todos los segmentos conectados (${litSegs} encendidos ahora mismo).` }
        : { ok: false, feedback: 'Cambia el selector numérico para encender segmentos.' };
    }
  },
  {
    id: 'lesson_12_splitter',
    num: 12,
    track: 'combinacional',
    visualId: 'splitter',
    title: 'Dividir y Combinar Buses (SPLITTER ↔ MERGER)',
    titleEn: 'Splitting & Merging Buses (SPLITTER ↔ MERGER)',
    level: 'Intermedio',
    summary: 'Extrae partes de un bus (ej. byte en 2 nibbles) y vuélvelas a unir con su bloque inverso.',
    summaryEn: 'Slice a bus into smaller sub-buses (SPLITTER) and recombine them with its companion (MERGER).',
    theory: [
      'Un SPLITTER separa un bus ancho (ej. 8 bits) en trozos menores (ej. [3:0] bajo y [7:4] alto).',
      'Su compañero inverso exacto es MERGER: toma varios buses pequeños y los empaqueta en un solo bus grande.',
      'Prueba los chips "Compañeros" en la tarjeta de Guía Rápida del Inspector para alternar bloques inversos en 1 clic.'
    ],
    theoryEn: [
      'A SPLITTER divides a wide bus (e.g. 8 bits) into smaller slices like low [3:0] and high [7:4] nibbles.',
      'MERGER is its exact inverse companion: packing small slices back into one wide bus.',
      'Check the Inspector Quick Guide anytime to jump between inverse/companion chips.'
    ],
    goalText: 'Trocea 0xA5 en sus 2 nibbles (5 y A) con SPLITTER y recompón 0xA5 cruzado o directo en MERGER.',
    goalTextEn: 'Wire both SPLITTER outputs (4b low and 4b high) into MERGER so the final Hex Display shows 0xA5.',
    tip: 'Conecta el pin b1 (nibble alto) del SPLITTER al pin i1 del MERGER.',
    tipEn: 'Connect SPLITTER pin b1 to MERGER pin i1.',
    buildStarter: () => {
      const k = createComponent('CONST_N', -260, 0, { label: '0xA5', bits: 8, initialValue: 0xa5n, noAnim: true });
      const sp = createComponent('SPLITTER', -80, 0, { label: 'Split 4,4', bits: 8, splitWidths: [4, 4], noAnim: true });
      const mg = createComponent('MERGER', 90, 0, { label: 'Merge 4,4', bits: 8, splitWidths: [4, 4], noAnim: true });
      const hex = createComponent('HEX_DISPLAY_N', 250, 0, { label: 'Salida', bits: 8, noAnim: true });
      return {
        components: [k, sp, mg, hex],
        wires: [
          makeWire(k, 'out', sp, 'in', 8),
          makeWire(sp, 'b0', mg, 'i0', 4),
          makeWire(mg, 'out', hex, 'd', 8)
        ]
      };
    },
    check: (comps) => {
      const hex = comps.find(c => c.type === 'HEX_DISPLAY_N');
      if (!hex) return { ok: false, feedback: 'Añade un HEX_DISPLAY_N.' };
      const v = Number(toUintN(hex.pinValues.d ?? 0, 8));
      return v === 0xa5
        ? { ok: true, feedback: '¡Exacto! SPLITTER separó los nibbles y MERGER reconstruyó 0xA5.' }
        : { ok: false, feedback: `El display muestra 0x${v.toString(16).toUpperCase()}. Conecta b1 → i1 para recomponer 0xA5.` };
    }
  },
  {
    id: 'lesson_13_shift_piso_sipo',
    num: 13,
    track: 'secuencial',
    visualId: 'piso_sipo',
    title: 'Transmisión Serie: PISO ↔ SIPO',
    titleEn: 'Serial Link: PISO ↔ SIPO Pair',
    level: 'Avanzado',
    summary: 'Convierte datos paralelos en bits en serie (PISO) y reconstrúyelos al llegar (SIPO).',
    summaryEn: 'Serialize parallel words over 1 wire (PISO_N) and reconstruct them cleanly (SIPO_N).',
    theory: [
      'Enviar 8 bits en paralelo requiere 8 cables; enviarlos en serie con PISO_N solo necesita 1 hilo de datos.',
      'En cada ciclo de reloj, PISO_N saca el bit MSB por SOUT mientras SIPO_N lo muestrea por SIN.',
      'Cuando terminan los N pulsos, SIPO_N activa VAL=1 con la palabra original reconstruida.'
    ],
    theoryEn: [
      'Parallel buses need N wires; serial links using PISO_N only need 1 data line!',
      'Each clock shifts 1 bit out of PISO_N (SOUT) into SIPO_N (SIN).',
      'After N clock cycles, SIPO_N raises VAL=1 with the full N-bit word recovered.'
    ],
    goalText: 'Conecta SOUT → SIN entre PISO_N y SIPO_N, carga LD=1 y pulsa el reloj hasta recibir VAL=1.',
    goalTextEn: 'Wire PISO.SOUT → SIPO.SIN, pulse LD=1, and step the clock until SIPO receives the byte.',
    tip: 'Une SOUT con SIN, conecta BUSY→EN o deja EN=1 y pulsa Step/Simular.',
    tipEn: 'Connect PISO sout to SIPO sin, keep EN=1, trigger LD, and advance clock edges.',
    buildStarter: () => {
      const val = createComponent('CONST_N', -280, -40, { label: '0x5A', bits: 8, initialValue: 0x5an, noAnim: true });
      const ld = createComponent('BUTTON', -280, 20, { label: 'Load LD', noAnim: true });
      const clk = createComponent('CLOCK', -280, 90, { label: 'CLK', freqHz: 4, noAnim: true });
      const piso = createComponent('PISO_N', -90, 0, { label: 'Serializador', bits: 8, noAnim: true });
      const sipo = createComponent('SIPO_N', 110, 0, { label: 'Receptor', bits: 8, noAnim: true });
      const hex = createComponent('HEX_DISPLAY_N', 280, -10, { label: 'Recibido', bits: 8, noAnim: true });
      const hi = createComponent('HIGH', -90, 110, { label: 'EN=1', noAnim: true });
      return {
        components: [val, ld, clk, piso, sipo, hex, hi],
        wires: [
          makeWire(val, 'out', piso, 'd', 8),
          makeWire(ld, 'out', piso, 'ld'),
          makeWire(clk, 'out', piso, 'clk'),
          makeWire(clk, 'out', sipo, 'clk'),
          makeWire(hi, 'out', sipo, 'en'),
          makeWire(sipo, 'q', hex, 'd', 8)
        ]
      };
    },
    check: (comps) => {
      const sipo = comps.find(c => c.type === 'SIPO_N');
      if (!sipo) return { ok: false, feedback: 'Necesitas un bloque SIPO_N.' };
      const q = Number(toUintN(sipo.pinValues.q ?? 0, 8));
      return q === 0x5a || bit(sipo.pinValues.valid) === 1
        ? { ok: true, feedback: `¡Transmisión completa! SIPO reconstruyó 0x${q.toString(16).toUpperCase()}.` }
        : { ok: false, feedback: 'Conecta PISO.SOUT → SIPO.SIN, pulsa LD una vez y deja avanzar 8 ciclos.' };
    }
  },
  {
    id: 'lesson_14_hamming_ecc',
    num: 14,
    track: 'sistemas',
    visualId: 'hamming',
    title: 'Corrección de Errores ECC Hamming (7,4)',
    titleEn: 'Hamming (7,4) Single-Bit Error Correction',
    level: 'Avanzado',
    summary: 'Protege datos de 4 bits añadiendo paridad redundante para autocorregir interferencias de 1 bit.',
    summaryEn: 'Encode 4 data bits into 7 codeword bits so a 1-bit flip is automatically located & healed.',
    theory: [
      'En comunicaciones reales o memorias espaciales, la radiación puede voltear 1 bit por accidente.',
      'HAMMING74_ENC añade 3 bits de paridad estratégicos produciendo una palabra de 7 bits.',
      'HAMMING74_DEC calcula el síndrome SYN(3): si SYN≠0, voltea de vuelta el bit roto y devuelve el dato intacto.'
    ],
    theoryEn: [
      'Real memories and radio links suffer random bit-flips caused by noise or cosmic rays.',
      'HAMMING74_ENC appends 3 parity bits producing a 7-bit protected word.',
      'HAMMING74_DEC computes the 3-bit syndrome SYN: if SYN≠0, it flips the bad bit back automatically!'
    ],
    goalText: 'Inyecta un fallo de 1 bit con el interruptor "Error +1" (XOR con 1) y comprueba que D siga saliendo intacto con ERR=1.',
    goalTextEn: 'Flip the fault-injection switch (XOR 1) and verify HAMMING74_DEC recovers the original 4-bit nibble while raising ERR=1.',
    tip: 'Activa el interruptor "Inyectar Fallo" para corromper el bit 0 en tránsito y observa SYN y D.',
    tipEn: 'Toggle "Inject Fault" to corrupt 1 bit in flight and watch ERR=1 while D stays exact.',
    buildStarter: () => {
      const d = createComponent('CONST_N', -300, -40, { label: 'Dato 0x9', bits: 4, initialValue: 9n, noAnim: true });
      const enc = createComponent('HAMMING74_ENC', -130, -40, { label: 'Hamming ENC', noAnim: true });
      const fault = createComponent('SWITCH', -130, 80, { label: 'Inyectar Fallo', initialValue: 0, noAnim: true });
      const xorNoise = createComponent('XOR', 20, 0, { label: 'Ruido 1b', bits: 7, noAnim: true });
      const dec = createComponent('HAMMING74_DEC', 170, 0, { label: 'Hamming DEC', noAnim: true });
      const outHex = createComponent('HEX_DISPLAY_N', 340, -30, { label: 'Dato Sano', bits: 4, color: 'emerald', noAnim: true });
      const errLed = createComponent('LED', 340, 50, { label: 'Corregido', color: 'amber', noAnim: true });
      return {
        components: [d, enc, fault, xorNoise, dec, outHex, errLed],
        wires: [
          makeWire(d, 'out', enc, 'd', 4),
          makeWire(enc, 'c', xorNoise, 'in0', 7),
          makeWire(fault, 'out', xorNoise, 'in1', 1),
          makeWire(xorNoise, 'out', dec, 'c', 7),
          makeWire(dec, 'd', outHex, 'd', 4),
          makeWire(dec, 'err', errLed, 'in0', 1)
        ]
      };
    },
    check: (comps) => {
      const dec = comps.find(c => c.type === 'HAMMING74_DEC');
      if (!dec) return { ok: false, feedback: 'Añade un decodificador HAMMING74_DEC.' };
      const dVal = Number(toUintN(dec.pinValues.d ?? 0, 4));
      const corrected = bit(dec.pinValues.err) === 1;
      return corrected && dVal === 9
        ? { ok: true, feedback: '¡ECC verificado! Aunque el cable se corrompió, Hamming (7,4) restauró 0x9 y marcó ERR=1.' }
        : { ok: false, feedback: 'Activa "Inyectar Fallo" (=1) para probar la autocorrección de un bit erróneo.' };
    }
  },
  {
    id: 'lesson_15_vga_rgb332',
    num: 15,
    track: 'sistemas',
    visualId: 'vga_rgb332',
    title: 'Gráficos VGA 64×48 y Color RGB332',
    titleEn: '64×48 VGA Raster Graphics & RGB332 Color',
    level: 'Avanzado',
    summary: 'Pinta píxeles en pantalla enviando coordenadas (X, Y) y un byte de color RGB332.',
    summaryEn: 'Draw pixels onto VGA_SCREEN by driving X(6), Y(6), and an 8-bit RGB332 color word.',
    theory: [
      'Cada píxel de la pantalla VGA 64×48 se define por 3 canales comprimidos en 1 byte (RGB332): R(3b), G(3b), B(2b).',
      'En cada ciclo con WE=1, VGA_SCREEN guarda el color COL(8) en el píxel (X, Y) y al activar VSYNC muestra el cuadro.',
      'Con un contador recorriendo X y otro recorriendo Y puedes barrer toda la pantalla automáticamente.'
    ],
    theoryEn: [
      'Each pixel uses 8-bit RGB332 color: bits [7:5] Red, [4:2] Green, and [1:0] Blue.',
      'When WE=1 on a clock edge, VGA_SCREEN writes COL(8) at (X, Y); pulsing VSYNC flips the framebuffer.',
      'Use two counters for X/Y or wire RAYCAST_CORE / ANIM32_GPU directly for 3D & animations.'
    ],
    goalText: 'Conecta el color RGB332 (pin col) al VGA_SCREEN y observa cómo dibuja la franja en pantalla.',
    goalTextEn: 'Wire the color constant to VGA pin "col" and step/run the clock so pixels render.',
    tip: 'Conecta el bloque Color 0xE3 al pin "col" de VGA_SCREEN y activa simulación (Espacio).',
    tipEn: 'Connect Color 0xE3 to VGA pin "col" and let the clock run.',
    buildStarter: () => {
      const clk = createComponent('CLOCK', -260, -60, { label: 'CLK', freqHz: 15, noAnim: true });
      const hi = createComponent('HIGH', -260, 20, { noAnim: true });
      const cnt = createComponent('COUNTER_N', -110, -40, { label: 'X 0..63', bits: 6, noAnim: true });
      const col = createComponent('CONST_N', -110, 70, { label: 'RGB 0xE3', bits: 8, initialValue: 0xe3n, noAnim: true });
      const yConst = createComponent('CONST_N', -110, 150, { label: 'Y=20', bits: 6, initialValue: 20n, noAnim: true });
      const vga = createComponent('VGA_SCREEN', 160, 0, { label: 'VGA 64×48', noAnim: true });
      return {
        components: [clk, hi, cnt, col, yConst, vga],
        wires: [
          makeWire(clk, 'out', cnt, 'clk'),
          makeWire(hi, 'out', cnt, 'en'),
          makeWire(hi, 'out', cnt, 'up'),
          makeWire(cnt, 'q', vga, 'x', 6),
          makeWire(yConst, 'out', vga, 'y', 6),
          makeWire(hi, 'out', vga, 'we'),
          makeWire(hi, 'out', vga, 'vsync'),
          makeWire(clk, 'out', vga, 'clk')
        ]
      };
    },
    check: (comps, wires) => {
      const vga = comps.find(c => c.type === 'VGA_SCREEN');
      if (!vga) return { ok: false, feedback: 'Añade un VGA_SCREEN.' };
      const hasColWire = wires.some(w => w.toCompId === vga.id && w.toPinId === 'col');
      const front = vga.internalState.vgaFront;
      const nonBlack = front ? Array.from(front).some(px => px !== 0) : false;
      if (!hasColWire) return { ok: false, feedback: 'Conecta el bloque RGB 0xE3 al pin "col" de VGA_SCREEN.' };
      return nonBlack
        ? { ok: true, feedback: '¡Píxeles RGB332 pintados en vivo en el framebuffer VGA!' }
        : { ok: false, feedback: 'Pulsa Simular o Paso para que los píxeles aparezcan en la pantalla VGA.' };
    }
  },
  {
    id: 'lesson_16_raycaster',
    num: 16,
    track: 'sistemas',
    visualId: 'raycaster',
    title: 'Motor Raycaster 3D Abierto y Telemetría',
    titleEn: 'Open 3D DDA Raycaster & Live Telemetry',
    level: 'Avanzado',
    summary: 'Adapta el motor Raycaster 3D a modo Explorador/CAD/Profundidad, FOV y lee POS/ANG/DIST.',
    summaryEn: 'Configure the Open 3D Raycaster Engine across FPS/Explorer/CAD/Depth modes and inspect telemetry.',
    theory: [
      'El Raycasting calcula un entorno 3D trazando 1 rayo por cada columna vertical de la pantalla sobre un mapa 2D.',
      'Selecciona RAYCAST_CORE en el canvas para abrir el Studio en el Inspector: cambia Modo (FPS, Explorador, CAD, Radar), FOV (45°..110°), Paleta y ve los rayos 2D en vivo.',
      'Además emite los pines de telemetría pos_x, pos_y, ang y dist para usar el motor en radares o robots virtuales, ¡no solo DOOM!'
    ],
    theoryEn: [
      'DDA Raycasting projects a 3D view by casting 1 horizontal ray per screen column across a 2D map.',
      'Select RAYCAST_CORE to open its live Inspector Studio: switch between FPS, Explorer, Architectural CAD & Depth Radar modes, FOV, and Palettes.',
      'Its telemetry pins (pos_x, pos_y, ang, dist) let you build autonomous rovers, CAD walkthroughs, or LiDAR scanners!'
    ],
    goalText: 'Selecciona el RAYCAST_CORE, cámbialo al modo "Explorador" o "Arquitectónico", y conecta su salida dist al Display Decimal.',
    goalTextEn: 'Select RAYCAST_CORE, wire its "dist" telemetry output to the Decimal Display, and explore in the Inspector.',
    tip: 'Haz clic en RAYCAST_CORE y mira su radar 2D en el panel derecho; conecta pin dist → Display Dist.',
    tipEn: 'Click RAYCAST_CORE to see its 2D radar cone and wire its "dist" pin to DEC_DISPLAY_N.',
    buildStarter: () => {
      const clk = createComponent('CLOCK', -280, -60, { label: 'GPU CLK', freqHz: 20, noAnim: true });
      const gp = createComponent('GAMEPAD', -280, 50, { label: 'Controles WASD', noAnim: true });
      const rc = createComponent('RAYCAST_CORE', -50, 0, { label: 'Motor 3D', noAnim: true });
      rc.rayConfig = {
        mode: 'explorer',
        fovDeg: 75,
        moveSpeed: 0.14,
        turnSpeed: 0.08,
        palette: 'cyber',
        showHud: false,
        showEntities: false,
        texturedWalls: true
      };
      const vga = createComponent('VGA_SCREEN', 200, -50, { label: 'Salida 3D', noAnim: true });
      const distDisp = createComponent('DEC_DISPLAY_N', 200, 120, { label: 'Dist Frontal', bits: 8, color: 'amber', noAnim: true });
      return {
        components: [clk, gp, rc, vga, distDisp],
        wires: [
          makeWire(clk, 'out', rc, 'clk'),
          makeWire(gp, 'bits', rc, 'pad', 5),
          makeWire(rc, 'px', vga, 'x', 6),
          makeWire(rc, 'py', vga, 'y', 6),
          makeWire(rc, 'col', vga, 'col', 8),
          makeWire(rc, 'we', vga, 'we'),
          makeWire(rc, 'vs', vga, 'vsync'),
          makeWire(clk, 'out', vga, 'clk')
        ]
      };
    },
    check: (comps, wires) => {
      const rc = comps.find(c => c.type === 'RAYCAST_CORE');
      const disp = comps.find(c => c.type === 'DEC_DISPLAY_N');
      if (!rc || !disp) return { ok: false, feedback: 'Necesitas RAYCAST_CORE y DEC_DISPLAY_N.' };
      const distWired = wires.some(w => w.fromCompId === rc.id && w.fromPinId === 'dist' && w.toCompId === disp.id);
      if (!distWired) return { ok: false, feedback: 'Conecta el pin "dist" del RAYCAST_CORE al Display "Dist Frontal".' };
      return isSignalNonZero(disp.pinValues.d)
        ? { ok: true, feedback: '¡Dominado! Tu motor Raycaster 3D abierto emite vídeo y telemetría de distancia en tiempo real.' }
        : { ok: false, feedback: 'Inicia la simulación o pulsa Paso para que el Raycaster calcule el primer rayo.' };
    }
  }
];
