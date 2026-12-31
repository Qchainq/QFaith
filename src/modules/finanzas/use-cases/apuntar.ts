// Lo que se hace con las finanzas y se guarda.
//
// Las pantallas no escriben registros: piden una de estas. Así, cambiar un valor deja siempre
// dicho cómo estaba, y pagar algo lo une siempre a su vez.
import type { ConMarca, DesdeFormulario } from '@shared/database/tipos';
import type { Moneda } from '@shared/i18n/dinero';

import {
  CAMBIOS_QUE_SE_RECUERDAN,
  CUADRES_QUE_SE_RECUERDAN,
  ESPACIO_PERSONAL,
  type Ahorro,
  type Ajustes,
  type Cambio,
  type ContenidoAhorro,
  type ContenidoCuenta,
  type ContenidoDeuda,
  type ContenidoFijo,
  type ContenidoFinanzas,
  type ContenidoMovimiento,
  type ContenidoPresupuesto,
  type Cuenta,
  type Deuda,
  type Fijo,
  type Movimiento,
  type Presupuesto,
} from '../models/finanzas';
import type { RepositorioFinanzas } from '../repositories/repositorioFinanzas';
import { movimientoDeUnaVez, saltadasHastaHoy, type ComoSePago, type Vez } from './pagos';

type Ahora = () => string;
const ahoraMismo: Ahora = () => new Date().toISOString();

/** Lo que mueve cuentas: si cambia, se recuerda cómo estaba. */
const loQueCuenta = ({
  tipo,
  valor,
  dia,
  categoria,
  cuenta,
}: ContenidoMovimiento): Omit<Cambio, 'cuando'> => ({ tipo, valor, dia, categoria, cuenta });

/** Lo nuevo, y dentro cómo estaba lo que se ha cambiado. */
export function conSuHistoria(
  habia: ContenidoMovimiento | null,
  nuevo: ContenidoMovimiento,
  cuando: string,
): ContenidoMovimiento {
  if (habia === null) return { ...nuevo, cambios: [] };
  const antes = loQueCuenta(habia);
  const igual = JSON.stringify(antes) === JSON.stringify(loQueCuenta(nuevo));
  return {
    ...nuevo,
    // De qué vez es no lo sabe el formulario, y no se le pregunta.
    origen: nuevo.origen ?? habia.origen,
    cambios: igual
      ? habia.cambios
      : [...habia.cambios, { cuando, ...antes }].slice(-CAMBIOS_QUE_SE_RECUERDAN),
  };
}

export type BorradorMovimiento = DesdeFormulario<
  ConMarca & {
    readonly id?: string;
    /** De uno nuevo que ya tiene algo colgado: el recibo se guardó con ese identificador. */
    readonly nuevoId?: string;
    readonly contenido: ContenidoMovimiento;
  }
>;

/** Sin `id` es nuevo. Si es de una vez de un pago fijo, ocupa el sitio de esa vez. */
export async function guardarMovimiento(
  repositorio: RepositorioFinanzas,
  { id, nuevoId, contenido, marca }: BorradorMovimiento,
  ahora: Ahora = ahoraMismo,
): Promise<Movimiento> {
  if (id === undefined) {
    if (nuevoId !== undefined) {
      // Con recibo no puede ocupar el sitio de su vez: el recibo cuelga de este identificador. Si
      // en otro teléfono sin conexión se pagó también, quedan los dos a la vista y se borra uno.
      return (await repositorio.guardar({ id: nuevoId, contenido, marca: null })) as Movimiento;
    }
    const { origen } = contenido;
    return origen === null
      ? ((await repositorio.guardar({ contenido, marca })) as Movimiento)
      : pagar(repositorio, contenido, origen, ahora);
  }
  const guardado = await repositorio.cambiar<ContenidoMovimiento>(
    id,
    'movimiento',
    (habia) => conSuHistoria(habia, contenido, ahora()),
    { marca },
  );
  // Se borró en otro teléfono mientras se cambiaba: lo que se escribió no se pierde.
  return guardado ?? ((await repositorio.guardar({ contenido, marca: null })) as Movimiento);
}

/**
 * Con el identificador de su vez: si en otro teléfono ya se pagó, es el mismo movimiento y no dos.
 * Si se había pagado y se borró, vuelve.
 */
async function pagar(
  repositorio: RepositorioFinanzas,
  contenido: ContenidoMovimiento,
  { fijoId, dia }: { readonly fijoId: string; readonly dia: string },
  ahora: Ahora,
): Promise<Movimiento> {
  const id = repositorio.idDe({ de: 'vez', fijoId, dia });
  const guardado = await repositorio.cambiar<ContenidoMovimiento>(
    id,
    'movimiento',
    (habia) => (habia === contenido ? habia : conSuHistoria(habia, contenido, ahora())),
    { siNoHay: contenido },
  );
  if (guardado === null) throw new Error('El pago no se ha podido guardar');
  return guardado;
}

/** Lo que dice que una vez se pagó. */
export const pagarVez = (
  repositorio: RepositorioFinanzas,
  {
    vez,
    como,
    ahorros,
  }: {
    readonly vez: Pick<Vez, 'compromiso' | 'dia'>;
    readonly como: ComoSePago;
    readonly ahorros: readonly Ahorro[];
  },
  ahora: Ahora = ahoraMismo,
): Promise<Movimiento> =>
  pagar(
    repositorio,
    movimientoDeUnaVez(vez, como, ahorros),
    { fijoId: vez.compromiso.id, dia: vez.dia },
    ahora,
  );

/** Une a su vez un movimiento que ya estaba apuntado suelto. */
export const unirAVez = (
  repositorio: RepositorioFinanzas,
  id: string,
  { compromiso, dia }: Pick<Vez, 'compromiso' | 'dia'>,
): Promise<Movimiento | null> =>
  repositorio.cambiar<ContenidoMovimiento>(id, 'movimiento', (habia) => ({
    ...habia,
    origen: { fijoId: compromiso.id, dia },
  }));

/** Esas veces no hubo que pagar, o ya no hace falta decirlo. Con `false`, vuelven a contar. */
export async function saltarVeces(
  repositorio: RepositorioFinanzas,
  veces: readonly Pick<Vez, 'compromiso' | 'dia'>[],
  saltar = true,
): Promise<void> {
  const dias = new Map<string, { readonly de: Vez['compromiso']['de']; readonly dias: string[] }>();
  for (const { compromiso, dia } of veces) {
    const suyos = dias.get(compromiso.id) ?? { de: compromiso.de, dias: [] };
    suyos.dias.push(dia);
    dias.set(compromiso.id, suyos);
  }
  for (const [id, { de, dias: cuales }] of dias) {
    const cambio = <C extends ContenidoFijo | ContenidoDeuda | ContenidoAhorro>(lo: C): C =>
      lo.cuando === null
        ? lo
        : {
            ...lo,
            cuando: saltar
              ? saltadasHastaHoy(lo.cuando, cuales)
              : {
                  ...lo.cuando,
                  saltadas: lo.cuando.saltadas.filter((dia) => !cuales.includes(dia)),
                },
          };
    if (de === 'cuota') await repositorio.cambiar<ContenidoDeuda>(id, 'deuda', cambio);
    else if (de === 'aporte') await repositorio.cambiar<ContenidoAhorro>(id, 'ahorro', cambio);
    else await repositorio.cambiar<ContenidoFijo>(id, 'fijo', cambio);
  }
}

// ── Cuadrar ──────────────────────────────────────────────────────────────

/** Qué era la diferencia: algo que se olvidó apuntar, o no se sabe. */
export type QueEraLaDiferencia = 'olvidado' | 'ajuste';

/** Un movimiento en blanco: lo que no se diga, no se dice. */
export const movimientoEnBlanco = (
  moneda: Moneda,
  dia: string,
  resto: Partial<ContenidoMovimiento> = {},
): ContenidoMovimiento => ({
  clase: 'movimiento',
  espacio: ESPACIO_PERSONAL,
  tipo: 'gasto',
  valor: 0,
  dia,
  categoria: null,
  cuenta: null,
  moneda,
  cuentaDestino: null,
  valorDestino: null,
  deudaId: null,
  interes: 0,
  ahorroId: null,
  dar: null,
  descripcion: '',
  nota: '',
  etiquetas: [],
  persona: '',
  origen: null,
  cambios: [],
  ...resto,
});

/**
 * Deja la cuenta con lo que hay de verdad. Lo que faltaba o sobraba se apunta, y se ve en la
 * lista: un saldo que cambiara sin decir por qué no lo entendería nadie.
 */
export async function cuadrarCuenta(
  repositorio: RepositorioFinanzas,
  {
    cuenta,
    loApuntado,
    loQueHay,
    dia,
    era,
    descripcion,
    categoria = null,
  }: {
    readonly cuenta: Cuenta;
    readonly loApuntado: number;
    readonly loQueHay: number;
    readonly dia: string;
    readonly era: QueEraLaDiferencia;
    readonly descripcion: string;
    /** De lo que se olvidó apuntar, si se sabe en qué fue. */
    readonly categoria?: string | null;
  },
  ahora: Ahora = ahoraMismo,
): Promise<void> {
  const diferencia = loQueHay - loApuntado;
  if (diferencia !== 0) {
    const olvidado = era === 'olvidado';
    await repositorio.guardar({
      contenido: movimientoEnBlanco(cuenta.moneda, dia, {
        tipo: olvidado ? (diferencia > 0 ? 'ingreso' : 'gasto') : 'ajuste',
        valor: olvidado ? Math.abs(diferencia) : diferencia,
        categoria: olvidado ? (categoria ?? (diferencia > 0 ? 'otrosIngresos' : 'otros')) : null,
        cuenta: cuenta.id,
        descripcion,
      }),
    });
  }
  // Después del movimiento: así también él queda cuadrado.
  await repositorio.cambiar<ContenidoCuenta>(cuenta.id, 'cuenta', (la) => ({
    ...la,
    cuadres: [...la.cuadres, { dia, saldo: loQueHay, diferencia, cuando: ahora() }].slice(
      -CUADRES_QUE_SE_RECUERDAN,
    ),
  }));
}

// ── Lo que se escribe en un formulario ───────────────────────────────────

export type DeFormulario<C> = DesdeFormulario<
  ConMarca & { readonly id?: string; readonly contenido: C }
>;

const guardarDe =
  <C extends ContenidoFinanzas, G>(
    clase: C['clase'],
    loQueNoEstaEnElFormulario: (lo: C) => Partial<C>,
  ) =>
  async (
    repositorio: RepositorioFinanzas,
    { id, contenido, marca }: DeFormulario<C>,
  ): Promise<G> => {
    if (id === undefined) return (await repositorio.guardar({ contenido, marca })) as unknown as G;
    const guardado = await repositorio.cambiar<C>(
      id,
      clase,
      (habia) => ({ ...contenido, ...loQueNoEstaEnElFormulario(habia) }),
      { marca },
    );
    return (guardado ?? (await repositorio.guardar({ contenido, marca: null }))) as unknown as G;
  };

/** Las veces que se saltaron no se escriben en el formulario: se quedan las que había. */
const conSusSaltadas = <C extends ContenidoFijo | ContenidoDeuda | ContenidoAhorro>(
  habia: C,
  nuevo: C,
): C['cuando'] =>
  nuevo.cuando === null || habia.cuando === null
    ? nuevo.cuando
    : { ...nuevo.cuando, saltadas: habia.cuando.saltadas };

export const guardarCuenta = guardarDe<ContenidoCuenta, Cuenta>('cuenta', ({ cuadres }) => ({
  cuadres,
}));

function guardarConCuando<C extends ContenidoFijo | ContenidoDeuda | ContenidoAhorro, G>(
  clase: C['clase'],
) {
  return (repositorio: RepositorioFinanzas, borrador: DeFormulario<C>): Promise<G> =>
    guardarDe<C, G>(
      clase,
      (habia) =>
        ({
          cuando: conSusSaltadas(habia, borrador.contenido),
          ...('recuerdo' in habia ? { recuerdo: habia.recuerdo } : {}),
        }) as Partial<C>,
    )(repositorio, borrador);
}
export const guardarFijo = guardarConCuando<ContenidoFijo, Fijo>('fijo');
export const guardarDeuda = guardarConCuando<ContenidoDeuda, Deuda>('deuda');
export const guardarAhorro = guardarConCuando<ContenidoAhorro, Ahorro>('ahorro');

/** El de un mes: siempre es el mismo registro, en todos los teléfonos. */
export async function guardarPresupuesto(
  repositorio: RepositorioFinanzas,
  contenido: ContenidoPresupuesto,
  cambio: (lo: ContenidoPresupuesto) => ContenidoPresupuesto = () => contenido,
): Promise<Presupuesto> {
  const { espacio, mes } = contenido;
  const guardado = await repositorio.cambiar<ContenidoPresupuesto>(
    repositorio.idDe({ de: 'presupuesto', espacio, mes }),
    'presupuesto',
    cambio,
    { siNoHay: contenido },
  );
  if (guardado === null) throw new Error('El presupuesto no se ha podido guardar');
  return guardado;
}

export const cerrarCuenta = (repositorio: RepositorioFinanzas, id: string, cerrada: boolean) =>
  repositorio.cambiar<ContenidoCuenta>(id, 'cuenta', (la) => ({ ...la, cerrada }));

export const cerrarAhorro = (repositorio: RepositorioFinanzas, id: string, cerrado: boolean) =>
  repositorio.cambiar<ContenidoAhorro>(id, 'ahorro', (el) => ({ ...el, cerrado }));

export const pausarFijo = (repositorio: RepositorioFinanzas, id: string, enPausa: boolean) =>
  repositorio.cambiar<ContenidoFijo>(id, 'fijo', (el) => ({ ...el, enPausa }));

/** Con qué recuerdo del Memorial se celebró. */
export const anotarRecuerdo = (
  repositorio: RepositorioFinanzas,
  {
    de,
    id,
    recuerdo,
  }: { readonly de: 'deuda' | 'ahorro'; readonly id: string; readonly recuerdo: string },
): Promise<unknown> =>
  de === 'deuda'
    ? repositorio.cambiar<ContenidoDeuda>(id, 'deuda', (la) => ({ ...la, recuerdo }))
    : repositorio.cambiar<ContenidoAhorro>(id, 'ahorro', (el) => ({ ...el, recuerdo }));

/** Un tema de mayordomía, leído o por leer. */
export const marcarLeido = (
  repositorio: RepositorioFinanzas,
  tema: string,
  leido: boolean,
): Promise<Ajustes> =>
  repositorio.cambiarAjustes((los) => ({
    ...los,
    leidos: leido ? [...new Set([...los.leidos, tema])] : los.leidos.filter((uno) => uno !== tema),
  }));
