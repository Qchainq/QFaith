// Preparar lo escrito para poder buscar en ello.
//
// Abrir mil cosas lleva su tiempo en un teléfono, y la búsqueda se vuelve a mirar cada
// vez que se regresa a ella. Por eso se guarda lo abierto de la vez anterior: lo que no ha
// cambiado no se abre otra vez.
import { clasificar } from '@modules/biblioteca-vida/use-cases/clasificador';
import { temasElegidos } from '@modules/biblioteca-vida/use-cases/organizarBiblioteca';
import { TIPO_DEL_ORIGINAL, type Tema } from '@modules/biblioteca-vida/models/biblioteca';
import { leerFichas } from '@modules/biblioteca-vida/repositories/repositorioBiblioteca';
import { claveDeDia } from '@modules/planes/models/plan';
import { claveDeIlustracion } from '@modules/predicaciones/models/clave';
import { esPasoPorDefecto } from '@modules/predicaciones/use-cases/empezar';
import { claveDeAccion } from '@modules/sermones/models/sermon';
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import type { LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import {
  claveDeQueEs,
  describirContenido,
  type Descripcion,
} from '@shared/services/contenido/describirContenido';
import { finanzasBajoLlave } from '@shared/services/contenido/finanzasBajoLlave';
import { prepararTexto } from '@shared/services/contenido/palabras';
import { CLASE_ILUSTRACION } from '@shared/services/contenido/predicacion';
import { crearRespiro } from '@shared/services/contenido/respiro';

import { GRUPO_POR_TIPO, type Destino, type Documento, type Grupo } from '../models/busqueda';

/** Un registro ya abierto. */
interface Abierto {
  readonly huella: string;
  readonly registro: RegistroLocal;
  readonly contenido: Descripcion;
  readonly textos: readonly string[];
  readonly temas: readonly Tema[];
  readonly palabras: string;
}

export interface Indice {
  readonly documentos: readonly Documento[];
  /** Lo que hay y no se puede abrir: tampoco se puede encontrar. */
  readonly ilegibles: number;
  /** Para la próxima vez. */
  readonly abiertos: ReadonlyMap<string, Abierto>;
}

export interface DependenciasIndice extends LlaveDeContenido {
  readonly almacen: Pick<AlmacenLocal, 'listar'>;
}

const TIPOS = (Object.keys(GRUPO_POR_TIPO) as TipoContenido[]).filter(
  (tipo) => GRUPO_POR_TIPO[tipo] !== null,
);

/** Los que clasifica la Biblioteca de Vida, y los avances de una petición, que son parte de ella. */
const CON_TEMAS: ReadonlySet<TipoContenido> = new Set([
  ...Object.values(TIPO_DEL_ORIGINAL),
  'prayer_updates',
]);

const huellaDe = ({ sobre, actualizadoEn }: RegistroLocal): string =>
  `${sobre.nonce} ${actualizadoEn}`;

const texto = (valor: unknown): string | null => (typeof valor === 'string' ? valor : null);

/** Un dato que va dentro de lo cifrado: el día de una cita, o dónde es. */
function datoDe({ datos }: Descripcion, campo: string): string | null {
  const valor = datos.find((dato) => dato.campo === campo)?.valor;
  if (valor?.clase === 'fecha') return valor.dia;
  if (valor?.clase === 'pasos') {
    // Los que pone la aplicación están en todas: buscar «pasaje» las traería a todas.
    const suyos = valor.pasos.filter(({ texto: uno }) => !esPasoPorDefecto(uno));
    return suyos.map(({ texto: uno }) => uno).join(' · ');
  }
  if (valor?.clase === 'respuestas') {
    return valor.respuestas.map(({ texto: una }) => una).join(' · ');
  }
  if (valor?.clase === 'veces') {
    return valor.veces
      .flatMap(({ lugar, comoFue, cambiaria }) => [lugar, comoFue, cambiaria])
      .filter((uno) => uno !== '')
      .join(' · ');
  }
  return valor?.clase === 'literal' ? valor.texto : null;
}

/** Lo que se escribe aparte del texto, y también se busca. */
const DENTRO = [
  'lugar',
  'idea',
  'puntos',
  'encargadaA',
  'nombresDeAntes',
  // Lo que se escribe preparando una predicación, y lo que se cuenta después de darla.
  'serie',
  'sepa',
  'sienta',
  'haga',
  'respuestas',
  'apuntes',
  'pasos',
  'veces',
  // Lo de un proceso, y lo que uno cuenta del suyo.
  'objetivos',
  'temas',
  'balance',
  'propuestos',
  'avances',
  // Con quién es un gasto.
  'persona',
] as const;

/** De un acompañamiento, lo que se escribe para volver a ello. */
const SE_BUSCA: ReadonlySet<string | undefined> = new Set([
  'acompanamiento_proceso',
  'acompanamiento_avance',
  'acompanamiento_mio',
]);

/** De las finanzas, lo que no se encontraría por ninguna palabra suya. */
const NO_SE_BUSCA: ReadonlySet<string | undefined> = new Set([
  'finanzas_ajustes',
  'finanzas_presupuesto',
]);

/** Lo que no se busca aunque esté: ni siquiera se abre. */
const fuera = ({ metadatos }: RegistroLocal): boolean =>
  // En el Arca se guarda para que no aparezca al buscar otra cosa.
  metadatos.is_ark_protected === true;

function abrir(llave: LlaveDeContenido, tipo: TipoContenido, registro: RegistroLocal): Abierto {
  const contenido = describirContenido(llave, { ...registro, tipo });
  const textos = [
    contenido.texto,
    contenido.lista.join(' · '),
    ...DENTRO.map((campo) => datoDe(contenido, campo) ?? ''),
  ].filter((uno) => uno !== '');
  const todo = [contenido.titulo, ...textos].join('\n');
  return {
    huella: huellaDe(registro),
    registro,
    contenido,
    textos,
    temas: CON_TEMAS.has(tipo) ? clasificar(todo) : [],
    palabras: prepararTexto(todo),
  };
}

function destinoDe(tipo: TipoContenido, { registro, contenido }: Abierto): Destino | null {
  const { id, metadatos } = registro;
  switch (tipo) {
    case 'agenda_items':
    case 'encounters':
    case 'people':
    case 'journal_entries':
    case 'prayers':
    case 'habits':
    case 'goals':
    case 'memorials':
    case 'sermon_notes':
    case 'finance_records':
      return { a: 'registro', tipo, clave: id };
    case 'teachings':
      return {
        a: 'registro',
        tipo,
        clave: contenido.queEs === CLASE_ILUSTRACION ? claveDeIlustracion(id) : id,
      };
    case 'reading_progress': {
      const { user_plan_id: inscripcionId, day_number: numero } = metadatos;
      return typeof inscripcionId === 'string' && typeof numero === 'number'
        ? { a: 'registro', tipo, clave: claveDeDia(inscripcionId, numero) }
        : null;
    }
    case 'bible_notes':
      // De una que no dice de qué pasaje es no hay nada que abrir.
      return contenido.referencia === null ? null : { a: 'registro', tipo, clave: id };
    case 'bible_highlights': {
      const { referencia } = contenido;
      const traduccionId = texto(metadatos.translation_id);
      return referencia === null || traduccionId === null
        ? null
        : {
            a: 'pasaje',
            traduccionId,
            libro: referencia.libro,
            capitulo: referencia.capitulo,
            versiculo: referencia.versiculoInicio,
          };
    }
    case 'sermon_actions':
      return { a: 'registro', tipo, clave: claveDeAccion(id) };
    case 'accompaniment_records':
      // Se abre en la ficha de esa persona. Lo que no es de ninguna es de «Mi proceso».
      return contenido.cuelgaDe === null
        ? { a: 'modulo', modulo: 'miProceso' }
        : { a: 'registro', tipo: 'people', clave: contenido.cuelgaDe.id };
    default:
      return null;
  }
}

function fechaDe(tipo: TipoContenido, { registro, contenido }: Abierto): string | null {
  const { metadatos, creadoEn } = registro;
  switch (tipo) {
    case 'agenda_items':
    case 'teachings':
      return datoDe(contenido, 'fecha');
    case 'encounters':
    case 'accompaniment_records':
    case 'finance_records':
      return datoDe(contenido, 'dia');
    case 'people':
    case 'habits':
    case 'goals':
      // No son de ningún día.
      return null;
    case 'journal_entries':
      return texto(metadatos.entry_date) ?? creadoEn;
    case 'memorials':
      // La que puso quien lo escribió. Si no la recuerda, no se le inventa.
      return texto(metadatos.occurred_on);
    case 'reading_progress':
      return texto(metadatos.completed_at);
    case 'sermon_actions':
      return texto(metadatos.due_date);
    default:
      return creadoEn;
  }
}

function aDocumento(
  grupo: Grupo,
  tipo: TipoContenido,
  abierto: Abierto,
  avances: readonly Abierto[],
  aMano: readonly Tema[] | undefined,
): Documento | null {
  const { queEs } = abierto.contenido;
  if (tipo === 'accompaniment_records' && !SE_BUSCA.has(queEs)) return null;
  if (NO_SE_BUSCA.has(queEs)) return null;
  const destino = destinoDe(tipo, abierto);
  // Un subrayado sin nota, o un día sin reflexión.
  if (destino === null || (abierto.contenido.titulo === '' && abierto.textos.length === 0)) {
    return null;
  }
  const { user_plan_id: inscripcionId, day_number: numero } = abierto.registro.metadatos;
  return {
    id: `${tipo}:${abierto.registro.id}`,
    grupo,
    clase: claveDeQueEs(abierto.contenido),
    titulo: abierto.contenido.titulo,
    referencia: abierto.contenido.referencia,
    delPlan:
      tipo === 'reading_progress' && typeof inscripcionId === 'string'
        ? { inscripcionId, numero: Number(numero) }
        : null,
    // Un avance es parte de su petición: se escribe y se lee en ella.
    textos: [...abierto.textos, ...avances.flatMap(({ textos }) => textos)],
    // Los mismos que en la Biblioteca: los que se pusieron a mano mandan.
    temas: aMano ?? [
      ...new Set([
        ...(CON_TEMAS.has(tipo) ? temasElegidos(abierto.registro) : []),
        ...[abierto, ...avances].flatMap(({ temas }) => temas),
      ]),
    ],
    fecha: fechaDe(tipo, abierto),
    palabras: [abierto, ...avances].map(({ palabras }) => palabras).join(''),
    destino,
  };
}

export async function prepararIndice(
  dependencias: DependenciasIndice,
  anterior?: Pick<Indice, 'abiertos'>,
): Promise<Indice> {
  const respirar = crearRespiro();
  const abiertos = new Map<string, Abierto>();
  const porTipo = new Map<TipoContenido, readonly Abierto[]>();
  let ilegibles = 0;

  const bajoLlave = await finanzasBajoLlave(dependencias);
  for (const tipo of TIPOS) {
    if (bajoLlave && tipo === 'finance_records') continue;
    const deEste: Abierto[] = [];
    for (const registro of await dependencias.almacen.listar(tipo)) {
      if (fuera(registro)) continue;
      const clave = `${tipo}:${registro.id}`;
      const deAntes = anterior?.abiertos.get(clave);
      const abierto =
        deAntes?.huella === huellaDe(registro) ? deAntes : abrir(dependencias, tipo, registro);
      if (abierto.contenido.legible) {
        abiertos.set(clave, abierto);
        deEste.push(abierto);
      } else {
        // Sin guardarlo: quizá era que la aplicación se estaba bloqueando.
        ilegibles += 1;
      }
      await respirar();
    }
    porTipo.set(tipo, deEste);
  }

  const avancesDe = new Map<unknown, Abierto[]>();
  for (const avance of porTipo.get('prayer_updates') ?? []) {
    const { prayer_id: peticion } = avance.registro.metadatos;
    avancesDe.set(peticion, [...(avancesDe.get(peticion) ?? []), avance]);
  }

  const { correcciones } = await leerFichas({
    almacen: dependencias.almacen,
    usuarioId: dependencias.usuarioId,
    claveBiblioteca: () => dependencias.claveDeDominio('bibliotecaVida'),
  });
  const aMano = new Map(correcciones.map(({ origenId, temas }) => [origenId, temas]));

  const documentos = TIPOS.flatMap((tipo) => {
    const grupo = GRUPO_POR_TIPO[tipo];
    if (grupo === null) return [];
    return (porTipo.get(tipo) ?? []).flatMap(
      (abierto) =>
        aDocumento(
          grupo,
          tipo,
          abierto,
          tipo === 'prayers' ? (avancesDe.get(abierto.registro.id) ?? []) : [],
          aMano.get(abierto.registro.id),
        ) ?? [],
    );
  });

  return { documentos, ilegibles, abiertos };
}
