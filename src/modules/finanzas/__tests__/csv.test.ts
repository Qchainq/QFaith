import type { NombresDelCsv } from '../use-cases/csv';
import { cifraPlana, csvDeMovimientos, escribirCsv, formaDelCsv } from '../use-cases/csv';
import { abrirLibro } from '../use-cases/libro';
import { cuenta, deuda, finanzas, movimiento } from './datosDePrueba';

const PUNTO_Y_COMA = { separador: ';' } as const;
const PESOS = formaDelCsv('COP', 'es');

const nombres: NombresDelCsv = {
  deColumna: (columna) => columna,
  deTipo: (tipo) => tipo,
  deCategoria: ({ categoria }) => categoria,
  deCuenta: (id) => id,
  deDeuda: (id) => id,
  deAhorro: (id) => id,
  deDestino: ({ dar }) => dar,
};

const lineas = (csv: string): readonly string[] => csv.slice(1).trimEnd().split('\r\n');

describe('cómo se escribe', () => {
  it('empieza por la marca que hace que Excel lea bien los acentos', () => {
    expect(escribirCsv([['Educación']], PUNTO_Y_COMA)).toBe('\uFEFFEducación\r\n');
  });

  it('separa con punto y coma donde los decimales llevan coma', () => {
    expect(formaDelCsv('COP', 'es')).toEqual({ separador: ';', decimal: ',' });
    expect(formaDelCsv('EUR', 'es')).toEqual({ separador: ';', decimal: ',' });
    expect(formaDelCsv('MXN', 'es')).toEqual({ separador: ',', decimal: '.' });
    expect(formaDelCsv('COP', 'en')).toEqual({ separador: ',', decimal: '.' });
  });

  it('entrecomilla lo que lleva el separador, comillas o renglones', () => {
    expect(
      escribirCsv([['pan; leche', 'el "bueno"', 'uno\ndos', 'pan, leche']], PUNTO_Y_COMA),
    ).toBe('\uFEFF"pan; leche";"el ""bueno""";"uno\ndos";pan, leche\r\n');
  });

  it.each(['=1+1', '+57 300', '-pan', '@SUM(A1)', '  =1+1', '\t=1+1', '＝1+1'])(
    'no deja que «%s» se ejecute como una fórmula',
    (escrito) => {
      const [celda] = lineas(escribirCsv([[escrito]], PUNTO_Y_COMA));
      expect(celda!.replace(/^"/, '').startsWith("'")).toBe(true);
    },
  );

  it('escribe las cifras como números, sin separar los miles', () => {
    expect(cifraPlana(1_250_000, 'COP', PESOS)).toEqual({ cifra: '1250000' });
    expect(cifraPlana(-1250, 'EUR', PESOS)).toEqual({ cifra: '-12,50' });
    expect(cifraPlana(5, 'USD', formaDelCsv('USD', 'es'))).toEqual({ cifra: '0.05' });
    // Un número negativo es un número: no se le pone nada delante.
    expect(escribirCsv([[cifraPlana(-45_000, 'COP', PESOS)]], PUNTO_Y_COMA)).toBe(
      '\uFEFF-45000\r\n',
    );
  });
});

describe('los movimientos', () => {
  it('van del más antiguo al más nuevo, con su cabecera y sus nombres', () => {
    const todo = finanzas({
      cuentas: [cuenta('Banco')],
      movimientos: [
        movimiento('gasto', 45_000, '2026-08-03', {
          categoria: 'alimentacion',
          cuenta: 'Banco',
          descripcion: '=mercado',
          etiquetas: ['casa', 'agosto'],
        }),
        movimiento('ingreso', 2_000_000, '2026-08-01', { categoria: 'salario', cuenta: 'Banco' }),
      ],
    });
    const [cabecera, primero, segundo] = lineas(
      csvDeMovimientos(todo.movimientos, {
        finanzas: todo,
        libro: abrirLibro(todo),
        nombres,
        forma: PESOS,
      }),
    );
    expect(cabecera).toBe(
      'dia;tipo;categoria;descripcion;valor;moneda;gasto;cuenta;aCuenta;llego;deuda;intereses;ahorro;destino;persona;etiquetas;nota',
    );
    expect(primero).toBe('2026-08-01;ingreso;salario;;2000000;COP;;Banco;;;;;;;;;');
    expect(segundo).toBe(
      "2026-08-03;gasto;alimentacion;'=mercado;45000;COP;45000;Banco;;;;;;;;casa · agosto;",
    );
  });

  it('dice lo que llegó en la moneda a la que llegó, y no cuenta dos veces lo de la tarjeta', () => {
    const todo = finanzas({
      cuentas: [cuenta('Banco'), cuenta('Dólares', { moneda: 'USD' })],
      deudas: [deuda('Tarjeta', { tipo: 'tarjeta', inicial: 0 })],
      movimientos: [
        movimiento('traspaso', 400_000, '2026-08-01', {
          cuenta: 'Banco',
          cuentaDestino: 'Dólares',
          valorDestino: 10_050,
        }),
        movimiento('gasto', 60_000, '2026-08-02', { categoria: 'compras', deudaId: 'Tarjeta' }),
        movimiento('pago', 60_000, '2026-08-03', { cuenta: 'Banco', deudaId: 'Tarjeta' }),
      ],
    });
    const filas = lineas(
      csvDeMovimientos(todo.movimientos, {
        finanzas: todo,
        libro: abrirLibro(todo),
        nombres,
        forma: PESOS,
      }),
    ).map((linea) => linea.split(';'));
    expect(filas[1]!.slice(4, 10)).toEqual(['400000', 'COP', '', 'Banco', 'Dólares', '100,50']);
    // Comprar contó como gasto; pagar la tarjeta, ya no.
    expect(filas[2]![6]).toBe('60000');
    expect(filas[3]![6]).toBe('');
  });
});
