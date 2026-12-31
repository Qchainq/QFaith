// Juntar lo que dos teléfonos sin conexión hicieron con el mismo acompañamiento.
//
// Añadir un tema en uno y un objetivo en el otro no es un desacuerdo. Si los dos cambiaron lo
// mismo y no igual, decide la persona (invariante 5). Lo que la aplicación apunta sola —qué día
// se vio que había terminado, qué se ha leído ya— no se le pregunta a nadie.
import {
  esLoMismo,
  juntarCampos,
  juntarLista,
  juntarValor,
  type Juntador,
  type Junto,
} from '@shared/services/contenido/juntar';
import { juntarPorDecidir, type Versiones } from '@shared/services/contenido/juntarPorDecidir';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';

import {
  ESQUEMAS,
  esquemaAcompanamiento,
  sinNadaMio,
  sinVinculo,
  type AvancePropio,
  type Cierre,
  type ContenidoAcompanamiento,
  type ContenidoAtencion,
  type ContenidoAvance,
  type ContenidoMio,
  type ContenidoNota,
  type ContenidoProceso,
  type ContenidoVinculo,
  type Objetivo,
  type Propuesto,
  type Respuesta,
  type RespuestaAObjetivo,
  type Tema,
} from '../models/registros';
import { cabeJunto } from '../models/topes';
import {
  crearRepositorioRegistros,
  TIPO_ACOMPANAMIENTO,
} from '../repositories/repositorioRegistros';

// ── Piezas ───────────────────────────────────────────────────────────────

const sinChocar = <T>(valor: T): Junto<T> => ({ valor, choca: false });

/** Si lo cambiaron los dos, cuál vale lo dice `cual`, y no se pregunta. */
const sinPreguntar =
  <T>(cual: (aqui: T, alli: T) => T): Juntador<T> =>
  (antes, aqui, alli) => {
    const { valor, choca } = juntarValor(antes, aqui, alli);
    return sinChocar(choca ? cual(aqui, alli) : valor);
  };

/** De dos días, o dos instantes, el primero. El que falta no cuenta. */
const elPrimero = <T extends string | null | undefined>(aqui: T, alli: T): T => {
  if (aqui === null || aqui === undefined) return alli;
  if (alli === null || alli === undefined) return aqui;
  return aqui <= alli ? aqui : alli;
};

/** Una lista de cosas con identificador, y cada una parte por parte. */
function porId<T extends { readonly id: string }>(
  juntarUno: Juntador<T> = juntarCampos<T>(),
  juntarNuevos?: (aqui: T, alli: T) => Junto<T>,
): Juntador<T[]> {
  const juntar = juntarLista<T>(({ id }) => id, juntarUno, juntarNuevos);
  return (antes, aqui, alli) => {
    const { valor, choca } = juntar(antes, aqui, alli);
    return { valor: [...valor], choca };
  };
}

/** Lo de los dos, una vez cada uno. */
const textos: Juntador<string[]> = (antes, aqui, alli) => {
  const { valor } = juntarLista<string>((uno) => uno)(antes, aqui, alli);
  return sinChocar([...valor]);
};

// ── Los objetivos ────────────────────────────────────────────────────────

type EnQueQueda = Pick<Objetivo, 'estado' | 'acordadoEl' | 'logradoEl' | 'respuestaVista'>;

const enQueQueda = ({ estado, acordadoEl, logradoEl, respuestaVista }: Objetivo): EnQueQueda => ({
  estado,
  acordadoEl,
  logradoEl,
  respuestaVista,
});

/**
 * En qué queda uno que movieron los dos.
 *
 * Lo que la persona contestó es a lo que decía entonces: si en el otro teléfono dice ya otra
 * cosa, no vale, y hay que volver a preguntárselo.
 */
function juntarEstado(antes: Objetivo, aqui: Objetivo, alli: Objetivo): Junto<EnQueQueda> {
  const cambio = (uno: Objetivo): boolean => !esLoMismo(enQueQueda(uno), enQueQueda(antes));
  const contesto = (uno: Objetivo): boolean => uno.respuestaVista !== antes.respuestaVista;
  const cerro = ({ estado }: Objetivo): boolean =>
    estado !== antes.estado && (estado === 'logrado' || estado === 'dejado');

  if (cerro(aqui) || cerro(alli)) {
    const [cerrado, otro] = cerro(aqui) ? [aqui, alli] : [alli, aqui];
    return {
      valor: {
        estado: cerrado.estado,
        acordadoEl: elPrimero(cerrado.acordadoEl, otro.acordadoEl),
        logradoEl: cerro(otro) ? elPrimero(cerrado.logradoEl, otro.logradoEl) : cerrado.logradoEl,
        respuestaVista: contesto(otro) ? otro.respuestaVista : cerrado.respuestaVista,
      },
      choca: cerro(otro) && otro.estado !== cerrado.estado,
    };
  }
  if (aqui.vuelta !== alli.vuelta) {
    const [nuevo, viejo] = aqui.vuelta > alli.vuelta ? [aqui, alli] : [alli, aqui];
    if (contesto(viejo)) {
      return sinChocar({
        estado: 'propuesto',
        acordadoEl: null,
        logradoEl: null,
        respuestaVista: viejo.respuestaVista,
      });
    }
    if (!cambio(viejo)) return sinChocar(enQueQueda(nuevo));
  }
  // Lo que ha dicho ella va antes. Si cada uno vio una respuesta, la última llega en la próxima
  // vuelta: sigue puesta en lo que enseña.
  if (contesto(aqui)) return sinChocar(enQueQueda(aqui));
  if (contesto(alli)) return sinChocar(enQueQueda(alli));
  // Ante la duda, falta que se hable: nadie acuerda algo en nombre de otra persona.
  const { valor: estado } = sinPreguntar<Objetivo['estado']>((uno, otro) =>
    uno === 'acordado' ? otro : uno,
  )(antes.estado, aqui.estado, alli.estado);
  const { valor: acordadoEl } = sinPreguntar(elPrimero)(
    antes.acordadoEl,
    aqui.acordadoEl,
    alli.acordadoEl,
  );
  const { valor: logradoEl } = sinPreguntar(elPrimero)(
    antes.logradoEl,
    aqui.logradoEl,
    alli.logradoEl,
  );
  return sinChocar({
    estado,
    acordadoEl: estado === 'propuesto' ? null : acordadoEl,
    logradoEl: estado === 'logrado' ? logradoEl : null,
    respuestaVista: aqui.respuestaVista,
  });
}

const juntarObjetivo: Juntador<Objetivo> = (antes, aqui, alli) => {
  const lo = juntarCampos<Objetivo>({
    vuelta: sinPreguntar((una, otra) => Math.max(una, otra)),
    desde: sinPreguntar(elPrimero),
    // Mirarlo antes de tiempo no quita nada, y se puede volver a cambiar.
    revisar: sinPreguntar(elPrimero),
    // Van juntos: se miran aparte.
    estado: sinPreguntar((una) => una),
    acordadoEl: sinPreguntar((uno) => uno),
    logradoEl: sinPreguntar((uno) => uno),
    respuestaVista: sinPreguntar((una) => una),
  })(antes, aqui, alli);
  const estado = juntarEstado(antes, aqui, alli);
  return { valor: { ...lo.valor, ...estado.valor }, choca: lo.choca || estado.choca };
};

/**
 * Los dos acogieron lo mismo que propuso ella: uno solo, desde el primer día, y con lo que
 * después hiciera cada uno. Partían de como queda recién acogido.
 */
const acogidoEnLosDos = (aqui: Objetivo, alli: Objetivo): Junto<Objetivo> =>
  juntarObjetivo(
    {
      ...aqui,
      texto: [aqui, alli].find(({ vuelta }) => vuelta === 1)?.texto ?? '',
      estado: 'acordado',
      desde: '',
      acordadoEl: null,
      revisar: null,
      logradoEl: null,
      vuelta: 1,
      respuestaVista: '',
    },
    aqui,
    alli,
  );

// ── El cierre ────────────────────────────────────────────────────────────

const loQueDice = ({ hechoEn: _hechoEn, ...cierre }: Cierre): object => cierre;

/** Decir lo mismo un rato después no es decir otra cosa. */
const juntarCierre: Juntador<Cierre | null> = (antes, aqui, alli) =>
  aqui !== null && alli !== null && esLoMismo(loQueDice(aqui), loQueDice(alli))
    ? sinChocar({ ...aqui, hechoEn: elPrimero(aqui.hechoEn, alli.hechoEn) })
    : juntarValor(antes, aqui, alli);

// ── Con quién se comparte ────────────────────────────────────────────────

const camposDelVinculo = juntarCampos<ContenidoVinculo>({
  comparto: juntarCampos<ContenidoVinculo['comparto']>(),
  // La que ya tiene el servidor. Sin ninguna, la que sea: la otra se queda para retirarla.
  invitacion: sinPreguntar((aqui, alli) =>
    alli === null || (aqui?.vence ?? null) !== null ? aqui : alli,
  ),
  participaDesde: sinPreguntar(elPrimero),
  hablarAtendido: sinPreguntar((aqui) => aqui),
  leido: textos,
  porRetirar: textos,
});

const juntarVinculo: Juntador<ContenidoVinculo> = (antes, aqui, alli) => {
  const cambiaron = [aqui, alli].filter(
    ({ acompanamientoId }) => acompanamientoId !== antes.acompanamientoId,
  );
  const [uno] = cambiaron;
  const lo =
    antes.acompanamientoId !== '' && cambiaron.length === 1 && uno !== undefined
      ? // Aquel terminó, y con él lo que se le enseñaba: lo que se encendiera a la vez en el otro
        // teléfono era para aquel, y no puede aparecer encendido en el siguiente.
        sinChocar({
          ...uno,
          leido: textos(antes.leido, aqui.leido, alli.leido).valor,
          porRetirar: textos(antes.porRetirar, aqui.porRetirar, alli.porRetirar).valor,
        })
      : camposDelVinculo(antes, aqui, alli);
  // Ninguna invitación se olvida sin retirarla: seguiría abierta sin que nadie lo supiera.
  const quedan = [aqui.invitacion?.id, alli.invitacion?.id].filter(
    (id): id is string => id !== undefined && id !== lo.valor.invitacion?.id,
  );
  // Una que solo quitó uno de los dos ya la retiró al quitarla.
  const sueltas = quedan.filter((id) => id !== antes.invitacion?.id);
  return {
    valor: { ...lo.valor, porRetirar: [...new Set([...lo.valor.porRetirar, ...sueltas])] },
    choca: lo.choca,
  };
};

// ── Lo de quien es acompañado ────────────────────────────────────────────

/** De menos a más comprometido: ante la duda, no ha dicho que sí. */
const PRUDENCIA: readonly Respuesta[] = ['ahoraNo', 'hablarlo', 'acepto'];

/** Contestó en los dos al mismo objetivo. Vale la última. */
function laQueVale(aqui: RespuestaAObjetivo, alli: RespuestaAObjetivo): Junto<RespuestaAObjetivo> {
  const orden =
    aqui.vuelta - alli.vuelta ||
    aqui.dia.localeCompare(alli.dia) ||
    PRUDENCIA.indexOf(alli.respuesta) - PRUDENCIA.indexOf(aqui.respuesta);
  const [vale, otra] = orden >= 0 ? [aqui, alli] : [alli, aqui];
  // Lo que escribió con la otra no se tira sin preguntar.
  return { valor: vale, choca: otra.nota !== '' && otra.nota !== vale.nota };
}

const juntarRespuestas: Juntador<RespuestaAObjetivo[]> = (antes, aqui, alli) => {
  const { valor, choca } = juntarLista<RespuestaAObjetivo>(
    ({ objetivoId }) => objetivoId,
    (previa, una, otra) => {
      if (una.id === previa.id) return sinChocar(otra);
      return otra.id === previa.id ? sinChocar(una) : laQueVale(una, otra);
    },
    laQueVale,
  )(antes, aqui, alli);
  return { valor: [...valor], choca };
};

const camposDeMio = juntarCampos<ContenidoMio>({
  // Lo que apunta la aplicación al ver la hoja de quien le acompaña. Si no es lo último, se
  // corrige en la próxima vuelta.
  quien: sinPreguntar((_aqui, alli) => alli),
  desde: sinPreguntar(elPrimero),
  fin: sinPreguntar((aqui, alli) => {
    if (aqui === null || alli === null) return aqui ?? alli;
    const palabras = alli.palabras === '' ? aqui.palabras : alli.palabras;
    return { dia: elPrimero(aqui.dia, alli.dia), palabras };
  }),
  finVisto: sinPreguntar(elPrimero),
  respuestas: juntarRespuestas,
  acepte: porId<Propuesto>(
    sinPreguntar((aqui, alli) => (aqui.dia <= alli.dia ? aqui : alli)),
    (aqui, alli) => sinChocar(aqui.dia <= alli.dia ? aqui : alli),
  ),
  propuestos: porId(),
  avances: porId(
    juntarCampos<AvancePropio>({
      dia: sinPreguntar(elPrimero),
      objetivoId: sinPreguntar((aqui) => aqui),
    }),
  ),
  hechos: textos,
  hablar: sinPreguntar((aqui, alli) => {
    if (aqui === null || alli === null) return aqui ?? alli;
    return aqui.dia >= alli.dia ? aqui : alli;
  }),
});

const juntarMio: Juntador<ContenidoMio> = (antes, aqui, alli) => {
  const { valor, choca } = camposDeMio(antes, aqui, alli);
  // Lo que aceptó y lo que contestó dicen lo mismo, venga cada cosa de donde venga.
  const no = new Set(
    valor.respuestas
      .filter(({ respuesta }) => respuesta !== 'acepto')
      .map(({ objetivoId }) => objetivoId),
  );
  return { valor: { ...valor, acepte: valor.acepte.filter(({ id }) => !no.has(id)) }, choca };
};

// ── Todo ─────────────────────────────────────────────────────────────────

const JUNTADORES = {
  proceso: juntarCampos<ContenidoProceso>({
    // Uno por día: cambiarla dos veces el mismo día es corregirla, y solo hay una última.
    pasos: (antes, aqui, alli) => {
      const { valor, choca } = juntarLista<ContenidoProceso['pasos'][number]>(({ dia }) => dia)(
        antes,
        aqui,
        alli,
      );
      // Por días: está en la última, venga del teléfono que venga.
      return { valor: [...valor].sort((uno, otro) => uno.dia.localeCompare(otro.dia)), choca };
    },
    objetivos: porId(juntarObjetivo, acogidoEnLosDos),
    temas: porId(juntarCampos<Tema>({ hasta: sinPreguntar(elPrimero) })),
    cierre: juntarCierre,
  }),
  avance: juntarCampos<ContenidoAvance>({
    que: sinPreguntar((aqui) => aqui),
    objetivoId: sinPreguntar((aqui) => aqui),
  }),
  // El sobre de dentro no se abre aquí: si las dos cambiaron el texto, decide la persona.
  nota: juntarCampos<ContenidoNota>(),
  vinculo: juntarVinculo,
  atencion: juntarCampos<ContenidoAtencion>(),
  mio: juntarMio,
} as const;

/** Lo que puede no estar. Al juntar campo a campo hay que nombrarlo: también cuenta que se quite. */
const conLoQueFalta = (contenido: ContenidoAcompanamiento): ContenidoAcompanamiento => {
  switch (contenido.clase) {
    case 'proceso':
      return { cierreDeAntes: undefined, ...contenido };
    case 'vinculo':
      return { participaDesde: undefined, ...contenido };
    case 'mio':
      return { finVisto: undefined, ...contenido };
    default:
      return contenido;
  }
};

/** Las dos juntas, o `null` si tiene que decidir la persona. */
export function juntarAcompanamiento(
  versiones: Versiones<ContenidoAcompanamiento>,
): ContenidoAcompanamiento | null {
  const { antes, aqui, alli } = versiones;
  if (antes.clase !== aqui.clase || aqui.clase !== alli.clase) return null;
  // El texto y con qué sello va cerrado van juntos: mezclados no se abriría.
  if (aqui.clase === 'nota' && alli.clase === 'nota' && antes.clase === 'nota') {
    const otraAqui = aqui.selloId !== antes.selloId;
    const otraAlli = alli.selloId !== antes.selloId;
    if (otraAqui && otraAlli) return null;
  }
  const juntar = JUNTADORES[aqui.clase] as unknown as Juntador<ContenidoAcompanamiento>;
  const { valor, choca } = juntar(conLoQueFalta(antes), conLoQueFalta(aqui), conLoQueFalta(alli));
  // Lo de los dos puede pasarse de lo que se deja escribir, y se guarda entero. Solo si no
  // cabría en el servidor se pregunta: antes eso que dejar algo fuera.
  return choca || !cabeJunto(valor) ? null : valor;
}

/**
 * De qué partían dos teléfonos que crearon lo mismo sin saber el uno del otro: de nada. De los
 * avances y las notas hay cuantos se quiera, y cada uno es el suyo.
 */
export function deLaNada(
  aqui: ContenidoAcompanamiento,
  alli: ContenidoAcompanamiento,
): ContenidoAcompanamiento | null {
  switch (aqui.clase) {
    case 'proceso':
      return {
        ...aqui,
        inicio: '',
        puntoDePartida: '',
        pasos: [],
        objetivos: [],
        temas: [],
        cierre: null,
        cierreDeAntes: undefined,
      };
    case 'vinculo':
      return sinVinculo(aqui.personaId);
    case 'atencion':
      return { ...aqui, desde: null, hasta: null, motivo: '' };
    case 'mio':
      return sinNadaMio(aqui.acompanamientoId, { quien: '', desde: '' });
    case 'avance':
    case 'nota':
      return esLoMismo(aqui, alli) ? aqui : null;
  }
}

export function juntarAcompanamientosDeOtroTelefono(
  dependencias: DependenciasDeSesion,
): Promise<number> {
  const repositorio = crearRepositorioRegistros(dependencias);
  return juntarPorDecidir<ContenidoAcompanamiento>(dependencias, {
    tipo: TIPO_ACOMPANAMIENTO,
    esquema: {
      // Lo que se conoce es lo de todas.
      shape: Object.assign({}, ...Object.values(ESQUEMAS).map(({ shape }) => shape)) as Record<
        string,
        unknown
      >,
      safeParse: (valor) => esquemaAcompanamiento.safeParse(valor),
    },
    juntar: juntarAcompanamiento,
    deLaNada,
    porTurno: repositorio.porTurno,
    guardar: (id, contenido, marca) => repositorio.guardarJunto({ id, contenido, marca }),
  });
}
