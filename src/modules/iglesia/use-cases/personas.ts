// Quién está en la iglesia, para quien la organiza.
import { palabrasDe, prepararTexto, tienePalabra } from '@shared/services/contenido/palabras';
import {
  ENCARGOS,
  type PersonaDeIglesia,
  type PersonaDelGrupo,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

/** Quien tiene un encargo, primero. Quien no ha puesto nombre, al final. */
export function ordenarPersonas(
  personas: readonly PersonaDeIglesia[],
): readonly PersonaDeIglesia[] {
  const peso = ({ encargo }: PersonaDeIglesia): number =>
    // Visitante y miembro no se distinguen aquí: ninguno lleva nada.
    Math.max(ENCARGOS.indexOf('member'), ENCARGOS.indexOf(encargo));
  return [...personas].sort((una, otra) => {
    if (peso(una) !== peso(otra)) return peso(otra) - peso(una);
    if (una.nombre === null || otra.nombre === null) {
      return Number(una.nombre === null) - Number(otra.nombre === null);
    }
    return una.nombre.localeCompare(otra.nombre);
  });
}

/** Las que se llaman así. Sin nada escrito, todas. */
export function buscarPersonas(
  personas: readonly PersonaDeIglesia[],
  escrito: string,
): readonly PersonaDeIglesia[] {
  const palabras = palabrasDe(escrito);
  if (palabras.length === 0) return personas;
  return personas.filter(({ nombre }) => {
    const preparado = prepararTexto(nombre ?? '');
    return palabras.every((una) => tienePalabra(preparado, una));
  });
}

/** Alguien de un grupo, con el nombre que tiene en la iglesia. */
export interface PersonaDelGrupoConNombre extends PersonaDelGrupo {
  readonly nombre: string | null;
}

/** Quien lo lleva, primero. */
export function conSuNombre(
  delGrupo: readonly PersonaDelGrupo[],
  personas: readonly PersonaDeIglesia[],
): readonly PersonaDelGrupoConNombre[] {
  const nombres = new Map(personas.map(({ usuarioId, nombre }) => [usuarioId, nombre]));
  return delGrupo
    .map((una) => ({ ...una, nombre: nombres.get(una.usuarioId) ?? null }))
    .sort((una, otra) =>
      una.loLleva === otra.loLleva
        ? (una.nombre ?? '\uffff').localeCompare(otra.nombre ?? '\uffff')
        : Number(otra.loLleva) - Number(una.loLleva),
    );
}
