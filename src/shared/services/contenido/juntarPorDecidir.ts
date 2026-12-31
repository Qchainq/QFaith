// Dos teléfonos que cambian lo mismo, cada uno una parte.
//
// El motor compara lo cifrado sin abrirlo: para él, si cambiaron los dos, choca, y pregunta.
// Quien sabe qué hay dentro puede juntar cada parte sobre la última versión que tuvieron en
// común, y dejar la pregunta solo para lo que de verdad dice dos cosas distintas (Documento 7:
// primero, combinar).
import type { ConflictoLocal, MarcaDeVersion, RegistroLocal } from '@shared/database/tipos';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import { abrirContenido } from './abrirContenido';
import type { TipoContenido } from './catalogo';
import type { DependenciasDeSesion } from './repositorioCifrado';

export interface ComoSeJunta<C extends object> {
  readonly tipo: TipoContenido;
  /** El de zod con el que se lee. Sus campos son los que esta versión conoce. */
  readonly esquema: {
    readonly shape: Readonly<Record<string, unknown>>;
    readonly safeParse: (valor: unknown) => { readonly data?: C | undefined };
  };
  /** Las dos juntas, o `null` si tiene que decidir la persona. */
  readonly juntar: (versiones: Versiones<C>) => C | null;
  /**
   * De qué partían las dos si nunca hubo una en común: dos teléfonos sin conexión crearon lo
   * mismo. Sin esto, decide la persona.
   */
  readonly deLaNada?: (aqui: C, alli: C) => C | null;
  /** El turno de quien escribe: entre leerla y guardarla nadie puede cambiarla. */
  readonly porTurno: <T>(tarea: () => Promise<T>) => Promise<T>;
  readonly guardar: (id: string, contenido: C, marca: MarcaDeVersion) => Promise<unknown>;
}

export interface Versiones<C> {
  /** La última que tuvieron en común. */
  readonly antes: C;
  readonly aqui: C;
  readonly alli: C;
}

/** Junta lo que se pueda de lo que espera una decisión. Devuelve cuántas cosas. */
export async function juntarPorDecidir<C extends object>(
  dependencias: DependenciasDeSesion,
  como: ComoSeJunta<C>,
): Promise<number> {
  const { motor, almacen } = dependencias;
  const deEstos = (await motor.conflictosPendientes()).filter(
    ({ tipoEntidad }) => tipoEntidad === como.tipo,
  );
  let juntados = 0;
  for (const conflicto of deEstos) {
    const { entidadId } = conflicto;
    // Con dos preguntas sobre lo mismo, quien elige tiene que ver las tres versiones.
    if (deEstos.some((otro) => otro !== conflicto && otro.entidadId === entidadId)) continue;

    const guardado = await como.porTurno(async () => {
      const registro = await almacen.obtener(como.tipo, entidadId);
      const versiones = registro && abrirLasTres(dependencias, como, conflicto, registro);
      const junto = versiones && como.juntar(versiones);
      if (registro === null || !junto) return false;
      const { sobre, metadatos, eliminadoEn } = registro;
      await como.guardar(entidadId, junto, { sobre, metadatos, eliminadoEn });
      return true;
    });
    if (!guardado) continue;
    const decidido = await motor.resolverConflicto({
      conflictoId: conflicto.id,
      // Si mientras tanto llegó otra, no se decide: se juntará en la ronda siguiente.
      versionRemota: conflicto.versionRemota,
      eleccion: 'conservar_local',
    });
    if (decidido) juntados += 1;
  }
  return juntados;
}

function abrirLasTres<C extends object>(
  { usuarioId, clave }: DependenciasDeSesion,
  { tipo, esquema, deLaNada }: ComoSeJunta<C>,
  { sobreRemoto, eliminadoRemotoEn, otraDeAqui }: ConflictoLocal,
  { id, sobre, base, eliminadoEn }: RegistroLocal,
): Versiones<C> | null {
  // Lo de aquí mismo no dice de dónde partían las dos. Y si una se borró, hay que elegir.
  if (otraDeAqui === true || eliminadoRemotoEn !== undefined || eliminadoEn !== null) return null;
  if (base === undefined ? deLaNada === undefined : base.eliminadoEn !== null) return null;

  const abrir = (cual: SobreCifrado): unknown => {
    const abierto = abrirContenido(
      { usuarioId, claveDeDominio: () => clave() },
      { tipo, id, sobre: cual },
    );
    return abierto.legible ? abierto.contenido : null;
  };
  const crudos = [sobre, sobreRemoto].map(abrir);
  const [aqui, alli] = crudos.map((crudo) => esquema.safeParse(crudo).data);
  if (aqui === undefined || alli === undefined) return null;
  const antes =
    base === undefined ? deLaNada?.(aqui, alli) : esquema.safeParse(abrir(base.sobre)).data;
  if (antes === undefined || antes === null) return null;
  // Lo que escribió una versión más nueva no se sabe juntar: solo si es lo mismo en las dos.
  const [deMasAqui, deMasAlli] = crudos.map((crudo) => loQueNoSeEntiende(esquema, crudo));
  return deMasAqui === deMasAlli ? { antes, aqui, alli } : null;
}

/** Los campos que aquí no se conocen, siempre en el mismo orden para poder compararlos. */
const loQueNoSeEntiende = ({ shape }: ComoSeJunta<object>['esquema'], crudo: unknown): string =>
  JSON.stringify(
    Object.entries(crudo ?? {})
      .filter(([campo]) => !Object.hasOwn(shape, campo))
      .sort(([uno], [otro]) => uno.localeCompare(otro)),
  );
