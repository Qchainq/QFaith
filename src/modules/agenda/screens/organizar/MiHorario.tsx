// Con qué horas se cuenta. Es lo que mira todo lo que busca un hueco: preparar la semana, «Cuándo
// puedo», apartar tiempo para una predicación.
//
// Se guarda al tocar, y lo tocado se ve puesto al momento: el teléfono tarda en cifrarlo, y dos
// toques seguidos partirían del mismo sitio.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { escrituraDelCalendario } from '@shared/i18n/calendario';
import type { Jornada } from '@shared/services/contenido/agenda';

import { HorasDeLaSemana } from '../../components/horario/HorasDeLaSemana';
import { AvisosDeOrganizar } from '../../components/organizar/AvisosDeOrganizar';
import { CampoDeMinutos } from '../../components/organizar/CampoDeMinutos';
import { useGuardarHorario } from '../../hooks/useOrganizar';
import { HORARIO_SUPUESTO, type ContenidoHorario } from '../../models/organizacion';
import type { PropsHerramienta } from './herramienta';

type Cambio = Partial<Omit<ContenidoHorario, 'clase'>>;

const LOS_SIETE = [1, 2, 3, 4, 5, 6, 7];
const RESPIROS = [5, 10, 15, 30];
const PARA_PREPARAR = [60, 120, 180, 240, 360, 480, 600];
const EN_RATOS_DE = [30, 45, 60, 90, 120];
const DE_ENTRADA: Jornada = HORARIO_SUPUESTO.jornadas[0] ?? { desde: '08:00', hasta: '21:00' };

export function MiHorario({ organizado, alVolver }: PropsHerramienta) {
  const { t, i18n } = useTranslation();
  const { diaDeLaSemana } = escrituraDelCalendario(i18n.language);
  const guardar = useGuardarHorario();
  const [tocado, setTocado] = useState<Cambio>({});
  const horario = { ...organizado.horario, ...tocado };
  const { descanso, respiro, semanaEl, preparacion } = horario;

  const cambiar = (cambio: Cambio): void => {
    setTocado((antes) => ({ ...antes, ...cambio }));
    // Si no se guarda, se vuelve a ver lo que hay.
    guardar.mutate(cambio, { onError: () => setTocado({}) });
  };
  const dias = LOS_SIETE.map((valor) => ({ valor, etiqueta: diaDeLaSemana(valor) }));

  return (
    <PantallaBase
      titulo={t('agenda.organizar.horario.titulo')}
      alVolver={alVolver}
      fallo={falloDeLoUltimo([guardar, 'errores.guardar'])}
    >
      <Desplazable separacion="lg">
        <Texto tono="secundario">{t('agenda.organizar.horario.paraQue')}</Texto>
        <Seccion titulo={t('agenda.organizar.horario.horas')}>
          <HorasDeLaSemana
            horario={horario}
            deEntrada={DE_ENTRADA}
            alCambiar={(jornadas) => cambiar({ jornadas })}
          />
        </Seccion>
        <Seccion
          titulo={t('agenda.organizar.horario.descanso')}
          descripcion={t('agenda.organizar.horario.descansoDetalle')}
        >
          <Opciones<number>
            opciones={[{ valor: 0, etiqueta: t('agenda.organizar.horario.ninguno') }, ...dias]}
            valor={descanso ?? 0}
            alElegir={(dia) => cambiar({ descanso: dia === 0 ? null : dia })}
          />
        </Seccion>
        <Seccion
          titulo={t('agenda.organizar.horario.respiro')}
          descripcion={t('agenda.organizar.horario.respiroDetalle')}
        >
          <CampoDeMinutos
            sinDecir={t('agenda.organizar.horario.seguido')}
            medidas={RESPIROS}
            valor={respiro === 0 ? null : respiro}
            alElegir={(minutos) => cambiar({ respiro: minutos ?? 0 })}
          />
        </Seccion>
        <Seccion
          titulo={t('agenda.organizar.horario.predicacion')}
          descripcion={t('agenda.organizar.horario.predicacionDetalle')}
        >
          <Superficie separacion="md">
            <CampoDeMinutos
              titulo={t('agenda.organizar.horario.cuantoTardas')}
              medidas={PARA_PREPARAR}
              valor={preparacion.minutos}
              alElegir={(minutos) => {
                if (minutos !== null) cambiar({ preparacion: { ...preparacion, minutos } });
              }}
            />
            <CampoDeMinutos
              titulo={t('agenda.organizar.horario.enRatosDe')}
              medidas={EN_RATOS_DE}
              valor={preparacion.rato}
              alElegir={(rato) => {
                if (rato !== null) cambiar({ preparacion: { ...preparacion, rato } });
              }}
            />
          </Superficie>
          <GrupoFilas>
            <Interruptor
              icono="predicacion"
              tinte="azul"
              etiqueta={t('agenda.organizar.horario.sola')}
              detalle={t('agenda.organizar.horario.solaDetalle')}
              valor={preparacion.sola}
              alCambiar={(sola) => cambiar({ preparacion: { ...preparacion, sola } })}
            />
          </GrupoFilas>
        </Seccion>
        <Seccion
          titulo={t('agenda.organizar.horario.semanaEl')}
          descripcion={t('agenda.organizar.horario.semanaElDetalle')}
        >
          <Opciones<number>
            opciones={dias}
            valor={semanaEl}
            alElegir={(dia) => cambiar({ semanaEl: dia })}
          />
        </Seccion>
        <AvisosDeOrganizar horario={horario} alCambiar={cambiar} />
      </Desplazable>
    </PantallaBase>
  );
}
