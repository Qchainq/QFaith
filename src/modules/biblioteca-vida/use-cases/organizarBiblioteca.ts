// Reunir lo que una persona ha escrito en toda la aplicación, para volver a encontrarlo.
//
// De cada cosa se abre lo justo para saber de qué trata y qué pasajes cita, y eso es todo lo
// que queda: ni el título ni el texto. Abrir miles lleva su tiempo en un teléfono, así que
// lo que no ha cambiado desde la vez anterior no se abre otra vez.
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import { diaDe } from '@shared/i18n/fechas';
import type { LlaveDeContenido } from '@shared/services/contenido/abrirContenido';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import { describirContenido } from '@shared/services/contenido/describirContenido';
import type { Referencia } from '@shared/services/contenido/referencia';
import { crearRespiro } from '@shared/services/contenido/respiro';

import {
  ORIGENES,
  TIPO_DEL_ORIGINAL,
  type Correccion,
  type Origen,
  type Pieza,
  type Tema,
} from '../models/biblioteca';
import { clasificar } from './clasificador';
import { sinRepetir, type CitasDe } from './pasajes';

/** Lo que se sabe de un registro sin volver a abrirlo. */
export interface Leido {
  /** El de su sobre. Si es otro, dice otra cosa. */
  readonly nonce: string;
  /** Hay algo escrito. Un día de lectura puede estar hecho sin haber anotado nada. */
  readonly conTexto: boolean;
  readonly temas: readonly Tema[];
  readonly pasajes: readonly Referencia[];
}
export type YaLeido = ReadonlyMap<string, Leido>;

export interface Biblioteca {
  /** De lo último a lo primero. Lo que no tiene fecha, al final. */
  readonly piezas: readonly Pieza[];
  /** Lo que hay y este teléfono no puede abrir. */
  readonly ilegibles: number;
  /** Para la próxima vez. */
  readonly leido: YaLeido;
  /** Cuántos ha habido que abrir. */
  readonly nuevos: number;
}

export interface DependenciasDeOrganizar extends LlaveDeContenido {
  readonly almacen: Pick<AlmacenLocal, 'listar'>;
  readonly citasDe: CitasDe;
  /** Los temas puestos a mano, por el identificador del original. */
  readonly correcciones: ReadonlyMap<string, Correccion>;
}

/** Lo del Arca se guarda para que no aparezca al mirar otra cosa: ni siquiera se abre. */
const aLaVista = ({ metadatos }: RegistroLocal): boolean => metadatos.is_ark_protected !== true;

const texto = (valor: unknown): string | null => (typeof valor === 'string' ? valor : null);

function diaDeLaPieza(origen: Origen, { metadatos, creadoEn }: RegistroLocal): string | null {
  // El que eligió quien lo escribió. Si no recuerda el de un recuerdo, no se le inventa.
  if (origen === 'memorial') return texto(metadatos.occurred_on);
  const elSuyo =
    origen === 'diario'
      ? metadatos.entry_date
      : origen === 'lecturaDePlan'
        ? metadatos.completed_at
        : null;
  return diaDe(texto(elSuyo) ?? creadoEn);
}

/** Lo que se dijo con una categoría o con el tipo de entrada no hay que adivinarlo. */
const TEMA_DE_LO_ELEGIDO: Readonly<Record<string, Tema>> = {
  familia: 'familia',
  ministerio: 'servicio',
  gratitude: 'gozo',
};
export const temasElegidos = ({ metadatos }: RegistroLocal): readonly Tema[] =>
  [metadatos.category_code, metadatos.entry_type].flatMap(
    (codigo) => TEMA_DE_LO_ELEGIDO[String(codigo)] ?? [],
  );

const porFecha = (a: Pieza, b: Pieza): number =>
  (b.dia ?? '').localeCompare(a.dia ?? '') ||
  b.registro.creadoEn.localeCompare(a.registro.creadoEn);

export async function organizar(
  dependencias: DependenciasDeOrganizar,
  anterior: YaLeido,
): Promise<Biblioteca> {
  const { almacen, citasDe, correcciones } = dependencias;
  const respirar = crearRespiro();
  const leido = new Map<string, Leido>();
  let ilegibles = 0;
  let nuevos = 0;

  function leer(tipo: TipoContenido, registro: RegistroLocal): Leido | null {
    const {
      legible,
      titulo,
      texto: cuerpo,
      lista,
      referencia,
      enlazado,
    } = describirContenido(dependencias, { ...registro, tipo });
    if (!legible) return null;
    const todo = [titulo, cuerpo, ...lista].filter((uno) => uno !== '').join('\n');
    return {
      nonce: registro.sobre.nonce,
      conTexto: todo !== '',
      temas: clasificar(todo),
      pasajes: sinRepetir([
        ...(referencia === null ? [] : [referencia]),
        ...(enlazado?.valor.clase === 'pasajes' ? enlazado.valor.pasajes : []),
        ...citasDe(todo),
      ]),
    };
  }

  async function abiertosDe(
    tipo: TipoContenido,
  ): Promise<readonly (readonly [RegistroLocal, Leido])[]> {
    const abiertos: (readonly [RegistroLocal, Leido])[] = [];
    for (const registro of (await almacen.listar(tipo)).filter(aLaVista)) {
      const deAntes = anterior.get(registro.id);
      const sirve = deAntes?.nonce === registro.sobre.nonce;
      const suyo = sirve ? deAntes : leer(tipo, registro);
      // No se recuerda que no se abrió: quizá era que la aplicación se estaba bloqueando.
      if (suyo === null) ilegibles += 1;
      else {
        leido.set(registro.id, suyo);
        abiertos.push([registro, suyo]);
      }
      if (!sirve) nuevos += 1;
      await respirar();
    }
    return abiertos;
  }

  const avances = new Map<string, (readonly [RegistroLocal, Leido])[]>();
  for (const avance of await abiertosDe('prayer_updates')) {
    const peticion = String(avance[0].metadatos.prayer_id);
    const suyos = avances.get(peticion);
    if (suyos === undefined) avances.set(peticion, [avance]);
    else suyos.push(avance);
  }

  const piezas: Pieza[] = [];
  for (const origen of ORIGENES) {
    for (const [registro, suyo] of await abiertosDe(TIPO_DEL_ORIGINAL[origen])) {
      const susAvances = avances.get(registro.id) ?? [];
      if (!suyo.conTexto && susAvances.length === 0) continue;
      // Un avance es parte de su petición: se escribe y se lee en ella.
      const partes = [suyo, ...susAvances.map(([, avance]) => avance)];
      const aMano = correcciones.get(registro.id);
      piezas.push({
        id: registro.id,
        origen,
        dia: diaDeLaPieza(origen, registro),
        temas: aMano?.temas ?? [
          ...new Set([...temasElegidos(registro), ...partes.flatMap(({ temas }) => temas)]),
        ],
        aMano: aMano !== undefined,
        pasajes: sinRepetir(partes.flatMap(({ pasajes }) => pasajes)),
        registro,
        avances: susAvances
          .map(([avance]) => avance)
          .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn)),
      });
    }
  }

  return { piezas: piezas.sort(porFecha), ilegibles, leido, nuevos };
}
