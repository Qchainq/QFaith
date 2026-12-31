// Lo que se habló con alguien, cuando no hay una cita donde verlo: porque nunca la hubo, o
// porque se borró después.
import { useTranslation } from 'react-i18next';

import type { Nombrado } from '@modules/personas/use-cases/enLaAgenda';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';

import { useTituloDeEncuentro } from '../components/aspecto';
import { AvancesDeQuienes, filasDeQuienes } from '../components/ConQuienEs';
import { LoDeLaReunion, type PropsLoDeLaReunion } from '../components/LoDeLaReunion';
import type { LoDeLaVez } from '../use-cases/encuentros';

export interface PropsPantallaEncuentro {
  readonly lo: LoDeLaVez;
  readonly reunion: PropsLoDeLaReunion;
  readonly trabajando?: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly quienes: readonly Nombrado[];
  readonly alAbrirPersona?: ((id: string) => void) | undefined;
  /** Solo si ya se ha escrito lo que se habló. */
  readonly alApuntarAvance?: ((id: string) => void) | undefined;
  readonly alVolver: () => void;
  /** El día y con quién solo se cambian aquí si nunca hubo cita. */
  readonly alEditar?: (() => void) | undefined;
  readonly alBorrar: () => void;
}

export function PantallaEncuentro({
  lo,
  reunion,
  trabajando = false,
  fallo = null,
  quienes,
  alAbrirPersona,
  alApuntarAvance,
  alVolver,
  alEditar,
  alBorrar,
}: PropsPantallaEncuentro) {
  const { t, i18n } = useTranslation();
  const tituloDe = useTituloDeEncuentro();
  return (
    <PantallaBase
      titulo={tituloDe(lo)}
      fallo={fallo}
      alVolver={alVolver}
      volverInactivo={trabajando}
      {...(alEditar === undefined
        ? {}
        : {
            botones: [
              {
                icono: 'editar',
                etiqueta: t('agenda.detalle.editar'),
                alPulsar: alEditar,
                inactivo: trabajando,
              },
            ],
          })}
      menu={[
        {
          icono: 'papelera',
          etiqueta: t('agenda.detalle.borrar'),
          destructivo: true,
          alPulsar: () => {
            if (!trabajando) alBorrar();
          },
        },
      ]}
    >
      <Desplazable separacion="ml">
        <GrupoFilas>
          <Fila icono="calendario" titulo={diaDeLaSemanaLegible(lo.dia, i18n.language)} />
          {filasDeQuienes({ quienes, alAbrirPersona })}
        </GrupoFilas>
        <LoDeLaReunion {...reunion} />
        {alApuntarAvance === undefined ? null : (
          <AvancesDeQuienes quienes={quienes} alApuntarAvance={alApuntarAvance} />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
