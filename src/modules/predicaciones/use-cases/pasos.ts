// Los pasos se corrigen en la propia pantalla y se guardan solos. Entre que se ven y se
// guardan ha podido cambiar lo guardado, así que se junta lo de aquí con lo que haya.
import type { Paso } from '@shared/services/contenido/lider';

export type Pasos = readonly Paso[];

export interface CambioDePasos {
  /** Como estaban la última vez que se supo. */
  readonly antes: Pasos;
  readonly ahora: Pasos;
}

const porId = (pasos: Pasos): ReadonlyMap<string, Paso> =>
  new Map(pasos.map((paso) => [paso.id, paso]));

export const sonLosMismos = (unos: Pasos, otros: Pasos): boolean =>
  unos.length === otros.length &&
  unos.every(({ id, texto, hecho }, i) => {
    const otro = otros[i];
    return otro?.id === id && otro.texto === texto && otro.hecho === hecho;
  });

/** Lo que se cambió aquí, sobre lo que hay guardado. Lo que aquí no se tocó, como esté allí. */
export function juntarPasos({ antes, ahora }: CambioDePasos, guardados: Pasos): Pasos {
  if (sonLosMismos(antes, ahora)) return guardados;
  const deAntes = porId(antes);
  const enLoGuardado = porId(guardados);
  const deAqui = ahora.flatMap((paso) => {
    const previo = deAntes.get(paso.id);
    if (previo === undefined) return [paso];
    const tocoTexto = paso.texto !== previo.texto;
    const tocoHecho = paso.hecho !== previo.hecho;
    const guardado = enLoGuardado.get(paso.id);
    // Se quitó allí. Si aquí se estaba cambiando, no se pierde.
    if (guardado === undefined) return tocoTexto || tocoHecho ? [paso] : [];
    return [
      {
        id: paso.id,
        texto: tocoTexto ? paso.texto : guardado.texto,
        hecho: tocoHecho ? paso.hecho : guardado.hecho,
      },
    ];
  });
  const conocidos = new Set([...antes, ...ahora].map(({ id }) => id));
  return [...deAqui, ...guardados.filter(({ id }) => !conocidos.has(id))];
}

/**
 * Lo que se enseña cuando no se ha podido guardar: lo marcado y lo quitado, como está
 * guardado, para que nada parezca hecho sin estarlo. Lo escrito sí se queda.
 */
export function trasNoGuardar(guardados: Pasos, escritos: Pasos): Pasos {
  const enLoGuardado = porId(guardados);
  const deAqui = porId(escritos);
  return [
    ...guardados.map((paso) => ({ ...paso, texto: deAqui.get(paso.id)?.texto || paso.texto })),
    ...escritos
      .filter(({ id }) => !enLoGuardado.has(id))
      .map((paso) => ({ ...paso, hecho: false })),
  ];
}
