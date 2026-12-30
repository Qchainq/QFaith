// Un evento de la iglesia, entero: el que se ha tocado en la agenda. Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { CargaFallida } from '@shared/errores/fallos';

import { TarjetaDeEvento } from '../components/TarjetaDeEvento';
import type { Evento } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

export interface PropsPantallaEvento {
  readonly evento: Evento;
  /** De cuál es. `null` si no se sabe todavía. */
  readonly iglesia: string | null;
  /** Lo que se ve es de la última vez que hubo conexión. */
  readonly sinCargar: CargaFallida | null;
  readonly fallo: string | null;
  readonly trabajando: boolean;
  readonly avisoDe: (evento: Evento) => ReactNode;
  readonly alHacer: (accion: AccionDeIglesia) => void;
  /** Si le toca a esta persona. */
  readonly alOrganizar?: (() => void) | undefined;
  readonly alAvisar: () => void;
  readonly alCerrar: () => void;
}

export function PantallaEvento({
  evento,
  iglesia,
  sinCargar,
  fallo,
  trabajando,
  avisoDe,
  alHacer,
  alOrganizar,
  alAvisar,
  alCerrar,
}: PropsPantallaEvento) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={t('iglesia.evento.titulo')}
      {...(iglesia === null ? {} : { descripcion: iglesia })}
      alVolver={alCerrar}
      fallo={fallo}
      menu={[
        {
          icono: 'bandera',
          etiqueta: t('iglesia.avisar.titulo'),
          alPulsar: alAvisar,
        },
      ]}
    >
      <Desplazable>
        <TarjetaDeEvento
          evento={evento}
          conDescripcion
          conQuienLoVe
          trabajando={trabajando}
          alHacer={alHacer}
          avisoDe={avisoDe}
        />
        {sinCargar === null ? (
          <NotaPrivada icono="calendario" texto={t('iglesia.evento.enTuAgenda')} />
        ) : (
          <AvisoDeCarga carga={sinCargar} texto={t('iglesia.evento.deAntes')} />
        )}
        {alOrganizar === undefined ? null : (
          <Boton
            variante="secundario"
            icono="organizar"
            etiqueta={t('iglesia.evento.organizar')}
            onPress={alOrganizar}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
