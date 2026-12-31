// Encontrar una parte de la aplicación por su nombre, o por cómo la llame cada quien: quien
// escribe «pendientes» busca las tareas.
import type { Modulo } from '@modules/inicio/models/modulos';
import { prepararTexto, tienePalabra } from '@shared/services/contenido/palabras';

/** Con más, lo que se busca de verdad —lo propio— quedaría debajo de la pantalla. */
export const SITIOS_A_LA_VISTA = 3;

/** `nombreDe`: su título. `tambien`: otras palabras por las que se busca. */
export function sitiosQueSeEncuentran(
  hay: readonly Modulo[],
  palabras: readonly string[],
  {
    nombreDe,
    tambien,
  }: {
    readonly nombreDe: (modulo: Modulo) => string;
    readonly tambien: (modulo: Modulo) => string;
  },
): readonly Modulo[] {
  if (palabras.length === 0) return [];
  const tieneTodas = (texto: string): boolean => {
    const preparado = prepararTexto(texto);
    return palabras.every((palabra) => tienePalabra(preparado, palabra));
  };
  const porSuNombre = hay.filter((modulo) => tieneTodas(nombreDe(modulo)));
  const porOtro = hay.filter((modulo) => tieneTodas(`${nombreDe(modulo)} ${tambien(modulo)}`));
  return [...new Set([...porSuNombre, ...porOtro])].slice(0, SITIOS_A_LA_VISTA);
}
