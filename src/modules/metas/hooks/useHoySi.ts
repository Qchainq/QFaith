// Lo de hoy en una meta, sin entrar en ella: «Hoy sí» se pone de un toque y con otro se quita.
// En la lista, las que cuentan cada vez suman una, igual que dentro de la meta.
import { useRef } from 'react';

import { falloDeLoUltimo } from '@shared/errores/fallos';

import { loQueSeApunta, marcaDelDia, type MetaContada } from '../use-cases/avance';
import { useApuntarEnMeta, useQuitarMarca } from './useMetas';

export interface HoySi {
  readonly alternar: (contada: MetaContada, hoy: string) => void;
  readonly sumar: (contada: MetaContada, hoy: string) => void;
  /** Clave de i18n de lo último que se tocó, si no salió. */
  readonly fallo: string | null;
  readonly olvidarFallo: () => void;
}

export function useHoySi(): HoySi {
  const apuntar = useApuntarEnMeta();
  const quitar = useQuitarMarca();
  // Mientras se guarda, en pantalla sigue como estaba: un segundo toque pondría otra.
  const guardando = useRef(new Set<string>());
  const deUnaEnUna = (id: string, hacer: () => Promise<void>): void => {
    if (guardando.current.has(id)) return;
    guardando.current.add(id);
    // Si falla lo dice `fallo`, junto a lo demás de la pantalla.
    void hacer()
      .catch(() => undefined)
      .finally(() => guardando.current.delete(id));
  };
  const sumar: HoySi['sumar'] = (contada, hoy) =>
    deUnaEnUna(contada.meta.id, () => apuntar.mutateAsync(loQueSeApunta(contada, hoy)));
  return {
    sumar,
    alternar: (contada, hoy) => {
      const { id } = contada.meta;
      const marca = marcaDelDia(contada, hoy);
      if (marca === null) sumar(contada, hoy);
      else deUnaEnUna(id, () => quitar.mutateAsync({ id, marcaId: marca.id }));
    },
    fallo: falloDeLoUltimo([apuntar, 'errores.cambio'], [quitar, 'errores.cambio']),
    olvidarFallo: () => {
      apuntar.reset();
      quitar.reset();
    },
  };
}
