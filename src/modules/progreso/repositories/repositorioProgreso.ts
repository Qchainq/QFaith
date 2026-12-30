// Los días en que se hizo cada cosa, sacados de lo que ya está en el teléfono.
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

import { COSAS_HECHAS, type CosaHecha, type Hecho } from '../models/progreso';

interface Fuente {
  readonly tipo: TipoContenido;
  /** Un día o un instante. Si no lo hay, es que aún no se ha hecho. */
  readonly cuando: (registro: RegistroLocal) => ValorMetadato | undefined;
  /** De qué forma parte, que es quien tiene el nombre. Si se ha borrado, ya no se ve. */
  readonly parteDe?: { readonly tipo: TipoContenido; readonly campo: string };
}

const FUENTES: Readonly<Record<CosaHecha, Fuente>> = {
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
  planes: { tipo: TIPO_INSCRIPCION, cuando: ({ metadatos }) => metadatos.completed_at },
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

/**
 * Para apuntar algo hoy hay que tocarlo hoy: lo que lleva sin tocarse desde antes no puede ser
 * de estos días. Un día de margen, porque aquí se cuenta en UTC.
 */
const tocadoDesde = (desde: string | null): { readonly desde?: string } =>
  desde === null ? {} : { desde: moverDia(desde, -1) };

export function crearRepositorioProgreso(almacen: AlmacenLocal) {
  async function deCada(que: CosaHecha, desde: string | null): Promise<readonly Hecho[]> {
    const { tipo, cuando, parteDe } = FUENTES[que];
    const registros = await almacen.listar(tipo, tocadoDesde(desde));
    const vigentes =
      parteDe === undefined || registros.length === 0
        ? null
        : new Set((await almacen.listar(parteDe.tipo)).map(({ id }) => id));

    return registros.flatMap((registro) => {
      const valor = cuando(registro);
      if (typeof valor !== 'string') return [];
      let de: Hecho['de'] = { tipo, id: registro.id };
      let suyo: Pick<Hecho, 'parteDe'> = {};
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
      const todos: Hecho[] = [];
      for (const que of COSAS_HECHAS) todos.push(...(await deCada(que, desde)));
      return todos;
    },

    /**
     * Los días en que se dio por leído un capítulo de la Biblia, sin que fuera de un plan.
     *
     * Aparte, porque en Progreso las lecturas son las de los planes, y así se llaman allí.
     * Como `hechos`, puede traer alguno de antes de `desde`: los quita quien cuenta.
     */
    async diasConCapitulo(desde: string | null): Promise<readonly string[]> {
      const marcadores = await almacen.listar(TIPO_MARCADOR, tocadoDesde(desde));
      // Con versículo es un favorito, y no dice que se haya leído nada.
      const capitulos = marcadores.filter(
        ({ metadatos }) => typeof metadatos.verse_number !== 'number',
      );
      return [...new Set(capitulos.map(({ creadoEn }) => diaDe(creadoEn)))];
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
