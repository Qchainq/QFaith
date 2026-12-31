// Lo que alguien escribe para quien le acompaña puede decir que lo está pasando muy mal.
//
// Entonces, y antes que a nadie, se le ofrece ayuda a quien escribe: al lado de lo escrito
// mientras escribe y, si lo va a compartir, delante de compartirlo. Nunca impide nada, y lo que
// se ha visto no se guarda ni sale de aquí (`deteccionCrisis` funciona sin red).
import { useDeferredValue, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { HojaHablarAhora, TarjetaHablarAhora } from '@modules/ayuda/components/HablarAhora';
import { Boton } from '@shared/components/Boton';
import { hayCrisis } from '@shared/services/ia/deteccionCrisis';

export interface AyudaAntes {
  /** Junto al campo. `null` si no hace falta. */
  readonly tarjeta: ReactNode;
  /** En el pie, encima de lo demás. `null` si no hay ninguna abierta. */
  readonly hoja: ReactNode;
  /** Hace lo que se iba a hacer. Si se comparte y todavía no la ha visto, después de enseñarla. */
  readonly antesDe: (seguir: () => void, seComparte: boolean) => void;
}

/**
 * `boton` es lo que se iba a hacer, ya traducido: «Guardar y compartirlo».
 *
 * Con `siempre`, la tarjeta está desde el principio: lo que se lee ahí ya puede remover algo.
 */
export function useAyudaAntes(texto: string, boton: string, siempre = false): AyudaAntes {
  const { t } = useTranslation();
  const hay = hayCrisis(useDeferredValue(texto));
  // Se queda aunque se borre lo escrito: borrarlo no quiere decir que ya haya pasado.
  const [hubo, setHubo] = useState(hay);
  if (hay && !hubo) setHubo(true);
  const [vista, setVista] = useState(false);
  const [abierta, setAbierta] = useState<{ readonly seguir?: () => void } | null>(null);
  const cerrar = (): void => {
    setVista(true);
    setAbierta(null);
  };
  return {
    tarjeta: siempre || hubo || hay ? <TarjetaHablarAhora alPulsar={() => setAbierta({})} /> : null,
    hoja:
      abierta === null ? null : (
        <HojaHablarAhora alCerrar={cerrar}>
          {abierta.seguir === undefined ? null : (
            <Boton
              variante="texto"
              etiqueta={t('miProceso.ayuda.seguir', { accion: boton })}
              onPress={() => {
                cerrar();
                abierta.seguir?.();
              }}
            />
          )}
        </HojaHablarAhora>
      ),
    antesDe: (seguir, seComparte) => {
      if (seComparte && !vista && hayCrisis(texto)) setAbierta({ seguir });
      else seguir();
    },
  };
}
