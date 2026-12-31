// Seguimiento personal de un plan de lectura.
//
// La mitad privada del módulo: por dónde va cada persona y qué escribió al
// leer. Va por el motor como el resto del contenido propio.
//
// Toda la lógica de este archivo se reduce a una frase: **el plan avanza
// cuando alguien lee, nunca cuando pasa el tiempo.** Aquí no se llama a
// `Date` para decidir nada; solo para poner la marca de cuándo se completó un
// día, que es un dato, no una condición. Si en algún momento aparece una resta
// de fechas en este archivo, algo se ha torcido (invariante 12).
//
// Un plan a medida va aquí entero, dentro del sobre de su inscripción (`planPropio.ts`). Los
// del catálogo llevan en el suyo solo lo que la persona les ha puesto: el aviso y qué días
// lee. Todo lo demás —el día por el que se va, lo leído, pausar, dejar, repetir— es lo mismo
// para los dos.
//
// Uno de la casa va como los de a medida, con su número dentro (`guia`): cuál es no lo sabe
// nadie más que el teléfono. Lo que se lee cada día lo pone `contenido/`.
import type { AlmacenLocal, ConMarca, MarcaDeVersion, RegistroLocal } from '@shared/database/tipos';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import { diaDe } from '@shared/i18n/fechas';
import { cifrarConservando, sobreQueSeCorrige } from '@shared/services/contenido/conservar';
import { sobreQueConserva } from '@shared/services/contenido/textoOpcional';
import { generarUuid, generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, SobreCifrado, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import { guiaDe } from '../contenido/planesDeLaCasa';
import type { Practica } from '../models/guia';
import { capitulosDe } from '../models/lectura';
import { acomodarLoLeido } from '../models/reparto';
import {
  esEstadoInscripcion,
  esquemaContenidoProgreso,
  estaViva,
  trasLeer,
  type ContenidoProgreso,
  type DiaCompletado,
  type Inscripcion,
} from '../models/plan';
import {
  aMedida,
  esquemaAjustesDePlan,
  esquemaPlanPropio,
  nombreQueCabe,
  SIN_AJUSTES,
  type AjustesDePlan,
  type DelGrupo,
  type LoQueSeAnota,
  type PlanPropio,
} from '../models/planPropio';

export const TIPO_INSCRIPCION = 'user_reading_plans';
export const TIPO_PROGRESO = 'reading_progress';

/**
 * Lo de un día que no cuenta al comparar dos versiones. Qué capítulos se llevan marcados no es
 * algo entre lo que elegir: ni entre dos teléfonos, que lo suman (`juntarLoApuntado.ts`), ni al
 * guardar lo que se escribía mientras se iban marcando.
 */
export const LO_APUNTADO = [
  'hechos',
  'animo',
  'practica',
] as const satisfies readonly (keyof ContenidoProgreso)[];

/**
 * Lo de un plan a medida que tampoco cuenta. Lo del grupo lo copia la aplicación de lo que dice
 * el servidor: si mientras tanto se cambió el aviso en otro teléfono no hay nada que elegir, se
 * vuelve a copiar. Salirse sí es de la persona, y lo dice `dejeDe`, que cuenta como lo demás que
 * se escribe. En qué recuerdo se guardó también lo apunta la aplicación, y los objetivos de la
 * semana que se cumplieron se suman, como lo leído.
 */
export const LO_COPIADO_AL_PLAN = [
  'grupo',
  'recuerdo',
  'objetivos',
] as const satisfies readonly (keyof PlanPropio)[];

export interface DependenciasRepositorioSeguimiento {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly clavePlanes: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
  /** Inyectable para las pruebas. Solo marca instantes, nunca decide nada. */
  readonly ahora?: () => Date;
}

export interface DiaPorCompletar extends ConMarca {
  readonly inscripcionId: string;
  readonly numero: number;
  /** Cuántos tiene el plan. En uno a medida mandan sus lecturas, y no este número. */
  readonly totalDias: number;
  /** Sin ella se queda lo que ya hubiera escrito. */
  readonly reflexion?: string;
  /** Lo que se le dice al grupo al marcarla. Sin él se queda el que hubiera. */
  readonly animo?: string | null;
  /** Qué hizo con la acción del día. Sin ella se queda lo que hubiera dicho. */
  readonly practica?: Practica | null;
}

export interface ReflexionReescrita extends ConMarca {
  readonly inscripcionId: string;
  readonly numero: number;
  readonly reflexion: string;
}

/** Un capítulo o un pasaje de un día que se marca, o se desmarca, sin acabar el día. */
export interface PasajePorMarcar {
  readonly inscripcionId: string;
  readonly numero: number;
  /** De `claveDePasaje` o de `capitulosDe`: `GEN 1`. */
  readonly pasaje: string;
  readonly leido: boolean;
}

/** Lo que se cambia en «Ajustar». Lo que no viene se queda como está. */
export interface CambiosDePlan extends Partial<AjustesDePlan>, ConMarca {
  readonly inscripcionId: string;
  /** Solo en uno a medida: los demás se llaman como en el catálogo. */
  readonly nombre?: string;
}

/** Un día leído entero, sin lo que lleve dentro. */
export interface DiaLeido {
  readonly numero: number;
  readonly completadoEn: string;
}

/** Un plan a medida que se puede abrir. */
export type InscripcionPropia = Inscripcion & { readonly propio: PlanPropio };

/** Lo que hay dentro del sobre de una inscripción. */
type LoDeDentro = Pick<
  Inscripcion,
  'propio' | 'aviso' | 'dias' | 'recuerdo' | 'objetivos' | 'ilegible'
>;

const conNombreQueCabe = (propio: PlanPropio): PlanPropio => ({
  ...propio,
  nombre: nombreQueCabe(propio.nombre),
});

/**
 * Lo que tienen en común todas las vueltas a un plan de la casa, haya empezado en el servidor o
 * aquí. Con un grupo no: esa lectura es la del grupo, y se puede llevar a la vez por su cuenta.
 * Tampoco la que sigue quien se salió de él: podría tener ya la suya, y serían dos en marcha.
 */
const recorridoDeLaCasa = (guia: number): string => `guia/${guia}`;

export function crearRepositorioSeguimiento(dependencias: DependenciasRepositorioSeguimiento) {
  const { motor, almacen, usuarioId } = dependencias;
  const ahora = dependencias.ahora ?? (() => new Date());
  /** El día del teléfono. En UTC, de noche en América ya sería mañana. */
  const hoy = (): string => diaDe(ahora().toISOString());

  const vinculo = (tipoEntidad: string, entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad,
    entidadId,
  });

  /**
   * Identificador de un día, derivado de la inscripción y el número.
   *
   * Dos dispositivos sin conexión que completen el mismo día calculan el mismo
   * identificador, de modo que el segundo corrige al primero en vez de chocar
   * contra la restricción única del servidor.
   */
  const idDelDia = (inscripcionId: string, numero: number): string =>
    generarUuidDesde(`progreso/${usuarioId}/${inscripcionId}/${numero}`);

  /**
   * Abre lo que lleva dentro una inscripción.
   *
   * Lo que no se abre no se toma por vacío: de uno del catálogo se sigue pudiendo leer, y de
   * uno a medida se dice, porque el plan está ahí dentro.
   */
  function loDeDentro({ id, sobre }: RegistroLocal, esPropio: boolean): LoDeDentro {
    const cerrado: LoDeDentro = { ...SIN_AJUSTES, propio: null, ilegible: true };
    // Sin nada es que no se le ha puesto nada. A uno a medida le falta el plan.
    if (sobre.encryptedPayload === '') return { ...cerrado, ilegible: esPropio };
    // Fuera del intento: que falte la clave porque la aplicación se ha bloqueado no dice nada
    // de lo que hay escrito.
    const clave = dependencias.clavePlanes();
    try {
      const contenido: unknown = JSON.parse(
        descifrar({ sobre, clave, vinculo: vinculo(TIPO_INSCRIPCION, id) }),
      );
      if (!esPropio) {
        return { ...esquemaAjustesDePlan.parse(contenido), propio: null, ilegible: false };
      }
      const propio = esquemaPlanPropio.parse(contenido);
      const { aviso, dias, recuerdo, objetivos } = propio;
      return { propio, aviso, dias, recuerdo, objetivos, ilegible: false };
    } catch {
      return cerrado;
    }
  }

  function aInscripcion(registro: RegistroLocal): Inscripcion {
    const { id, metadatos } = registro;
    const planId = typeof metadatos.plan_id === 'string' ? metadatos.plan_id : null;
    const dia = metadatos.current_day;
    const estado = metadatos.status;
    const empezado = metadatos.started_at;
    const dentro = loDeDentro(registro, planId === null);
    const guia = guiaDe({ planId: planId ?? id, propio: dentro.propio });

    return {
      id,
      planId: planId ?? id,
      recorrido:
        guia !== null && (dentro.propio?.grupo ?? dentro.propio?.dejeDe ?? null) === null
          ? recorridoDeLaCasa(guia)
          : (planId ?? dentro.propio?.vueltaDe ?? id),
      esPropio: planId === null,
      ...dentro,
      diaActual: Math.min(
        typeof dia === 'number' ? dia : 1,
        // Se pudo repartir en menos lecturas en otro teléfono mientras aquí se iba por más allá.
        dentro.propio?.lecturas.length ?? Infinity,
      ),
      estado: esEstadoInscripcion(estado) ? estado : 'active',
      empezadoEn: typeof empezado === 'string' ? empezado : registro.creadoEn.slice(0, 10),
      completadoEn: typeof metadatos.completed_at === 'string' ? metadatos.completed_at : null,
    };
  }

  /** Cierra el plan a medida, con lo que esta versión no entienda de lo que hubiera. */
  const sobreDelPropio = (id: string, propio: PlanPropio, habia: SobreCifrado | null) =>
    cifrarConservando({
      // Lo que el esquema no admita falla aquí y no se guarda: un plan que después no se
      // abriera sería perderlo.
      esquema: esquemaPlanPropio,
      contenido: propio,
      loQueNadieEscribe: LO_COPIADO_AL_PLAN,
      habia,
      clave: dependencias.clavePlanes(),
      claveHash: dependencias.claveHash(),
      vinculo: vinculo(TIPO_INSCRIPCION, id),
    });

  /** El de uno del catálogo. Sin nada que decir, `{}`: así lo entienden las versiones de antes. */
  const sobreDeAjustes = (
    id: string,
    { aviso, dias }: AjustesDePlan,
    habia: SobreCifrado | null,
    anotado: LoQueSeAnota = {},
  ) => {
    const cual = {
      clave: dependencias.clavePlanes(),
      claveHash: dependencias.claveHash(),
      vinculo: vinculo(TIPO_INSCRIPCION, id),
    };
    return habia === null && aviso === null && dias.length === 7
      ? cifrar({ contenido: '{}', ...cual })
      : cifrarConservando({
          esquema: esquemaAjustesDePlan,
          contenido: {
            aviso,
            dias: [...dias],
            ...anotado,
            ...(anotado.objetivos === undefined ? {} : { objetivos: [...anotado.objetivos] }),
          },
          loQueNadieEscribe: ['recuerdo', 'objetivos'],
          habia,
          ...cual,
        });
  };

  /** Lo que lleva dentro un día, o lo de uno en blanco si no se puede abrir. */
  function contenidoDelDia({
    id,
    sobre,
  }: RegistroLocal): ContenidoProgreso & { readonly ilegible: boolean } {
    const enBlanco = { ...esquemaContenidoProgreso.parse({}), ilegible: false };
    if (sobre.encryptedPayload === '') return enBlanco;
    const clave = dependencias.clavePlanes();
    try {
      const texto = descifrar({ sobre, clave, vinculo: vinculo(TIPO_PROGRESO, id) });
      return { ...esquemaContenidoProgreso.parse(JSON.parse(texto)), ilegible: false };
    } catch {
      return { ...enBlanco, ilegible: true };
    }
  }

  /**
   * Cambia algo de un día y lo guarda.
   *
   * Lo que no se cambia se queda como está, también lo que hubiera escrito y no se pueda
   * abrir. Escribir encima de ello, en cambio, falla: en un día no caben las dos cosas.
   */
  async function guardarDia(parametros: {
    readonly inscripcionId: string;
    readonly numero: number;
    readonly contenido: (habia: ContenidoProgreso) => Partial<ContenidoProgreso>;
    readonly completadoEn: (habia: string | null) => string | null;
    readonly marca?: MarcaDeVersion | undefined;
  }): Promise<DiaCompletado> {
    const { inscripcionId, numero, marca } = parametros;
    const idDia = idDelDia(inscripcionId, numero);
    const previo = await obtenerVigente(almacen, TIPO_PROGRESO, idDia);
    const habia = previo === null ? null : contenidoDelDia(previo);
    const { reflexion, hechos, animo, practica } = habia ?? esquemaContenidoProgreso.parse({});
    const deAntes = { reflexion, hechos, animo, practica };
    const contenido = { ...deAntes, ...parametros.contenido(deAntes) };
    const corrige = await sobreQueSeCorrige(almacen, TIPO_PROGRESO, idDia, marca);

    const registro = await motor.registrarCambioLocal({
      id: idDia,
      tipoEntidad: TIPO_PROGRESO,
      sobre: sobreQueConserva({
        previo:
          previo === null ? null : { sobre: previo.sobre, ilegible: habia?.ilegible === true },
        texto: contenido.reflexion,
        cifrar: () =>
          cifrarConservando({
            esquema: esquemaContenidoProgreso,
            // Sin reflexión se cifra una vacía en lugar de omitir el sobre: así el motor trata
            // todas las filas igual y no hay dos formas de leerlas.
            contenido,
            loQueNadieEscribe: LO_APUNTADO,
            habia: corrige,
            clave: dependencias.clavePlanes(),
            claveHash: dependencias.claveHash(),
            vinculo: vinculo(TIPO_PROGRESO, idDia),
          }),
      }),
      metadatos: {
        user_plan_id: inscripcionId,
        day_number: numero,
        completed_at: parametros.completadoEn(
          typeof previo?.metadatos.completed_at === 'string' ? previo.metadatos.completed_at : null,
        ),
      },
      marca,
    });

    const dia = aDia(registro);
    if (dia === null) throw new Error('El día recién guardado no se puede releer');
    return dia;
  }

  function aDia(registro: RegistroLocal): DiaCompletado | null {
    const { metadatos } = registro;
    if (typeof metadatos.user_plan_id !== 'string' || typeof metadatos.day_number !== 'number') {
      return null;
    }

    // Una reflexión que no abre no invalida el día: haberlo leído sigue siendo
    // cierto.
    return {
      inscripcionId: metadatos.user_plan_id,
      numero: metadatos.day_number,
      completadoEn: typeof metadatos.completed_at === 'string' ? metadatos.completed_at : null,
      ...contenidoDelDia(registro),
    };
  }

  /**
   * Inscripciones vigentes, de la más reciente a la más antigua.
   *
   * De las que empezaron el mismo día, primero la que está en marcha y luego la que se
   * creó después: quien acaba o deja un plan y lo repite esa tarde está en la segunda
   * vuelta.
   */
  async function inscripciones(): Promise<readonly Inscripcion[]> {
    const registros = await almacen.listar(TIPO_INSCRIPCION);
    return registros
      .map((registro) => ({ inscripcion: aInscripcion(registro), creadoEn: registro.creadoEn }))
      .sort(
        ({ inscripcion: a, creadoEn: deA }, { inscripcion: b, creadoEn: deB }) =>
          b.empezadoEn.localeCompare(a.empezadoEn) ||
          Number(estaViva(b)) - Number(estaViva(a)) ||
          deB.localeCompare(deA),
      )
      .map(({ inscripcion }) => inscripcion);
  }

  /** La vuelta en marcha de un plan: por el suyo del catálogo, o por su `recorrido`. */
  const vivaDelPlan = async (recorrido: string): Promise<Inscripcion | null> =>
    (await inscripciones()).find((i) => i.recorrido === recorrido && estaViva(i)) ?? null;

  /**
   * Empieza un plan del catálogo.
   *
   * Si ya hay una inscripción viva al mismo plan, se devuelve esa: apuntarse
   * dos veces es apuntarse una. Si la anterior se abandonó o se completó, sí
   * se crea una nueva — volver a hacer un plan es algo que la gente hace, y
   * el recorrido anterior no se pisa.
   */
  async function empezar(planId: string, ajustes: AjustesDePlan = SIN_AJUSTES) {
    const viva = await vivaDelPlan(planId);
    if (viva !== null) return viva;
    const id = generarUuid();
    return inscribir(id, planId, sobreDeAjustes(id, ajustes, null));
  }

  /**
   * Empieza un plan a medida. Se pueden llevar varios a la vez.
   *
   * De una lectura en grupo, uno: unirse dos veces es unirse una. Y como se puede hacer en dos
   * teléfonos sin que sepan el uno del otro, el identificador sale del de la lectura, y es el
   * mismo plan en los dos. Con uno de la casa pasa lo mismo, y se hace lo mismo.
   */
  async function crearPropio(propio: PlanPropio): Promise<Inscripcion> {
    const { grupo } = propio;
    let id = generarUuid();
    if (grupo !== null) {
      const ya = (await inscripciones()).find(
        (una) => una.propio?.grupo?.id === grupo.id && estaViva(una),
      );
      if (ya !== undefined) return ya;
      id = await elPrimeroLibre(`lectura/${usuarioId}/${grupo.id}`);
    } else if (typeof propio.guia === 'number') {
      const ya = await vivaDelPlan(recorridoDeLaCasa(propio.guia));
      if (ya !== null) return ya;
      id = await elPrimeroLibre(`guia/${usuarioId}/${propio.guia}`);
    }
    return inscribir(id, null, sobreDelPropio(id, conNombreQueCabe(propio), null));
  }

  /** Si ya se usó —se dejó, o se terminó—, el siguiente sale de aquel. */
  async function elPrimeroLibre(semilla: string): Promise<string> {
    let id = generarUuidDesde(semilla);
    while ((await almacen.obtener(TIPO_INSCRIPCION, id)) !== null) {
      id = generarUuidDesde(`repeticion/${usuarioId}/${id}`);
    }
    return id;
  }

  /**
   * Otra vuelta a un plan que se terminó o se dejó, desde el día uno.
   *
   * La anterior se queda como está, con lo que se escribió en ella. Los días y el aviso que
   * tuviera pasan a la nueva, y uno a medida se vuelve a leer con el mismo reparto. El grupo,
   * no: su lectura fue la de entonces.
   *
   * Repetir no necesita red, porque el plan está en el teléfono, así que dos
   * dispositivos pueden hacerlo sin saber el uno del otro. El servidor solo admite
   * una vuelta en curso de cada plan del catálogo y rechazaría la segunda con todos sus
   * días. Por eso el identificador sale del de la vuelta anterior: los dos calculan el mismo
   * y es una sola. Y por lo mismo el comienzo no se cambia por el de hoy: lo que va dentro
   * tiene que salir igual en los dos, y pasado su día ya no cuenta para nada.
   */
  async function repetir(inscripcionId: string): Promise<Inscripcion> {
    const anterior = aInscripcion(await exigirInscripcion(inscripcionId));
    if (anterior.esPropio && anterior.propio === null) {
      throw new Error('Un plan que no se puede abrir no se puede repetir');
    }
    const guia = guiaDe(anterior);
    // La que se hizo con un grupo se repite por cuenta de uno: con las demás vueltas a ese plan.
    const recorrido = guia === null ? anterior.recorrido : recorridoDeLaCasa(guia);
    const yaViva = await vivaDelPlan(recorrido);
    if (yaViva !== null) return yaViva;

    // Si ya se repitió antes desde esta, la siguiente sale de aquella.
    const id = await elPrimeroLibre(`repeticion/${usuarioId}/${inscripcionId}`);
    return anterior.propio === null
      ? inscribir(id, anterior.planId, sobreDeAjustes(id, anterior, null))
      : inscribir(
          id,
          null,
          sobreDelPropio(
            id,
            {
              ...anterior.propio,
              grupo: null,
              dejeDe: null,
              vueltaDe: guia === null ? recorrido : null,
              recuerdo: null,
              objetivos: [],
            },
            null,
          ),
        );
  }

  async function inscribir(
    id: string,
    planId: string | null,
    sobre: SobreCifrado,
  ): Promise<Inscripcion> {
    return aInscripcion(
      await motor.registrarCambioLocal({
        id,
        tipoEntidad: TIPO_INSCRIPCION,
        sobre,
        metadatos: {
          plan_id: planId,
          current_day: 1,
          status: 'active',
          started_at: hoy(),
          completed_at: null,
        },
      }),
    );
  }

  const guardarInscripcion = async (
    registro: RegistroLocal,
    cambios: Record<string, string | number | null>,
  ): Promise<Inscripcion> =>
    aInscripcion(
      await motor.registrarCambioLocal({
        id: registro.id,
        tipoEntidad: TIPO_INSCRIPCION,
        sobre: registro.sobre,
        metadatos: { ...registro.metadatos, ...cambios },
      }),
    );

  async function exigirInscripcion(id: string): Promise<RegistroLocal> {
    const registro = await obtenerVigente(almacen, TIPO_INSCRIPCION, id);
    if (registro === null) throw new Error('La inscripción no existe');
    return registro;
  }

  /** Una inscripción, o `null` si no está o se borró. */
  async function obtener(id: string): Promise<Inscripcion | null> {
    const registro = await obtenerVigente(almacen, TIPO_INSCRIPCION, id);
    return registro === null ? null : aInscripcion(registro);
  }

  /** Cambia lo que lleva dentro un plan a medida, sin tocar por dónde va. */
  async function cambiarPropio(
    id: string,
    cambiar: (actual: InscripcionPropia) => PlanPropio,
    marca?: MarcaDeVersion,
  ): Promise<Inscripcion> {
    const registro = await exigirInscripcion(id);
    const actual = aInscripcion(registro);
    // Sin poder abrirlo se guardaría encima otra cosa, y se perdería lo que hay.
    if (actual.propio === null) throw new Error('Este plan no se puede cambiar aquí');
    const propio = conNombreQueCabe(cambiar({ ...actual, propio: actual.propio }));
    // Poner al día lo del grupo se hace cada vez que hay red, y casi nunca ha cambiado nada.
    if (marca === undefined && JSON.stringify(propio) === JSON.stringify(actual.propio)) {
      return actual;
    }
    const habia = await sobreQueSeCorrige(almacen, TIPO_INSCRIPCION, id, marca);
    return aInscripcion(
      await motor.registrarCambioLocal({
        id,
        tipoEntidad: TIPO_INSCRIPCION,
        sobre: sobreDelPropio(id, propio, habia),
        metadatos: registro.metadatos,
        marca,
      }),
    );
  }

  /** El nombre, los días y el aviso. En uno del catálogo, los días y el aviso. */
  async function ajustar({
    inscripcionId,
    nombre,
    aviso,
    dias,
    marca,
  }: CambiosDePlan): Promise<Inscripcion> {
    const registro = await exigirInscripcion(inscripcionId);
    const actual = aInscripcion(registro);
    const ajustes: AjustesDePlan = {
      aviso: aviso === undefined ? actual.aviso : aviso,
      dias: dias ?? actual.dias,
    };
    if (actual.esPropio) {
      return cambiarPropio(
        inscripcionId,
        ({ propio }) => ({ ...propio, ...ajustes, nombre: nombre?.trim() || propio.nombre }),
        marca,
      );
    }
    if (actual.ilegible) throw new Error('Los ajustes de este plan no se pueden cambiar aquí');
    const habia = await sobreQueSeCorrige(almacen, TIPO_INSCRIPCION, inscripcionId, marca);
    return aInscripcion(
      await motor.registrarCambioLocal({
        id: inscripcionId,
        tipoEntidad: TIPO_INSCRIPCION,
        sobre: sobreDeAjustes(inscripcionId, ajustes, habia),
        metadatos: registro.metadatos,
        marca,
      }),
    );
  }

  /** Lo que se apunta en un plan según se avanza, sea de donde sea. */
  async function anotar(
    id: string,
    que: (habia: LoQueSeAnota) => LoQueSeAnota,
  ): Promise<Inscripcion> {
    const registro = await exigirInscripcion(id);
    const actual = aInscripcion(registro);
    if (actual.esPropio) return cambiarPropio(id, ({ propio }) => ({ ...propio, ...que(propio) }));
    if (actual.ilegible) throw new Error('Los ajustes de este plan no se pueden cambiar aquí');
    return aInscripcion(
      await motor.registrarCambioLocal({
        id,
        tipoEntidad: TIPO_INSCRIPCION,
        sobre: sobreDeAjustes(id, actual, registro.sobre, que(actual)),
        metadatos: registro.metadatos,
      }),
    );
  }

  /** En qué recuerdo del Memorial se guardó haberlo terminado. */
  const anotarRecuerdo = (id: string, recuerdo: string): Promise<Inscripcion> =>
    anotar(id, () => ({ recuerdo }));

  /** El objetivo de esa semana, cumplido o no. Lo dice la persona: la aplicación no lo mide. */
  const marcarObjetivo = (id: string, semana: number, cumplido: boolean): Promise<Inscripcion> =>
    anotar(id, ({ objetivos = [] }) => ({
      objetivos: [...objetivos.filter((una) => una !== semana), ...(cumplido ? [semana] : [])].sort(
        (a, b) => a - b,
      ),
    }));

  /**
   * Cambia el reparto de lo que queda. Las lecturas salen de `reajustar`.
   *
   * De una lectura en grupo no se puede: cada quien lleva la misma lista, y con otra dejaría
   * de ser la del grupo. Quien quiera otro ritmo la deja y sigue por su cuenta.
   */
  const cambiarLecturas = (id: string, lecturas: readonly string[]): Promise<Inscripcion> =>
    cambiarPropio(id, ({ propio, diaActual }) => {
      if (propio.grupo !== null) throw new Error('Las lecturas de un grupo no se cambian');
      if (aMedida({ propio }) === null) throw new Error('Un plan escrito no se reparte de nuevo');
      const lasDeAntes = propio.lecturas.slice(0, diaActual - 1);
      if (lasDeAntes.some((lectura, i) => lectura !== lecturas[i])) {
        throw new Error('Lo que ya quedó atrás no se cambia');
      }
      return { ...propio, lecturas };
    });

  /**
   * Deja lo ya leído tal como se leyó, si en otro teléfono se repartió de otra manera mientras
   * tanto. Ver `acomodarLoLeido`. Dice si había algo que acomodar.
   *
   * En una lectura en grupo no hace falta, ni en uno que viene escrito: su reparto no cambia.
   */
  async function acomodar(id: string): Promise<boolean> {
    const registro = await exigirInscripcion(id);
    const inscripcion = aInscripcion(registro);
    const propio = aMedida(inscripcion);
    const { estado } = inscripcion;
    if (propio === null || propio.grupo !== null) return false;
    const leidos = (await diasDe(id)).flatMap(({ numero, completadoEn, hechos }) =>
      completadoEn === null ? [] : [{ numero, completadoEn, capitulos: hechos }],
    );
    const { lecturas, orden } = propio;
    const comoQuedan = acomodarLoLeido({ lecturas, orden, leido: leidos });
    if (comoQuedan === null) return false;

    const { current_day: dia } = registro.metadatos;
    // Se iba por detrás de la última: entre los dos ya se ha leído todo. El día en que se acabó
    // sale de lo leído, y así los dos teléfonos ponen el mismo.
    const ultimo =
      estado === 'active' && typeof dia === 'number' && dia > comoQuedan.length
        ? leidos
            .map(({ completadoEn }) => completadoEn)
            .sort()
            .at(-1)
        : undefined;
    await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_INSCRIPCION,
      sobre: sobreDelPropio(id, { ...propio, lecturas: comoQuedan }, registro.sobre),
      metadatos: {
        ...registro.metadatos,
        ...(ultimo === undefined ? {} : { status: 'completed', completed_at: diaDe(ultimo) }),
      },
    });
    return true;
  }

  /**
   * Lo que se sabe del grupo, puesto al día. Con `null`, el plan sigue como personal, y se
   * recuerda de cuál era.
   */
  const cambiarGrupo = (id: string, grupo: DelGrupo | null): Promise<Inscripcion> =>
    cambiarPropio(id, ({ propio }) => ({
      ...propio,
      grupo,
      dejeDe: grupo === null ? (propio.grupo?.id ?? propio.dejeDe) : null,
    }));

  /**
   * Sigue desde esa lectura: «Seguir desde aquí», o «Ir con el grupo».
   *
   * Lo que se salta queda sin leer, y se puede volver. No se apunta nada por nadie.
   */
  async function saltarA(id: string, numero: number): Promise<Inscripcion> {
    const registro = await exigirInscripcion(id);
    const { propio, recorrido } = aInscripcion(registro);
    if (numero < 1 || (propio !== null && numero > propio.lecturas.length)) {
      throw new Error('Esa lectura no está en el plan');
    }
    const viva = await vivaDelPlan(recorrido);
    if (viva !== null && viva.id !== id) throw new Error('Ya se está leyendo otra vez');
    return guardarInscripcion(registro, {
      current_day: numero,
      status: 'active',
      completed_at: null,
    });
  }

  /** Los registros de los días de una inscripción. Sin abrirlos: un plan de un año tiene 365. */
  const registrosDe = async (inscripcionId: string): Promise<readonly RegistroLocal[]> =>
    (await almacen.listar(TIPO_PROGRESO)).filter(
      ({ metadatos }) => metadatos.user_plan_id === inscripcionId,
    );

  /** Días de una inscripción, en orden. También los que solo se han leído a medias. */
  async function diasDe(inscripcionId: string): Promise<readonly DiaCompletado[]> {
    return (await registrosDe(inscripcionId))
      .map(aDia)
      .filter((dia): dia is DiaCompletado => dia !== null)
      .sort((a, b) => a.numero - b.numero);
  }

  /** Un día, o `null` si todavía no hay nada de él. */
  async function elDia(inscripcionId: string, numero: number): Promise<DiaCompletado | null> {
    const registro = await obtenerVigente(almacen, TIPO_PROGRESO, idDelDia(inscripcionId, numero));
    return registro === null ? null : aDia(registro);
  }

  /**
   * Qué días se han leído enteros y cuándo, por inscripción.
   *
   * Sin abrir ninguno: es lo que miran Inicio y la agenda cada vez que se ven.
   */
  async function fechasDeLectura(): Promise<ReadonlyMap<string, readonly DiaLeido[]>> {
    const leidos = new Map<string, DiaLeido[]>();
    for (const { metadatos } of await almacen.listar(TIPO_PROGRESO)) {
      const { user_plan_id: id, day_number: numero, completed_at: completadoEn } = metadatos;
      if (typeof id !== 'string' || typeof numero !== 'number') continue;
      if (typeof completadoEn !== 'string') continue;
      leidos.set(id, [...(leidos.get(id) ?? []), { numero, completadoEn }]);
    }
    return leidos;
  }

  const leidosDe = async (id: string): Promise<Set<number>> =>
    new Set((await fechasDeLectura()).get(id)?.map(({ numero }) => numero));

  /**
   * Cuántos días ha leído la persona en cada inscripción.
   *
   * De una sola pasada sobre lo que ya está en local, en vez de una consulta
   * por plan. La lista de planes necesita este número para todos a la vez, y
   * pedirlo uno a uno sería una consulta por fila en pantalla.
   *
   * Es un recuento de lo recorrido, nunca un porcentaje de cumplimiento: dice
   * cuánto has leído, no cuánto te falta (invariante 12).
   */
  async function leidosPorInscripcion(): Promise<ReadonlyMap<string, number>> {
    return new Map([...(await fechasDeLectura())].map(([id, leidos]) => [id, leidos.length]));
  }

  /**
   * ¿Leer este día es seguir con el plan, aunque estuviera en pausa o aparcado?
   *
   * El día por el que se iba, sí. Volver a uno anterior, no. Tampoco si ya hay otra
   * vuelta en marcha, que el servidor solo admite una.
   */
  const vuelveASeguirlo = async (inscripcion: Inscripcion, numero: number): Promise<boolean> => {
    if (numero !== inscripcion.diaActual) return false;
    if (inscripcion.estado === 'paused') return true;
    return (
      inscripcion.estado === 'abandoned' && (await vivaDelPlan(inscripcion.recorrido)) === null
    );
  };

  /**
   * La lectura de ese día, si el plan es a medida. En uno del catálogo no se sabe aquí, y en uno
   * de la casa no son capítulos enteros: se apuntan los pasajes, como en los del catálogo.
   */
  function lecturaDe({ esPropio, propio }: Inscripcion, numero: number): string | null {
    if (!esPropio) return null;
    if (propio === null) throw new Error('Este plan no se puede abrir aquí');
    const lectura = propio.lecturas[numero - 1];
    if (lectura === undefined) throw new Error('Esa lectura no está en el plan');
    return aMedida({ propio }) === null ? null : lectura;
  }

  /**
   * Marca un día como leído y guarda la reflexión.
   *
   * El plan avanza aquí y en ningún otro sitio. `trasLeer` decide, y solo mira números: el
   * día en el que se estaba, el que se acaba de completar, los que ya se leyeron y cuántos
   * tiene el plan. Nunca la fecha.
   */
  async function completarDia(
    parametros: DiaPorCompletar,
  ): Promise<{ inscripcion: Inscripcion; dia: DiaCompletado }> {
    const { inscripcionId, numero, reflexion, animo, practica, marca } = parametros;
    const registro = await exigirInscripcion(inscripcionId);
    const inscripcion = aInscripcion(registro);
    const lectura = lecturaDe(inscripcion, numero);
    // Antes de guardarlo: después ya estaría entre los leídos.
    const leidos = await leidosDe(inscripcionId);

    const dia = await guardarDia({
      inscripcionId,
      numero,
      contenido: (habia) => ({
        ...(reflexion === undefined ? {} : { reflexion }),
        ...(animo === undefined ? {} : { animo }),
        ...(practica === undefined ? {} : { practica }),
        hechos: lectura === null ? habia.hechos : [...capitulosDe(lectura)],
      }),
      completadoEn: () => ahora().toISOString(),
      marca,
    });

    // Volver a leer algo de un plan terminado no lo termina otra vez, ni lo pone en marcha.
    if (inscripcion.estado === 'completed') return { inscripcion, dia };

    const { diaActual, termina } = trasLeer({
      diaActual: inscripcion.diaActual,
      diaCompletado: numero,
      totalDias: inscripcion.propio?.lecturas.length ?? parametros.totalDias,
      leidos,
    });
    const actualizada = await guardarInscripcion(registro, {
      current_day: diaActual,
      ...(termina
        ? { status: 'completed', completed_at: hoy() }
        : (await vuelveASeguirlo(inscripcion, numero))
          ? { status: 'active' }
          : {}),
    });
    return { inscripcion: actualizada, dia };
  }

  /**
   * Quita la marca de un día que se dio por leído sin querer. Lo escrito se queda.
   *
   * Si era lo último que se marcó y el plan había pasado al siguiente por él, vuelve a él. Si
   * era uno de antes, el plan sigue donde está.
   */
  async function desmarcarDia(parametros: {
    readonly inscripcionId: string;
    readonly numero: number;
    /** Cuántos tiene el plan. En uno a medida mandan sus lecturas. */
    readonly totalDias: number;
  }): Promise<{ inscripcion: Inscripcion; dia: DiaCompletado }> {
    const { inscripcionId, numero } = parametros;
    const registro = await exigirInscripcion(inscripcionId);
    const inscripcion = aInscripcion(registro);
    const fechas = (await fechasDeLectura()).get(inscripcionId) ?? [];
    const cuando = fechas.find((uno) => uno.numero === numero)?.completadoEn;
    const loUltimo =
      cuando !== undefined && fechas.every(({ completadoEn }) => completadoEn <= cuando);
    const dia = await guardarDia({
      inscripcionId,
      numero,
      contenido: () => ({ hechos: [], animo: null }),
      completadoEn: () => null,
    });
    if (!loUltimo) return { inscripcion, dia };

    const { diaActual, termina } = trasLeer({
      diaActual: numero,
      diaCompletado: numero,
      totalDias: inscripcion.propio?.lecturas.length ?? parametros.totalDias,
      leidos: new Set(fechas.map((uno) => uno.numero).filter((uno) => uno !== numero)),
    });
    const venia =
      diaActual === inscripcion.diaActual && termina === (inscripcion.estado === 'completed');
    if (!venia) return { inscripcion, dia };
    // Al volver a estar en marcha no puede haber otra vuelta: el servidor solo admite una.
    const viva = termina ? await vivaDelPlan(inscripcion.recorrido) : null;
    return {
      inscripcion: await guardarInscripcion(registro, {
        current_day: numero,
        ...(termina ? { status: viva === null ? 'active' : 'abandoned', completed_at: null } : {}),
      }),
      dia,
    };
  }

  /**
   * Marca, o desmarca, un pasaje suelto de un día. El día sigue sin acabar y el plan, donde
   * estaba: solo se recuerda por dónde se va.
   *
   * En uno ya leído no cambia nada: está leído entero.
   */
  async function marcarPasaje(parametros: PasajePorMarcar): Promise<DiaCompletado> {
    const { inscripcionId, numero, pasaje, leido } = parametros;
    const inscripcion = aInscripcion(await exigirInscripcion(inscripcionId));
    const lectura = lecturaDe(inscripcion, numero);
    const capitulos = lectura === null ? null : capitulosDe(lectura);
    if (capitulos !== null && !capitulos.includes(pasaje)) {
      throw new Error('Ese capítulo no es de esa lectura');
    }

    const dia = await elDia(inscripcionId, numero);
    if (dia !== null && dia.completadoEn !== null) return dia;
    if (dia?.ilegible === true) throw new Error('Lo que no se puede abrir no se sustituye');

    return guardarDia({
      inscripcionId,
      numero,
      contenido: ({ hechos }) => {
        const nuevos = [...hechos.filter((uno) => uno !== pasaje), ...(leido ? [pasaje] : [])];
        // En el orden de la lectura, se marquen como se marquen: dos teléfonos que marcan lo
        // mismo guardan lo mismo.
        return {
          hechos: capitulos === null ? nuevos.sort() : capitulos.filter((c) => nuevos.includes(c)),
        };
      },
      completadoEn: () => null,
    });
  }

  /** El ánimo que acompaña a un día ya leído, o `null` para quitarlo. */
  const ponerAnimo = (parametros: {
    readonly inscripcionId: string;
    readonly numero: number;
    readonly animo: string | null;
  }): Promise<DiaCompletado> =>
    guardarDia({
      ...parametros,
      contenido: () => ({ animo: parametros.animo }),
      completadoEn: (habia) => habia,
    });

  /**
   * Qué pasó con la acción de un día, o `null` para no decir nada. Se puede decir antes de
   * acabarlo y días después: el plan sigue donde esté.
   */
  const ponerPractica = (parametros: {
    readonly inscripcionId: string;
    readonly numero: number;
    readonly practica: Practica | null;
  }): Promise<DiaCompletado> =>
    guardarDia({
      ...parametros,
      contenido: () => ({ practica: parametros.practica }),
      completadoEn: (habia) => habia,
    });

  /**
   * El día por el que se iba ya no está en el plan: se deja atrás.
   *
   * Un plan se puede acortar o retirar mientras alguien lo lee. Sin esto se quedaba para
   * siempre en un día que no existe, sin poder seguir ni terminarlo. Ese día no se apunta
   * como leído, porque no lo leyó nadie.
   */
  async function dejarAtras(parametros: {
    readonly inscripcionId: string;
    /** El siguiente que hay, o `null` si no queda ninguno: entonces el plan está terminado. */
    readonly siguiente: number | null;
  }): Promise<Inscripcion> {
    const registro = await exigirInscripcion(parametros.inscripcionId);
    const inscripcion = aInscripcion(registro);
    if (parametros.siguiente === null) {
      return guardarInscripcion(registro, { status: 'completed', completed_at: hoy() });
    }
    return guardarInscripcion(registro, {
      current_day: parametros.siguiente,
      ...((await vuelveASeguirlo(inscripcion, inscripcion.diaActual)) ? { status: 'active' } : {}),
    });
  }

  /**
   * Reescribe la reflexión de un día sin tocar el avance.
   *
   * Existe aparte de `completarDia` porque volver sobre lo que uno escribió no
   * es volver a leer el día, y no debe mover el plan. Se conserva la fecha en que se leyó:
   * reescribir hoy lo del martes no convierte el martes en hoy.
   */
  const reescribirReflexion = ({
    inscripcionId,
    numero,
    reflexion,
    marca,
  }: ReflexionReescrita): Promise<DiaCompletado> =>
    guardarDia({
      inscripcionId,
      numero,
      contenido: () => ({ reflexion }),
      completadoEn: (habia) => habia,
      marca,
    });

  /** Pausar y retomar. Ninguna de las dos cosas cuesta nada ni pierde nada. */
  const pausar = async (id: string): Promise<Inscripcion> =>
    guardarInscripcion(await exigirInscripcion(id), { status: 'paused' });

  /** Con otra vuelta en marcha se sigue esa: el servidor solo admite una. */
  async function retomar(id: string): Promise<Inscripcion> {
    const registro = await exigirInscripcion(id);
    const viva = await vivaDelPlan(aInscripcion(registro).recorrido);
    return viva !== null && viva.id !== id
      ? viva
      : guardarInscripcion(registro, { status: 'active' });
  }

  /**
   * Abandonar un plan.
   *
   * No es un borrado: el recorrido se conserva y el plan se puede volver a
   * empezar más tarde. Dejar algo a medias es una decisión legítima y el
   * esquema no la castiga.
   */
  const abandonar = async (id: string): Promise<Inscripcion> =>
    guardarInscripcion(await exigirInscripcion(id), { status: 'abandoned' });

  /** Retira la inscripción a la papelera, con sus días. */
  async function retirar(id: string): Promise<void> {
    for (const dia of await registrosDe(id)) {
      await motor.registrarEliminacionLocal(TIPO_PROGRESO, dia.id);
    }
    await motor.registrarEliminacionLocal(TIPO_INSCRIPCION, id);
  }

  return {
    inscripciones,
    obtener,
    leidosPorInscripcion,
    fechasDeLectura,
    vivaDelPlan,
    empezar,
    crearPropio,
    repetir,
    completarDia,
    desmarcarDia,
    marcarPasaje,
    ponerAnimo,
    ponerPractica,
    ajustar,
    anotarRecuerdo,
    marcarObjetivo,
    cambiarLecturas,
    acomodar,
    cambiarGrupo,
    saltarA,
    dejarAtras,
    reescribirReflexion,
    diasDe,
    elDia,
    pausar,
    retomar,
    abandonar,
    retirar,
    idDelDia,
  };
}

export type RepositorioSeguimiento = ReturnType<typeof crearRepositorioSeguimiento>;
