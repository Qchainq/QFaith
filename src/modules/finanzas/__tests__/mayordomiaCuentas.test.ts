// Qué se propone en cada tema según lo que la persona tenga, y las cuentas de las lecciones.
import { SIN_FINANZAS, type Finanzas } from '../models/finanzas';
import { LECCIONES, TEMAS, leccionDe, temaDe } from '../models/temas';
import { conIntereses, loQueSeJunta, mismaDeuda, unaCantidad } from '../use-cases/ejemplos';
import { abrirLibro } from '../use-cases/libro';
import { quePuedesHacer, temaParaAhora, temaSiguiente } from '../use-cases/quePuedesHacer';
import { ahorro, cuenta, deuda, fijo, movimiento, presupuesto } from './datosDePrueba';

const HOY = '2026-08-15';
const con = (suyo: Partial<Finanzas>): Finanzas => ({ ...SIN_FINANZAS, ...suyo });
const pasos = (de: Parameters<typeof quePuedesHacer>[0], finanzas: Finanzas) =>
  quePuedesHacer(de, finanzas, abrirLibro(finanzas), HOY);
const leidos = (unos: readonly string[]) => ({ ...SIN_FINANZAS.ajustes, leidos: [...unos] });

describe('los temas', () => {
  it('son los diez de siempre, y tres lecciones', () => {
    expect(TEMAS.map(({ id }) => id)).toEqual([
      'administracion',
      'diligencia',
      'deudas',
      'generosidad',
      'contentamiento',
      'ahorro',
      'honestidad',
      'trabajo',
      'prudencia',
      'planificacion',
    ]);
    expect(LECCIONES).toHaveLength(3);
    expect(temaDe('deudas')?.pasaje).toMatchObject({ libro: 'PRO', capitulo: 22 });
    expect(temaDe('fondoDeEmergencia')).toBeNull();
    expect(leccionDe('fondoDeEmergencia')?.icono).toBe('seguridad');
    expect(leccionDe('deudas')).toBeNull();
  });
});

describe('qué puedes hacer', () => {
  it('con todo vacío, cada tema propone algo que se puede empezar', () => {
    for (const { id } of [...TEMAS, ...LECCIONES]) {
      const suyos = pasos(id, SIN_FINANZAS);
      expect(suyos.length).toBeGreaterThan(0);
      expect(suyos.length).toBeLessThanOrEqual(2);
      // Nada que apunte a algo suyo: no tiene nada.
      expect(suyos.every(({ nombre }) => nombre === undefined)).toBe(true);
    }
  });

  it('con deudas, no propone apuntarlas sino salir de ellas, y averiguar la tasa que falta', () => {
    expect(pasos('deudas', SIN_FINANZAS).map(({ id }) => id)).toEqual([
      'anotarDeuda',
      'crearFondo',
    ]);
    const conDeuda = con({ deudas: [deuda('Tarjeta', { inicial: 500_000, tasa: null })] });
    expect(pasos('deudas', conDeuda)).toEqual([
      { id: 'verPlan', vista: { nombre: 'planDeDeudas' } },
      {
        id: 'completarTasa',
        vista: { nombre: 'escribir', clave: 'deuda:Tarjeta' },
        nombre: 'Tarjeta',
      },
    ]);
  });

  it('lo que se debe a una persona se repasa con ella, y no pide una tasa', () => {
    const finanzas = con({
      deudas: [deuda('Marta', { tipo: 'persona', inicial: 100_000, tasa: null })],
    });
    expect(pasos('honestidad', finanzas)[0]).toMatchObject({
      id: 'repasarAcuerdo',
      nombre: 'Marta',
    });
    expect(pasos('deudas', finanzas).map(({ id }) => id)).toEqual(['verPlan']);
  });

  it('una deuda ya saldada no cuenta', () => {
    const finanzas = con({ deudas: [deuda('Vieja', { inicial: 0 })] });
    expect(pasos('deudas', finanzas)[0]?.id).toBe('anotarDeuda');
  });

  it('sigue lo que ya tiene: la cuenta, el fondo, el presupuesto, los pagos', () => {
    const finanzas = con({
      cuentas: [cuenta('Cerrada', { cerrada: true }), cuenta('Banco')],
      ahorros: [ahorro('Por si acaso', { para: 'emergencia', cuando: null })],
      presupuestos: [presupuesto('2026-07')],
      fijos: [fijo('Música', { que: 'suscripcion' })],
      movimientos: [movimiento('gasto', 1000, HOY)],
    });
    expect(pasos('administracion', finanzas).map(({ id, nombre }) => [id, nombre])).toEqual([
      ['cuadrarCuenta', 'Banco'],
      ['verMovimientos', undefined],
    ]);
    expect(pasos('ahorro', finanzas).map(({ id }) => id)).toEqual(['verFondo', 'ponerDia']);
    expect(pasos('planificacion', finanzas)[0]?.id).toBe('verPresupuesto');
    expect(pasos('prudencia', finanzas)[0]?.id).toBe('verPagos');
    expect(pasos('contentamiento', finanzas).map(({ id }) => id)).toEqual([
      'verInformes',
      'revisarSuscripciones',
    ]);
  });
});

describe('por dónde seguir', () => {
  const ahora = (finanzas: Finanzas) => temaParaAhora(finanzas, abrirLibro(finanzas));

  it('primero lo que tiene que ver con lo suyo; si no, el que sigue; si no queda, nada', () => {
    expect(ahora(SIN_FINANZAS)).toEqual({ id: 'administracion', porque: null });
    const conDeuda = con({ deudas: [deuda('Banco', { inicial: 1000 })] });
    expect(ahora(conDeuda)).toEqual({ id: 'deudas', porque: 'deudas' });
    expect(ahora({ ...conDeuda, ajustes: leidos(['deudas']) })).toEqual({
      id: 'administracion',
      porque: null,
    });
    expect(ahora(con({ ajustes: leidos(TEMAS.map(({ id }) => id)) }))).toBeNull();
  });

  it('detrás del último va el primero sin leer', () => {
    expect(temaSiguiente('administracion', [])).toBe('diligencia');
    expect(temaSiguiente('planificacion', ['administracion'])).toBe('diligencia');
    expect(
      temaSiguiente(
        'planificacion',
        TEMAS.map(({ id }) => id),
      ),
    ).toBeNull();
  });
});

describe('las cuentas de las lecciones', () => {
  it('la misma deuda: con más cuota, menos meses y menos intereses', () => {
    const { debe, noBaja, maneras } = mismaDeuda('COP');
    const [poco, mucho] = maneras;
    expect(debe).toBe(1_000_000);
    expect(noBaja).toBe(20_000);
    expect(poco).toMatchObject({ cuota: 50_000, meses: 26 });
    expect(mucho).toMatchObject({ cuota: 100_000, meses: 12 });
    expect(mucho!.intereses).toBeLessThan(poco!.intereses);
    // En una moneda con céntimos, mil y no un millón.
    expect(unaCantidad('USD')).toBe(100_000);
  });

  it('apartar siempre lo mismo', () => {
    expect(loQueSeJunta(50_000, 'mes', 12)).toBe(600_000);
    expect(loQueSeJunta(50_000, 'semana', 12)).toBe(2_600_000);
    expect(loQueSeJunta(50_000, 'dosSemanas', 6)).toBe(650_000);
  });

  it('separa lo puesto de lo que dan los intereses', () => {
    expect(conIntereses({ inicial: 0, aporte: 100, tasa: 0 }, 1)).toEqual({
      puesto: 1200,
      intereses: 0,
      total: 1200,
    });
    const { puesto, intereses, total } = conIntereses(
      { inicial: 1_000_000, aporte: 0, tasa: 10 },
      1,
    );
    expect(puesto).toBe(1_000_000);
    expect(Math.abs(intereses - 100_000)).toBeLessThanOrEqual(1);
    expect(total).toBe(puesto + intereses);
  });
});
