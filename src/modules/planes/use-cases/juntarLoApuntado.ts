// Lo que dos teléfonos sin conexión apuntaron en el mismo plan.
//
// Qué capítulos van marcados y el ánimo no cuentan al comparar dos versiones de un día: no se
// le pregunta a nadie con cuál se queda. Pero tampoco se pierden. Quien marcó Génesis 1 en el
// teléfono y Génesis 2 en la tableta ha leído los dos. Lo mismo con lo que la aplicación anota
// en el plan: en qué recuerdo se guardó, qué objetivos de la semana se cumplieron, y si se dijo
// de seguir al ritmo de uno.
//
// Lo llama el motor, con las dos versiones delante, cuando ya se sabe qué queda escrito.
import type { ZodType } from 'zod';

import type { Metadatos } from '@shared/database/tipos';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { cifrarConservando } from '@shared/services/contenido/conservar';
import { esLoMismo, juntarValor } from '@shared/services/contenido/juntar';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import type { JuntadorDeSobre } from '@shared/services/sync/fusion';

import { esquemaContenidoProgreso, type ContenidoProgreso } from '../models/plan';
import {
  esquemaAjustesDePlan,
  esquemaPlanPropio,
  type LoQueSeAnota,
  type PlanPropio,
} from '../models/planPropio';
import {
  LO_APUNTADO,
  LO_COPIADO_AL_PLAN,
  TIPO_INSCRIPCION,
  TIPO_PROGRESO,
} from '../repositories/repositorioSeguimiento';

interface TresDe<T> {
  readonly antes: T;
  readonly aqui: T;
  readonly alli: T;
}

/**
 * Los capítulos marcados. El que solo está en uno es que se marcó en él, o que se desmarcó en
 * el otro: lo dice cómo estaba antes. En una lectura acabada valen todos, porque desmarcar uno
 * suelto no la deja a medias.
 */
export function juntarHechos(
  { antes, aqui, alli }: TresDe<readonly string[]>,
  estaLeida: boolean,
): readonly string[] {
  const seQuito = (uno: string): boolean =>
    !estaLeida && antes.includes(uno) && !(aqui.includes(uno) && alli.includes(uno));
  // Siempre en el mismo orden: los dos teléfonos tienen que llegar a lo mismo.
  return [...new Set([...aqui, ...alli])].filter((uno) => !seQuito(uno)).sort();
}

/** Vale el que se cambió. Si se cambió en los dos, el que ya había llegado al otro. */
export function juntarApuntado<T>({ antes, aqui, alli }: TresDe<T | null>): T | null {
  const { valor, choca } = juntarValor(antes, aqui, alli);
  return choca ? (alli ?? aqui) : valor;
}

const deCada = <T, V>({ antes, aqui, alli }: TresDe<T>, sacar: (uno: T) => V): TresDe<V> => ({
  antes: sacar(antes),
  aqui: sacar(aqui),
  alli: sacar(alli),
});

/**
 * Lo que se anota en cualquier plan: en qué recuerdo del Memorial se guardó haberlo terminado, y
 * qué objetivos de la semana se cumplieron, que se suman como los capítulos.
 */
function conLoAnotado<T extends LoQueSeAnota>(versiones: TresDe<T>, queda: T): T {
  const recuerdo = juntarApuntado(deCada(versiones, (uno) => uno.recuerdo ?? null));
  const objetivos = juntarHechos(
    deCada(versiones, (uno) => (uno.objetivos ?? []).map(String)),
    false,
  )
    .map(Number)
    .sort((a, b) => a - b);
  // Sin nada que decir se queda como estaba: escribirlo sería otro cambio que subir.
  return {
    ...queda,
    ...(recuerdo === null && queda.recuerdo === undefined ? {} : { recuerdo }),
    ...(objetivos.length === 0 && queda.objetivos === undefined ? {} : { objetivos }),
  };
}

/** Y si se dijo de seguir a su ritmo. Lo demás del grupo se vuelve a copiar del servidor. */
function conSuRitmo(versiones: TresDe<PlanPropio>, queda: PlanPropio): PlanPropio {
  if (queda.grupo === null) return queda;
  const aMiRitmo = juntarApuntado(deCada(versiones, ({ grupo }) => grupo?.aMiRitmo ?? null));
  return { ...queda, grupo: { ...queda.grupo, aMiRitmo: aMiRitmo ?? undefined } };
}

/** Cómo se junta lo de los planes. Se lo da al motor quien lo monta. */
export function juntadoresDePlanes({
  usuarioId,
  clave,
  claveHash,
}: Pick<DependenciasDeSesion, 'usuarioId' | 'clave' | 'claveHash'>): Readonly<
  Record<string, JuntadorDeSobre>
> {
  /** `null` si no se abre, o si dice algo que esta versión no entiende. */
  function abrirCon<T extends object>(
    llave: ReturnType<typeof clave>,
    {
      tipo,
      id,
      sobre,
      esquema,
      enBlanco,
    }: {
      readonly tipo: typeof TIPO_INSCRIPCION | typeof TIPO_PROGRESO;
      readonly id: string;
      readonly sobre: SobreCifrado | undefined;
      readonly esquema: ZodType<T>;
      readonly enBlanco: T | null;
    },
  ): T | null {
    if (sobre === undefined || sobre.encryptedPayload === '') return enBlanco;
    const abierto = abrirContenido({ usuarioId, claveDeDominio: () => llave }, { tipo, id, sobre });
    return abierto.legible ? (esquema.safeParse(abierto.contenido).data ?? null) : null;
  }

  const juntador =
    <T extends object>({
      tipo,
      esquema,
      enBlanco,
      loQueNadieEscribe,
      juntar,
    }: {
      readonly tipo: typeof TIPO_INSCRIPCION | typeof TIPO_PROGRESO;
      readonly esquema: ZodType<T>;
      /** Lo que dice un sobre vacío, si puede haberlo. */
      readonly enBlanco: T | null;
      readonly loQueNadieEscribe: readonly (keyof T & string)[];
      readonly juntar: (versiones: TresDe<T>, queda: T, metadatos: Metadatos) => T;
    }): JuntadorDeSobre =>
    ({ id, base, local, remota, combinada }) => {
      // Fuera de todo intento: con la aplicación bloqueada no se sabe qué dicen, y no es que no
      // digan nada. El motor lo deja para luego.
      const llave = clave();
      const abrir = (sobre: SobreCifrado | undefined): T | null =>
        abrirCon(llave, { tipo, id, sobre, esquema, enBlanco });
      const antes = abrir(base?.sobre);
      const aqui = abrir(local.sobre);
      const alli = abrir(remota.sobre);
      const queda = abrir(combinada.sobre);
      // De lo que no se abre no se sabe qué lleva: se queda como esté.
      if (antes === null || aqui === null || alli === null || queda === null) {
        return combinada.sobre;
      }

      const contenido = juntar({ antes, aqui, alli }, queda, combinada.metadatos);
      if (esLoMismo(contenido, queda)) return combinada.sobre;
      return cifrarConservando({
        esquema,
        contenido,
        loQueNadieEscribe,
        habia: combinada.sobre,
        clave: llave,
        claveHash: claveHash(),
        vinculo: { usuarioId, tipoEntidad: tipo, entidadId: id },
      });
    };

  const delPropio = juntador<PlanPropio>({
    tipo: TIPO_INSCRIPCION,
    esquema: esquemaPlanPropio,
    enBlanco: null,
    loQueNadieEscribe: LO_COPIADO_AL_PLAN,
    juntar: (versiones, queda) => conSuRitmo(versiones, conLoAnotado(versiones, queda)),
  });
  const delCatalogo = juntador({
    tipo: TIPO_INSCRIPCION,
    esquema: esquemaAjustesDePlan,
    enBlanco: esquemaAjustesDePlan.parse({}),
    loQueNadieEscribe: ['recuerdo', 'objetivos'],
    juntar: conLoAnotado,
  });

  const diaEnBlanco = esquemaContenidoProgreso.parse({});
  const delDia = juntador<ContenidoProgreso>({
    tipo: TIPO_PROGRESO,
    esquema: esquemaContenidoProgreso,
    enBlanco: diaEnBlanco,
    loQueNadieEscribe: LO_APUNTADO,
    juntar: (versiones, queda, { completed_at: leida }) => {
      const hechos = juntarHechos(
        deCada(versiones, (una) => una.hechos),
        typeof leida === 'string',
      );
      return {
        ...queda,
        // En otro orden dicen lo mismo, y no hay que volver a subirlo.
        hechos: losMismos(hechos, queda.hechos) ? queda.hechos : [...hechos],
        animo: juntarApuntado(deCada(versiones, (una) => una.animo)),
        practica: juntarApuntado(deCada(versiones, (una) => una.practica)),
      };
    },
  });

  return {
    [TIPO_INSCRIPCION]: (versiones) =>
      ((versiones.combinada.metadatos.plan_id ?? null) === null ? delPropio : delCatalogo)(
        versiones,
      ),
    [TIPO_PROGRESO]: Object.assign(delDia, {
      sinNadaEscrito: (id: string, sobre: SobreCifrado) =>
        abrirCon(clave(), {
          tipo: TIPO_PROGRESO,
          id,
          sobre,
          esquema: esquemaContenidoProgreso,
          enBlanco: diaEnBlanco,
        })?.reflexion === '',
    }),
  };
}

const losMismos = (unos: readonly string[], otros: readonly string[]): boolean =>
  unos.length === otros.length && unos.every((uno) => otros.includes(uno));
