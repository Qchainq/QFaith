// Las oraciones que ha compartido una persona, para ponerlas donde se la acompaña.
//
// Aquí solo se quitan. Dejar de recibir de ella y avisar de un abuso ya están en esa misma
// pantalla, y allí terminan también el acompañamiento.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Seccion } from '@shared/components/Seccion';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { useAccionSobreLoRecibido } from '../hooks/useCompartir';
import { useOracionesDe } from '../hooks/useOracionesDe';
import { useAlternarOrando } from '../hooks/useOrando';
import type { Recibida } from '../models/compartir';
import { HojaConPregunta } from './HojaConPregunta';
import { PeticionesRecibidas } from './PeticionesRecibidas';

export interface LoQuePideOrar {
  readonly hay: boolean;
  /** `null` si no ha compartido ninguna. */
  readonly seccion: ReactNode;
  /** En el pie. `null` si no se está preguntando nada. */
  readonly hoja: ReactNode;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
}

export function useLoQuePideOrar(cuentaId: string | null, nombre: string): LoQuePideOrar {
  const { t } = useTranslation();
  const { peticiones, todas, orando, sinCargar } = useOracionesDe(cuentaId);
  const alternar = useAlternarOrando(todas);
  const accion = useAccionSobreLoRecibido();
  const [porQuitar, setPorQuitar] = useState<Recibida | null>(null);
  const trabajando = accion.isPending;

  return {
    hay: peticiones.length > 0,
    fallo: falloDeLoUltimo([accion, 'errores.cambio'], [alternar, 'errores.cambio']),
    seccion:
      sinCargar !== null ? (
        <AvisoDeCarga carga={sinCargar} texto={t('compartir.deUnaPersona.sinCargar', { nombre })} />
      ) : peticiones.length === 0 ? null : (
        <Seccion titulo={t('compartir.deUnaPersona.titulo')}>
          <PeticionesRecibidas
            // Con el nombre que tiene en la lista, que es como se la conoce aquí.
            peticiones={peticiones.map((una) => ({ ...una, de: nombre }))}
            ilegibles={0}
            hayMas={false}
            orando={orando}
            trabajando={trabajando}
            alOrar={(peticion) => alternar.mutate(peticion)}
            alAbrirOpciones={setPorQuitar}
          />
        </Seccion>
      ),
    hoja:
      porQuitar === null ? null : (
        <HojaConPregunta
          titulo={t('compartir.recibidas.quitar')}
          quePasa={t('compartir.recibidas.quitarPregunta')}
          confirmar={t('compartir.recibidas.quitarSi')}
          trabajando={trabajando}
          alConfirmar={() =>
            accion.mutate(
              { hacer: 'quitar', peticion: porQuitar },
              { onSettled: () => setPorQuitar(null) },
            )
          }
          alCerrar={() => setPorQuitar(null)}
        />
      ),
  };
}
