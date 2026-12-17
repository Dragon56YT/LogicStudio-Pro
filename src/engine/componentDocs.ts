import { LanguageCode } from '../ui/i18n';
import { COMPONENT_CATALOG } from './catalog';

export interface ComponentDocLocale {
  summary: string;
  howToUse: string;
  pinTips?: Record<string, string>;
}

export interface ComponentDocEntry {
  es: ComponentDocLocale;
  en: ComponentDocLocale;
  companions?: string[];
  tags?: string[];
}

export interface ResolvedComponentDoc {
  type: string;
  summary: string;
  howToUse: string;
  pinTips: Record<string, string>;
  companions: string[];
  tags: string[];
}

export const COMPONENT_DOCS: Record<string, ComponentDocEntry> = {
  // 1. Entradas y Control
  SWITCH: {
    es: {
      summary: 'Interruptor biestable que mantiene un estado lógico fijo (0 ó 1) hasta que haces clic sobre él.',
      howToUse: 'Haz clic en el bloque o pulsa Espacio mientras está seleccionado para conmutar entre 0 y 1.',
      pinTips: { out: 'Salida booleana estable (0 o 1).' }
    },
    en: {
      summary: 'Latching toggle switch that holds a fixed logic state (0 or 1) until clicked.',
      howToUse: 'Click on the switch or press Space while selected to toggle between 0 and 1.',
      pinTips: { out: 'Stable boolean output (0 or 1).' }
    },
    companions: ['BUTTON', 'DIP_SWITCH', 'LED'],
    tags: ['input', 'toggle']
  },
  BUTTON: {
    es: {
      summary: 'Pulsador momentáneo: emite 1 únicamente mientras mantienes pulsado el clic sobre él.',
      howToUse: 'Úsalo para señales de Reset (RST), disparos manuales o pasos de reloj.',
      pinTips: { out: '1 mientras está presionado, 0 al soltar.' }
    },
    en: {
      summary: 'Momentary push-button that outputs 1 only while held down.',
      howToUse: 'Ideal for active-high Reset (RST), manual triggers, or single-step pulses.',
      pinTips: { out: '1 while pressed, 0 on release.' }
    },
    companions: ['SWITCH', 'DEBOUNCER', 'EDGE_DET'],
    tags: ['input', 'momentary']
  },
  CLOCK: {
    es: {
      summary: 'Generador de onda cuadrada periódica para sincronizar flip-flops, registros, contadores y GPUs.',
      howToUse: 'Ajusta su frecuencia global en la barra superior o individualmente en el Inspector.',
      pinTips: { out: 'Onda cuadrada 0/1 con flancos de subida regulares.' }
    },
    en: {
      summary: 'Periodic square-wave clock source for driving flip-flops, registers, counters, and GPUs.',
      howToUse: 'Adjust global frequency in the top bar or per-clock Hz in the Inspector.',
      pinTips: { out: 'Oscillating 0/1 signal with rising clock edges.' }
    },
    companions: ['FREQ_DIV', 'COUNTER_N', 'EDGE_DET'],
    tags: ['clock', 'timing']
  },
  HIGH: {
    es: {
      summary: 'Fuente constante de nivel alto lógico (VCC = 1).',
      howToUse: 'Conéctala a entradas Enable (EN), Write Enable o bits fijos a 1.',
      pinTips: { out: 'Siempre igual a 1.' }
    },
    en: {
      summary: 'Constant logic high source (VCC = 1).',
      howToUse: 'Wire to active-high Enable (EN) pins or tied-high inputs.',
      pinTips: { out: 'Always 1.' }
    },
    companions: ['LOW', 'CONST_N'],
    tags: ['constant']
  },
  LOW: {
    es: {
      summary: 'Fuente constante de masa o nivel bajo lógico (GND = 0).',
      howToUse: 'Úsala para fijar entradas no usadas o acarreo inicial Cin = 0.',
      pinTips: { out: 'Siempre igual a 0.' }
    },
    en: {
      summary: 'Constant logic low / ground source (GND = 0).',
      howToUse: 'Use for tied-low control pins or initial Cin = 0.',
      pinTips: { out: 'Always 0.' }
    },
    companions: ['HIGH', 'CONST_N'],
    tags: ['constant']
  },
  CONST_N: {
    es: {
      summary: 'Constante multibit configurable de 1 a 64 bits en formato hexadecimal o decimal.',
      howToUse: 'Cambia su ancho de bits y su valor desde el Inspector para fijar operandos o máscaras.',
      pinTips: { out: 'Bus de salida constante de N bits.' }
    },
    en: {
      summary: 'Configurable 1-to-64-bit constant source in hex or decimal.',
      howToUse: 'Edit bit width and constant value in the Inspector for masks or operands.',
      pinTips: { out: 'Constant N-bit bus output.' }
    },
    companions: ['NUM_STEPPER', 'HEX_KEY_N', 'HEX_DISPLAY_N'],
    tags: ['constant', 'bus']
  },
  DIP_SWITCH: {
    es: {
      summary: 'Banco de interruptores DIP (4 a 16 bits) empaquetados directamente en un bus único.',
      howToUse: 'Activa bits concretos desde el Inspector o haciendo clic directo para probar palabras binarias.',
      pinTips: { bus: 'Salida de bus con el estado de todos los interruptores.' }
    },
    en: {
      summary: 'DIP switch bank (4–16 bits) packed directly into a single bus output.',
      howToUse: 'Toggle individual bits to feed parallel binary words into ALUs or decoders.',
      pinTips: { bus: 'Packed multi-bit output representing all switches.' }
    },
    companions: ['LED_BAR_8', 'SPLITTER', 'CONST_N'],
    tags: ['input', 'bus']
  },
  HEX_KEY: {
    es: {
      summary: 'Selector hexadecimal de 4 bits (0x0..0xF) con salidas individuales B3..B0.',
      howToUse: 'Haz clic para avanzar de 0 a F; ideal para alimentar displays 7-seg o sumadores de 4 bits.',
      pinTips: { b3: 'MSB (bit 3)', b0: 'LSB (bit 0)' }
    },
    en: {
      summary: '4-bit hexadecimal keypad (0x0..0xF) exposing individual B3..B0 pins.',
      howToUse: 'Click the block to cycle 0 through F; great for 4-bit adders and hex displays.',
      pinTips: { b3: 'MSB (bit 3)', b0: 'LSB (bit 0)' }
    },
    companions: ['HEX_DISPLAY', 'HEX_KEY_N', 'BCD_7SEG'],
    tags: ['hex', '4-bit']
  },
  HEX_KEY_N: {
    es: {
      summary: 'Entrada de bus hexadecimal escalable (1–64 bits) editable desde canvas o Inspector.',
      howToUse: 'Haz clic para incrementar +1 o escribe cualquier constante hex en el Inspector.',
      pinTips: { out: 'Salida del bus en formato N bits.' }
    },
    en: {
      summary: 'Scalable N-bit hexadecimal bus input editable on canvas or in the Inspector.',
      howToUse: 'Click to increment by 1 or enter an exact hex literal in the Inspector.',
      pinTips: { out: 'N-bit bus output.' }
    },
    companions: ['HEX_DISPLAY_N', 'NUM_STEPPER', 'HEX_KEY'],
    tags: ['hex', 'bus']
  },
  PULSE_GEN: {
    es: {
      summary: 'Generador de secuencia cíclica de 8 bits que avanza un paso en cada flanco de reloj.',
      howToUse: 'Configura los 8 bits de la trama desde el Inspector y conecta un CLOCK a su entrada.',
      pinTips: { clk: 'Flanco de reloj para avanzar índice', out: 'Bit actual de la secuencia' }
    },
    en: {
      summary: 'Cyclic 8-bit bit-pattern generator advancing one step per clock edge.',
      howToUse: 'Toggle its 8 sequence bits in the Inspector and wire a CLOCK to CLK.',
      pinTips: { clk: 'Rising clock advances sequence index', out: 'Current sequence bit' }
    },
    companions: ['UART_RX', 'SIPO_N', 'CRC8_GEN'],
    tags: ['sequence', 'clock']
  },
  GAMEPAD: {
    es: {
      summary: 'Mando interactivo WASD + Fuego con 5 pines individuales y un bus empaquetado PAD5.',
      howToUse: 'Haz clic en los botones del canvas o usa W/A/S/D y E/J con el foco en el lienzo.',
      pinTips: { bus: 'Bus de 5 bits: bit0=UP, bit1=DN, bit2=LT, bit3=RT, bit4=FIRE.' }
    },
    en: {
      summary: 'Interactive WASD + Fire controller with individual pins and a 5-bit packed PAD5 bus.',
      howToUse: 'Click buttons on canvas or press W/A/S/D + E/J while canvas is focused.',
      pinTips: { bus: '5-bit bus: bit0=UP, bit1=DN, bit2=LT, bit3=RT, bit4=FIRE.' }
    },
    companions: ['RAYCAST_CORE', 'KEYBOARD_ASCII'],
    tags: ['gamepad', 'interactive']
  },
  KEYBOARD_ASCII: {
    es: {
      summary: 'Capturador de teclas ASCII de 8 bits con flag RDY y acuse ACK por reloj.',
      howToUse: 'Pulsa teclas mientras el simulador corre; conecta ACK al reloj si quieres limpiar RDY tras leer.',
      pinTips: { clk: 'Pulso de lectura (ACK)', ascii: 'Código ASCII de 8 bits', ready: '1 cuando hay nueva tecla sin leer' }
    },
    en: {
      summary: '8-bit ASCII keyboard capture unit with RDY flag and clocked ACK handshake.',
      howToUse: 'Type keys while running; wire ACK to clock to clear RDY after consumption.',
      pinTips: { clk: 'Acknowledge clock', ascii: '8-bit ASCII code', ready: '1 while an unread key is buffered' }
    },
    companions: ['LCD_TEXT', 'TEXT_CONSOLE', 'GAMEPAD'],
    tags: ['ascii', 'input']
  },
  NUM_STEPPER: {
    es: {
      summary: 'Selector numérico interactivo con botones rápidos − / + directamente sobre el bloque.',
      howToUse: 'Haz clic en − o + para subir/bajar valor o ajusta el tamaño de bus en el Inspector.',
      pinTips: { out: 'Valor numérico actual de N bits.' }
    },
    en: {
      summary: 'Interactive numeric stepper with direct − / + buttons on the canvas block.',
      howToUse: 'Click − or + on the chip or configure bit width in the Inspector.',
      pinTips: { out: 'Current N-bit unsigned value.' }
    },
    companions: ['DEC_DISPLAY_N', 'HEX_KEY_N', 'SLIDER_ADC'],
    tags: ['stepper', 'bus']
  },
  ROTARY_ENC: {
    es: {
      summary: 'Encoder rotatorio en cuadratura (fases A/B en código Gray de 2 bits) y contador POS de 8 bits.',
      howToUse: 'Gira con los botones − / + en el bloque o Inspector para estudiar cuadratura.',
      pinTips: { a: 'Canal fase A', b: 'Canal fase B (desfase 90°)', pos: 'Posición acumulada 0..255' }
    },
    en: {
      summary: 'Quadrature rotary encoder outputting 90° out-of-phase A/B signals plus 8-bit POS.',
      howToUse: 'Step CCW/CW on the block or Inspector to observe quadrature phase decoding.',
      pinTips: { a: 'Phase A output', b: 'Phase B output (90° shift)', pos: 'Accumulated 8-bit position' }
    },
    companions: ['EDGE_DET', 'UDCOUNTER_4', 'SLIDER_ADC'],
    tags: ['sensor', 'quadrature']
  },
  SLIDER_ADC: {
    es: {
      summary: 'Potenciómetro virtual convertido a señal digital N-bit (simula un conversor ADC).',
      howToUse: 'Mueve el deslizador en el Inspector o haz clic en el bloque para variar PWM, brillo o frecuencia.',
      pinTips: { out: 'Lectura digital proporcional de 0 a 2^N - 1.' }
    },
    en: {
      summary: 'Virtual potentiometer outputting a proportional N-bit digital word (simulated ADC).',
      howToUse: 'Drag the slider in the Inspector or on canvas to drive PWM duty, VUs, or Tone Gen.',
      pinTips: { out: 'Digital reading scaled from 0 to 2^N - 1.' }
    },
    companions: ['PWM_GEN', 'VU_METER_N', 'THERM_ENC_N'],
    tags: ['adc', 'analog']
  },

  // 2. Puertas Lógicas (1-64b)
  BUFFER: {
    es: {
      summary: 'Puerta Buffer (seguidor): copia la señal de entrada hacia la salida con retardo cero de lógica.',
      howToUse: 'Útil para aislar etapas, visualizar señales en buses o convertir a inversor con un clic.',
      pinTips: { in0: 'Señal o bus de entrada', out: 'Salida idéntica a la entrada' }
    },
    en: {
      summary: 'Buffer gate: forwards input signal to output cleanly without inversion.',
      howToUse: 'Useful for fan-out isolation, delay balancing, or clean signal taps.',
      pinTips: { in0: 'Input bit or bus', out: 'Uninverted output' }
    },
    companions: ['NOT', 'TRI_BUFFER', 'PROBE'],
    tags: ['gate', 'combinational']
  },
  NOT: {
    es: {
      summary: 'Inversor lógico bit a bit: convierte 0 en 1 y 1 en 0 en buses de 1 a 64 bits.',
      howToUse: 'En buses multibit realiza complemento a 1 (~A).',
      pinTips: { in0: 'Entrada A', out: 'Negado lógico ¬A' }
    },
    en: {
      summary: 'Bitwise NOT inverter: flips 0↔1 across 1-to-64-bit signals.',
      howToUse: 'Performs bitwise complement (~A) on multi-bit buses.',
      pinTips: { in0: 'Input A', out: 'Bitwise inverse ~A' }
    },
    companions: ['BUFFER', 'ABS_NEG_N', 'NAND'],
    tags: ['gate', 'inverter']
  },
  AND: {
    es: {
      summary: 'Puerta AND (Y lógica): devuelve 1 solo cuando TODAS sus entradas valen 1.',
      howToUse: 'En el Inspector puedes variar entre 2 y 4 entradas y escalarla hasta buses de 64 bits (enmascarado).',
      pinTips: { out: 'Producto lógico A · B (bit a bit en buses).' }
    },
    en: {
      summary: 'AND gate: outputs 1 only when ALL inputs equal 1.',
      howToUse: 'Configure 2–4 inputs and scale up to 64-bit buses for bitwise masking.',
      pinTips: { out: 'Logical product A & B.' }
    },
    companions: ['NAND', 'OR', 'XOR'],
    tags: ['gate', 'boolean']
  },
  NAND: {
    es: {
      summary: 'Puerta universal NAND (NOT-AND): devuelve 0 solo si todas las entradas valen 1.',
      howToUse: 'Es funcionalmente completa: cualquier circuito digital se puede construir solo con puertas NAND.',
      pinTips: { out: 'Negación del producto lógico ¬(A · B).' }
    },
    en: {
      summary: 'Universal NAND gate: outputs 0 only when all inputs are 1.',
      howToUse: 'Functionally complete: every boolean function or latch can be built from NANDs.',
      pinTips: { out: 'Inverted AND ¬(A & B).' }
    },
    companions: ['AND', 'NOR', 'SR_LATCH'],
    tags: ['gate', 'universal']
  },
  OR: {
    es: {
      summary: 'Puerta OR (O inclusiva): devuelve 1 si al menos una entrada vale 1.',
      howToUse: 'Soporta 2–4 entradas y operación bit a bit de 1 a 64 bits para combinar banderas o máscaras.',
      pinTips: { out: 'Suma lógica A | B.' }
    },
    en: {
      summary: 'Inclusive OR gate: outputs 1 if at least one input is 1.',
      howToUse: 'Supports 2–4 inputs and 1–64-bit bitwise operations for flag merging.',
      pinTips: { out: 'Bitwise OR A | B.' }
    },
    companions: ['NOR', 'AND', 'XOR'],
    tags: ['gate', 'boolean']
  },
  NOR: {
    es: {
      summary: 'Puerta universal NOR (NOT-OR): devuelve 1 únicamente cuando TODAS las entradas son 0.',
      howToUse: 'Útil como detector de cero (zero-detect) o base de latches SR.',
      pinTips: { out: '1 solo si todas las entradas están a 0.' }
    },
    en: {
      summary: 'Universal NOR gate: outputs 1 only when ALL inputs are 0.',
      howToUse: 'Commonly used for zero detection and cross-coupled SR latches.',
      pinTips: { out: '1 only when all inputs are 0.' }
    },
    companions: ['OR', 'NAND', 'SR_LATCH'],
    tags: ['gate', 'universal']
  },
  XOR: {
    es: {
      summary: 'Puerta OR Exclusiva (XOR): devuelve 1 cuando sus entradas difieren (paridad impar).',
      howToUse: 'Pilar fundamental de sumadores binarios, comparadores de diferencia, cifrado y CRC.',
      pinTips: { out: 'Suma módulo 2 (A ⊕ B).' }
    },
    en: {
      summary: 'Exclusive-OR (XOR) gate: outputs 1 when an odd number of inputs are 1.',
      howToUse: 'Core building block of binary adders, parity generators, comparators, and CRCs.',
      pinTips: { out: 'Modulo-2 sum A ^ B.' }
    },
    companions: ['XNOR', 'HALF_ADDER', 'PARITY_N'],
    tags: ['gate', 'parity']
  },
  XNOR: {
    es: {
      summary: 'Puerta de equivalencia XNOR: devuelve 1 cuando las entradas son iguales.',
      howToUse: 'Funciona como comparador de igualdad de 1 bit o detector de coincidencia bit a bit.',
      pinTips: { out: '1 cuando los bits coinciden (¬(A ⊕ B)).' }
    },
    en: {
      summary: 'Equivalence XNOR gate: outputs 1 when bits match.',
      howToUse: 'Acts as a single-bit equality comparator or inverted XOR.',
      pinTips: { out: '1 when bits are equal (~(A ^ B)).' }
    },
    companions: ['XOR', 'COMP_2', 'OR'],
    tags: ['gate', 'equality']
  },
  MAJ3: {
    es: {
      summary: 'Puerta Mayoría 3: la salida copia el valor que aparece al menos 2 veces entre A, B y C.',
      howToUse: 'Usada en el cálculo del acarreo (Cout) del Full Adder y en sistemas tolerantes a fallos (TMR).',
      pinTips: { out: '(A&B) | (B&C) | (A&C).' }
    },
    en: {
      summary: '3-input Majority voter: outputs 1 if at least 2 of A, B, C are 1.',
      howToUse: 'Matches the carry-out logic of a Full Adder and Triple Modular Redundancy.',
      pinTips: { out: '(A&B) | (B&C) | (A&C).' }
    },
    companions: ['FULL_ADDER', 'AND', 'XOR'],
    tags: ['gate', 'majority']
  },
  TRI_BUFFER: {
    es: {
      summary: 'Buffer Tri-Estado con control OE: deja pasar la señal si OE=1 o pasa a Alta Impedancia (Z) si OE=0.',
      howToUse: 'Permite compartir un mismo bus entre múltiples emisores siempre que solo uno tenga OE=1.',
      pinTips: { oe: 'Output Enable (1=activo, 0=Z)', out: 'Salida o alta impedancia Z' }
    },
    en: {
      summary: 'Tri-state buffer: passes input when OE=1, enters High-Impedance (Z) when OE=0.',
      howToUse: 'Lets multiple drivers share a bus safely as long as only one has OE=1.',
      pinTips: { oe: 'Output Enable (1=drive, 0=Z)', out: 'Driven signal or Z' }
    },
    companions: ['BUFFER', 'MUX_2', 'CROSSBAR_2X2'],
    tags: ['tristate', 'bus']
  },

  // 3. Buses, Splitters y Túneles
  TUNNEL: {
    es: {
      summary: 'Túnel inalámbrico por etiqueta: transmite cables o buses de hasta 64 bits sin cruzar líneas.',
      howToUse: 'Usa el mismo Tag en un túnel TX (Emisor) y uno o varios túneles RX (Receptor).',
      pinTips: { in0: 'Entrada en modo TX (out)', out: 'Salida recibida en modo RX (in)' }
    },
    en: {
      summary: 'Wireless named signal tunnel: carries 1–64-bit nets cleanly across large schematics.',
      howToUse: 'Match the Tag name between one TX emitter tunnel and any RX receiver tunnels.',
      pinTips: { in0: 'Driven net in TX mode', out: 'Received net in RX mode' }
    },
    companions: ['SPLITTER', 'MERGER', 'PROBE'],
    tags: ['routing', 'wireless']
  },
  SPLITTER: {
    es: {
      summary: 'Divisor de bus (N bits → cables/sub-buses): separa un bus ancho en partes configurables.',
      howToUse: 'En el Inspector escribe el reparto (ej: "1,1,1,1" o "8,8") para personalizar las salidas.',
      pinTips: { bus: 'Bus de entrada completo', p0: 'Bits inferiores (LSB primero)' }
    },
    en: {
      summary: 'Bus splitter (N bits → slices): breaks a wide bus into individual bits or narrower sub-buses.',
      howToUse: 'Enter bit partitions in the Inspector (e.g. "4,4" or "1,1,1,1").',
      pinTips: { bus: 'Full input bus', p0: 'Lowest bit slice (LSB first)' }
    },
    companions: ['MERGER', 'BUS_SLICE', 'BUS_UNPACK4'],
    tags: ['bus', 'fanout']
  },
  MERGER: {
    es: {
      summary: 'Unificador de bus (cables/sub-buses → N bits): compañero inverso del Divisor (SPLITTER).',
      howToUse: 'Conecta bits individuales o bytes en sus entradas p0..pN para construir una palabra única.',
      pinTips: { p0: 'Parte menos significativa (LSB)', bus: 'Bus combinado de salida' }
    },
    en: {
      summary: 'Bus joiner (slices → N bits): inverse companion of SPLITTER.',
      howToUse: 'Feed individual bits or sub-buses into p0..pN to pack a single wide bus.',
      pinTips: { p0: 'Least-significant chunk', bus: 'Combined N-bit output bus' }
    },
    companions: ['SPLITTER', 'BUS_PACK4', 'BIT_EXTEND'],
    tags: ['bus', 'join']
  },
  BUS_SLICE: {
    es: {
      summary: 'Extractor de rango [HI:LO]: extrae una ventana contigua de bits de cualquier bus.',
      howToUse: 'Fija los índices HI y LO en el Inspector (por ejemplo [15:8] para obtener el byte alto).',
      pinTips: { in0: 'Bus origen de N bits', out: 'Sub-bus extraído de ancho HI-LO+1' }
    },
    en: {
      summary: 'Bit-range extractor [HI:LO]: slices a contiguous window of bits from an N-bit bus.',
      howToUse: 'Set HI and LO indices in the Inspector (e.g. [15:8] to grab the upper byte).',
      pinTips: { in0: 'Source N-bit bus', out: 'Extracted slice (HI-LO+1 bits)' }
    },
    companions: ['BIT_EXTEND', 'SPLITTER', 'SHIFTER_N'],
    tags: ['bus', 'slice']
  },
  BIT_EXTEND: {
    es: {
      summary: 'Extensor de ancho hacia buses mayores (Zero-Extend o Sign-Extend en complemento a 2).',
      howToUse: 'Activa "Modo con Signo" en el Inspector para replicar el bit de signo al ampliar de 8b→16b o 16b→32b.',
      pinTips: { in0: 'Bus estrecho de entrada', out: 'Bus ampliado de N bits' }
    },
    en: {
      summary: 'Bit-width extender supporting both Zero-Extension and Two’s-Complement Sign-Extension.',
      howToUse: 'Enable Signed Mode in the Inspector to preserve negative numbers when widening buses.',
      pinTips: { in0: 'Narrow input bus', out: 'Widened N-bit output bus' }
    },
    companions: ['BUS_SLICE', 'MERGER'],
    tags: ['bus', 'extension']
  },
  CROSSBAR_2X2: {
    es: {
      summary: 'Matriz conmutadora 2×2: enruta A→Y0, B→Y1 o los intercambia (A→Y1, B→Y0) si SWAP=1.',
      howToUse: 'Muy útil para ordenar redes de interconexión, doble buffering o swapping de buses.',
      pinTips: { swap: '0 = directo, 1 = cruzado', y0: 'Canal de salida 0', y1: 'Canal de salida 1' }
    },
    en: {
      summary: '2×2 crossbar switch: passes A→Y0, B→Y1 directly when SWAP=0 or swaps them when SWAP=1.',
      howToUse: 'Great for sorting networks, dual-channel routing, and register swapping.',
      pinTips: { swap: '0 = pass-through, 1 = swap', y0: 'Output channel 0', y1: 'Output channel 1' }
    },
    companions: ['MUX_2', 'DEMUX_2', 'PRIORITY_ARB'],
    tags: ['routing', 'switch']
  },
  PRIORITY_ARB: {
    es: {
      summary: 'Árbitro de prioridad de 4 vías (R0 > R1 > R2 > R3): concede paso único al solicitante prioritario.',
      howToUse: 'Asegura que solo una línea Gi valga 1 a la vez; indica además ID(2) y bit válido V.',
      pinTips: { r0: 'Petición de mayor prioridad', g0: 'Concesión exclusiva 0', idx: 'Índice ganador 0..3' }
    },
    en: {
      summary: '4-way fixed priority arbiter (R0 highest): grants exclusive access to one requester.',
      howToUse: 'Ensures mutual exclusion on shared buses; outputs winning grant Gi, ID(2), and V.',
      pinTips: { r0: 'Highest-priority request', g0: 'Exclusive grant 0', idx: 'Winner index 0..3' }
    },
    companions: ['ENC_4TO2', 'CROSSBAR_2X2', 'TRI_BUFFER'],
    tags: ['arbiter', 'bus']
  },
  BUS_PACK4: {
    es: {
      summary: 'Empaquetador 4→1: concatena cuatro buses de ancho N en un único bus ancho (hasta 64 bits).',
      howToUse: 'Su compañero inverso exacto es BUS_UNPACK4. Útil para empaquetar RGBA, instrucciones o palabras de 64b.',
      pinTips: { i0: 'Campo menos significativo [N-1:0]', out: 'Bus empaquetado de 4·N bits' }
    },
    en: {
      summary: '4→1 bus packer: concatenates four N-bit inputs into one wider bus (up to 64 bits).',
      howToUse: 'Exact inverse companion of BUS_UNPACK4 for packing fields or instruction words.',
      pinTips: { i0: 'Least-significant field', out: 'Packed 4×N bus' }
    },
    companions: ['BUS_UNPACK4', 'MERGER', 'SPLITTER'],
    tags: ['bus', 'pack']
  },
  BUS_UNPACK4: {
    es: {
      summary: 'Desempaquetador 1→4: divide un bus ancho en cuatro canales uniformes de N bits.',
      howToUse: 'Compañero inverso de BUS_PACK4 para decodificar campos de palabras empaquetadas.',
      pinTips: { in0: 'Bus empaquetado de entrada', o0: 'Campo 0 (bits más bajos)' }
    },
    en: {
      summary: '1→4 bus unpacker: splits a wide bus into four equal N-bit output lanes.',
      howToUse: 'Inverse companion of BUS_PACK4 for extracting packed instruction or pixel fields.',
      pinTips: { in0: 'Packed input bus', o0: 'Lane 0 (lowest bits)' }
    },
    companions: ['BUS_PACK4', 'SPLITTER', 'BUS_SLICE'],
    tags: ['bus', 'unpack']
  },

  // 4. Aritmética y ALU
  HALF_ADDER: {
    es: {
      summary: 'Semisumador binario de 1 bit: calcula Suma (A⊕B) y Acarreo (A·B) sin acarreo de entrada.',
      howToUse: 'Es la primera etapa de cualquier sumador de múltiples bits.',
      pinTips: { s: 'Bit de suma (A ⊕ B)', c: 'Acarreo generado (A & B)' }
    },
    en: {
      summary: '1-bit Half Adder: computes Sum (A^B) and Carry (A&B) with no carry-in.',
      howToUse: 'Use for the least-significant bit of a ripple-carry adder or single-bit addition.',
      pinTips: { s: 'Sum bit (A ^ B)', c: 'Carry out (A & B)' }
    },
    companions: ['FULL_ADDER', 'XOR', 'ADDER_4'],
    tags: ['adder', 'arithmetic']
  },
  FULL_ADDER: {
    es: {
      summary: 'Sumador completo de 1 bit con acarreo de entrada (Cin): suma A + B + Cin.',
      howToUse: 'Encadena Cout → Cin entre varios Full Adders para construir tu propio sumador de N bits.',
      pinTips: { cin: 'Acarreo entrante', s: 'Suma de 1 bit', cout: 'Acarreo saliente' }
    },
    en: {
      summary: '1-bit Full Adder with Carry-in: computes A + B + Cin.',
      howToUse: 'Chain Cout → Cin across stages to build ripple-carry adders of any width.',
      pinTips: { cin: 'Carry in', s: 'Sum bit', cout: 'Carry out' }
    },
    companions: ['HALF_ADDER', 'ADDER_4', 'MAJ3'],
    tags: ['adder', 'arithmetic']
  },
  ADDER_4: {
    es: {
      summary: 'Sumador paralelo de 4 bits por pines discretos (A3..A0 + B3..B0 + Cin).',
      howToUse: 'Ideal para aprender aritmética pin a pin con HEX_KEY y HEX_DISPLAY.',
      pinTips: { cin: 'Acarreo de entrada', cout: 'Desbordamiento bit 4' }
    },
    en: {
      summary: 'Discrete-pin 4-bit parallel adder (A3..A0 + B3..B0 + Cin).',
      howToUse: 'Great for learning bit-level addition with HEX_KEY and HEX_DISPLAY.',
      pinTips: { cin: 'Carry in', cout: 'Carry out / overflow' }
    },
    companions: ['ADDER_N', 'FULL_ADDER', 'ALU_4'],
    tags: ['adder', '4-bit']
  },
  ADDER_N: {
    es: {
      summary: 'Sumador de bus (4–64 bits): calcula Y = A + B + Cin y genera flag Cout.',
      howToUse: 'Su compañero inverso aritmético es SUB_N. Escálalo en el Inspector según tu bus.',
      pinTips: { cin: 'Acarreo entrante (0 ó 1)', y: 'Resultado N bits', cout: 'Acarreo de salida' }
    },
    en: {
      summary: 'N-bit bus adder (4–64b): computes Y = A + B + Cin with Cout flag.',
      howToUse: 'Arithmetic inverse companion of SUB_N.',
      pinTips: { cin: 'Carry input', y: 'N-bit sum', cout: 'Carry out flag' }
    },
    companions: ['SUB_N', 'SAT_ADDER_N', 'ALU_N'],
    tags: ['adder', 'bus']
  },
  SUB_N: {
    es: {
      summary: 'Restador de bus (4–64 bits): calcula Y = A − B − Bin (donde Cout actúa como Borrow).',
      howToUse: 'Compañero inverso de ADDER_N; útil para diferencias de direcciones y contadores regresivos.',
      pinTips: { cin: 'Préstamo entrante (Borrow-in)', y: 'Diferencia A − B', cout: '1 si A − B − Bin < 0 (underflow)' }
    },
    en: {
      summary: 'N-bit bus subtractor (4–64b): computes Y = A − B − Bin with borrow flag.',
      howToUse: 'Inverse companion of ADDER_N for signed/unsigned differences.',
      pinTips: { cin: 'Borrow input', y: 'N-bit difference', cout: '1 on borrow / underflow' }
    },
    companions: ['ADDER_N', 'ABS_NEG_N', 'ALU_N'],
    tags: ['subtractor', 'bus']
  },
  INC_DEC_N: {
    es: {
      summary: 'Incrementador / Decrementador combinacional: suma o resta STEP (1 por defecto) a A.',
      howToUse: 'Con SUB=0 suma +STEP; con SUB=1 resta −STEP. Muy práctico para saltos de PC (PC+1).',
      pinTips: { step: 'Paso de salto (0 → 1 por defecto)', sub: '0=INC (+), 1=DEC (−)' }
    },
    en: {
      summary: 'Combinational Increment / Decrement unit: adds or subtracts STEP (default 1) from A.',
      howToUse: 'SUB=0 increments, SUB=1 decrements. Ideal for program counter stepping.',
      pinTips: { step: 'Step amount (0 defaults to 1)', sub: '0=INC (+), 1=DEC (−)' }
    },
    companions: ['ADDER_N', 'SUB_N', 'COUNTER_N'],
    tags: ['increment', 'decrement']
  },
  ABS_NEG_N: {
    es: {
      summary: 'Transformador de bus: OP=0 Negación (−A), OP=1 Valor Absoluto |A|, OP=2 Bit-Reverse, OP=3 Byte-Swap.',
      howToUse: 'Activa la operación deseada en OP(2) para manipular signo o endianness.',
      pinTips: { op: '0: −A, 1: |A|, 2: Invertir bits, 3: Endian swap', y: 'Palabra transformada' }
    },
    en: {
      summary: 'Bus unary transform: OP=0 Negate (−A), OP=1 Abs |A|, OP=2 Bit-Reverse, OP=3 Byte-Swap.',
      howToUse: 'Select OP(2) to negate two’s complement values or swap bit/byte order.',
      pinTips: { op: '0: −A, 1: |A|, 2: Bit-Rev, 3: Byte-Swap', y: 'Transformed output' }
    },
    companions: ['NOT', 'SUB_N', 'SHIFTER_N'],
    tags: ['negate', 'abs', 'endian']
  },
  MIN_MAX_N: {
    es: {
      summary: 'Selector simultáneo de Mínimo y Máximo entre A y B (con o sin signo).',
      howToUse: 'Activa Modo con Signo en el Inspector para datos en complemento a 2.',
      pinTips: { min: 'Menor valor entre A y B', max: 'Mayor valor entre A y B' }
    },
    en: {
      summary: 'Simultaneous Minimum and Maximum selector across A and B (signed or unsigned).',
      howToUse: 'Toggle Signed Mode in the Inspector for two’s-complement inputs.',
      pinTips: { min: 'Smaller of A and B', max: 'Larger of A and B' }
    },
    companions: ['COMP_N', 'COMP_WIN_N', 'CROSSBAR_2X2'],
    tags: ['min', 'max', 'sort']
  },
  POPCOUNT_N: {
    es: {
      summary: 'Analizador de bits: cuenta unos activos (POP), ceros a la izquierda (CLZ) y derecha (CTZ).',
      howToUse: 'Útil para calcular distancias Hamming, normalización de coma flotante y prioridad.',
      pinTips: { pop: 'Cantidad de bits a 1', clz: 'Leading zeros', ctz: 'Trailing zeros' }
    },
    en: {
      summary: 'Bit analyzer computing Population Count (1s), Count Leading Zeros (CLZ), and Trailing Zeros (CTZ).',
      howToUse: 'Used for Hamming weight, priority encoding, and floating-point normalization.',
      pinTips: { pop: 'Number of set bits', clz: 'Leading zeros', ctz: 'Trailing zeros' }
    },
    companions: ['PARITY_N', 'ENC_32TO5', 'SHIFTER_N'],
    tags: ['popcount', 'clz']
  },
  MULT_2X2: {
    es: {
      summary: 'Multiplicador combinacional de 2×2 bits con resultado de 4 bits (0..9).',
      howToUse: 'Excelente bloque didáctico para entender productos parciales en hardware.',
      pinTips: { a0: 'Bit 0 de A', b0: 'Bit 0 de B', p3: 'MSB del producto de 4b' }
    },
    en: {
      summary: 'Discrete 2×2-bit combinational multiplier producing a 4-bit product (0..9).',
      howToUse: 'Great educational block for studying partial products and array multipliers.',
      pinTips: { a0: 'LSB of A', b0: 'LSB of B', p3: 'MSB of 4-bit product' }
    },
    companions: ['MULT_N', 'ADDER_4'],
    tags: ['multiplier', '4-bit']
  },
  MULT_N: {
    es: {
      summary: 'Multiplicador N×N bits (4–64b): entrega parte baja P(N) y parte alta HI(N) del producto doble.',
      howToUse: 'Compañero aritmético de DIV_N. Admite Modo con Signo en el Inspector.',
      pinTips: { p: 'Bits bajos [N-1:0] del producto', hi: 'Bits altos [2N-1:N]' }
    },
    en: {
      summary: 'N×N-bit multiplier (4–64b): outputs lower P(N) and upper HI(N) halves of the 2N product.',
      howToUse: 'Arithmetic companion to DIV_N; supports Signed Mode in the Inspector.',
      pinTips: { p: 'Low product word', hi: 'High product word' }
    },
    companions: ['DIV_N', 'MAC_N', 'SQRT_N'],
    tags: ['multiplier', 'bus']
  },
  DIV_N: {
    es: {
      summary: 'Divisor entero y módulo N-bit: calcula cociente Q = A ÷ B y resto R = A mod B.',
      howToUse: 'Si B = 0, devuelve todo unos en Q y A en R sin colgar el circuito. Compañero de MULT_N.',
      pinTips: { q: 'Cociente entero A ÷ B', r: 'Resto / módulo A % B' }
    },
    en: {
      summary: 'N-bit integer divider & modulo: outputs quotient Q = A ÷ B and remainder R = A mod B.',
      howToUse: 'Companion inverse to MULT_N; division by 0 safely returns all-ones in Q.',
      pinTips: { q: 'Integer quotient A ÷ B', r: 'Remainder A % B' }
    },
    companions: ['MULT_N', 'SQRT_N', 'MOD_COUNTER_N'],
    tags: ['divider', 'modulo']
  },
  SHIFTER_N: {
    es: {
      summary: 'Barrel Shifter de 1 ciclo: LSL (0), LSR (1), ASR con signo (2), rotación izquierda ROL (3) y derecha ROR (4).',
      howToUse: 'Selecciona modo en OP(3) y cantidad de bits a mover en SH(6).',
      pinTips: { sh: 'Desplazamiento en bits', op: '0:LSL, 1:LSR, 2:ASR, 3:ROL, 4:ROR', y: 'Bus desplazado' }
    },
    en: {
      summary: 'Single-cycle Barrel Shifter supporting LSL(0), LSR(1), ASR(2), ROL(3), and ROR(4).',
      howToUse: 'Select shift mode via OP(3) and shift count via SH(6).',
      pinTips: { sh: 'Shift count', op: '0:LSL, 1:LSR, 2:ASR, 3:ROL, 4:ROR', y: 'Shifted bus' }
    },
    companions: ['SHIFT_REG_N', 'ALU_N', 'BUS_SLICE'],
    tags: ['shifter', 'barrel']
  },
  ALU_4: {
    es: {
      summary: 'ALU didáctica de 4 bits con pines individuales, selector S2..S0 (8 operaciones), Carry y Zero.',
      howToUse: 'Ideal para experimentar con los 8 códigos de operación (ADD, SUB, AND, OR, XOR, NOT, INC, SHL).',
      pinTips: { s0: 'Bit 0 de opcode (S2..S0)', cout: 'Acarreo', z: '1 si resultado = 0' }
    },
    en: {
      summary: 'Educational 4-bit ALU with discrete pins, S2..S0 opcode (8 ops), Carry, and Zero flags.',
      howToUse: 'Perfect for hands-on CPU exercises (ADD, SUB, AND, OR, XOR, NOT, INC, SHL).',
      pinTips: { s0: 'Opcode bit 0', cout: 'Carry out', z: 'Zero flag' }
    },
    companions: ['ALU_N', 'ADDER_4', 'REG_4'],
    tags: ['alu', '4-bit']
  },
  ALU_N: {
    es: {
      summary: 'Unidad Aritmético-Lógica completa de 4 a 64 bits con 16 operaciones y 4 flags (Z, C, N, V).',
      howToUse: 'OP(4): 0 ADD, 1 SUB, 2 AND, 3 OR, 4 XOR, 5 NOT, 6 INC, 7 DEC, 8 SHL, 9 SHR, 10 ASR, 11 MUL, 12 SLT, 13 NEG, 14 A, 15 B.',
      pinTips: { op: 'Código de operación de 4 bits (0..15)', z: 'Zero', cout: 'Carry', neg: 'Negativo', ovf: 'Overflow con signo' }
    },
    en: {
      summary: 'Full 4-to-64-bit ALU with 16 opcodes and Z, C, N, V processor status flags.',
      howToUse: 'OP(4): 0 ADD, 1 SUB, 2 AND, 3 OR, 4 XOR, 5 NOT, 6 INC, 7 DEC, 8 SHL, 9 SHR, 10 ASR, 11 MUL, 12 SLT, 13 NEG, 14 A, 15 B.',
      pinTips: { op: '4-bit opcode (0..15)', z: 'Zero flag', cout: 'Carry flag', neg: 'Negative flag', ovf: 'Signed overflow' }
    },
    companions: ['REG_FILE_N', 'REG_N', 'ALU_4'],
    tags: ['alu', 'cpu']
  },
  COMP_2: {
    es: {
      summary: 'Comparador discreto de 2 bits que evalúa A > B, A = B y A < B simultáneamente.',
      howToUse: 'Alimenta A1..A0 y B1..B0 para encender una de las tres salidas mutuamente excluyentes.',
      pinTips: { gt: '1 si A > B', eq: '1 si A == B', lt: '1 si A < B' }
    },
    en: {
      summary: 'Discrete 2-bit magnitude comparator outputting A > B, A = B, and A < B.',
      howToUse: 'Connect A and B bits to compare small nibbles directly.',
      pinTips: { gt: '1 when A > B', eq: '1 when A == B', lt: '1 when A < B' }
    },
    companions: ['COMP_4', 'COMP_N', 'XNOR'],
    tags: ['comparator']
  },
  COMP_4: {
    es: {
      summary: 'Comparador de magnitud de 4 bits con pines individuales (A3..A0 vs B3..B0).',
      howToUse: 'Útil para activar saltos condicionales o umbrales sobre contadores de 4 bits.',
      pinTips: { gt: 'A > B', eq: 'A == B', lt: 'A < B' }
    },
    en: {
      summary: '4-bit discrete-pin magnitude comparator (A3..A0 vs B3..B0).',
      howToUse: 'Drive conditional logic or threshold alarms from 4-bit counters.',
      pinTips: { gt: 'A > B', eq: 'A == B', lt: 'A < B' }
    },
    companions: ['COMP_N', 'COMP_2', 'ADDER_4'],
    tags: ['comparator', '4-bit']
  },
  COMP_N: {
    es: {
      summary: 'Comparador de bus de 4 a 64 bits con soporte opcional de complemento a 2 (con signo).',
      howToUse: 'Activa "Modo con Signo" en el Inspector cuando compares enteros negativos.',
      pinTips: { gt: 'A > B', eq: 'A == B', lt: 'A < B' }
    },
    en: {
      summary: '4-to-64-bit bus comparator with optional signed two’s-complement mode.',
      howToUse: 'Toggle Signed Mode in the Inspector when comparing signed numbers.',
      pinTips: { gt: 'A > B', eq: 'A == B', lt: 'A < B' }
    },
    companions: ['COMP_WIN_N', 'MIN_MAX_N', 'ALU_N'],
    tags: ['comparator', 'bus']
  },
  MAC_N: {
    es: {
      summary: 'Unidad DSP Multiply-Accumulate: en cada flanco de reloj acumula ACC ← ACC + (A × B).',
      howToUse: 'Conecta EN=1 y CLK para filtros digitales FIR/productos escalares; CLR reinicia el acumulador.',
      pinTips: { acc: 'Acumulador registrado', ovf: 'Desbordamiento aritmético', clr: 'Limpiar acumulador' }
    },
    en: {
      summary: 'DSP Multiply-Accumulate engine: computes ACC ← ACC + (A × B) on rising clock edges.',
      howToUse: 'Drive EN=1 and CLK for FIR filters and dot products; CLR resets accumulator.',
      pinTips: { acc: 'Registered accumulator', ovf: 'Arithmetic overflow', clr: 'Clear accumulator' }
    },
    companions: ['MULT_N', 'SAT_ADDER_N', 'FIFO_N'],
    tags: ['dsp', 'mac']
  },
  SAT_ADDER_N: {
    es: {
      summary: 'Sumador saturado: en vez de hacer wrap-around al desbordar, clava el resultado al máximo/mínimo.',
      howToUse: 'Imprescindible en audio digital, brillo VGA y DSP para evitar clics o saltos bruscos.',
      pinTips: { s: 'Suma saturada al rango', sat: '1 si hubo saturación (clamp)' }
    },
    en: {
      summary: 'Saturating adder: clamps overflowing sums at the boundary instead of wrapping around.',
      howToUse: 'Prevents wrap-around glitches in audio mixing, pixel brightness, and DSP.',
      pinTips: { s: 'Clamped sum', sat: '1 when saturated' }
    },
    companions: ['ADDER_N', 'MAC_N', 'VU_METER_N'],
    tags: ['dsp', 'saturation']
  },
  SQRT_N: {
    es: {
      summary: 'Raíz cuadrada entera √N combinacional exacta con resto REM = X − √X².',
      howToUse: 'Calcula distancias euclidianas y radios de colisión directamente por hardware sin CPU.',
      pinTips: { root: 'Parte entera ⌊√X⌋', rem: 'Residuo X − root²' }
    },
    en: {
      summary: 'Combinational integer square-root unit returning floor(√X) and exact remainder REM.',
      howToUse: 'Compute Euclidean distances or collision radii in pure combinational hardware.',
      pinTips: { root: 'Integer root ⌊√X⌋', rem: 'Remainder X − root²' }
    },
    companions: ['MULT_N', 'DIV_N', 'LUT_TRIG'],
    tags: ['math', 'sqrt']
  },
  COMP_WIN_N: {
    es: {
      summary: 'Comparador de ventana [LO..HI]: indica al instante si X está dentro, por debajo (<LO) o por encima (>HI).',
      howToUse: 'Perfecto para validar rangos de temperatura, frecuencias audibles o coordenadas de pantalla.',
      pinTips: { inw: '1 si LO ≤ X ≤ HI', below: '1 si X < LO', above: '1 si X > HI' }
    },
    en: {
      summary: 'Window comparator [LO..HI]: checks if X lies inside the range, below LO, or above HI.',
      howToUse: 'Ideal for bounds checking, sensor thresholds, or coordinate clipping.',
      pinTips: { inw: '1 when LO ≤ X ≤ HI', below: '1 when X < LO', above: '1 when X > HI' }
    },
    companions: ['COMP_N', 'MIN_MAX_N', 'SLIDER_ADC'],
    tags: ['comparator', 'range']
  },

  // 5. MUX, DEMUX y Códigos
  MUX_2: {
    es: {
      summary: 'Multiplexor 2:1 (1–64b): elige si pasa D0 (S0=0) o D1 (S0=1) hacia Y.',
      howToUse: 'Compañero inverso de DEMUX_2. Base de selección condicional y registros con carga.',
      pinTips: { s0: 'Selector (0→D0, 1→D1)', y: 'Dato elegido' }
    },
    en: {
      summary: '2:1 Multiplexer (1–64b): routes D0 (when S0=0) or D1 (when S0=1) to output Y.',
      howToUse: 'Inverse companion of DEMUX_2 for conditional bus selection.',
      pinTips: { s0: 'Select line', y: 'Selected output' }
    },
    companions: ['DEMUX_2', 'MUX_4', 'CROSSBAR_2X2'],
    tags: ['mux', 'plexer']
  },
  DEMUX_2: {
    es: {
      summary: 'Demultiplexor 1:2 (1–64b): enruta la entrada IN hacia Y0 (S0=0) o hacia Y1 (S0=1).',
      howToUse: 'Compañero inverso de MUX_2 para distribuir un flujo único hacia distintos destinos.',
      pinTips: { din: 'Dato de entrada', s0: 'Destino (0→Y0, 1→Y1)' }
    },
    en: {
      summary: '1:2 Demultiplexer (1–64b): steers input IN to either Y0 (S0=0) or Y1 (S0=1).',
      howToUse: 'Inverse companion of MUX_2 for distributing one source to two destinations.',
      pinTips: { din: 'Data input', s0: 'Destination select' }
    },
    companions: ['MUX_2', 'DEMUX_4', 'DEC_2TO4'],
    tags: ['demux', 'plexer']
  },
  MUX_4: {
    es: {
      summary: 'Multiplexor 4:1 (1–64b): selecciona una de las 4 entradas D0..D3 según el código binario S1,S0.',
      howToUse: 'Compañero inverso de DEMUX_4. Combínalo con varios registros para bancos seleccionables.',
      pinTips: { s0: 'Bit bajo del selector', s1: 'Bit alto del selector', y: 'Salida elegida' }
    },
    en: {
      summary: '4:1 Multiplexer (1–64b): picks one of D0..D3 using binary select lines S1,S0.',
      howToUse: 'Inverse companion of DEMUX_4.',
      pinTips: { s0: 'Select LSB', s1: 'Select MSB', y: 'Selected output' }
    },
    companions: ['DEMUX_4', 'MUX_2', 'MUX_8'],
    tags: ['mux', 'plexer']
  },
  DEMUX_4: {
    es: {
      summary: 'Demultiplexor 1:4 (1–64b): envía DIN a una de las 4 salidas Y0..Y3 y mantiene las demás a 0.',
      howToUse: 'Compañero inverso de MUX_4.',
      pinTips: { din: 'Canal de entrada', s0: 'Bit 0 selector', s1: 'Bit 1 selector' }
    },
    en: {
      summary: '1:4 Demultiplexer (1–64b): forwards DIN to Y0..Y3 based on S1,S0.',
      howToUse: 'Inverse companion of MUX_4.',
      pinTips: { din: 'Data input', s0: 'Select LSB', s1: 'Select MSB' }
    },
    companions: ['MUX_4', 'DEMUX_2', 'DEMUX_8'],
    tags: ['demux', 'plexer']
  },
  MUX_8: {
    es: {
      summary: 'Multiplexor 8:1 escalable hasta 64 bits con selector de 3 bits (S2..S0).',
      howToUse: 'Úsalo para leer 8 fuentes o tablas de verdad de 3 variables; inverso de DEMUX_8.',
      pinTips: { s0: 'Selector S0..S2 (0..7)', y: 'Canal seleccionado' }
    },
    en: {
      summary: '8:1 Multiplexer (1–64b) driven by 3 select bits (S2..S0).',
      howToUse: 'Inverse companion of DEMUX_8; great for 3-variable LUT logic.',
      pinTips: { s0: 'Select S0..S2', y: 'Selected output' }
    },
    companions: ['DEMUX_8', 'MUX_4', 'MUX_16'],
    tags: ['mux', 'plexer']
  },
  DEMUX_8: {
    es: {
      summary: 'Demultiplexor 1:8 escalable hasta 64 bits: compañero inverso de MUX_8.',
      howToUse: 'Distribuye un bus o señal de Write-Enable hacia 8 módulos distintos.',
      pinTips: { din: 'Entrada común', s0: 'Selector 3 bits (0..7)' }
    },
    en: {
      summary: '1:8 Demultiplexer (1–64b): inverse companion of MUX_8.',
      howToUse: 'Steer one data stream or write-enable pulse across 8 banks.',
      pinTips: { din: 'Common input', s0: '3-bit select (0..7)' }
    },
    companions: ['MUX_8', 'DEMUX_4', 'DEMUX_16'],
    tags: ['demux', 'plexer']
  },
  MUX_16: {
    es: {
      summary: 'Multiplexor 16:1 (1–64b) con 4 bits de selección (S3..S0).',
      howToUse: 'Compañero inverso de DEMUX_16.',
      pinTips: { s0: 'Selector 4 bits (0..15)', y: 'Salida seleccionada' }
    },
    en: {
      summary: '16:1 Multiplexer (1–64b) with 4 select bits (S3..S0).',
      howToUse: 'Inverse companion of DEMUX_16.',
      pinTips: { s0: '4-bit select', y: 'Selected output' }
    },
    companions: ['DEMUX_16', 'MUX_8', 'MUX_32'],
    tags: ['mux', 'plexer']
  },
  DEMUX_16: {
    es: {
      summary: 'Demultiplexor 1:16 (1–64b) con 4 bits de dirección; compañero inverso de MUX_16.',
      howToUse: 'Enruta datos a cualquiera de 16 periféricos o registros.',
      pinTips: { din: 'Entrada', s0: 'Selector 0..15' }
    },
    en: {
      summary: '1:16 Demultiplexer (1–64b): inverse companion of MUX_16.',
      howToUse: 'Route one input stream to any of 16 banks.',
      pinTips: { din: 'Data input', s0: '4-bit address' }
    },
    companions: ['MUX_16', 'DEMUX_8', 'DEMUX_32'],
    tags: ['demux', 'plexer']
  },
  MUX_32: {
    es: {
      summary: 'Multiplexor masivo 32:1 (1–64b) con selector binario de 5 bits (S4..S0).',
      howToUse: 'Compañero inverso de DEMUX_32. Ideal para bancos de 32 escenas o registros grandes.',
      pinTips: { s0: 'Selector 5 bits (0..31)', y: 'Salida elegida' }
    },
    en: {
      summary: '32:1 Multiplexer (1–64b) with 5-bit binary select (S4..S0).',
      howToUse: 'Inverse companion of DEMUX_32 for large register banks.',
      pinTips: { s0: '5-bit select', y: 'Selected output' }
    },
    companions: ['DEMUX_32', 'MUX_16', 'ENC_32TO5'],
    tags: ['mux', '32']
  },
  DEMUX_32: {
    es: {
      summary: 'Demultiplexor 1:32 (1–64b): compañero inverso de MUX_32.',
      howToUse: 'Activa o distribuye señal hacia 32 salidas según S4..S0.',
      pinTips: { din: 'Entrada', s0: 'Selector 0..31' }
    },
    en: {
      summary: '1:32 Demultiplexer (1–64b): inverse companion of MUX_32.',
      howToUse: 'Route one data channel to 32 outputs.',
      pinTips: { din: 'Data input', s0: '5-bit select' }
    },
    companions: ['MUX_32', 'DEMUX_16', 'DEC_5TO32'],
    tags: ['demux', '32']
  },
  DEC_2TO4: {
    es: {
      summary: 'Decodificador binario 2→4 (one-hot) con entrada Enable: activa exactamente una línea Y0..Y3.',
      howToUse: 'Compañero inverso de ENC_4TO2. Con EN=0 todas las salidas quedan a 0.',
      pinTips: { a0: 'Entrada binaria A1,A0', en: 'Habilitación (1=activo)', y0: 'Líneas one-hot' }
    },
    en: {
      summary: '2→4 binary-to-one-hot decoder with Enable: asserts one of Y0..Y3 high.',
      howToUse: 'Inverse companion of ENC_4TO2; outputs stay 0 when EN=0.',
      pinTips: { a0: 'Binary input A1,A0', en: 'Enable', y0: 'One-hot outputs' }
    },
    companions: ['ENC_4TO2', 'DEC_3TO8', 'DEMUX_4'],
    tags: ['decoder', 'one-hot']
  },
  DEC_3TO8: {
    es: {
      summary: 'Decodificador 3→8 con Enable: convierte un número binario de 3 bits en 8 líneas Chip-Select.',
      howToUse: 'Compañero inverso de ENC_8TO3. Clásico estilo 74HC138 para decodificación de direcciones.',
      pinTips: { a0: 'Dirección A2..A0', en: 'Habilitación', y0: 'Salidas Y0..Y7' }
    },
    en: {
      summary: '3→8 address decoder with Enable (74HC138 style): outputs 8 one-hot lines.',
      howToUse: 'Inverse companion of ENC_8TO3 for memory/peripheral chip-select decoding.',
      pinTips: { a0: '3-bit address', en: 'Enable', y0: 'One-hot Y0..Y7' }
    },
    companions: ['ENC_8TO3', 'DEC_2TO4', 'DEC_4TO16'],
    tags: ['decoder', 'address']
  },
  DEC_4TO16: {
    es: {
      summary: 'Decodificador 4→16 con Enable: traduce un nibble (0..15) a 16 salidas one-hot.',
      howToUse: 'Compañero inverso de ENC_16TO4.',
      pinTips: { a0: 'Código A3..A0', en: 'Habilitación' }
    },
    en: {
      summary: '4→16 decoder with Enable: decodes a 4-bit nibble into 16 one-hot lines.',
      howToUse: 'Inverse companion of ENC_16TO4.',
      pinTips: { a0: '4-bit input', en: 'Enable' }
    },
    companions: ['ENC_16TO4', 'DEC_3TO8', 'DEC_5TO32'],
    tags: ['decoder']
  },
  DEC_5TO32: {
    es: {
      summary: 'Decodificador 5→32 con Enable: convierte 5 bits (0..31) en 32 salidas exclusivas.',
      howToUse: 'Compañero inverso de ENC_32TO5.',
      pinTips: { a0: 'Dirección 5 bits', en: 'Habilitación' }
    },
    en: {
      summary: '5→32 decoder with Enable: decodes 5 bits (0..31) to 32 one-hot outputs.',
      howToUse: 'Inverse companion of ENC_32TO5.',
      pinTips: { a0: '5-bit input', en: 'Enable' }
    },
    companions: ['ENC_32TO5', 'DEC_4TO16', 'DEMUX_32'],
    tags: ['decoder']
  },
  ENC_4TO2: {
    es: {
      summary: 'Codificador con prioridad 4→2: convierte la línea activa más alta (I3..I0) en binario Y1,Y0 + V.',
      howToUse: 'Compañero inverso de DEC_2TO4. V=1 indica que al menos una entrada está activa.',
      pinTips: { i3: 'Entrada de mayor prioridad', y0: 'Salida binaria', v: '1 si alguna entrada vale 1' }
    },
    en: {
      summary: '4→2 priority encoder: encodes highest active input I3..I0 into Y1,Y0 plus Valid flag V.',
      howToUse: 'Inverse companion of DEC_2TO4.',
      pinTips: { i3: 'Highest priority input', y0: 'Binary code output', v: 'Valid active flag' }
    },
    companions: ['DEC_2TO4', 'ENC_8TO3', 'PRIORITY_ARB'],
    tags: ['encoder', 'priority']
  },
  ENC_8TO3: {
    es: {
      summary: 'Codificador de prioridad 8→3: compañero inverso de DEC_3TO8.',
      howToUse: 'Ideal para codificadores de interrupciones IRQ de 8 líneas.',
      pinTips: { i7: 'Mayor prioridad', v: 'Valid flag' }
    },
    en: {
      summary: '8→3 priority encoder: inverse companion of DEC_3TO8.',
      howToUse: 'Great for 8-line interrupt request (IRQ) encoders.',
      pinTips: { i7: 'Highest priority line', v: 'Valid flag' }
    },
    companions: ['DEC_3TO8', 'ENC_4TO2', 'ENC_16TO4'],
    tags: ['encoder', 'irq']
  },
  ENC_16TO4: {
    es: {
      summary: 'Codificador de prioridad 16→4: compañero inverso de DEC_4TO16.',
      howToUse: 'Comprime 16 pulsadores o sensores en un código hexadecimal de 4 bits.',
      pinTips: { i15: 'Mayor prioridad', v: 'Valid flag' }
    },
    en: {
      summary: '16→4 priority encoder: inverse companion of DEC_4TO16.',
      howToUse: 'Compress 16 buttons or sensors into a 4-bit hex code.',
      pinTips: { i15: 'Highest priority', v: 'Valid flag' }
    },
    companions: ['DEC_4TO16', 'ENC_8TO3', 'ENC_32TO5'],
    tags: ['encoder']
  },
  ENC_32TO5: {
    es: {
      summary: 'Codificador de prioridad 32→5: compañero inverso de DEC_5TO32.',
      howToUse: 'Codifica hasta 32 peticiones simultáneas devolviendo el índice más alto + V.',
      pinTips: { i31: 'Mayor prioridad', v: 'Valid flag' }
    },
    en: {
      summary: '32→5 priority encoder: inverse companion of DEC_5TO32.',
      howToUse: 'Encodes up to 32 requests into a 5-bit index + Valid bit.',
      pinTips: { i31: 'Highest priority', v: 'Valid flag' }
    },
    companions: ['DEC_5TO32', 'ENC_16TO4', 'MUX_32'],
    tags: ['encoder']
  },
  BCD_7SEG: {
    es: {
      summary: 'Decodificador BCD/Hex a 7 segmentos: traduce D3..D0 en las líneas a..g de un display.',
      howToUse: 'Conecta directamente sus 7 salidas a los pines a..g de SEG7_DISPLAY.',
      pinTips: { d3: 'MSB (bit 3)', a: 'Segmento superior a' }
    },
    en: {
      summary: 'BCD/Hex to 7-segment decoder: translates D3..D0 into segments a..g.',
      howToUse: 'Connect outputs a..g directly to SEG7_DISPLAY.',
      pinTips: { d3: 'MSB (bit 3)', a: 'Top segment a' }
    },
    companions: ['SEG7_DISPLAY', 'COUNTER_BCD', 'BIN2BCD_N'],
    tags: ['7seg', 'bcd']
  },
  BIN2BCD_N: {
    es: {
      summary: 'Conversor Binario → 4 dígitos BCD (Double-Dabble): convierte hasta 9999 en D3,D2,D1,D0.',
      howToUse: 'Compañero inverso de BCD2BIN_N. Conecta sus salidas de 4 bits a SEG7_MULTI para ver números decimales.',
      pinTips: { d: 'Valor binario hasta 16 bits', d3: 'Millares', d0: 'Unidades' }
    },
    en: {
      summary: 'Binary → 4-digit BCD converter (Double-Dabble): splits 0..9999 into D3,D2,D1,D0.',
      howToUse: 'Inverse companion of BCD2BIN_N. Wire digits into SEG7_MULTI for decimal readouts.',
      pinTips: { d: 'Binary value (up to 16b)', d3: 'Thousands', d0: 'Units' }
    },
    companions: ['BCD2BIN_N', 'SEG7_MULTI', 'DEC_DISPLAY_N'],
    tags: ['bcd', 'converter']
  },
  BCD2BIN_N: {
    es: {
      summary: 'Conversor 4×BCD → Binario: reconstruye D3·1000 + D2·100 + D1·10 + D0 en un bus binario.',
      howToUse: 'Compañero inverso exacto de BIN2BCD_N. Enciende ERR=1 si algún dígito BCD supera el 9.',
      pinTips: { d3: 'Dígito millares (0..9)', b: 'Salida binaria combinada', err: '1 si dígito > 9 (no válido en BCD)' }
    },
    en: {
      summary: '4×BCD → Binary converter: converts decimal digits D3..D0 back into a binary bus.',
      howToUse: 'Exact inverse companion of BIN2BCD_N. Raises ERR=1 if any input digit > 9.',
      pinTips: { d3: 'Thousands digit', b: 'Combined binary output', err: '1 if any digit > 9' }
    },
    companions: ['BIN2BCD_N', 'ADDER_N', 'HEX_DISPLAY_N'],
    tags: ['bcd', 'inverse']
  },
  THERM_ENC_N: {
    es: {
      summary: 'Codificador Termómetro (4–32b): activa los K bits más bajos para un valor numérico K (efecto barra).',
      howToUse: 'Conéctalo a LED_BAR_8 o VU_METER_N para barras de progreso suaves; OVF avisa si K supera el ancho.',
      pinTips: { in0: 'Valor de entrada 0..63', out: 'Salidas en código termómetro (0..001111)', ovf: '1 si valor > ancho' }
    },
    en: {
      summary: 'Thermometer encoder (4–32b): sets the lowest K bits to 1 for input value K.',
      howToUse: 'Feed directly into LED_BAR_8 for instant progress/level bars; OVF flags overflow.',
      pinTips: { in0: 'Input magnitude (0..63)', out: 'Thermometer-coded bus', ovf: '1 if input exceeds bit width' }
    },
    companions: ['LED_BAR_8', 'POPCOUNT_N', 'SLIDER_ADC'],
    tags: ['thermometer', 'bar']
  },
  PARITY_4: {
    es: {
      summary: 'Generador / Verificador de Paridad de 4 bits: calcula paridad PAR (even) e IMPAR (odd).',
      howToUse: 'Detecta errores de 1 bit en transmisiones cortas de 4 bits.',
      pinTips: { even: '1 si el número de 1s es par', odd: '1 si el número de 1s es impar' }
    },
    en: {
      summary: '4-bit Parity Generator/Checker outputting both EVEN and ODD parity bits.',
      howToUse: 'Detects single-bit transmission flips on 4-bit nibbles.',
      pinTips: { even: '1 when count of 1s is even', odd: '1 when count of 1s is odd' }
    },
    companions: ['PARITY_N', 'HAMMING74_ENC', 'XOR'],
    tags: ['parity', 'error-detect']
  },
  PARITY_N: {
    es: {
      summary: 'Paridad de Bus (4–64b): calcula XOR de todos los bits del bus para generar bits EVEN / ODD.',
      howToUse: 'Úsalo para añadir comprobación de paridad a palabras de memoria o enlaces serie.',
      pinTips: { d: 'Bus de N bits', even: 'Paridad par', odd: 'Paridad impar' }
    },
    en: {
      summary: 'Bus Parity unit (4–64b): computes total XOR reduction across all bus bits.',
      howToUse: 'Append parity protection to memory words or communication packets.',
      pinTips: { d: 'N-bit bus', even: 'Even parity', odd: 'Odd parity' }
    },
    companions: ['PARITY_4', 'CRC8_GEN', 'HAMMING74_ENC'],
    tags: ['parity', 'bus']
  },
  BIN2GRAY_4: {
    es: {
      summary: 'Conversor Binario → Código Gray de 4 bits (solo cambia 1 bit entre números consecutivos).',
      howToUse: 'Compañero inverso de GRAY2BIN_4. Evita lecturas erróneas en contadores cruzando dominios de reloj.',
      pinTips: { b0: 'Binario entrada', g0: 'Código Gray salida' }
    },
    en: {
      summary: '4-bit Binary → Gray Code converter (single-bit transitions between adjacent values).',
      howToUse: 'Inverse companion of GRAY2BIN_4; prevents glitches in asynchronous clock-domain crossings.',
      pinTips: { b0: 'Binary input', g0: 'Gray-coded output' }
    },
    companions: ['GRAY2BIN_4', 'BIN2GRAY_N', 'ROTARY_ENC'],
    tags: ['gray', '4-bit']
  },
  GRAY2BIN_4: {
    es: {
      summary: 'Conversor Código Gray → Binario de 4 bits: compañero inverso exacto de BIN2GRAY_4.',
      howToUse: 'Recupera el número binario natural tras leer un encoder o cruzar relojes en Gray.',
      pinTips: { g0: 'Gray entrada', b0: 'Binario reconstruido' }
    },
    en: {
      summary: '4-bit Gray → Binary converter: exact inverse companion of BIN2GRAY_4.',
      howToUse: 'Reconstructs standard binary values after Gray transmission or rotary sensing.',
      pinTips: { g0: 'Gray input', b0: 'Binary output' }
    },
    companions: ['BIN2GRAY_4', 'GRAY2BIN_N', 'COUNTER_4'],
    tags: ['gray', 'inverse']
  },
  BIN2GRAY_N: {
    es: {
      summary: 'Conversor Binario → Código Gray escalable en bus de 4 a 64 bits.',
      howToUse: 'Compañero inverso de GRAY2BIN_N. Fórmula hardware: G = B ⊕ (B >> 1).',
      pinTips: { b: 'Bus binario', g: 'Bus en código Gray' }
    },
    en: {
      summary: 'Scalable 4-to-64-bit Binary → Gray bus converter.',
      howToUse: 'Inverse companion of GRAY2BIN_N (G = B ^ (B >> 1)).',
      pinTips: { b: 'Binary bus', g: 'Gray-coded bus' }
    },
    companions: ['GRAY2BIN_N', 'BIN2GRAY_4'],
    tags: ['gray', 'bus']
  },
  GRAY2BIN_N: {
    es: {
      summary: 'Conversor Gray → Binario de 4 a 64 bits: compañero inverso de BIN2GRAY_N.',
      howToUse: 'Conéctalo a la salida de BIN2GRAY_N o a FIFOs asíncronas para restaurar punteros binarios.',
      pinTips: { g: 'Bus Gray', b: 'Bus binario natural' }
    },
    en: {
      summary: 'Scalable 4-to-64-bit Gray → Binary bus converter: inverse companion of BIN2GRAY_N.',
      howToUse: 'Decodes Gray bus back to normal binary.',
      pinTips: { g: 'Gray bus', b: 'Binary output bus' }
    },
    companions: ['BIN2GRAY_N', 'GRAY2BIN_4'],
    tags: ['gray', 'inverse']
  },
  CRC8_GEN: {
    es: {
      summary: 'Generador secuencial CRC-8 (polinomio 0x07): calcula checksum robusto byte a byte.',
      howToUse: 'Introduce cada byte en DIN(8) con EN=1 y pulsa CLK. RST pone el CRC a 0.',
      pinTips: { din: 'Byte entrante (8b)', crc: 'Resumen CRC-8 acumulado' }
    },
    en: {
      summary: 'Sequential CRC-8 generator (poly 0x07): computes rolling checksums byte by byte.',
      howToUse: 'Feed bytes on DIN(8) with EN=1 per rising CLK; RST clears accumulator.',
      pinTips: { din: 'Incoming 8-bit byte', crc: 'Current 8-bit CRC' }
    },
    companions: ['CRC16_GEN', 'PARITY_N', 'UART_TX'],
    tags: ['crc', 'checksum']
  },
  CRC16_GEN: {
    es: {
      summary: 'Generador CRC-16 CCITT (polinomio 0x1021): valida integridad de tramas y memorias ROM.',
      howToUse: 'Al alimentar un mensaje seguido de sus 2 bytes de CRC, la bandera OK vale 1 si no hay errores.',
      pinTips: { d: 'Byte de datos (8b)', crc: 'Suma CRC-16 actual', ok: '1 si el residuo final es 0x0000' }
    },
    en: {
      summary: 'CRC-16 CCITT checker/generator (poly 0x1021) for robust packet integrity verification.',
      howToUse: 'Feed message plus its 2 CRC bytes: OK turns 1 when no corruption occurred.',
      pinTips: { d: 'Input byte (8b)', crc: '16-bit CRC value', ok: '1 when CRC remainder == 0' }
    },
    companions: ['CRC8_GEN', 'HAMMING74_ENC', 'ROM_N'],
    tags: ['crc', 'checksum']
  },
  HAMMING74_ENC: {
    es: {
      summary: 'Codificador ECC Hamming (7,4): añade 3 bits de paridad a un nibble D(4) formando código C(7).',
      howToUse: 'Compañero directo de HAMMING74_DEC. Permite corregir cualquier error de 1 bit en tránsito.',
      pinTips: { d: 'Dato original de 4 bits', c: 'Código Hamming de 7 bits', p: 'Solo los 3 bits de paridad' }
    },
    en: {
      summary: 'Hamming (7,4) ECC Encoder: adds 3 parity bits to 4 data bits to produce a 7-bit codeword.',
      howToUse: 'Pair with HAMMING74_DEC; insert a XOR glitch in transit to watch single-bit auto-correction!',
      pinTips: { d: '4-bit payload', c: '7-bit Hamming codeword', p: '3 parity bits' }
    },
    companions: ['HAMMING74_DEC', 'PARITY_4', 'CRC8_GEN'],
    tags: ['ecc', 'hamming', 'error-correction']
  },
  HAMMING74_DEC: {
    es: {
      summary: 'Decodificador ECC Hamming (7,4): compañero inverso de HAMMING74_ENC. Detecta y CORRIGE 1 bit erróneo.',
      howToUse: 'SYN(3) indica la posición (1..7) del bit volteado y CORR avisa cuando reparó un error.',
      pinTips: { c: 'Código recibido (7 bits)', d: 'Dato de 4 bits ya corregido', syn: 'Síndrome 1..7 (0=sin fallo)', err: '1 si corrigió 1 bit' }
    },
    en: {
      summary: 'Hamming (7,4) ECC Decoder: inverse companion of HAMMING74_ENC. Detects & fixes any 1-bit flip.',
      howToUse: 'SYN(3) reveals the exact corrupted bit position (1..7) while D outputs repaired data.',
      pinTips: { c: 'Received 7-bit codeword', d: 'Corrected 4-bit payload', syn: 'Error syndrome (0=clean)', err: '1 when error was corrected' }
    },
    companions: ['HAMMING74_ENC', 'PARITY_4', 'CRC16_GEN'],
    tags: ['ecc', 'hamming', 'inverse']
  },

  // 6. Secuenciales y Registros
  SR_LATCH: {
    es: {
      summary: 'Latch SR asíncrono (sin reloj): S=1 activa Q=1, R=1 reinicia Q=0.',
      howToUse: 'La celda de memoria básica en electrónica digital; evita activar S=1 y R=1 a la vez.',
      pinTips: { s: 'Set (poner Q=1)', r: 'Reset (poner Q=0)', q: 'Estado', qn: 'Complemento Q̅' }
    },
    en: {
      summary: 'Asynchronous SR Latch (no clock): S=1 sets Q=1, R=1 resets Q=0.',
      howToUse: 'Fundamental 1-bit asynchronous memory; avoid asserting S=1 and R=1 simultaneously.',
      pinTips: { s: 'Set', r: 'Reset', q: 'Stored bit', qn: 'Inverted output Q̅' }
    },
    companions: ['LATCH_D', 'RS_FF', 'NAND'],
    tags: ['latch', 'memory']
  },
  LATCH_D: {
    es: {
      summary: 'Latch D transparente: mientras EN=1 la salida Q sigue a D; cuando EN=0 memoriza el último bit.',
      howToUse: 'Diferéncialo del D_FF porque es sensible a nivel (EN=1), no a flanco.',
      pinTips: { d: 'Dato entrante', en: 'Habilitación por nivel', q: 'Salida almacenada' }
    },
    en: {
      summary: 'Transparent D Latch: Q follows D while EN=1 and holds the value when EN=0.',
      howToUse: 'Level-sensitive unlike D_FF (edge-triggered).',
      pinTips: { d: 'Data bit', en: 'Level enable', q: 'Latched bit' }
    },
    companions: ['D_FF', 'SR_LATCH'],
    tags: ['latch', 'memory']
  },
  RS_FF: {
    es: {
      summary: 'Flip-Flop RS síncrono: solo obedece a S y R en el flanco de subida del reloj CLK.',
      howToUse: 'Conecta CLOCK a CLK y botones o puertas a S y R.',
      pinTips: { clk: 'Flanco de disparo ↑', s: 'Set síncrono', r: 'Reset síncrono' }
    },
    en: {
      summary: 'Clocked RS Flip-Flop: samples S and R only on the rising clock edge.',
      howToUse: 'Wire a CLOCK to CLK and control signals to S and R.',
      pinTips: { clk: 'Rising-edge clock', s: 'Sync Set', r: 'Sync Reset' }
    },
    companions: ['SR_LATCH', 'JK_FF', 'D_FF'],
    tags: ['flipflop', 'clock']
  },
  D_FF: {
    es: {
      summary: 'Flip-Flop D (Dato): captura y memoriza el bit de D en cada flanco de subida de CLK.',
      howToUse: 'Bloque básico de registros, pipelines y máquinas de estado síncronas.',
      pinTips: { d: 'Dato a capturar', clk: 'Disparo en flanco ↑', q: 'Bit guardado', qn: 'Inverso Q̅' }
    },
    en: {
      summary: 'D Flip-Flop: captures input D on every rising edge of CLK.',
      howToUse: 'Core building block of registers, shift registers, and synchronous FSMs.',
      pinTips: { d: 'Data input', clk: 'Rising-edge trigger', q: 'Stored bit', qn: 'Inverted Q̅' }
    },
    companions: ['LATCH_D', 'REG_N', 'T_FF'],
    tags: ['flipflop', 'register']
  },
  JK_FF: {
    es: {
      summary: 'Flip-Flop JK universal: 00 mantiene, 10 fija Q=1, 01 borra Q=0, y 11 invierte (toggle).',
      howToUse: 'Al unir J=K=1 funciona como divisor por 2 idéntico a un T_FF.',
      pinTips: { j: 'Set si 1', k: 'Reset si 1 (J=K=1 → Toggle)', clk: 'Flanco ↑' }
    },
    en: {
      summary: 'Universal JK Flip-Flop: 00 hold, 10 set, 01 reset, 11 toggle.',
      howToUse: 'Tie J=K=1 to divide clock frequency by 2 just like a T_FF.',
      pinTips: { j: 'J input', k: 'K input (J=K=1 toggles)', clk: 'Rising clock' }
    },
    companions: ['T_FF', 'D_FF', 'RS_FF'],
    tags: ['flipflop', 'toggle']
  },
  T_FF: {
    es: {
      summary: 'Flip-Flop T (Toggle): cada flanco ↑ de CLK con T=1 invierte Q. Divide la frecuencia por 2.',
      howToUse: 'Encadena varios T_FF conectando Q→CLK del siguiente para construir un contador asíncrono.',
      pinTips: { t: 'Habilitar conmutación (1=toggle)', clk: 'Flanco ↑' }
    },
    en: {
      summary: 'T (Toggle) Flip-Flop: flips Q on each rising CLK edge when T=1, dividing frequency by 2.',
      howToUse: 'Cascade Q outputs into next CLK inputs to build ripple counters.',
      pinTips: { t: 'Toggle enable', clk: 'Rising clock' }
    },
    companions: ['JK_FF', 'FREQ_DIV', 'COUNTER_4'],
    tags: ['flipflop', 'divider']
  },
  EDGE_DET: {
    es: {
      summary: 'Detector síncrono de flancos: genera un pulso de 1 ciclo en RISE (0→1) o FALL (1→0).',
      howToUse: 'Úsalo cuando quieras que un interruptor o señal larga dispare una escritura RAM solo un ciclo.',
      pinTips: { in0: 'Señal a vigilar', rise: 'Pulso 1 ciclo al subir 0→1', fall: 'Pulso 1 ciclo al bajar 1→0' }
    },
    en: {
      summary: 'Synchronous edge detector: outputs a 1-cycle pulse on RISE (0→1) or FALL (1→0).',
      howToUse: 'Ideal for turning a steady switch into a single-cycle write-enable strobe.',
      pinTips: { in0: 'Monitored signal', rise: '1-cycle rising pulse', fall: '1-cycle falling pulse' }
    },
    companions: ['PULSE_ONE', 'DEBOUNCER', 'D_FF'],
    tags: ['edge', 'pulse']
  },
  PULSE_ONE: {
    es: {
      summary: 'Monoestable digital (One-Shot): convierte una pulsación larga en un único pulso limpio de 1 reloj.',
      howToUse: 'Compañero de EDGE_DET para disparos únicos con GAMEPAD o BUTTON.',
      pinTips: { trig: 'Disparo de entrada', clk: 'Reloj del sistema', q: 'Pulso único de 1 ciclo' }
    },
    en: {
      summary: 'Digital One-Shot monostable: converts any long press into a single clean clock-wide pulse.',
      howToUse: 'Ideal to prevent repeat triggers while holding down a button.',
      pinTips: { trig: 'Trigger input', clk: 'System clock', q: 'Single 1-cycle output pulse' }
    },
    companions: ['EDGE_DET', 'BUTTON', 'DEBOUNCER'],
    tags: ['oneshot', 'pulse']
  },
  REG_4: {
    es: {
      summary: 'Registro paralelo de 4 bits con pines discretos D0..D3, reloj CLK y Reset asíncrono RST.',
      howToUse: 'Almacena resultados de ALU_4 o dígitos BCD entre ciclos de instrucción.',
      pinTips: { clk: 'Flanco de captura', rst: 'Reset a 0000' }
    },
    en: {
      summary: '4-bit parallel register with discrete D0..D3 pins, CLK, and async RST.',
      howToUse: 'Stores 4-bit ALU outputs or BCD nibbles across clock cycles.',
      pinTips: { clk: 'Capture clock', rst: 'Async reset to 0' }
    },
    companions: ['REG_N', 'ALU_4', 'D_FF'],
    tags: ['register', '4-bit']
  },
  REG_N: {
    es: {
      summary: 'Registro de bus de 4 a 64 bits con Load Enable (EN), CLK y Reset (RST).',
      howToUse: 'Acumulador principal o registro de instrucción para arquitecturas RISC de 16/32/64 bits.',
      pinTips: { d: 'Dato entrante N bits', en: '1 = cargar en flanco CLK', q: 'Dato almacenado' }
    },
    en: {
      summary: '4-to-64-bit bus register with synchronous Load Enable (EN), CLK, and RST.',
      howToUse: 'Core accumulator, PC, or instruction register for 16/32/64-bit CPUs.',
      pinTips: { d: 'Input bus', en: 'Write enable', q: 'Stored register value' }
    },
    companions: ['REG_FILE_N', 'ALU_N', 'COUNTER_N'],
    tags: ['register', 'bus']
  },
  REG_FILE_N: {
    es: {
      summary: 'Banco de 8 registros (R0..R7) de 4 a 64 bits con 2 puertos de lectura (QA, QB) y 1 de escritura.',
      howToUse: 'Corazón de cualquier CPU RISC: lee dos operandos RA y RB mientras escribe resultado en WA.',
      pinTips: { ra: 'Dirección lectura A (0..7)', rb: 'Dirección lectura B (0..7)', wa: 'Registro destino', we: 'Write Enable' }
    },
    en: {
      summary: '8×N-bit dual-read, single-write Register File (R0..R7) for RISC CPU datapaths.',
      howToUse: 'Reads RA and RB combinationally while writing WD to WA on rising CLK if WE=1.',
      pinTips: { ra: 'Read addr A', rb: 'Read addr B', wa: 'Write addr', we: 'Write Enable' }
    },
    companions: ['ALU_N', 'REG_N', 'DUAL_RAM_N'],
    tags: ['cpu', 'registers']
  },
  COUNTER_4: {
    es: {
      summary: 'Contador binario síncrono de 4 bits (0..15) con pines individuales Q3..Q0.',
      howToUse: 'Conecta EN=1 y CLK para recorrer direcciones 0..F de ROM_16X4 o matrices LED.',
      pinTips: { en: 'Habilitar conteo', rst: 'Volver a 0', q3: 'MSB', q0: 'LSB' }
    },
    en: {
      summary: '4-bit synchronous binary up-counter (0..15) with discrete Q3..Q0 outputs.',
      howToUse: 'Wire EN=1 and CLK to scan ROM_16X4 or drive 7-segment displays.',
      pinTips: { en: 'Count enable', rst: 'Reset to 0', q3: 'MSB', q0: 'LSB' }
    },
    companions: ['COUNTER_N', 'UDCOUNTER_4', 'COUNTER_BCD'],
    tags: ['counter', '4-bit']
  },
  COUNTER_N: {
    es: {
      summary: 'Contador bidireccional programable de 4 a 64 bits con carga paralela (LD), UP/DN y Carry-Out.',
      howToUse: 'Ideal como Program Counter (PC): con LD=1 salta directamente a la dirección D.',
      pinTips: { up: '1=subir (+1), 0=bajar (−1)', load: '1=cargar dirección D', co: 'Carry Out al llegar al límite' }
    },
    en: {
      summary: '4-to-64-bit loadable up/down counter with preset (LD), direction (UP), and Carry-Out.',
      howToUse: 'Perfect CPU Program Counter: assert LD=1 for jumps to address D.',
      pinTips: { up: '1=up, 0=down', load: 'Load preset D', co: 'Overflow/underflow carry' }
    },
    companions: ['MOD_COUNTER_N', 'REG_N', 'ROM_N'],
    tags: ['counter', 'pc', 'bus']
  },
  UDCOUNTER_4: {
    es: {
      summary: 'Contador bidireccional de 4 bits (Arriba si UP=1, Abajo si UP=0) con pines discretos.',
      howToUse: 'Adecuado para control de volumen, ascensores o temporizadores regresivos.',
      pinTips: { up: 'Dirección (1=arriba, 0=abajo)', co: 'Pulso de acarreo en 15 ó 0' }
    },
    en: {
      summary: 'Discrete 4-bit Up/Down counter with Carry-Out.',
      howToUse: 'Useful for bidirectional stepping or countdown timers.',
      pinTips: { up: '1=up, 0=down', co: 'Terminal count' }
    },
    companions: ['COUNTER_4', 'COUNTER_N', 'COUNTER_BCD'],
    tags: ['counter', '4-bit']
  },
  COUNTER_BCD: {
    es: {
      summary: 'Contador decimal BCD (0..9): reinicia automáticamente a 0 tras el 9 emitiendo CO=1.',
      howToUse: 'Encadena CO → EN del siguiente contador BCD para construir relojes HH:MM:SS decimales.',
      pinTips: { co: 'Carry=1 cuando la cuenta vale 9 (decena siguiente)' }
    },
    en: {
      summary: 'Modulo-10 BCD decade counter (0..9): wraps after 9 and asserts CO=1.',
      howToUse: 'Cascade CO into the next stage EN to build multi-digit digital clocks.',
      pinTips: { co: 'Terminal carry at count 9' }
    },
    companions: ['BCD_7SEG', 'MOD_COUNTER_N', 'COUNTER_4'],
    tags: ['bcd', 'counter']
  },
  SHIFT_REG_4: {
    es: {
      summary: 'Registro de desplazamiento de 4 bits (SIPO): introduce bits por D desplazando Q0→Q1→Q2→Q3.',
      howToUse: 'Visualiza cómo viajan bits en serie o construye luces en cascada.',
      pinTips: { d: 'Bit serie entrante', q0: 'Bit recién entrado' }
    },
    en: {
      summary: '4-bit serial-in parallel-out shift register: shifts D → Q0 → Q1 → Q2 → Q3 on CLK.',
      howToUse: 'Watch serial bits ripple across 4 LEDs on every rising edge.',
      pinTips: { d: 'Serial bit input', q0: 'Newest bit' }
    },
    companions: ['SHIFT_REG_N', 'SIPO_N', 'RING_CNT'],
    tags: ['shift', '4-bit']
  },
  SHIFT_REG_N: {
    es: {
      summary: 'Registro de desplazamiento N-bit con carga paralela (SH/LD=1) o entrada serie SIN.',
      howToUse: 'Versátil para multiplicación serie, SPI o transmisión bit a bit.',
      pinTips: { sin: 'Entrada serie', load: '1=cargar LD(N), 0=desplazar', sout: 'Bit MSB saliente' }
    },
    en: {
      summary: 'N-bit shift register supporting both parallel load (SH/LD=1) and serial shifting via SIN.',
      howToUse: 'Useful for SPI-like streaming or bit-by-bit serialization.',
      pinTips: { sin: 'Serial input', load: '1=load, 0=shift', sout: 'MSB serial output' }
    },
    companions: ['PISO_N', 'SIPO_N', 'SHIFTER_N'],
    tags: ['shift', 'bus']
  },
  PISO_N: {
    es: {
      summary: 'Serializador PISO (Paralelo → Serie): carga una palabra de N bits con LD=1 y la envía bit a bit por SOUT.',
      howToUse: 'Compañero inverso directo de SIPO_N: conecta BUSY → SIPO.EN y SOUT → SIPO.SIN con mismo CLK.',
      pinTips: { d: 'Palabra paralela de entrada', ld: '1 = cargar y empezar envío', sout: 'Bit saliente (MSB primero)', busy: '1 mientras transmite' }
    },
    en: {
      summary: 'Parallel-In Serial-Out (PISO) serializer: loads N-bit word on LD=1 and shifts out MSB first.',
      howToUse: 'Direct companion to SIPO_N: wire BUSY → SIPO.EN and SOUT → SIPO.SIN on a shared CLK.',
      pinTips: { d: 'Parallel input bus', ld: 'Load & arm transfer', sout: 'Serial output bit', busy: 'High while shifting' }
    },
    companions: ['SIPO_N', 'UART_TX', 'SHIFT_REG_N'],
    tags: ['serial', 'piso', 'serializer']
  },
  SIPO_N: {
    es: {
      summary: 'Deserializador SIPO (Serie → Paralelo): compañero inverso de PISO_N. Reconstruye palabra Q(N) al recibir N bits.',
      howToUse: 'Con EN=1 muestrea SIN en cada flanco de reloj y activa VAL=1 al completar los N bits.',
      pinTips: { sin: 'Bit serie entrante', en: 'Habilitar muestreo', q: 'Palabra reconstruida N bits', valid: 'VAL=1 al completar palabra' }
    },
    en: {
      summary: 'Serial-In Parallel-Out (SIPO) deserializer: inverse companion of PISO_N.',
      howToUse: 'Samples SIN when EN=1 on rising CLK edges and sets VAL=1 once N bits are collected.',
      pinTips: { sin: 'Serial data bit', en: 'Shift enable', q: 'Reconstructed N-bit bus', valid: 'Asserts when word complete' }
    },
    companions: ['PISO_N', 'UART_RX', 'SHIFT_REG_N'],
    tags: ['serial', 'sipo', 'inverse']
  },
  FREQ_DIV: {
    es: {
      summary: 'Divisor de frecuencia en cascada: genera simultáneamente relojes ÷2, ÷4, ÷8 y ÷16.',
      howToUse: 'Permite derivar múltiples velocidades síncronas desde un único CLOCK maestro.',
      pinTips: { d2: 'Mitad de frecuencia', d4: 'Cuarta parte', d8: 'Octava parte', d16: 'Dieciseisava parte' }
    },
    en: {
      summary: 'Ripple clock frequency divider generating simultaneous ÷2, ÷4, ÷8, and ÷16 clocks.',
      howToUse: 'Derive slower synchronous timebases from a single fast master CLOCK.',
      pinTips: { d2: 'CLK / 2', d4: 'CLK / 4', d8: 'CLK / 8', d16: 'CLK / 16' }
    },
    companions: ['CLOCK', 'TIMER_N', 'MOD_COUNTER_N'],
    tags: ['divider', 'clock']
  },
  TIMER_N: {
    es: {
      summary: 'Temporizador programable de periodo PER(N): emite pulso TICK=1 cada vez que el contador vuelve a 0.',
      howToUse: 'Conecta una constante a PER(N) para controlar intervalos exactos o eventos de animación.',
      pinTips: { period: 'Periodo en ciclos de reloj', tick: 'Pulso de desborde cada PER ciclos', q: 'Cuenta actual' }
    },
    en: {
      summary: 'Programmable N-bit interval timer: pulses TICK=1 every PER clock cycles.',
      howToUse: 'Drive PER(N) with a constant to generate deterministic scheduling ticks.',
      pinTips: { period: 'Cycle period threshold', tick: 'Wrap pulse', q: 'Current tick count' }
    },
    companions: ['FREQ_DIV', 'STOPWATCH_N', 'WATCHDOG_N'],
    tags: ['timer', 'clock']
  },
  LFSR_4: {
    es: {
      summary: 'Generador pseudoaleatorio LFSR de 4 bits (1..15): secuencia determinista de máximo periodo.',
      howToUse: 'Úsalo para dados digitales de 4 bits, ruido o pruebas aleatorias.',
      pinTips: { en: 'Avanzar semilla', q3: 'Bits pseudoaleatorios' }
    },
    en: {
      summary: '4-bit Linear Feedback Shift Register (LFSR) generating pseudo-random numbers (1..15).',
      howToUse: 'Great for hardware dice, procedural patterns, or test stimulus.',
      pinTips: { en: 'Advance LFSR', q3: 'Pseudo-random bits' }
    },
    companions: ['LFSR_N', 'SHIFT_REG_4'],
    tags: ['random', 'lfsr']
  },
  LFSR_N: {
    es: {
      summary: 'Generador pseudoaleatorio LFSR escalable (8–64 bits): crea ruido blanco digital y números aleatorios.',
      howToUse: 'Ideal para generar efectos VGA aleatorios, llaves de prueba o simulaciones Monte Carlo.',
      pinTips: { q: 'Palabra pseudoaleatoria de N bits' }
    },
    en: {
      summary: 'Scalable 8-to-64-bit LFSR pseudo-random generator for noise and procedural seeds.',
      howToUse: 'Feed into VGA pixel colors or testbench inputs.',
      pinTips: { q: 'Pseudo-random N-bit output' }
    },
    companions: ['LFSR_4', 'VGA_SCREEN', 'MOD_COUNTER_N'],
    tags: ['random', 'bus']
  },
  PWM_GEN: {
    es: {
      summary: 'Generador de Modulación por Ancho de Pulso (PWM) de 8 bits según el ciclo de trabajo DUTY(8).',
      howToUse: 'Conecta un SLIDER_ADC o constante 0..255 a DUTY para controlar brillo LED o potencia.',
      pinTips: { duty: 'Ciclo útil 0..255 (0..100%)', pwm: 'Salida modulada', cnt: 'Rampa interna' }
    },
    en: {
      summary: '8-bit Pulse-Width Modulation (PWM) generator controlled by DUTY(8).',
      howToUse: 'Connect SLIDER_ADC to DUTY to dim LEDs or control average power output.',
      pinTips: { duty: 'Duty cycle 0..255', pwm: 'PWM output wave', cnt: 'Internal 8-bit ramp' }
    },
    companions: ['SLIDER_ADC', 'LED', 'TIMER_N'],
    tags: ['pwm', 'analog']
  },
  RING_CNT: {
    es: {
      summary: 'Contador en Anillo / Johnson de 8 bits: desplaza un bit en círculo (Anillo) o patrón reflejado (Johnson).',
      howToUse: 'Con JHN=0 rota un único 1 (00000001→00000010...); con JHN=1 realiza contador Johnson de 16 estados.',
      pinTips: { jhn: '0=Anillo clásico, 1=Johnson', q: 'Salida 8 bits', tc: 'Fin de ciclo' }
    },
    en: {
      summary: '8-bit Ring / Johnson counter: walks a single bit circularly or runs a 16-state Johnson wave.',
      howToUse: 'Set JHN=0 for one-hot Ring walking, or JHN=1 for twisted-tail Johnson sequence.',
      pinTips: { jhn: '0=Ring, 1=Johnson', q: '8-bit pattern', tc: 'Terminal count' }
    },
    companions: ['LED_BAR_8', 'SHIFT_REG_4', 'COUNTER_N'],
    tags: ['ring', 'johnson']
  },
  MOD_COUNTER_N: {
    es: {
      summary: 'Contador Módulo-M programable: cuenta de 0 hasta M−1 y vuelve a 0 emitiendo pulso WRP.',
      howToUse: 'Fija el módulo desde el Inspector o dinámicamente por el pin M(N) (ej: 60 para segundos/minutos).',
      pinTips: { mod: 'Módulo M dinámico (0 usa el configurado)', q: 'Cuenta 0..M−1', wrap: '1 en el último valor antes de volver a 0' }
    },
    en: {
      summary: 'Programmable Modulo-M counter: counts 0..M−1 and wraps back to 0 asserting WRP.',
      howToUse: 'Set M in the Inspector or dynamically via pin M(N) (e.g. 60 for clock seconds).',
      pinTips: { mod: 'Dynamic modulus (0 = property fallback)', q: 'Count 0..M−1', wrap: '1 on terminal cycle' }
    },
    companions: ['COUNTER_N', 'TIMER_N', 'DIV_N'],
    tags: ['modulo', 'counter']
  },
  WATCHDOG_N: {
    es: {
      summary: 'Temporizador Watchdog Hardware: si pasan LIM ciclos sin recibir un flanco en KICK, dispara BARK=1.',
      howToUse: 'Protege sistemas contra bloqueos: tu CPU debe pulsar KICK periódicamente para evitar el reset.',
      pinTips: { kick: 'Flanco ↑ reinicia la cuenta atrás', lim: 'Límite de ciclos tolerados', bark: 'Alarma de timeout = 1' }
    },
    en: {
      summary: 'Hardware Watchdog Timer: raises BARK=1 if LIM clock cycles pass without a KICK pulse.',
      howToUse: 'Guards CPUs/FSMs against hangs: toggle KICK periodically to keep the timer cleared.',
      pinTips: { kick: 'Rising edge resets timer', lim: 'Timeout threshold', bark: '1 on timeout' }
    },
    companions: ['TIMER_N', 'FSM', 'PULSE_ONE'],
    tags: ['watchdog', 'safety']
  },
  DEBOUNCER: {
    es: {
      summary: 'Filtro antirrebote de 4 ciclos: solo cambia la salida CLN tras 4 flancos de reloj estables.',
      howToUse: 'Elimina rebotes mecánicos o ruido breve en pulsadores reales antes de entrar a un contador.',
      pinTips: { in0: 'Entrada ruidosa RAW', clk: 'Reloj de muestreo', out: 'Señal filtrada estable' }
    },
    en: {
      summary: '4-cycle hardware switch debouncer: updates output CLN only after 4 consecutive stable clocks.',
      howToUse: 'Cleans noisy button presses before feeding edge detectors or counters.',
      pinTips: { in0: 'Noisy RAW input', clk: 'Sample clock', out: 'Stable debounced signal' }
    },
    companions: ['BUTTON', 'EDGE_DET', 'PULSE_ONE'],
    tags: ['debounce', 'filter']
  },
  STOPWATCH_N: {
    es: {
      summary: 'Cronómetro digital con control RUN, congelación de parcial (LAP) y reinicio (RST).',
      howToUse: 'Activa LAP=1 para congelar el marcador visual mientras la cuenta interna sigue corriendo.',
      pinTips: { start: '1=contar, 0=pausar', lap: '1=congelar lectura', q: 'Tiempo acumulado' }
    },
    en: {
      summary: 'Digital Stopwatch with RUN control, freeze-frame LAP mode, and RST.',
      howToUse: 'Assert LAP=1 to inspect split times while the internal counter keeps ticking.',
      pinTips: { start: '1=run, 0=pause', lap: 'Hold display reading', q: 'Elapsed ticks' }
    },
    companions: ['TIMER_N', 'DEC_DISPLAY_N', 'MOD_COUNTER_N'],
    tags: ['stopwatch', 'chrono']
  },

  // 7. Memorias y CPU Cores
  STACK_LIFO: {
    es: {
      summary: 'Pila hardware LIFO (Último en Entrar, Primero en Salir) hasta 32 palabras de 64 bits.',
      howToUse: 'Ideal para guardar direcciones de retorno (CALL/RET) o expresiones en pila.',
      pinTips: { push: 'Apilar D en flanco ↑', pop: 'Desapilar cima', q: 'Dato en la cima (TOP)', empty: 'Pila vacía', full: 'Pila llena (32)' }
    },
    en: {
      summary: 'Hardware LIFO Stack (32 entries × up to 64b): Last-In, First-Out buffer.',
      howToUse: 'Essential for CPU subroutine return addresses (CALL/RET) and expression evaluation.',
      pinTips: { push: 'Push D on clock edge', pop: 'Pop top entry', q: 'Current top value', empty: 'Empty flag', full: 'Full flag' }
    },
    companions: ['FIFO_N', 'RAM_N', 'ALU_N'],
    tags: ['stack', 'lifo', 'memory']
  },
  FIFO_N: {
    es: {
      summary: 'Cola hardware FIFO (Primero en Entrar, Primero en Salir) de 32 palabras hasta 64 bits.',
      howToUse: 'Compañera complementaria de STACK_LIFO para buffers serie, audio o colas productor-consumidor.',
      pinTips: { push: 'Encolar D', pop: 'Desencolar cabeza', q: 'Elemento al frente', cnt: 'Elementos ocupados (0..32)' }
    },
    en: {
      summary: 'Hardware FIFO Queue (32 entries × up to 64b): First-In, First-Out buffer.',
      howToUse: 'Queue companion to STACK_LIFO for streaming buffers, UART buffering, or DMA.',
      pinTips: { push: 'Enqueue D', pop: 'Dequeue head', q: 'Front element', cnt: 'Current depth (0..32)' }
    },
    companions: ['STACK_LIFO', 'UART_RX', 'DUAL_RAM_N'],
    tags: ['fifo', 'queue', 'memory']
  },
  RAM_16X4: {
    es: {
      summary: 'Memoria RAM editable de 16 posiciones × 4 bits (lectura asíncrona y escritura síncrona con WE+CLK).',
      howToUse: 'Edita cada celda hex en el Inspector o escribe dinámicamente activando WE=1 en flanco de CLK.',
      pinTips: { we: 'Write Enable', clk: 'Reloj de escritura' }
    },
    en: {
      summary: 'Editable 16×4-bit RAM (async read, rising-edge sync write with WE=1).',
      howToUse: 'Edit hex nibbles in the Inspector or write live by pulsing CLK with WE=1.',
      pinTips: { we: 'Write Enable', clk: 'Write clock' }
    },
    companions: ['ROM_16X4', 'RAM_N', 'COUNTER_4'],
    tags: ['ram', '4-bit']
  },
  ROM_16X4: {
    es: {
      summary: 'Memoria ROM de solo lectura (16 palabras × 4 bits) editable celda a celda en el Inspector.',
      howToUse: 'Compañera no volátil de RAM_16X4 para tablas de verdad, microcódigo simple o fuentes LED.',
      pinTips: { a3: 'Dirección MSB', q3: 'Dato leído MSB' }
    },
    en: {
      summary: 'Editable 16×4-bit Read-Only Memory (ROM) for lookup tables and tiny microcode.',
      howToUse: 'Read-only companion to RAM_16X4; edit all 16 words directly in the Inspector.',
      pinTips: { a3: 'Address MSB', q3: 'Data MSB' }
    },
    companions: ['RAM_16X4', 'ROM_N', 'LUT_TRIG'],
    tags: ['rom', '4-bit']
  },
  RAM_N: {
    es: {
      summary: 'Memoria RAM de gran capacidad (16 a 65.536 palabras × 4–64 bits) con Estudio Visual integrado.',
      howToUse: 'Abre "Editar Memoria Hex" para pintar sprites RGB332, mapas, ensamblador o tablas de ondas.',
      pinTips: { addr: 'Bus de dirección', d: 'Dato a escribir', we: 'Write Enable (1=escribir)', q: 'Dato leído en ADDR' }
    },
    en: {
      summary: 'Large configurable RAM (16–65,536 words × 4–64b) with integrated Hex & Visual Studio editor.',
      howToUse: 'Open the Memory Editor to paint RGB332 sprites, tilemaps, synth loops, or hex dumps.',
      pinTips: { addr: 'Address bus', d: 'Write data', we: 'Write enable', q: 'Read data at ADDR' }
    },
    companions: ['ROM_N', 'DUAL_RAM_N', 'VGA_SCREEN'],
    tags: ['ram', 'memory']
  },
  ROM_N: {
    es: {
      summary: 'Memoria ROM grande (16 a 65K palabras × 4–64 bits) ideal para firmware, mapas 3D y partituras.',
      howToUse: 'Compañera de RAM_N. Abre su Estudio de Memoria para editar hex, mapas libres o secuencias musicales.',
      pinTips: { addr: 'Dirección de entrada', q: 'Palabra almacenada en ADDR' }
    },
    en: {
      summary: 'Large configurable ROM (16–65K words × 4–64b) for CPU programs, 3D maps, and synth patterns.',
      howToUse: 'Read-only companion to RAM_N with integrated Hex, Tilemap/RGB332, and Synth Piano Roll Studio.',
      pinTips: { addr: 'Address input', q: 'Stored word at ADDR' }
    },
    companions: ['RAM_N', 'RAYCAST_CORE', 'TONE_GEN'],
    tags: ['rom', 'memory']
  },
  DUAL_RAM_N: {
    es: {
      summary: 'RAM de Doble Puerto: puerto A lee/escribe mientras puerto B lee otra dirección al mismo tiempo.',
      howToUse: 'Indispensable para Arquitectura Von Neumann o memoria de vídeo compartida entre CPU y pantalla.',
      pinTips: { aa: 'Dirección Puerto A (R/W)', ab: 'Dirección Puerto B (lectura independiente)', qa: 'Dato A', qb: 'Dato B' }
    },
    en: {
      summary: 'Dual-Port RAM: Port A supports read/write while Port B reads an independent address concurrently.',
      howToUse: 'Essential for Von Neumann CPUs or shared VRAM between GPU and display scanout.',
      pinTips: { aa: 'Port A address (R/W)', ab: 'Port B address (R)', qa: 'Port A data', qb: 'Port B data' }
    },
    companions: ['RAM_N', 'REG_FILE_N', 'FIFO_N'],
    tags: ['ram', 'dual-port']
  },
  FSM: {
    es: {
      summary: 'Máquina de Estados Finitos (Moore) programable de 2 a 8 estados con diagrama de burbujas en vivo.',
      howToUse: 'Edita las transiciones X=0, X=1 y la salida Z de cada estado directamente en el Inspector.',
      pinTips: { x: 'Bit de entrada de decisión', q2: 'Bits de estado actual', z: 'Salida Moore del estado actual' }
    },
    en: {
      summary: 'Programmable Moore Finite State Machine (2–8 states) with live bubble diagram on canvas.',
      howToUse: 'Configure next-state transitions for X=0/1 and state output Z in the Inspector.',
      pinTips: { x: 'Control input bit', q2: 'Current state bits', z: 'State output Z' }
    },
    companions: ['ROM_N', 'COUNTER_N', 'WATCHDOG_N'],
    tags: ['fsm', 'state-machine']
  },
  LUT_TRIG: {
    es: {
      summary: 'Tabla trigonométrica hardware: devuelve Seno y Coseno de 16 bits en punto fijo Q8.8 dado ANG(8).',
      howToUse: 'Úsala para rotaciones 2D/3D, síntesis de ondas o gráficos polares en VGA_SCREEN.',
      pinTips: { ang: 'Ángulo 0..255 (equivale a 0..360°)', sin: 'sin(ang) × 256 (con signo)', cos: 'cos(ang) × 256 (con signo)' }
    },
    en: {
      summary: 'Hardware trigonometry LUT outputting 16-bit Q8.8 fixed-point Sin and Cos for ANG(8).',
      howToUse: 'Ideal for 2D/3D rotations, circular VGA plots, and phase accumulators.',
      pinTips: { ang: 'Angle 0..255 (0..360°)', sin: 'Q8.8 sine', cos: 'Q8.8 cosine' }
    },
    companions: ['SQRT_N', 'RAYCAST_CORE', 'VGA_SCREEN'],
    tags: ['trig', 'lut', 'math']
  },
  RAYCAST_CORE: {
    es: {
      summary: 'Motor Raycaster 3D abierto y configurable (FPS, Explorador libre, Arquitectónico o Radar Z-Depth).',
      howToUse: 'Configura modo, FOV, paleta y HUD en el Inspector, explora el radar 2D en vivo o conecta un mapa en ROM_N.',
      pinTips: {
        pad: 'Control de cámara (UP/DN/LT/RT/ACT)',
        mapd: 'Byte del mapa 16×16 leído desde ROM_N',
        px: 'Coordenada X de escritura en VGA',
        pos_x: 'Telemetría X jugador (Q4.4)',
        dist: 'Distancia de profundidad central'
      }
    },
    en: {
      summary: 'Open, configurable 3D DDA Raycaster Engine (FPS, Free Explorer, Architectural CAD, and Depth Radar).',
      howToUse: 'Tune Mode, FOV, Palette, Speed & HUD in the Inspector; view live 2D radar or wire custom ROM maps.',
      pinTips: {
        pad: '5-bit movement control',
        mapd: '16×16 map byte input from ROM',
        px: 'VGA X write output',
        pos_x: 'Player X telemetry (Q4.4)',
        dist: 'Center-ray depth telemetry'
      }
    },
    companions: ['VGA_SCREEN', 'GAMEPAD', 'ROM_N'],
    tags: ['3d', 'raycaster', 'gpu']
  },
  ANIM32_GPU: {
    es: {
      summary: 'GPU vectorial/procedural con 32 escenas animadas integradas para VGA 64×48, LCD 16×2 y audio Hz.',
      howToUse: 'En modo automático rota por las 32 escenas; activa EXT=1 para fijar la escena vía SCN(5).',
      pinTips: { scene: 'Índice de escena manual (0..31)', use_ext: '1=usar escena externa', pause: '1=congelar animación', sfreq: 'Frecuencia sfx Hz' }
    },
    en: {
      summary: 'Procedural 32-scene animation GPU driving VGA 64×48 video, 16×2 LCD captions, and synth SFX.',
      howToUse: 'Auto-cycles all 32 demos or assert EXT=1 to select any scene via SCN(5).',
      pinTips: { scene: 'External scene index 0..31', use_ext: '1=manual select', pause: '1=freeze animation', sfreq: 'SFX pitch Hz' }
    },
    companions: ['VGA_SCREEN', 'LCD_TEXT', 'TONE_GEN'],
    tags: ['gpu', 'animation']
  },
  UART_TX: {
    es: {
      summary: 'Transmisor serie asíncrono UART 8N1: convierte un byte DATA(8) en trama serie con Start y Stop bits.',
      howToUse: 'Compañero directo de UART_RX. Coloca DATA, pulsa SEND=1 y conecta TX → UART_RX.RX al mismo CLK.',
      pinTips: { data: 'Byte a transmitir', send: '1 = iniciar envío', tx: 'Línea serie (reposo=1)', busy: '1 durante transmisión' }
    },
    en: {
      summary: 'UART 8N1 asynchronous serial transmitter: frames DATA(8) with Start(0) and Stop(1) bits.',
      howToUse: 'Direct companion to UART_RX: wire TX → UART_RX.RX sharing a clock.',
      pinTips: { data: 'Byte to send', send: 'Assert 1 to start', tx: 'Serial TX line (idle=1)', busy: 'High while framing' }
    },
    companions: ['UART_RX', 'PISO_N', 'CRC8_GEN'],
    tags: ['uart', 'serial']
  },
  UART_RX: {
    es: {
      summary: 'Receptor serie UART 8N1: compañero inverso de UART_TX. Detecta bit Start y reconstruye DATA(8).',
      howToUse: 'Cuando termina una trama correcta sube VAL=1; si falla el bit de Stop marca ERR=1.',
      pinTips: { rx: 'Entrada serie UART', data: 'Último byte recibido', valid: 'Byte listo', err: 'Error de trama (Stop≠1)' }
    },
    en: {
      summary: 'UART 8N1 serial receiver: inverse companion of UART_TX.',
      howToUse: 'Watches RX for Start(0), shifts 8 bits LSB-first, and raises VAL=1 on valid Stop(1).',
      pinTips: { rx: 'Serial RX input', data: 'Received byte', valid: 'Data ready flag', err: 'Framing error flag' }
    },
    companions: ['UART_TX', 'SIPO_N', 'TEXT_CONSOLE'],
    tags: ['uart', 'serial', 'inverse']
  },

  // 8. Salidas, Pantallas y Audio
  LED: {
    es: {
      summary: 'Indicador luminoso binario de 1 bit con 6 colores elegibles desde el Inspector.',
      howToUse: 'Se enciende cuando IN=1. Compañero básico de SWITCH y BUTTON.',
      pinTips: { in0: 'Señal lógica 1 bit (1=encendido)' }
    },
    en: {
      summary: '1-bit digital LED indicator with 6 selectable palette colors.',
      howToUse: 'Lights up when IN=1; fundamental companion for switches and logic outputs.',
      pinTips: { in0: '1-bit logic input' }
    },
    companions: ['LED_RGB', 'LED_BAR_8', 'SWITCH'],
    tags: ['output', 'led']
  },
  LED_RGB: {
    es: {
      summary: 'Diodo LED RGB aditivo con entradas independientes Rojo (R), Verde (G) y Azul (B) de 1 bit.',
      howToUse: 'Combina R, G y B para obtener los 8 colores RGB primarios y secundarios (amarillo, cian, blanco…).',
      pinTips: { r: 'Canal Rojo', g: 'Canal Verde', b: 'Canal Azul' }
    },
    en: {
      summary: 'Additive RGB LED with separate 1-bit Red, Green, and Blue drive pins.',
      howToUse: 'Mix R/G/B inputs to produce 8 additive colors including yellow, cyan, magenta, and white.',
      pinTips: { r: 'Red channel', g: 'Green channel', b: 'Blue channel' }
    },
    companions: ['LED', 'VGA_SCREEN', 'TRAFFIC_LIGHT'],
    tags: ['rgb', 'output']
  },
  SEG7_DISPLAY: {
    es: {
      summary: 'Display de 7 segmentos controlado directamente por los segmentos individuales a..g + punto dp.',
      howToUse: 'Conéctalo a las salidas a..g de BCD_7SEG o crea tus propios patrones de letra.',
      pinTips: { a: 'Segmento superior a', g: 'Barra central g', dp: 'Punto decimal' }
    },
    en: {
      summary: 'Discrete 7-segment display driven directly via individual segments a..g and decimal point dp.',
      howToUse: 'Wire to BCD_7SEG or drive custom letter bitmasks.',
      pinTips: { a: 'Top segment', g: 'Center bar', dp: 'Decimal point' }
    },
    companions: ['BCD_7SEG', 'HEX_DISPLAY', 'SEG7_MULTI'],
    tags: ['7seg', 'display']
  },
  HEX_DISPLAY: {
    es: {
      summary: 'Display Hexadecimal con decodificador interno de 4 bits (D3..D0 → 0..F).',
      howToUse: 'Ahorra cablear 7 segmentos cuando solo quieres inspeccionar un nibble de 0 a F.',
      pinTips: { d3: 'MSB (bit 3)', d0: 'LSB (bit 0)' }
    },
    en: {
      summary: 'Built-in 4-bit hex display decoder (D3..D0 → 0..F).',
      howToUse: 'Cleaner alternative to wiring 7 segments manually when inspecting nibbles.',
      pinTips: { d3: 'MSB', d0: 'LSB' }
    },
    companions: ['HEX_KEY', 'HEX_DISPLAY_N', 'SEG7_DISPLAY'],
    tags: ['hex', '4-bit']
  },
  HEX_DISPLAY_N: {
    es: {
      summary: 'Display de bus hexadecimal de 4 a 64 bits que muestra al instante Hex arriba y Decimal abajo.',
      howToUse: 'Ajusta el ancho de bits al del bus que deseas depurar (ALU, contador, registro, RAM).',
      pinTips: { d: 'Bus de N bits a visualizar' }
    },
    en: {
      summary: 'Scalable 4-to-64-bit bus display showing Hexadecimal and Unsigned Decimal live.',
      howToUse: 'Match bit width to your ALU, PC, or data bus for instant inspection.',
      pinTips: { d: 'N-bit bus input' }
    },
    companions: ['DEC_DISPLAY_N', 'LED_BAR_8', 'HEX_KEY_N'],
    tags: ['display', 'hex', 'bus']
  },
  DEC_DISPLAY_N: {
    es: {
      summary: 'Display numérico decimal de 4 a 64 bits con soporte opcional de enteros negativos (Modo con Signo).',
      howToUse: 'Activa Modo con Signo en el Inspector para leer temperaturas, coordenadas o restas con signo.',
      pinTips: { d: 'Palabra binaria a mostrar en base 10' }
    },
    en: {
      summary: '4-to-64-bit base-10 decimal readout with optional Two’s-Complement Signed interpretation.',
      howToUse: 'Toggle Signed Mode in the Inspector to read negative integers natively.',
      pinTips: { d: 'N-bit bus displayed in base 10' }
    },
    companions: ['HEX_DISPLAY_N', 'NUM_STEPPER', 'BIN2BCD_N'],
    tags: ['decimal', 'display']
  },
  TRAFFIC_LIGHT: {
    es: {
      summary: 'Semáforo visual con luces Roja, Ámbar y Verde controladas por pines independientes.',
      howToUse: 'Ejercicio clásico para máquinas de estado FSM o contadores con decodificador.',
      pinTips: { r: 'Luz Roja', y: 'Luz Ámbar', g: 'Luz Verde' }
    },
    en: {
      summary: 'Visual Traffic Light indicator with independent Red, Amber, and Green inputs.',
      howToUse: 'Classic output device for FSM timers and sequence labs.',
      pinTips: { r: 'Red lamp', y: 'Amber lamp', g: 'Green lamp' }
    },
    companions: ['FSM', 'LED_RGB', 'COUNTER_4'],
    tags: ['traffic', 'visual']
  },
  SEG7_MULTI: {
    es: {
      summary: 'Módulo multí-dígito de 2 a 4 displays de 7 segmentos agrupados por nibbles hexadecimales.',
      howToUse: 'Elige 2, 3 ó 4 dígitos en el Inspector y conecta salidas de BIN2BCD_N para lecturas de hasta 9999.',
      pinTips: { g0_0: 'Bit 0 del dígito 0 (unidades)' }
    },
    en: {
      summary: 'Multi-digit 7-segment panel (2–4 digits) grouped by 4-bit hex nibbles.',
      howToUse: 'Set 2–4 digits in the Inspector; pairs seamlessly with BIN2BCD_N up to 9999.',
      pinTips: { g0_0: 'Bit 0 of digit 0' }
    },
    companions: ['BIN2BCD_N', 'SEG7_DISPLAY', 'HEX_DISPLAY_N'],
    tags: ['7seg', 'multi']
  },
  LED_BAR_4: {
    es: {
      summary: 'Barra compacta de 4 LEDs horizontales con entradas individuales B3..B0.',
      howToUse: 'Práctica para visualizar nibbles, contadores de 4 bits o registros desplazantes.',
      pinTips: { b3: 'Bit más significativo (MSB)' }
    },
    en: {
      summary: 'Compact 4-LED horizontal bar with discrete B3..B0 inputs.',
      howToUse: 'Great for visualizing 4-bit counters or shift registers bit by bit.',
      pinTips: { b3: 'Most-significant LED bit' }
    },
    companions: ['LED_BAR_8', 'COUNTER_4', 'SHIFT_REG_4'],
    tags: ['led', '4-bit']
  },
  LED_BAR_8: {
    es: {
      summary: 'Barra de LEDs de bus escalable (4, 8, 16 o 32 bits) que ilumina cada bit en tiempo real.',
      howToUse: 'Cambia entre 4b/8b/16b/32b desde el Inspector y conecta cualquier bus o termómetro.',
      pinTips: { d: 'Bus paralelo de 4, 8, 16 o 32 bits' }
    },
    en: {
      summary: 'Scalable LED Bus Bar (4, 8, 16, or 32 bits) lighting every bit along the strip live.',
      howToUse: 'Switch between 4b/8b/16b/32b in the Inspector; pairs with DIP_SWITCH or THERM_ENC_N.',
      pinTips: { d: 'Parallel 4/8/16/32-bit bus' }
    },
    companions: ['THERM_ENC_N', 'DIP_SWITCH', 'SPLITTER'],
    tags: ['led', 'bar', '32-bit']
  },
  LED_MATRIX_4X4: {
    es: {
      summary: 'Matriz LED multiplexada de 4×4 (filas R0..R3 × columnas C0..C3).',
      howToUse: 'Un píxel (r,c) brilla cuando tanto su fila como su columna valen 1 simultáneamente.',
      pinTips: { row0: 'Habilita fila 0', col0: 'Habilita columna 0' }
    },
    en: {
      summary: '4×4 row/column multiplexed LED matrix.',
      howToUse: 'LED (r,c) illuminates whenever both row[r] and col[c] are 1.',
      pinTips: { row0: 'Row 0 enable', col0: 'Column 0 enable' }
    },
    companions: ['LED_MATRIX_8X8', 'DEC_2TO4'],
    tags: ['matrix', 'display']
  },
  LED_MATRIX_8X8: {
    es: {
      summary: 'Matriz LED de 8×8 píxeles alimentada directamente por 8 buses de fila R0..R7 de 8 bits.',
      howToUse: 'Ideal para dibujar sprites 8×8, caras animadas o iconos desde memorias ROM.',
      pinTips: { r0: 'Byte de fila superior (bit 7 a la izquierda)', clr: 'Apagar toda la matriz' }
    },
    en: {
      summary: '8×8 pixel LED matrix driven directly by eight 8-bit row buses R0..R7.',
      howToUse: 'Display 8×8 sprites or scrolling text from ROMs.',
      pinTips: { r0: 'Top row byte (MSB left)', clr: 'Blank entire matrix' }
    },
    companions: ['LED_MATRIX_4X4', 'VGA_SCREEN', 'ROM_N'],
    tags: ['matrix', '8x8']
  },
  LCD_TEXT: {
    es: {
      summary: 'Pantalla de texto alfanumérico HD44780 de 16×2 caracteres ASCII.',
      howToUse: 'Coloca carácter CHR(8), coordenada X(4) e Y(1), activa WE=1 y envía flanco CLK.',
      pinTips: { char: 'Código ASCII 8b', x: 'Columna 0..15', y: 'Fila 0 o 1', we: 'Write Enable', clr: 'Limpiar pantalla' }
    },
    en: {
      summary: 'HD44780-style 16×2 ASCII alphanumeric LCD panel.',
      howToUse: 'Present CHR(8), X(4), Y(1) with WE=1 and clock CLK to write characters.',
      pinTips: { char: '8-bit ASCII byte', x: 'Column 0..15', y: 'Row 0 or 1', we: 'Write enable', clr: 'Clear LCD' }
    },
    companions: ['TEXT_CONSOLE', 'KEYBOARD_ASCII', 'ROM_N'],
    tags: ['lcd', 'ascii']
  },
  TEXT_CONSOLE: {
    es: {
      summary: 'Terminal serie de texto 24×8 con scroll automático, salto de línea (0x0A) y borrado (0x08).',
      howToUse: 'Conéctala a UART_RX o una ROM ASCII para imprimir mensajes y depurar programas CPU.',
      pinTips: { char: 'Carácter ASCII (10=Enter, 8=Backspace)', we: 'Imprimir en flanco ↑', len: 'Longitud acumulada' }
    },
    en: {
      summary: '24×8 scrolling serial text console supporting newline (0x0A) and backspace (0x08).',
      howToUse: 'Connect to UART_RX or an ASCII ROM to print debug logs from your circuits.',
      pinTips: { char: 'ASCII byte', we: 'Print on rising CLK', len: 'Character count' }
    },
    companions: ['UART_RX', 'LCD_TEXT', 'KEYBOARD_ASCII'],
    tags: ['terminal', 'console', 'ascii']
  },
  VU_METER_N: {
    es: {
      summary: 'Vúmetro vertical LED de 8 bandas tricolor (verde/ámbar/rojo) escalable de 4 a 64 bits.',
      howToUse: 'Refleja automáticamente la proporción del valor entrante respecto al rango máximo del bus.',
      pinTips: { in0: 'Nivel de amplitud o dato de N bits' }
    },
    en: {
      summary: '8-segment tri-color vertical VU meter scaling automatically across 4-to-64-bit buses.',
      howToUse: 'Visualizes audio amplitude, PWM duty, or ADC levels proportionally.',
      pinTips: { in0: 'N-bit amplitude input' }
    },
    companions: ['SLIDER_ADC', 'LED_BAR_8', 'TONE_GEN'],
    tags: ['vu', 'meter']
  },
  VGA_SCREEN: {
    es: {
      summary: 'Pantalla gráfica VGA doble búfer de 64×48 píxeles en color verdadero RGB332 (256 colores).',
      howToUse: 'Escribe píxeles en (X, Y) con COL(8), WE=1 y CLK; activa SWAP=1 para volcar el fotograma completo.',
      pinTips: { x: 'Columna 0..63', y: 'Fila 0..47', col: 'Color RGB332 (RRRGGGBB)', we: 'Escribir píxel en buffer trasero', swap: 'Mostrar frame completo' }
    },
    en: {
      summary: 'Double-buffered 64×48 RGB332 (256-color) VGA framebuffer display.',
      howToUse: 'Draw pixels at (X,Y) with COL(8), WE=1, CLK; pulse SWAP=1 to present frame without tearing.',
      pinTips: { x: 'X 0..63', y: 'Y 0..47', col: 'RGB332 color byte', we: 'Write pixel', swap: 'Flip front/back buffers' }
    },
    companions: ['RAYCAST_CORE', 'ANIM32_GPU', 'ROM_N'],
    tags: ['vga', 'rgb332', 'display']
  },
  BUZZER: {
    es: {
      summary: 'Zumbador acústico simple de 1 bit: suena a su tono fijo siempre que IN=1 y la simulación corre.',
      howToUse: 'Conéctalo a alarmas, errores, salidas de comparadores o disparos sfx.',
      pinTips: { in0: '1 = emitir pitido, 0 = silencio' }
    },
    en: {
      summary: '1-bit acoustic buzzer: emits a steady tone whenever IN=1 during active simulation.',
      howToUse: 'Ideal for simple alarms, clocks, or trigger audio feedback.',
      pinTips: { in0: '1 = sound on, 0 = mute' }
    },
    companions: ['TONE_GEN', 'LED', 'WATCHDOG_N'],
    tags: ['audio', 'buzzer']
  },
  TONE_GEN: {
    es: {
      summary: 'Sintetizador WebAudio digital controlado por bus: frecuencia HZ(12), forma de onda WAV(2) y GATE.',
      howToUse: 'WAV: 0=Cuadrada (SQR), 1=Sierra (SAW), 2=Triangular (TRI), 3=Senoidal (SIN). Compatible con el Secuenciador ROM.',
      pinTips: { freq: 'Frecuencia 0..4095 Hz', wave: '0:SQR, 1:SAW, 2:TRI, 3:SIN', gate: '1=sonar, 0=silencio' }
    },
    en: {
      summary: 'Bus-controlled WebAudio synthesizer: frequency HZ(12), waveform WAV(2), and GATE.',
      howToUse: 'WAV: 0=Square, 1=Sawtooth, 2=Triangle, 3=Sine. Pairs directly with the ROM Synth Sequencer.',
      pinTips: { freq: 'Pitch 0..4095 Hz', wave: '0:SQR, 1:SAW, 2:TRI, 3:SIN', gate: '1=play, 0=mute' }
    },
    companions: ['BUZZER', 'ROM_N', 'VU_METER_N'],
    tags: ['synth', 'audio', 'music']
  },

  // 9. Utilidades + Custom IC
  LABEL: {
    es: {
      summary: 'Etiqueta de anotación libre en el esquemático para documentar secciones y buses.',
      howToUse: 'Edita su texto desde el Inspector o haciendo doble clic.',
      pinTips: {}
    },
    en: {
      summary: 'Free-form schematic text label for documenting circuit stages and signals.',
      howToUse: 'Edit label text from the Inspector or double-click.',
      pinTips: {}
    },
    companions: ['PROBE', 'TUNNEL'],
    tags: ['note', 'doc']
  },
  PROBE: {
    es: {
      summary: 'Nodo Sonda (1–64b) para medir cables sin alterarlos y enviarlo al Osciloscopio inferior.',
      howToUse: 'Activa "Mostrar en Osciloscopio" para trazar formas de onda en tiempo real.',
      pinTips: { in0: 'Señal medida', out: 'Paso directo sin alterar la línea' }
    },
    en: {
      summary: 'Pass-through Probe node (1–64b) for inspecting nets and plotting them on the Logic Analyzer.',
      howToUse: 'Enable "Show in Oscilloscope" to record real-time waveforms.',
      pinTips: { in0: 'Monitored input', out: 'Unchanged pass-through output' }
    },
    companions: ['HEX_DISPLAY_N', 'BUFFER', 'LED'],
    tags: ['probe', 'debug']
  },
  CUSTOM_IC: {
    es: {
      summary: 'Circuito Integrado personalizado encapsulado con su propia sub-red interna editable.',
      howToUse: 'Haz clic en "Editar Interior" en el Inspector o doble clic para abrir y modificar su circuito interno.',
      pinTips: {}
    },
    en: {
      summary: 'Reusable custom Integrated Circuit encapsulating your own editable sub-circuit.',
      howToUse: 'Click "Edit Internals" in the Inspector or double-click on canvas to open its internal schematic.',
      pinTips: {}
    },
    companions: ['TUNNEL', 'PROBE'],
    tags: ['ic', 'custom']
  },

  // 10. Nuevos Bloques v1.0 (Conversores Pin↔Bus, Telecom, DSP y Periféricos)
  BITS_TO_BUS: {
    es: {
      summary: 'Empaquetador dinámico de N pines individuales de 1 bit (P0..P{N-1}) hacia un cable/bus único de exactamente N bits.',
      howToUse: 'Elige cuántos pines entran (2 a 64) y el orden de bits (P0=LSB o P0=MSB) en el Inspector. Ideal para convertir interruptores sueltos en buses de cualquier ancho (3b, 5b, 12b, 32b...).',
      pinTips: { in0: 'Pin 0 de 1 bit', bus: 'Cable bus resultante de exactamente N bits' }
    },
    en: {
      summary: 'Dynamic N×1-bit pin packer combining N separate 1-bit pins into a single N-bit bus cable.',
      howToUse: 'Pick any pin count from 2 to 64 and bit ordering (in0=LSB or in0=MSB) in the Inspector.',
      pinTips: { in0: 'Single-bit pin 0', bus: 'Packed N-bit bus output' }
    },
    companions: ['BUS_TO_BITS', 'MERGER', 'HEX_DISPLAY_N'],
    tags: ['bus', 'pins', 'pack', '1bit']
  },
  BUS_TO_BITS: {
    es: {
      summary: 'Desempaquetador inverso: extrae un bus de N bits (2..64) en N salidas individuales de 1 bit (B0..B{N-1}).',
      howToUse: 'Ajusta el número de bits N y el orden LSB/MSB en el Inspector para separar cualquier cable en pines individuales.',
      pinTips: { bus: 'Entrada bus de N bits', out0: 'Salida de 1 bit (bit 0 o MSB según orden)' }
    },
    en: {
      summary: 'Inverse N-bit unpacker: splits an N-bit bus (2..64) into N individual 1-bit output pins.',
      howToUse: 'Set bit count N and LSB/MSB ordering in the Inspector to fan out any bus width.',
      pinTips: { bus: 'N-bit bus input', out0: '1-bit output pin 0' }
    },
    companions: ['BITS_TO_BUS', 'SPLITTER', 'LED_BAR_8'],
    tags: ['bus', 'pins', 'unpack', '1bit']
  },
  PULSE_BURST: {
    es: {
      summary: 'Emite una ráfaga finita y exacta de N ciclos de reloj cada vez que recibe un flanco en TRG.',
      howToUse: 'Configura la cantidad de pulsos (1–32) en el Inspector o dispáralo manualmente.',
      pinTips: { clk: 'Reloj base', trg: 'Flanco de disparo', out: 'Tren finito de N pulsos', busy: '1 mientras emite ráfaga' }
    },
    en: {
      summary: 'Outputs an exact burst of N clock pulses each time TRG sees a rising edge.',
      howToUse: 'Set pulse count (1–32) in the Inspector and pulse TRG to transmit bursts.',
      pinTips: { clk: 'Base clock', trg: 'Trigger rising edge', out: 'N-pulse output train', busy: '1 while active' }
    },
    companions: ['ONE_SHOT_MONO', 'PULSE_ONE', 'COUNTER_N'],
    tags: ['burst', 'pulse', 'clock']
  },
  DIP_MATRIX_4X4: {
    es: {
      summary: 'Teclado matricial interactivo 4×4 (0–F) táctil sobre el lienzo y desde el Inspector.',
      howToUse: 'Pulsa o toca cualquiera de las 16 teclas para emitir su código hexadecimal (4b) y máscaras ROW/COL.',
      pinTips: { val: 'Código 0..15 (4 bits)', row: 'Fila activa (one-hot 4b)', col: 'Columna activa (one-hot 4b)', any: '1 mientras hay tecla pulsada' }
    },
    en: {
      summary: 'Interactive 4×4 hex keypad matrix (0–F) clickable/tappable on canvas or Inspector.',
      howToUse: 'Tap any of the 16 keys to drive the 4-bit hex code and one-hot row/column lines.',
      pinTips: { val: 'Key code 0..15', row: 'One-hot row mask', col: 'One-hot column mask', any: 'Pressed indicator' }
    },
    companions: ['HEX_KEY', 'SEG14_DISPLAY', 'ASCII_HEX_ENC'],
    tags: ['keypad', 'matrix', 'touch']
  },
  SCHMITT_TRIG: {
    es: {
      summary: 'Puerta Buffer con disparador Schmitt: sanea señales ruidosas, flotantes (Z) o estados ERR.',
      howToUse: 'Úsala al recibir líneas largas o tri-estado para garantizar niveles lógicos limpios y estables.',
      pinTips: { in0: 'Señal o bus entrante', out: 'Señal regenerada sin Z/ERR' }
    },
    en: {
      summary: 'Schmitt-trigger buffer that cleans floating (Z) or conflicted (ERR) signals into stable levels.',
      howToUse: 'Insert on tri-state or noisy lines to latch clean digital values.',
      pinTips: { in0: 'Incoming signal or bus', out: 'Cleaned output level' }
    },
    companions: ['TRI_BUFFER', 'DEBOUNCER', 'BUFFER'],
    tags: ['schmitt', 'clean', 'buffer']
  },
  BARREL_ROT_N: {
    es: {
      summary: 'Rotador circular bidireccional de 4 a 64 bits (ROL izquierda / ROR derecha) sin pérdida de bits.',
      howToUse: 'Aplica rotación modular de SH posiciones: ROR=0 rota a izquierda, ROR=1 rota a derecha.',
      pinTips: { a: 'Operando N bits', sh: 'Desplazamiento circular', dir: '0=ROL izq, 1=ROR der', y: 'Resultado rotado', carry: 'Último bit rotado' }
    },
    en: {
      summary: 'Bidirectional 4-to-64-bit barrel rotator (ROL left / ROR right) preserving all bits.',
      howToUse: 'Provide shift amount on SH and set ROR=0 (left) or ROR=1 (right).',
      pinTips: { a: 'Input word', sh: 'Rotation distance', dir: '0=ROL, 1=ROR', y: 'Rotated output', carry: 'Last bit rotated' }
    },
    companions: ['SHIFTER_N', 'NIBBLE_SWAP_N', 'SHIFT_BIDIR_N'],
    tags: ['rotate', 'barrel', 'bits']
  },
  NIBBLE_SWAP_N: {
    es: {
      summary: 'Permutador combinacional de bytes (Endianness Big↔Little), nibbles e inversión bit-a-bit.',
      howToUse: 'Convierte palabras Little/Big Endian al instante o invierte el orden de todos los bits.',
      pinTips: { in0: 'Palabra N bits', swap_b: 'Bytes invertidos (Endian swap)', swap_n: 'Nibbles intercambiados', rev_bits: 'Todos los bits invertidos' }
    },
    en: {
      summary: 'Combinational byte-endianness swapper, nibble swapper, and full bit-order reverser.',
      howToUse: 'Convert Big/Little Endian buses or flip MSB↔LSB order in one cycle.',
      pinTips: { in0: 'Input N-bit bus', swap_b: 'Byte-swapped output', swap_n: 'Nibble-swapped output', rev_bits: 'Bit-reversed output' }
    },
    companions: ['BARREL_ROT_N', 'BITS_TO_BUS', 'BUS_TO_BITS'],
    tags: ['endian', 'swap', 'reverse']
  },
  TRI_BUS_XCVR: {
    es: {
      summary: 'Transceptor de bus tipo 74HC245 con dirección seleccionable (A→B o B→A) y habilitación OE.',
      howToUse: 'Pon OE=1 para conducir el bus en el sentido elegido por A→B, o OE=0 para alta impedancia (Z).',
      pinTips: { a: 'Entrada lado A', b_in: 'Entrada lado B', dir: '1=A→B, 0=B→A', oe: 'Output Enable', b_out: 'Salida B', a_out: 'Salida A' }
    },
    en: {
      summary: '74HC245-style bus transceiver with direction select (A→B / B→A) and tri-state OE control.',
      howToUse: 'Set OE=1 to drive the selected direction, or OE=0 for Hi-Z isolation.',
      pinTips: { a: 'Side A input', b_in: 'Side B input', dir: '1=A→B, 0=B→A', oe: 'Output enable', b_out: 'Side B output', a_out: 'Side A output' }
    },
    companions: ['TRI_BUFFER', 'CROSSBAR_2X2', 'SCHMITT_TRIG'],
    tags: ['transceiver', 'bus', 'tristate']
  },
  CLAMP_N: {
    es: {
      summary: 'Limitador/Saturador DSP de 4 a 64 bits: recorta X para mantenerse siempre dentro de [MIN..MAX].',
      howToUse: 'Soporta modo con signo o sin signo en el Inspector y activa CLP cuando la señal toca un límite.',
      pinTips: { x: 'Valor de entrada', lo: 'Límite inferior MIN', hi: 'Límite superior MAX', y: 'Salida acotada', clamped: '1 si hubo recorte' }
    },
    en: {
      summary: '4-to-64-bit DSP saturating range clamp constraining X within [MIN..MAX].',
      howToUse: 'Toggle signed/unsigned in the Inspector; CLP goes high when clamped.',
      pinTips: { x: 'Input signal', lo: 'Minimum bound', hi: 'Maximum bound', y: 'Clamped output', clamped: 'Saturation flag' }
    },
    companions: ['COMP_WIN_N', 'SAT_ADDER_N', 'SLIDER_ADC'],
    tags: ['dsp', 'clamp', 'saturate']
  },
  ADDER_BCD: {
    es: {
      summary: 'Sumador decimal codificado en binario (BCD) con corrección automática +6 y acarreo decimal.',
      howToUse: 'Encadena varios módulos por COUT→CIN para construir calculadoras decimales de varios dígitos.',
      pinTips: { a: 'Dígito BCD A (0..9)', b: 'Dígito BCD B (0..9)', cin: 'Acarreo de entrada', s: 'Suma BCD (0..9)', cout: 'Acarreo decimal (≥10)', err: '1 si A>9 o B>9' }
    },
    en: {
      summary: 'Hardware 4-bit BCD decimal adder with automatic +6 correction and decimal carry-out.',
      howToUse: 'Chain multiple units via COUT→CIN for multi-digit base-10 arithmetic.',
      pinTips: { a: 'BCD digit A (0..9)', b: 'BCD digit B (0..9)', cin: 'Carry in', s: 'BCD sum (0..9)', cout: 'Decimal carry', err: 'Invalid BCD digit (>9)' }
    },
    companions: ['BIN2BCD_N', 'BCD2BIN_N', 'BCD_7SEG'],
    tags: ['bcd', 'decimal', 'adder']
  },
  FIXED_MUL_Q8: {
    es: {
      summary: 'Multiplicador DSP en coma fija Q8.8 (16 bits con signo: 8 bits enteros + 8 bits fraccionarios).',
      howToUse: 'Representa 1.0 como 0x0100 (256); el producto se reescala automáticamente (A×B)>>8.',
      pinTips: { a: 'Operando Q8.8 A', b: 'Operando Q8.8 B', y: 'Producto Q8.8 reescalado', ovf: 'Desbordamiento fuera de rango 16b' }
    },
    en: {
      summary: 'Signed 16-bit Q8.8 fixed-point DSP multiplier (8 integer + 8 fractional bits).',
      howToUse: 'Represents 1.0 as 0x0100 (256); computes (A×B)>>8 automatically.',
      pinTips: { a: 'Q8.8 operand A', b: 'Q8.8 operand B', y: 'Q8.8 product', ovf: 'Signed 16-bit overflow' }
    },
    companions: ['MAC_N', 'LUT_TRIG', 'RAYCAST_CORE'],
    tags: ['dsp', 'fixed-point', 'q8.8']
  },
  ONE_HOT_DET_N: {
    es: {
      summary: 'Detector One-Hot (1 único bit activo) e índice del primer bit a 1 para buses de 4 a 64 bits.',
      howToUse: 'Verifica selecciones exclusivas en máquinas FSM, árbitros o buses de interrupción.',
      pinTips: { d: 'Bus de entrada', onehot: '1 si hay exactamente un bit en 1', zero: '1 si todo está en 0', multi: '1 si hay 2+ bits activos', idx: 'Índice del bit activo' }
    },
    en: {
      summary: 'One-hot validator and bit-index encoder across 4-to-64-bit buses.',
      howToUse: 'Verify mutually exclusive FSM states, decoders, or IRQ lines.',
      pinTips: { d: 'Input bus', onehot: 'Exactly one bit high', zero: 'All bits zero', multi: 'Multiple bits high', idx: 'Lowest active bit index' }
    },
    companions: ['DEC_3TO8', 'ENC_8TO3', 'PRIORITY_ARB'],
    tags: ['onehot', 'priority', 'detector']
  },
  MANCHESTER_ENC: {
    es: {
      summary: 'Codificador Manchester IEEE 802.3: combina datos + reloj mediante XOR para transmisión sincrónica.',
      howToUse: 'Conecta MAN y CLK hacia el Decodificador Manchester compañero para recuperar el bit original.',
      pinTips: { data: 'Bit de datos', clk: 'Reloj portador', man: 'Señal Manchester codificada', clk2: 'Copia de reloj' }
    },
    en: {
      summary: 'IEEE 802.3 Manchester line encoder combining data and clock phase via XOR.',
      howToUse: 'Pair with Manchester Decoder to recover the transmitted serial bit stream.',
      pinTips: { data: 'Input data bit', clk: 'Carrier clock', man: 'Manchester output', clk2: 'Clock pass-through' }
    },
    companions: ['MANCHESTER_DEC', 'PISO_N', 'UART_TX'],
    tags: ['manchester', 'serial', 'telecom']
  },
  MANCHESTER_DEC: {
    es: {
      summary: 'Decodificador Manchester IEEE: recupera el bit de datos original y valida la integridad de fase.',
      howToUse: 'Conecta la señal Manchester al pin MAN y el reloj de referencia en CLK.',
      pinTips: { man: 'Línea Manchester entrante', clk: 'Reloj de referencia', data: 'Dato decodificado', valid: '1 si señal válida sin ERR/Z' }
    },
    en: {
      summary: 'IEEE Manchester decoder recovering the original serial data bit and signal validity.',
      howToUse: 'Connect Manchester line to MAN and reference clock to CLK.',
      pinTips: { man: 'Incoming Manchester signal', clk: 'Reference clock', data: 'Decoded bit', valid: 'Signal integrity flag' }
    },
    companions: ['MANCHESTER_ENC', 'SIPO_N', 'UART_RX'],
    tags: ['manchester', 'serial', 'telecom']
  },
  ASCII_HEX_ENC: {
    es: {
      summary: 'Convierte un nibble hexadecimal (0..15) en su carácter ASCII imprimible ("0".."9", "A".."F").',
      howToUse: 'Conecta su salida de 8 bits directamente a un Display 14-Seg, LCD 16×2 o Terminal Serie.',
      pinTips: { val: 'Valor nibble (0..F)', ascii: 'Carácter ASCII de 8 bits' }
    },
    en: {
      summary: 'Converts a 4-bit hex nibble (0..15) into its printable 8-bit ASCII character.',
      howToUse: 'Feed directly into 14-Seg Display, 16×2 LCD, or Serial Console.',
      pinTips: { val: 'Hex nibble (0..15)', ascii: '8-bit ASCII output' }
    },
    companions: ['ASCII_HEX_DEC', 'SEG14_DISPLAY', 'TEXT_CONSOLE'],
    tags: ['ascii', 'hex', 'encode']
  },
  ASCII_HEX_DEC: {
    es: {
      summary: 'Decodifica caracteres ASCII ("0".."9", "A".."F", "a".."f") al valor binario de 4 bits.',
      howToUse: 'Activa VLD=1 cuando recibe un dígito hexadecimal válido; útil para parsear comandos UART.',
      pinTips: { ascii: 'Código ASCII 8b', val: 'Nibble decodificado (0..15)', valid: '1 si carácter hex válido' }
    },
    en: {
      summary: 'Decodes ASCII hex characters ("0".."9", "A".."F", "a".."f") back to a 4-bit nibble.',
      howToUse: 'Asserts VLD=1 on valid hex digits for UART parsers or keypad bridges.',
      pinTips: { ascii: '8-bit ASCII code', val: 'Decoded 4-bit value', valid: 'Valid hex flag' }
    },
    companions: ['ASCII_HEX_ENC', 'KEYBOARD_ASCII', 'UART_RX'],
    tags: ['ascii', 'hex', 'decode']
  },
  SHIFT_BIDIR_N: {
    es: {
      summary: 'Registro de desplazamiento bidireccional universal (74LS194) de 4 a 64 bits con OP(2): Hold, SHR, SHL y Load.',
      howToUse: 'OP=0 mantiene, OP=1 desplaza a la derecha (entra SR), OP=2 a la izquierda (entra SL), OP=3 carga D en paralelo.',
      pinTips: { op: '0=Hold, 1=SHR, 2=SHL, 3=Load', d: 'Carga paralela', sl_in: 'Bit serie para SHL', sr_in: 'Bit serie para SHR', q: 'Estado actual N bits' }
    },
    en: {
      summary: 'Universal 4-to-64-bit bidirectional shift register (0=Hold, 1=SHR, 2=SHL, 3=Parallel Load).',
      howToUse: 'Select mode via OP(2) on rising CLK edge.',
      pinTips: { op: '0=Hold, 1=SHR, 2=SHL, 3=Load', d: 'Parallel load bus', sl_in: 'Left-shift serial in', sr_in: 'Right-shift serial in', q: 'Register output' }
    },
    companions: ['SHIFT_REG_N', 'PISO_N', 'SIPO_N'],
    tags: ['shift', 'bidirectional', 'register']
  },
  ONE_SHOT_MONO: {
    es: {
      summary: 'Temporizador monoestable redisparable de N ciclos de reloj: mantiene Q=1 durante DUR ciclos tras un flanco TRG.',
      howToUse: 'Ideal para alargar pulsos cortos, controlar tiempos de espera o habilitar periféricos por N ciclos.',
      pinTips: { clk: 'Reloj de cuenta atrás', trg: 'Flanco de disparo', dur: 'Duración en ciclos', q: '1 mientras quedan ciclos', rem: 'Ciclos restantes' }
    },
    en: {
      summary: 'Retriggerable N-cycle one-shot timer holding Q=1 for DUR clock cycles after a rising edge on TRG.',
      howToUse: 'Stretch short trigger pulses or build programmable hardware delays.',
      pinTips: { clk: 'Countdown clock', trg: 'Trigger rising edge', dur: 'Duration cycles', q: 'Active pulse output', rem: 'Remaining cycles' }
    },
    companions: ['PULSE_ONE', 'PULSE_BURST', 'TIMER_N'],
    tags: ['monostable', 'oneshot', 'timer']
  },
  FREQ_METER_N: {
    es: {
      summary: 'Frecuencímetro digital por ventana: cuenta flancos positivos de SIG durante WIN ciclos del reloj REF.',
      howToUse: 'Conecta la señal a medir en SIG y un reloj patrón en REF; al cerrar la ventana DONE pulsa y actualiza HZ.',
      pinTips: { sig: 'Señal a medir', clk: 'Reloj de referencia', win: 'Ventana en ciclos (def 16)', freq: 'Conteo medido en la ventana', done: 'Pulso de fin de medida' }
    },
    en: {
      summary: 'Gated digital frequency counter measuring rising edges on SIG over WIN reference cycles.',
      howToUse: 'Wire measured clock to SIG and reference base to REF; HZ latches each window.',
      pinTips: { sig: 'Measured signal', clk: 'Reference clock', win: 'Gate window cycles', freq: 'Latched edge count', done: 'Window complete pulse' }
    },
    companions: ['CLOCK', 'FREQ_DIV', 'DEC_DISPLAY_N'],
    tags: ['frequency', 'counter', 'meter']
  },
  SEG14_DISPLAY: {
    es: {
      summary: 'Display alfanumérico de 14 segmentos con punto decimal: dibuja letras A–Z, números 0–9 y símbolos desde ASCII 8b.',
      howToUse: 'Envía el código ASCII al pin ASC(8) (por ejemplo desde ASCII_HEX_ENC o ROM_N) para visualizar caracteres nítidos.',
      pinTips: { char: 'Carácter ASCII (8 bits)', dp: 'Encender punto decimal' }
    },
    en: {
      summary: '14-segment alphanumeric LED display decoding 8-bit ASCII letters A–Z, digits 0–9, and symbols.',
      howToUse: 'Drive ASC(8) from a ROM, keyboard, or ASCII_HEX_ENC block.',
      pinTips: { char: '8-bit ASCII byte', dp: 'Decimal point' }
    },
    companions: ['ASCII_HEX_ENC', 'LCD_TEXT', 'SEG7_DISPLAY'],
    tags: ['14seg', 'alphanumeric', 'display']
  },
  NEOPIXEL_STRIP: {
    es: {
      summary: 'Tira direccionable de 8 LEDs RGB NeoPixel en color verdadero de 24 bits (0xRRGGBB).',
      howToUse: 'Elige índice IDX(3), color RGB(24), pon WE=1 y pulsa CLK para iluminar cada píxel de la tira.',
      pinTips: { idx: 'Índice LED 0..7', rgb: 'Color 24-bit RRGGBB', we: 'Write Enable', clk: 'Reloj de grabado', clr: 'Apagar toda la tira' }
    },
    en: {
      summary: 'Addressable 8-LED RGB NeoPixel strip with 24-bit true color (0xRRGGBB) per pixel.',
      howToUse: 'Set IDX(3) and RGB(24) with WE=1 and clock CLK to update individual pixels.',
      pinTips: { idx: 'LED index 0..7', rgb: '24-bit RRGGBB color', we: 'Write enable', clk: 'Latch clock', clr: 'Clear all LEDs' }
    },
    companions: ['LED_RGB', 'LED_MATRIX_8X8', 'VGA_SCREEN'],
    tags: ['neopixel', 'rgb', 'led']
  },
  STEPPER_DRV: {
    es: {
      summary: 'Motor paso a paso bipolar visual de 4 bobinas (A+, A-, B+, B-) con rotor animado y ángulo en tiempo real.',
      howToUse: 'Excita las bobinas en secuencia (paso completo o medio paso) para hacer girar el rotor hacia adelante o atrás.',
      pinTips: { a: 'Bobina A+', an: 'Bobina A-', b: 'Bobina B+', bn: 'Bobina B-', rst: 'Volver a 0°', pos: 'Posición acumulada' }
    },
    en: {
      summary: 'Animated 4-phase bipolar stepper motor actuator with live rotor angle and coil indicators.',
      howToUse: 'Drive coils A+/A-/B+/B- in full-step or half-step sequence to rotate CW/CCW.',
      pinTips: { a: 'Coil A+', an: 'Coil A-', b: 'Coil B+', bn: 'Coil B-', rst: 'Home to 0°', pos: 'Step position counter' }
    },
    companions: ['RING_CNT', 'PWM_GEN', 'ROTARY_ENC'],
    tags: ['stepper', 'motor', 'actuator']
  },
  OSCOPE_XY: {
    es: {
      summary: 'Osciloscopio vectorial de fósforo persistente 64×64: traza curvas XY, figuras de Lissajous y radar en vivo.',
      howToUse: 'Conecta coordenadas X(6) e Y(6) (p.ej. desde LUT_TRIG o contadores), activa PEN=1 y pulsa CLK.',
      pinTips: { x: 'Coordenada horizontal 0..63', y: 'Coordenada vertical 0..63', pen: '1=trazar punto', clk: 'Muestrear punto', clr: 'Borrar pantalla' }
    },
    en: {
      summary: '64×64 phosphor persistence XY vector oscilloscope for plotting Lissajous waves and paths.',
      howToUse: 'Feed X(6), Y(6) with PEN=1 and clock CLK to plot vector trails.',
      pinTips: { x: 'X coordinate 0..63', y: 'Y coordinate 0..63', pen: 'Plot enable', clk: 'Sample point', clr: 'Clear trace' }
    },
    companions: ['LUT_TRIG', 'VGA_SCREEN', 'FIXED_MUL_Q8'],
    tags: ['oscilloscope', 'xy', 'vector']
  }
};

export function getComponentDoc(type: string, lang: LanguageCode): ResolvedComponentDoc {
  const entry = COMPONENT_DOCS[type];
  if (!entry) {
    const meta = COMPONENT_CATALOG.find(c => c.type === type);
    return {
      type,
      summary: meta ? meta.name : type,
      howToUse: lang === 'es' ? 'Conecta las entradas y observa las salidas en el canvas.' : 'Wire inputs and inspect live outputs.',
      pinTips: {},
      companions: [],
      tags: []
    };
  }
  const loc = lang === 'en' ? entry.en : entry.es;
  return {
    type,
    summary: loc.summary,
    howToUse: loc.howToUse,
    pinTips: loc.pinTips || {},
    companions: entry.companions || [],
    tags: entry.tags || []
  };
}

export function getCompanionTypes(type: string): string[] {
  return COMPONENT_DOCS[type]?.companions || [];
}
