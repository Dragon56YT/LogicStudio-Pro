# Referencia rápida de LogicScript v2

**LogicScript v2** permite describir circuitos completos de 1 a 64 bits mediante texto declarativo o generado por IA desde el botón **`</> Script`** del simulador.

## Sintaxis básica

```logicscript
# Declaración de componentes (bits admite cualquier entero 1..64 en bloques escalables)
place clk  = CLOCK hz=2 label="CLK" group="Reloj"
place cnt  = COUNTER_N bits=6 label="X (0..63)" group="Contadores"
place rom  = ROM_N addrBits=8 bits=8 label="MEM" group="Memoria" mem=0x01,0x02,0x00,0x03
place hex  = HEX_N bits=6 label="VER" group="Salida"

# Bucles (cierran con end o endfor) y expresiones aritméticas {i}
for i in 0..3
  place led_{i} = LED label="L{i}" group="Salida"
endfor

# Conexiones (salida -> entrada) y rangos
connect clk.out -> cnt.clk
connect cnt.q -> hex.d, rom.addr
```

## Reglas clave para evitar errores comunes

- **Ancho de bits (`bits=1..64`)**: válido cualquier entero entre `1` y `64` en bloques escalables (`CONST_N`, `COUNTER_N`, `MOD_COUNTER_N`, `ALU_N`, `ADDER_N`, `SPLITTER`, `MERGER`, `RAM_N`, `ROM_N`, `TUNNEL`, etc.).
- **Valores iniciales**: `val=` y `value=` son equivalentes en `CONST_N`, `SWITCH`, `DIP_SWITCH`, `SLIDER_ADC`, `ROTARY_ENC`, etc.
- **`SPLITTER` y `MERGER` (`p0..pK`)**:
  - `SPLITTER` recibe `bus` y saca `p0, p1, ...`
  - `MERGER` recibe `p0, p1, ...` y saca `bus`
  - En buses `> 8` bits, añade `split=bits` si quieres pines individuales de `1` bit.
- **Pines exactos de bloques clave**:
  - `HEX_DISPLAY_N` (`HEX_N`), `DEC_DISPLAY_N` (`DEC_N`), `LED_BAR_N` (`BAR_N`): entrada `d`
  - `COUNTER_N`: `clk, en, up, load, rst, d` → `q, co`
  - `MOD_COUNTER_N`: `clk, en, rst, mod` → `q, wrap`
  - `RAM_N` / `ROM_N`: `addr, d, we, clk` (solo `addr` en `ROM_N`) → `q`
  - `ALU_N`: `a, b, op(4b), cin` → `y, z, cout, neg, ovf` (`0=ADD, 1=SUB, 2=AND, 3=OR, 4=XOR, 5=NOT A, 6=INC, 7=DEC, 8=SHL, 9=SHR, 10=ASR, 11=MUL, 12=SLT, 13=NEG, 14=PASS A, 15=PASS B`)
  - `VGA_SCREEN`: `x(6b), y(6b), col(8b), we, clk, swap, clr`
  - `LCD_TEXT`: `clk, x(4b), y(1b), ch(8b), we, clr`
  - `TEXT_CONSOLE`: `clk, ch(8b), we, clr` → `len(8b)`
  - `GAMEPAD`: salidas `up, down, left, right, fire, bus(5b)`
  - `RAYCAST_CORE`: `clk, pad(5b), mapd(8b), rst` → `px, py, col, we, swap, mapa, sfx`
  - `ANIM32_GPU`: `clk, scene(5b), use_ext, hold, rst` → `px, py, col, we, swap, sc_out(5b), frame(8b), sfx, done, busy`
- **Macros y variables**:
  - `let nombre = valor` / `const NOMBRE = valor`
  - `macro mi_bloque(a, b) ... endmacro` + `call mi_bloque(x, y)`
- **Agrupación visual**: añade `group="Nombre"` y opcionalmente `groupcolor="#00f2fe"` en `place`.
- **Coordenadas relativas**: usa `at +140,+0` o `at ~-120,~80`, o omite `at` para que el auto-layout organice el circuito por columnas DAG agrupadas.
