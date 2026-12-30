// Repositorio de Hábitos.
//
// Mismo patrón que Diario y Oración. Lo propio de este módulo es que marcar
// un día cumplido es **idempotente**: el esquema tiene una restricción única
// por (hábito, día), y aquí se respeta buscando el registro existente antes
// de crear otro. Sin eso, dos dispositivos sin conexión crearían dos filas
// del mismo día y el recuento saldría doblado.
import type { AlmacenLocal, Metadatos, RegistroLocal } from '@shared/database/tipos';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import {
  cifrarConservando,
  conservando,
  sobreQueSeCorrige,
} from '@shared/services/contenido/conservar';
import {
  abrirTextoOpcional,
  sobreQueConserva,
  type TextoOpcional,
} from '@shared/services/contenido/textoOpcional';
import { generarUuid, generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import {
  CATEGORIAS_HABITO,
  esquemaConfiguracion,
  esquemaContenidoHabito,
  esquemaContenidoRegistro,
  FRECUENCIAS,
  type BorradorHabito,
  type CategoriaHabito,
  type ConfiguracionRepeticion,
  type Frecuencia,
  type Habito,
  type RegistroHabito,
} from '../models/habito';

export const TIPO_HABITO = 'habits';
export const TIPO_REGISTRO = 'habit_logs';

export interface DependenciasRepositorioHabitos {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveHabito: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
  readonly ahora?: () => string;
}

export interface LecturaHabitos {
  readonly habitos: readonly Habito[];
  readonly ilegibles: number;
}

const esCategoria = (valor: unknown): valor is CategoriaHabito =>
  typeof valor === 'string' && (CATEGORIAS_HABITO as readonly string[]).includes(valor);

const esFrecuencia = (valor: unknown): valor is Frecuencia =>
  typeof valor === 'string' && (FRECUENCIAS as readonly string[]).includes(valor);

const textoONulo = (valor: unknown): string | null => (typeof valor === 'string' ? valor : null);

export function crearRepositorioHabitos(dependencias: DependenciasRepositorioHabitos) {
  const { motor, almacen, usuarioId } = dependencias;
  const ahora = dependencias.ahora ?? (() => new Date().toISOString());

  const vinculo = (tipoEntidad: string, entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad,
    entidadId,
  });

  function abrir(registro: RegistroLocal): unknown | null {
    try {
      return JSON.parse(
        descifrar({
          sobre: registro.sobre,
          clave: dependencias.claveHabito(),
          vinculo: vinculo(registro.tipoEntidad, registro.id),
        }),
      );
    } catch {
      return null;
    }
  }

  const cifradoCon = (tipoEntidad: string, id: string) => ({
    clave: dependencias.claveHabito(),
    claveHash: dependencias.claveHash(),
    vinculo: vinculo(tipoEntidad, id),
  });

  function aHabito(registro: RegistroLocal): Habito | null {
    const bruto = abrir(registro);
    if (bruto === null) return null;

    const contenido = esquemaContenidoHabito.safeParse(bruto);
    if (!contenido.success) return null;

    const configuracion = esquemaConfiguracion.safeParse(registro.metadatos.schedule_config);
    const frecuencia = registro.metadatos.frequency;
    const categoria = registro.metadatos.category_code;

    return {
      id: registro.id,
      ...contenido.data,
      categoria: esCategoria(categoria) ? categoria : null,
      frecuencia: esFrecuencia(frecuencia) ? frecuencia : 'daily',
      configuracion: configuracion.success ? configuracion.data : { dias: [] },
      fechaInicio: textoONulo(registro.metadatos.start_date) ?? registro.creadoEn.slice(0, 10),
      fechaFin: textoONulo(registro.metadatos.end_date),
      recordatorioActivo: registro.metadatos.reminder_enabled === true,
      // Postgres devuelve «08:00:00» aunque se le mandara «08:00».
      horaRecordatorio: textoONulo(registro.metadatos.reminder_time)?.slice(0, 5) ?? null,
      activo: registro.metadatos.is_active !== false,
      creadoEn: registro.creadoEn,
      actualizadoEn: registro.actualizadoEn,
    };
  }

  const notaDe = (registro: RegistroLocal): TextoOpcional =>
    abrirTextoOpcional({
      sobre: registro.sobre,
      clave: dependencias.claveHabito,
      vinculo: vinculo(TIPO_REGISTRO, registro.id),
      leer: (contenido) => esquemaContenidoRegistro.parse(contenido).nota,
    });

  function aRegistro(registro: RegistroLocal): RegistroHabito | null {
    const habitoId = registro.metadatos.habit_id;
    const fecha = registro.metadatos.completion_date;
    if (typeof habitoId !== 'string' || typeof fecha !== 'string') return null;

    // Una nota que no abre no deshace el día: se hizo igual.
    return { id: registro.id, habitoId, fecha, nota: notaDe(registro).texto };
  }

  function metadatosDe(habito: {
    readonly categoria: CategoriaHabito | null;
    readonly frecuencia: Frecuencia;
    readonly configuracion: ConfiguracionRepeticion;
    readonly fechaInicio: string;
    readonly fechaFin: string | null;
    readonly recordatorioActivo: boolean;
    readonly horaRecordatorio: string | null;
    readonly activo: boolean;
  }): Metadatos {
    return {
      category_code: habito.categoria,
      frequency: habito.frecuencia,
      schedule_config: habito.configuracion,
      start_date: habito.fechaInicio,
      end_date: habito.fechaFin,
      reminder_enabled: habito.recordatorioActivo,
      reminder_time: habito.horaRecordatorio,
      is_active: habito.activo,
      sort_order: 0,
    };
  }

  async function listar(): Promise<LecturaHabitos> {
    const registros = await almacen.listar(TIPO_HABITO);
    const habitos: Habito[] = [];
    let ilegibles = 0;

    for (const registro of registros) {
      const habito = aHabito(registro);
      if (habito === null) ilegibles += 1;
      else habitos.push(habito);
    }

    // Los activos primero, y dentro de cada grupo por antigüedad.
    habitos.sort(
      (a, b) => Number(b.activo) - Number(a.activo) || a.creadoEn.localeCompare(b.creadoEn),
    );

    return { habitos, ilegibles };
  }

  async function obtener(id: string): Promise<Habito | null> {
    const registro = await obtenerVigente(almacen, TIPO_HABITO, id);
    return registro === null ? null : aHabito(registro);
  }

  async function guardar(borrador: BorradorHabito): Promise<Habito> {
    const id = borrador.id ?? generarUuid();
    const previo = await obtenerVigente(almacen, TIPO_HABITO, id);
    const existente = previo === null ? null : aHabito(previo);

    const nuevos = metadatosDe({
      categoria:
        borrador.categoria === undefined ? (existente?.categoria ?? null) : borrador.categoria,
      frecuencia: borrador.frecuencia ?? existente?.frecuencia ?? 'daily',
      configuracion: borrador.configuracion ?? existente?.configuracion ?? { dias: [] },
      fechaInicio: borrador.fechaInicio ?? existente?.fechaInicio ?? ahora().slice(0, 10),
      fechaFin: borrador.fechaFin === undefined ? (existente?.fechaFin ?? null) : borrador.fechaFin,
      recordatorioActivo: borrador.recordatorioActivo ?? existente?.recordatorioActivo ?? false,
      horaRecordatorio:
        borrador.horaRecordatorio === undefined
          ? (existente?.horaRecordatorio ?? null)
          : borrador.horaRecordatorio,
      activo: borrador.activo ?? existente?.activo ?? true,
    });

    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_HABITO,
      sobre: cifrarConservando({
        esquema: esquemaContenidoHabito,
        contenido: { titulo: borrador.titulo, descripcion: borrador.descripcion },
        habia: await sobreQueSeCorrige(almacen, TIPO_HABITO, id, borrador.marca),
        ...cifradoCon(TIPO_HABITO, id),
      }),
      // «Cada mes» puede no estar en la lista de esta versión: no pasa a ser «cada día».
      metadatos: conservando(previo?.metadatos, existente && metadatosDe(existente), nuevos),
      marca: borrador.marca,
    });

    const guardado = aHabito(registro);
    if (guardado === null) {
      throw new Error('El hábito recién guardado no se puede releer');
    }
    return guardado;
  }

  async function eliminar(id: string): Promise<void> {
    await motor.registrarEliminacionLocal(TIPO_HABITO, id);
  }

  // Inicio y la agenda piden los días de todos los hábitos a la vez, y salen de la misma
  // lista: se lee una sola vez para los que se piden en el mismo instante. Solo para esos,
  // porque lo que se pida después puede venir de haber marcado algo.
  let aLaVez: ReturnType<typeof almacen.listar> | null = null;
  function todosLosRegistros(): ReturnType<typeof almacen.listar> {
    if (aLaVez === null) {
      aLaVez = almacen.listar(TIPO_REGISTRO);
      void Promise.resolve().then(() => {
        aLaVez = null;
      });
    }
    return aLaVez;
  }

  /** Sin abrir la nota: para saber el día no hace falta, y con los años son miles. */
  async function registrosDe(habitoId: string) {
    return (await todosLosRegistros()).flatMap(({ id, metadatos }) =>
      metadatos.habit_id === habitoId && typeof metadatos.completion_date === 'string'
        ? [{ id, fecha: metadatos.completion_date }]
        : [],
    );
  }

  /**
   * Marca un día como cumplido. Repetirlo no duplica nada.
   *
   * La idempotencia no es una comodidad: el esquema tiene una restricción
   * única por (hábito, día), y dos dispositivos sin conexión chocarían con
   * ella. Por eso el identificador se deriva del hábito y del día, y el
   * segundo corrige al primero en vez de chocar.
   *
   * La restricción cuenta también lo que está en la papelera: si se desmarcó y
   * se vuelve a marcar, se recupera aquel registro en lugar de crear otro que
   * el servidor no admitiría.
   */
  async function marcarCumplido(parametros: {
    readonly habitoId: string;
    readonly fecha: string;
    readonly nota?: string;
  }): Promise<RegistroHabito> {
    const deEseDia = (await almacen.listar(TIPO_REGISTRO, { incluirEliminados: true })).filter(
      ({ metadatos }) =>
        metadatos.habit_id === parametros.habitoId &&
        metadatos.completion_date === parametros.fecha,
    );
    const previo = deEseDia.find((registro) => registro.eliminadoEn === null) ?? deEseDia[0];
    const id =
      previo?.id ??
      generarUuidDesde(`registro/${usuarioId}/${parametros.habitoId}/${parametros.fecha}`);
    const escrita = previo === undefined ? null : { sobre: previo.sobre, ...notaDe(previo) };
    // Volver a marcarlo sin escribir nada no borra lo que ya se escribió.
    const nota = parametros.nota ?? escrita?.texto ?? '';

    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_REGISTRO,
      sobre: sobreQueConserva({
        previo: escrita,
        texto: nota,
        cifrar: () =>
          cifrarConservando({
            esquema: esquemaContenidoRegistro,
            contenido: { nota },
            habia: previo?.sobre ?? null,
            ...cifradoCon(TIPO_REGISTRO, id),
          }),
      }),
      metadatos: {
        habit_id: parametros.habitoId,
        completion_date: parametros.fecha,
        completed: true,
        completed_at: ahora(),
      },
    });

    const guardado = aRegistro(registro);
    if (guardado === null) {
      throw new Error('El registro recién guardado no se puede releer');
    }
    return guardado;
  }

  /** Deshace la marca del día. No deja constancia de un fallo: la retira. */
  async function deshacerCumplido(habitoId: string, fecha: string): Promise<void> {
    const existente = (await registrosDe(habitoId)).find((registro) => registro.fecha === fecha);
    if (existente !== undefined) {
      await motor.registrarEliminacionLocal(TIPO_REGISTRO, existente.id);
    }
  }

  /** Días cumplidos de un hábito, de más reciente a más antiguo. */
  async function diasCumplidos(habitoId: string): Promise<readonly string[]> {
    return (await registrosDe(habitoId))
      .map((registro) => registro.fecha)
      .sort((a, b) => b.localeCompare(a));
  }

  /** Lo de un día, con lo que se escribió de él. */
  async function delDia(habitoId: string, fecha: string): Promise<RegistroHabito | null> {
    const id = (await registrosDe(habitoId)).find((registro) => registro.fecha === fecha)?.id;
    const registro = id === undefined ? null : await obtenerVigente(almacen, TIPO_REGISTRO, id);
    return registro === null ? null : aRegistro(registro);
  }

  /**
   * Lo que se escribió de cada día desde ese, de lo más reciente a lo más antiguo.
   *
   * Abre cada registro, y con los años son miles: solo hace falta al mirar uno por dentro.
   */
  async function notasDesde(habitoId: string, desde: string): Promise<readonly RegistroHabito[]> {
    return (await almacen.listar(TIPO_REGISTRO))
      .filter(
        ({ metadatos: { habit_id: suyo, completion_date: dia } }) =>
          suyo === habitoId && typeof dia === 'string' && dia >= desde,
      )
      .flatMap((registro) => aRegistro(registro) ?? [])
      .filter(({ nota }) => nota.trim() !== '')
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  return {
    listar,
    obtener,
    guardar,
    eliminar,
    marcarCumplido,
    deshacerCumplido,
    diasCumplidos,
    delDia,
    notasDesde,
  };
}

export type RepositorioHabitos = ReturnType<typeof crearRepositorioHabitos>;
