// La puerta de «Organizar mi tiempo»: todo lo que hay, dicho por lo que resuelve, y cómo va cada
// cosa.
//
// Arriba, lo que se hace antes de que empiece el tiempo: la semana y el día que viene. Después lo
// que quedó por hacer, y al final con qué horas se cuenta. Lo que está sin hacer se dice con su
// número y sin otra cosa: ni en rojo, ni «te faltan» (invariante 12).
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pareja } from '@shared/components/Pareja';
import { Seccion } from '@shared/components/Seccion';
import { moverDia } from '@shared/i18n/calendario';
import { diaYMesCorto } from '@shared/i18n/fechas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';

import { ArcoDelDia, Baldosa, DiasDeLaSemanaEnBarras } from '../../components/manana/Baldosa';
import { useDonde } from '../../hooks/useOrganizar';
import { DIAS_DE_LA_SEMANA, semanaPorPreparar } from '../../models/organizacion';
import { cuantosPendientes, reunirCompromisos } from '../../use-cases/organizar/compromisos';
import { comoViene, queDiaSePrepara } from '../../use-cases/organizar/prepararDia';
import { reunirTareas } from '../../use-cases/reunirDias';
import type { PropsHerramienta } from './herramienta';

export function Indice({
  agenda: { hay },
  organizado: { horario, conHorario, semanas, dias: preparados },
  cuando,
  alVolver,
  alIr,
}: PropsHerramienta) {
  const { t, i18n } = useTranslation();
  const legible = useHoraLegible();
  const { hoy } = cuando;
  const lunes = semanaPorPreparar(hoy);
  const domingo = moverDia(lunes, DIAS_DE_LA_SEMANA - 1);
  const elDia = queDiaSePrepara(cuando);
  const donde = useDonde(hay, horario, cuando, {
    desde: elDia < lunes ? elDia : lunes,
    hasta: domingo > elDia ? domingo : elDia,
  });

  const { deAntes, sinDia } = useMemo(() => reunirTareas(hay, hoy), [hay, hoy]);
  const compromisos = useMemo(
    () => cuantosPendientes(reunirCompromisos(hay.apuntes, hay.encuentros ?? [], hoy)),
    [hay, hoy],
  );
  const deLaSemana = Array.from({ length: DIAS_DE_LA_SEMANA }, (_, i) => moverDia(lunes, i));
  const { primero, renglones } = comoViene(donde, elDia);

  const comoEstaElDia =
    preparados.get(elDia)?.preparado === true
      ? t('agenda.organizar.indice.manana.lista')
      : primero !== null
        ? t('agenda.organizar.indice.manana.empieza', { hora: legible(primero.hora) })
        : renglones.length > 0
          ? t('agenda.organizar.indice.manana.sinHora', { count: renglones.length })
          : t('agenda.organizar.indice.manana.abierto');
  const semana = {
    desde: diaYMesCorto(lunes, i18n.language),
    hasta: diaYMesCorto(domingo, i18n.language),
  };
  const loPendiente =
    deAntes.length > 0
      ? t('agenda.organizar.indice.repasar.deAntes', { count: deAntes.length })
      : sinDia.length > 0
        ? t('agenda.organizar.indice.repasar.sinDia', { count: sinDia.length })
        : t('agenda.organizar.indice.repasar.nada');

  return (
    <PantallaBase
      titulo={t('agenda.organizar.indice.titulo')}
      descripcion={t('agenda.organizar.indice.descripcion')}
      cabeceraSeVa
      alVolver={alVolver}
    >
      <Desplazable separacion="lg">
        <Pareja>
          <Baldosa
            tono="azul"
            titulo={t('agenda.organizar.semana.titulo')}
            detalle={t(
              (semanas.get(lunes)?.preparadaEl ?? null) === null
                ? 'agenda.organizar.indice.semana.porPreparar'
                : 'agenda.organizar.indice.semana.preparada',
              semana,
            )}
            dibujo={
              <DiasDeLaSemanaEnBarras
                cuantas={deLaSemana.map(
                  (dia) => (donde.dias.get(dia) ?? []).filter(({ deCadaDia }) => !deCadaDia).length,
                )}
                hoy={deLaSemana.indexOf(hoy)}
              />
            }
            alPulsar={() => alIr('semana')}
          />
          <Baldosa
            tono="marino"
            titulo={t(`agenda.organizar.manana.${elDia === hoy ? 'tituloDeHoy' : 'titulo'}`)}
            detalle={comoEstaElDia}
            dibujo={<ArcoDelDia deNoche={elDia !== hoy} />}
            alPulsar={() => alIr('manana')}
          />
        </Pareja>

        <Seccion titulo={t('agenda.organizar.indice.pendiente')}>
          <GrupoFilas>
            <Fila
              icono="organizar"
              tinte="oliva"
              titulo={t('agenda.organizar.repasar.titulo')}
              detalle={loPendiente}
              alPulsar={() => alIr('repasar')}
            />
            <Fila
              icono="reunion"
              tinte="arcilla"
              titulo={t('agenda.organizar.indice.compromisos.titulo')}
              detalle={
                compromisos === 0
                  ? t('agenda.organizar.indice.compromisos.nada')
                  : t('agenda.organizar.indice.compromisos.abiertos', { count: compromisos })
              }
              alPulsar={() => alIr('compromisos')}
            />
          </GrupoFilas>
        </Seccion>

        <Seccion titulo={t('agenda.organizar.indice.tiempo')}>
          <GrupoFilas>
            <Fila
              icono="buscar"
              titulo={t('agenda.organizar.indice.cuandoPuedo.titulo')}
              detalle={t('agenda.organizar.indice.cuandoPuedo.detalle')}
              alPulsar={() => alIr('cuandoPuedo')}
            />
            <Fila
              icono="medir"
              titulo={t('agenda.organizar.reparto.titulo')}
              detalle={t('agenda.organizar.indice.reparto.detalle')}
              alPulsar={() => alIr('reparto')}
            />
            <Fila
              icono="historial"
              titulo={t('agenda.organizar.horario.titulo')}
              detalle={t(`agenda.organizar.indice.horario.${conHorario ? 'dicho' : 'sinDecir'}`)}
              alPulsar={() => alIr('horario')}
            />
          </GrupoFilas>
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}
