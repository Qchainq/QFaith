// En cuál leer un capítulo que se ha pedido en una traducción que no puede ser.
import type { Lugar } from '../models/biblia';
import { useCapitulo, useLaQueTrae, useTraducciones } from './useBiblia';
import type { EnQueSeLee } from './useTraduccionPreferida';

/** Se pidió en una traducción que no puede ser, y se lee en otra. */
export interface EnVezDe {
  readonly traduccionId: string;
  readonly porque: 'sinConexion' | 'noContesta' | 'yaNoEsta' | 'noLoTrae';
}

const NINGUNO = { traduccionId: null, libro: null, capitulo: 0 } as const;

export interface OtraDondeLeer {
  /** `null` si no hace falta, y si no hay ninguna. */
  readonly otra: { readonly lugar: Lugar; readonly enVezDe: EnVezDe } | null;
  /** Hace falta, y se está mirando si la hay. */
  readonly mirando: boolean;
}

/**
 * El mismo capítulo en otra que sí se pueda leer. `lugar` es `null` cuando no hay nada que
 * mirar.
 */
export function useOtraDondeLeer(
  lugar: Lugar | null,
  { traducciones, enCual, sinConexion }: EnQueSeLee,
): OtraDondeLeer {
  const sePublican = useTraducciones().data;
  const texto = useCapitulo(lugar ?? NINGUNO);
  const enOrden = enCual?.enOrden ?? [];
  const suya = enOrden.find(({ traduccion: { id } }) => id === lugar?.traduccionId);

  const porque = ((): EnVezDe['porque'] | null => {
    if (lugar === null || (texto.data ?? []).length > 0) return null;
    if (suya?.enElTelefono === true) return texto.data === undefined ? null : 'noLoTrae';
    if (sePublican !== undefined && !traducciones.some(({ id }) => id === lugar.traduccionId)) {
      return 'yaNoEsta';
    }
    if (texto.data !== undefined) return 'noLoTrae';
    if (sinConexion) return 'sinConexion';
    // De la elegida ya se ha visto que no contesta al pedirle sus libros.
    const yaSeSabe = enCual?.enVezDe?.id === lugar.traduccionId;
    return yaSeSabe || texto.isLoadingError ? 'noContesta' : null;
  })();
  const soloLasDeAqui = sinConexion || porque === 'noContesta';

  const laQueTrae = useLaQueTrae(
    lugar?.libro ?? '',
    porque === null
      ? []
      : enOrden
          .filter(
            (una) =>
              una !== suya &&
              (una.enElTelefono || !soloLasDeAqui) &&
              // En otra lengua no la ha pedido nadie: es mejor decir que esta no lo trae.
              (porque !== 'noLoTrae' || una.traduccion.idioma === suya?.traduccion.idioma),
          )
          .map(({ traduccion }) => traduccion.id),
  );
  const id = porque === null ? null : (laQueTrae.data ?? null);
  return {
    otra:
      lugar === null || porque === null || id === null
        ? null
        : {
            lugar: { ...lugar, traduccionId: id },
            enVezDe: { traduccionId: lugar.traduccionId, porque },
          },
    mirando: porque !== null && laQueTrae.isLoading,
  };
}
