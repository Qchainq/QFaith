// Tener una traducción en el teléfono (Documento 7).
//
// Solo si su licencia lo permite, y mientras lo permita: quien la publica puede
// cambiar de idea, y entonces se quita también de aquí (Documento 12). Si corrige algo,
// se baja de nuevo.
import { configuracion } from '@shared/constants/configuracion';
import { ErrorApp } from '@shared/errores/erroresApp';

import type { Libro, Traduccion } from '../models/biblia';
import { librosPorTraer, type BibliaGuardada } from '../models/bibliaGuardada';
import type { RepositorioBiblia } from '../repositories/repositorioBiblia';
import type { RepositorioBibliaGuardada } from '../repositories/repositorioBibliaGuardada';

type Reloj = () => Date;
const RELOJ: Reloj = () => new Date();

/**
 * Anota que se quiere tener. No espera a la red: puede no haberla, y traerla es
 * cosa de `traerBiblias`.
 */
export async function pedirBiblia(
  guardada: RepositorioBibliaGuardada,
  pedida: { readonly traduccion: Traduccion; readonly libros: readonly Libro[] },
  ahora: Reloj = RELOJ,
): Promise<void> {
  const { traduccion, libros } = pedida;
  if (!traduccion.disponibleSinConexion || libros.length === 0) {
    throw new ErrorApp({
      codigo: 'DESCARGA_NO_PERMITIDA',
      categoria: 'permisos',
      claveMensaje: 'biblia.descarga.noPermitida',
      puedeReintentarse: false,
    });
  }
  const yaEsta = (await guardada.listar()).some(
    ({ traduccion: { id }, retirada }) => id === traduccion.id && !retirada,
  );
  // Pedirla dos veces no la empieza de nuevo.
  if (yaEsta) return;

  await guardada.anotar({
    traduccion,
    libros,
    traidos: [],
    retirada: false,
    comprobadaEn: ahora().toISOString(),
  });
}

export interface ParametrosTraerBiblias {
  readonly repositorio: Pick<RepositorioBiblia, 'traduccion' | 'libros' | 'libro'>;
  readonly guardada: RepositorioBibliaGuardada;
  /** Se ha cancelado, se ha bloqueado la aplicación o se ha ido la wifi. */
  readonly cancelada: () => boolean;
  readonly alAvanzar: (biblia: BibliaGuardada) => void;
  readonly ahora?: Reloj;
}

/** Un reloj que se ha atrasado daría permisos del futuro, que no caducarían nunca. */
function tocaPreguntar({ comprobadaEn }: BibliaGuardada, ahora: Date): boolean {
  const edad = ahora.getTime() - Date.parse(comprobadaEn);
  return edad < 0 || edad > configuracion.descargas.vigenciaMs;
}

/**
 * Trae lo que falte de lo que se ha pedido, y pregunta si se puede seguir teniendo.
 *
 * Se puede cortar en cualquier momento y volver a llamar: lo que ya está no se
 * vuelve a bajar. Con todo aquí y recién preguntado, no pide nada.
 */
export async function traerBiblias(parametros: ParametrosTraerBiblias): Promise<void> {
  const { repositorio, guardada, cancelada, alAvanzar } = parametros;
  const ahora = parametros.ahora ?? RELOJ;

  /** Devuelve `null` si ya no se puede tener. */
  async function conPermiso(biblia: BibliaGuardada): Promise<BibliaGuardada | null> {
    if (!tocaPreguntar(biblia, ahora())) return biblia;
    const traduccion = await repositorio.traduccion(biblia.traduccion.id);
    if (cancelada()) return null;
    if (traduccion === null || !traduccion.disponibleSinConexion) {
      alAvanzar(await guardada.retirar(biblia));
      return null;
    }
    let alDia = { ...biblia, traduccion, comprobadaEn: ahora().toISOString() };
    if (traduccion.revision !== biblia.traduccion.revision) {
      // Lo que hay aquí se sigue leyendo hasta que llega lo nuevo, libro a libro.
      const libros = await repositorio.libros(traduccion.id);
      if (cancelada()) return null;
      // Sin libros parecería entera sin tener nada: está a medio publicar.
      if (libros.length === 0) return biblia;
      alDia = { ...alDia, libros, traidos: [] };
      alAvanzar(alDia);
    }
    await guardada.anotar(alDia);
    return alDia;
  }

  const fallos: unknown[] = [];
  for (const pedida of await guardada.listar()) {
    if (pedida.retirada) continue;
    try {
      let biblia = await conPermiso(pedida);
      for (const libro of biblia === null ? [] : librosPorTraer(biblia)) {
        if (biblia === null || cancelada()) return;
        const versiculos = await repositorio.libro({
          traduccionId: biblia.traduccion.id,
          libro: libro.codigo,
          capitulos: libro.capitulos,
        });
        if (cancelada()) return;
        biblia = await guardada.guardarLibro({
          biblia,
          libro: libro.codigo,
          versiculos,
          sigueHaciendoFalta: () => !cancelada(),
        });
        if (biblia !== null) alAvanzar(biblia);
      }
    } catch (causa) {
      // Que una no llegue no deja sin las demás.
      fallos.push(causa);
    }
    if (cancelada()) return;
  }
  if (fallos.length > 0) throw fallos[0];
}
