// Los días en que se hizo cada cosa, sacados de lo que ya está en el teléfono.
//
// Aquí, lo que lleva su día en claro. Lo de la agenda y lo de las metas va cifrado entero, y
// lo suma `useSumarLoAbierto` con lo que ya han abierto sus módulos.
//
// Para contar no abre nada: le basta con las fechas, que van en claro en la base local. Solo
// abre lo último de cada clase, para decir cuál fue. Tampoco guarda nada, ni sale nada de
// aquí: el recuento no existe en ningún otro sitio.
import { TIPO_MARCADOR } from '@modules/biblia/repositories/repositorioMarcasBiblicas';
import { TIPO_ENTIDAD as TIPO_DIARIO } from '@modules/diario/repositories/repositorioDiario';
import { TIPO_HABITO, TIPO_REGISTRO } from '@modules/habitos/repositories/repositorioHabitos';
import { TIPO_MEMORIAL } from '@modules/memorial/repositories/repositorioMemorial';
import { TIPO_PETICION } from '@modules/oracion/repositories/repositorioOracion';
import {
  TIPO_INSCRIPCION,
  TIPO_PROGRESO,
} from '@modules/planes/repositories/repositorioSeguimiento';
import { TIPO_ACCION, TIPO_NOTA } from '@modules/sermones/repositories/repositorioNotasSermon';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import type { AlmacenLocal, RegistroLocal, ValorMetadato } from '@shared/database/tipos';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import type { LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import { describirContenido, rotuloDe } from '@shared/services/contenido/describirContenido';

import type { CosaHecha, Hecho } from '../models/progreso';

interface Fuente {
  readonly tipo: TipoContenido;
  /** Un día o un instante. Si no lo hay, es que aún no se ha hecho. */
  readonly cuando: (registro: RegistroLocal) => ValorMetadato | undefined;
  /** De qué forma parte, que es quien tiene el nombre. Si se ha borrado, ya no se ve. */
  readonly parteDe?: { readonly tipo: TipoContenido; readonly campo: string };
}

/** Las que se cuentan sin abrir nada. */
type CosaConFecha = Exclude<CosaHecha, 'encuentros' | 'tareas' | 'metas'>;

const FUENTES: Readonly<Record<CosaConFecha, Fuente>> = {
  habitos: {
    tipo: TIPO_REGISTRO,
    cuando: ({ metadatos }) => metadatos.completion_date,
    parteDe: { tipo: TIPO_HABITO, campo: 'habit_id' },
  },
  lecturas: {
    tipo: TIPO_PROGRESO,
    cuando: ({ metadatos }) => metadatos.completed_at,
    parteDe: { tipo: TIPO_INSCRIPCION, campo: 'user_plan_id' },
  },
  capitulos: {
    tipo: TIPO_MARCADOR,
    // Con versículo es un favorito, y no dice que se haya leído nada.
    cuando: ({ metadatos, creadoEn }) =>
      typeof metadatos.verse_number === 'number' ? undefined : creadoEn,
  },
  planes: { tipo: TIPO_INSCRIPCION, cuando: ({ metadatos }) => metadatos.completed_at },
  peticiones: { tipo: TIPO_PETICION, cuando: ({ creadoEn }) => creadoEn },
  oraciones: { tipo: TIPO_PETICION, cuando: ({ metadatos }) => metadatos.answered_at },
  // El día en que se guardó. Lo que se recuerda puede ser de hace años.
  memoriales: { tipo: TIPO_MEMORIAL, cuando: ({ creadoEn }) => creadoEn },
  diario: {
    tipo: TIPO_DIARIO,
    cuando: ({ metadatos, creadoEn }) => metadatos.entry_date ?? creadoEn,
  },
  sermones: { tipo: TIPO_NOTA, cuando: ({ creadoEn }) => creadoEn },
  propositos: { tipo: TIPO_ACCION, cuando: ({ metadatos }) => metadatos.completed_at },
};
const COSAS_CON_FECHA = Object.keys(FUENTES) as readonly CosaConFecha[];

/** Qué capítulo es. Va en claro: el libro y el número los necesita la lectura. */
function cualEs({ metadatos }: RegistroLocal): Pick<Hecho, 'capitulo'> {
  const { book_code: libro, chapter_number: capitulo } = metadatos;
  return typeof libro === 'string' && typeof capitulo === 'number'
    ? { capitulo: { libro, capitulo } }
    : {};
}

/**
 * Para apuntar algo hoy hay que tocarlo hoy: lo que lleva sin tocarse desde antes no puede ser
 * de estos días. Un día de margen, porque aquí se cuenta en UTC.
 */
const tocadoDesde = (desde: string | null): { readonly desde?: string } =>
  desde === null ? {} : { desde: moverDia(desde, -1) };

type LeerTipo = (tipo: TipoContenido) => Promise<readonly RegistroLocal[]>;

export function crearRepositorioProgreso(almacen: AlmacenLocal) {
  async function deCada(que: CosaConFecha, leer: LeerTipo): Promise<readonly Hecho[]> {
    const { tipo, cuando, parteDe } = FUENTES[que];
    const registros = await leer(tipo);
    const vigentes =
      parteDe === undefined || registros.length === 0
        ? null
        : new Set((await almacen.listar(parteDe.tipo)).map(({ id }) => id));

    return registros.flatMap((registro) => {
      const valor = cuando(registro);
      if (typeof valor !== 'string') return [];
      let de: Hecho['de'] = { tipo, id: registro.id };
      let suyo: Pick<Hecho, 'parteDe' | 'capitulo'> = que === 'capitulos' ? cualEs(registro) : {};
      if (parteDe !== undefined && vigentes !== null) {
        const id = registro.metadatos[parteDe.campo];
        if (typeof id !== 'string' || !vigentes.has(id)) return [];
        de = { tipo: parteDe.tipo, id };
        suyo = { parteDe: id };
      }
      return [{ que, dia: diaDe(valor), cuando: valor, de, ...suyo }];
    });
  }

  return {
    /** Lo hecho desde ese día, y quizá algo de antes. Con `null`, todo. */
    async hechos(desde: string | null): Promise<readonly Hecho[]> {
      const leidos = new Map<TipoContenido, ReturnType<LeerTipo>>();
      // De una petición se cuentan dos cosas, y se lee una vez.
      const leer: LeerTipo = (tipo) => {
        const suyos = leidos.get(tipo) ?? almacen.listar(tipo, tocadoDesde(desde));
        leidos.set(tipo, suyos);
        return suyos;
      };
      // Todas a la vez: Inicio espera a la última para enseñar la semana y las metas.
      return (await Promise.all(COSAS_CON_FECHA.map((que) => deCada(que, leer)))).flat();
    },

    /** Cómo se llama, o `null` si no lo tiene, no se puede abrir o es del Arca. */
    async nombreDe({ de }: Hecho, llave: LlaveDeContenido): Promise<string | null> {
      if (de === null) return null;
      const registro = await obtenerVigente(almacen, de.tipo, de.id);
      return registro === null
        ? null
        : rotuloDe(describirContenido(llave, { ...registro, tipo: de.tipo }));
    },
  };
}
