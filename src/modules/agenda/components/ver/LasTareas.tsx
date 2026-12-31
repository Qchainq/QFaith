// Lo que hay por hacer: por grupos, y en cada uno lo que más corre primero.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Seccion, type PropsSeccion } from '@shared/components/Seccion';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import type { Renglon } from '../../models/renglon';
import type { Tareas } from '../../use-cases/reunirDias';
import { porHacer } from '../../use-cases/ver/porHacer';
import { useParaCuando } from '../aspecto';
import { Renglones, type PropsRenglones } from '../RenglonDeAgenda';

/** De una lista de cientos se miran las primeras, y pintarlas todas haría esperar. */
const DE_UNA_VEZ = 30;

export interface PropsLasTareas extends Pick<PropsRenglones, 'alAbrir' | 'alMarcar'> {
  readonly tareas: Tareas;
  readonly hoy: string;
  /** Lo que se enseña si no hay nada por hacer. */
  readonly siNada: ReactNode;
  readonly alRepasar?: (() => void) | undefined;
  /** A lo que tiene cada persona, reunido. */
  readonly alSeguir?: (() => void) | undefined;
}

export function LasTareas({ tareas, hoy, siNada, alRepasar, alSeguir, ...resto }: PropsLasTareas) {
  const { t } = useTranslation();
  const cuando = useParaCuando(hoy);
  const legible = useHoraLegible();
  const [verHechas, setVerHechas] = useState(false);
  const { grupos, esperan } = useMemo(() => porHacer(tareas), [tareas]);
  const { encargadas, hechas } = tareas;
  // Debajo de «Para hoy» ya se sabe el día.
  const soloLaHora = ({ hora }: Renglon): string | null => (hora === null ? null : legible(hora));
  return (
    <>
      {grupos.length === 0 && esperan.length === 0
        ? siNada
        : grupos.map(({ grupo, renglones }) => (
            <Lista
              key={grupo}
              titulo={t(`agenda.tareas.${grupo}`)}
              renglones={renglones}
              cuando={grupo === 'paraHoy' ? soloLaHora : cuando}
              {...(grupo !== 'deAntes' || alRepasar === undefined
                ? {}
                : {
                    accion: {
                      etiqueta: t('agenda.tareas.repasar'),
                      nombre: t('agenda.tareas.repasarNombre'),
                      alPulsar: alRepasar,
                    },
                  })}
              {...resto}
            />
          ))}
      <Lista titulo={t('agenda.tareas.esperan')} renglones={esperan} cuando={cuando} {...resto} />
      <Lista
        titulo={t('agenda.tareas.encargadas')}
        renglones={encargadas}
        cuando={cuando}
        {...(alSeguir === undefined
          ? {}
          : { accion: { etiqueta: t('agenda.tareas.seguir'), alPulsar: alSeguir } })}
        {...resto}
      />
      {hechas.length === 0 ? null : verHechas ? (
        <Lista titulo={t('agenda.tareas.hechas')} renglones={hechas} cuando={cuando} {...resto} />
      ) : (
        <Boton
          variante="texto"
          etiqueta={t('agenda.tareas.verHechas', { count: hechas.length })}
          onPress={() => setVerHechas(true)}
        />
      )}
    </>
  );
}

function Lista({
  titulo,
  accion,
  renglones,
  ...resto
}: PropsRenglones & Pick<PropsSeccion, 'titulo' | 'accion'>) {
  const { t } = useTranslation();
  const [hasta, setHasta] = useState(DE_UNA_VEZ);
  if (renglones.length === 0) return null;
  const quedan = renglones.length - hasta;
  return (
    <Seccion titulo={titulo} {...(accion === undefined ? {} : { accion })}>
      <Renglones renglones={quedan > 0 ? renglones.slice(0, hasta) : renglones} {...resto} />
      {quedan <= 0 ? null : (
        <Boton
          compacto
          variante="texto"
          etiqueta={t('agenda.tareas.verMas', { count: Math.min(quedan, DE_UNA_VEZ) })}
          onPress={() => setHasta(hasta + DE_UNA_VEZ)}
        />
      )}
    </Seccion>
  );
}
