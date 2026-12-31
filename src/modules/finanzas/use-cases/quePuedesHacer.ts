// La aplicación de cada tema: una o dos cosas que se hacen aquí mismo, según lo que la persona ya
// tenga. A quien ya lleva sus deudas no se le propone apuntarlas, sino mirar cómo salir de ellas.
//
// Nunca se dice que falte algo: son sitios a los que ir.
import { claveDe } from '../models/clave';
import type { Ahorro, Finanzas } from '../models/finanzas';
import { TEMAS, type IdDeLeccion, type IdDeTema } from '../models/temas';
import type { Vista } from '../models/vistas';
import type { Libro } from './libro';
import { presupuestoVigente } from './presupuesto';

export type IdDePaso =
  | 'anotarCuenta'
  | 'cuadrarCuenta'
  | 'cuentaAparte'
  | 'apuntarGasto'
  | 'verMovimientos'
  | 'apuntarIngreso'
  | 'verInformes'
  | 'ponerPago'
  | 'verPagos'
  | 'revisarSuscripciones'
  | 'anotarDeuda'
  | 'verPlan'
  | 'completarTasa'
  | 'anotarPrestamo'
  | 'repasarAcuerdo'
  | 'apuntarAyuda'
  | 'verGenerosidad'
  | 'hacerPresupuesto'
  | 'verPresupuesto'
  | 'crearFondo'
  | 'verFondo'
  | 'crearAhorro'
  | 'verAhorro'
  | 'ponerDia';

export interface PasoPosible {
  readonly id: IdDePaso;
  readonly vista: Vista;
  /** De quién o de qué cosa suya se habla. */
  readonly nombre?: string;
}

const escribir = (...como: Parameters<typeof claveDe>): Vista => ({
  nombre: 'escribir',
  clave: claveDe(...como),
});

export function quePuedesHacer(
  de: IdDeTema | IdDeLeccion,
  finanzas: Finanzas,
  libro: Libro,
  hoy: string,
): readonly PasoPosible[] {
  const mes = hoy.slice(0, 7);
  const cuenta = finanzas.cuentas.find(({ cerrada }) => !cerrada);
  const deudas = finanzas.deudas.filter(({ id }) => (libro.deudas.get(id) ?? 0) > 0);
  const ahorros = finanzas.ahorros.filter(({ cerrado }) => !cerrado);
  const fondo = ahorros.find(({ para }) => para === 'emergencia');
  const hayMovimientos = finanzas.movimientos.length > 0;

  const abrirAhorro = (id: 'verAhorro' | 'verFondo', uno: Ahorro): PasoPosible => ({
    id,
    vista: { nombre: 'ahorro', id: uno.id },
    nombre: uno.nombre,
  });
  const laCuenta: PasoPosible =
    cuenta === undefined
      ? { id: 'anotarCuenta', vista: escribir('cuenta') }
      : {
          id: 'cuadrarCuenta',
          vista: { nombre: 'cuadrar', id: cuenta.id },
          nombre: cuenta.nombre,
        };
  const apuntarGasto: PasoPosible = {
    id: 'apuntarGasto',
    vista: escribir('movimiento', { como: 'gasto' }),
  };
  const elFondo: PasoPosible =
    fondo === undefined
      ? { id: 'crearFondo', vista: escribir('ahorro', { como: 'emergencia' }) }
      : abrirAhorro('verFondo', fondo);
  const losPagos: PasoPosible = finanzas.fijos.some(
    ({ de: clase, enPausa }) => clase === 'pago' && !enPausa,
  )
    ? { id: 'verPagos', vista: { nombre: 'pagos' } }
    : { id: 'ponerPago', vista: escribir('fijo') };
  const elPresupuesto: PasoPosible =
    presupuestoVigente(finanzas, mes) === null
      ? { id: 'hacerPresupuesto', vista: escribir('presupuesto', { id: mes }) }
      : { id: 'verPresupuesto', vista: { nombre: 'presupuesto' } };
  const otroAhorro: PasoPosible = { id: 'crearAhorro', vista: escribir('ahorro') };
  /** Uno que aún no tiene cada cuándo se aparta. */
  const sinDia = ahorros.find(({ cuando }) => cuando === null);
  const programar: PasoPosible =
    sinDia === undefined
      ? otroAhorro
      : {
          id: 'ponerDia',
          vista: escribir('ahorro', { id: sinDia.id }),
          nombre: sinDia.nombre,
        };

  switch (de) {
    case 'administracion':
      return [
        laCuenta,
        hayMovimientos ? { id: 'verMovimientos', vista: { nombre: 'movimientos' } } : apuntarGasto,
      ];
    case 'diligencia':
      return [apuntarGasto, losPagos];
    case 'deudas': {
      if (deudas.length === 0) return [{ id: 'anotarDeuda', vista: escribir('deuda') }, elFondo];
      const sinTasa = deudas.find(({ tasa, tipo }) => tasa === null && tipo !== 'persona');
      return [
        { id: 'verPlan', vista: { nombre: 'planDeDeudas' } },
        ...(sinTasa === undefined
          ? []
          : [
              {
                id: 'completarTasa' as const,
                vista: escribir('deuda', { id: sinTasa.id }),
                nombre: sinTasa.acreedor,
              },
            ]),
      ];
    }
    case 'generosidad':
      return [
        { id: 'verGenerosidad', vista: { nombre: 'generosidad' } },
        { id: 'apuntarAyuda', vista: escribir('movimiento', { como: 'dar' }) },
      ];
    case 'contentamiento': {
      const suscripciones = finanzas.fijos.some(
        ({ que, de: clase, enPausa }) => clase === 'pago' && que === 'suscripcion' && !enPausa,
      );
      return [
        hayMovimientos ? { id: 'verInformes', vista: { nombre: 'informes' } } : apuntarGasto,
        ...(suscripciones
          ? [{ id: 'revisarSuscripciones' as const, vista: { nombre: 'pagos' as const } }]
          : []),
      ];
    }
    case 'ahorro':
      return [elFondo, programar];
    case 'honestidad': {
      const acordada = deudas.find(({ tipo }) => tipo === 'persona');
      return [
        acordada === undefined
          ? { id: 'anotarPrestamo', vista: escribir('deuda') }
          : {
              id: 'repasarAcuerdo',
              vista: { nombre: 'deuda', id: acordada.id },
              nombre: acordada.acreedor,
            },
        laCuenta,
      ];
    }
    case 'trabajo':
      return [
        { id: 'apuntarIngreso', vista: escribir('movimiento', { como: 'ingreso' }) },
        { id: 'cuentaAparte', vista: escribir('cuenta') },
      ];
    case 'prudencia':
      return [losPagos, elFondo];
    case 'planificacion':
      return [elPresupuesto, otroAhorro];
    case 'fondoDeEmergencia':
      return [elFondo];
    case 'ahorroProgramado':
      return [programar];
    case 'interesCompuesto': {
      const lejos = ahorros.find(({ para }) => para === 'jubilacion' || para === 'hijos');
      return [
        lejos === undefined ? otroAhorro : abrirAhorro('verAhorro', lejos),
        ...(deudas.length === 0
          ? []
          : [{ id: 'verPlan' as const, vista: { nombre: 'planDeDeudas' as const } }]),
      ];
    }
  }
}

export interface TemaParaAhora {
  readonly id: IdDeTema;
  /** Con qué suyo tiene que ver. `null` si es el que sigue. */
  readonly porque: 'deudas' | 'ahorro' | 'planificacion' | 'generosidad' | null;
}

/** El que se propone: uno que hable de lo que ya lleva, o el siguiente. `null` si no queda ninguno. */
export function temaParaAhora(finanzas: Finanzas, libro: Libro): TemaParaAhora | null {
  const { leidos } = finanzas.ajustes;
  const lleva = {
    deudas: finanzas.deudas.some(({ id }) => (libro.deudas.get(id) ?? 0) > 0),
    ahorro: finanzas.ahorros.some(({ cerrado }) => !cerrado),
    planificacion: finanzas.presupuestos.length > 0,
    generosidad: finanzas.movimientos.some(({ dar }) => dar !== null),
  };
  for (const id of ['deudas', 'ahorro', 'planificacion', 'generosidad'] as const) {
    if (lleva[id] && !leidos.includes(id)) return { id, porque: id };
  }
  const siguiente = TEMAS.find(({ id }) => !leidos.includes(id));
  return siguiente === undefined ? null : { id: siguiente.id, porque: null };
}

/** El que va detrás. Después del último, el primero que quede sin leer, o ninguno. */
export function temaSiguiente(id: IdDeTema, leidos: readonly string[]): IdDeTema | null {
  const cual = TEMAS.findIndex((tema) => tema.id === id);
  return (
    TEMAS[cual + 1]?.id ??
    TEMAS.find((tema) => tema.id !== id && !leidos.includes(tema.id))?.id ??
    null
  );
}
