// «Así queda tu semana»: cada día con lo que ya tenía y lo que se añade, que se distingue. Cada
// cosa se toca para cambiarla; lo que choca se dice, y lo que no cabe se dice con calma.
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Insignia } from '@shared/components/Insignia';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe } from '@shared/i18n/calendario';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { ContenidoHorario } from '../../models/organizacion';
import { ambitoDe, claveDe, type Origen, type Renglon } from '../../models/renglon';
import type { FormularioSemana } from '../../use-cases/organizar/formularioSemana';
import type { Plan, Propuesta as UnaPropuesta } from '../../use-cases/organizar/planificar';
import { repartoDeHoras } from '../../use-cases/organizar/reparto';
import { TINTE_DE, useDeQueHoraAQueHora, useTituloDelDia } from '../aspecto';
import { TINTE_DE_AMBITO, useDuracionLegible } from '../organizar/aspecto';
import { BarraDeReparto } from './BarraDeReparto';
import { FilaDeSemana } from './FilaDeSemana';

export interface PropsPropuesta {
  readonly plan: Plan;
  readonly valores: Pick<FormularioSemana, 'descanso'>;
  /** Se ha contestado algo. Si no, se enseña lo que ya había. */
  readonly contestado: boolean;
  /** Los que quedan de la semana. */
  readonly dias: readonly string[];
  readonly hoy: string;
  readonly horario: ContenidoHorario;
  /** Si ha dicho sus horas. Si no, se han supuesto, y se dice. */
  readonly conHorario: boolean;
  /** De las tareas que ya estaban, el día que tenían. */
  readonly diaDeAntes: ReadonlyMap<string, string | null>;
  readonly alIrAMiHorario: () => void;
  readonly alAbrir: (renglon: Renglon) => void;
  /** Para cambiarla: de día, de hora, o que no. */
  readonly alTocar: (clave: string) => void;
  readonly alQuitar: (clave: string) => void;
  readonly alVolverAPoner: () => void;
}

/** Lo que cuenta la semana. Lo de cada día —leer, un hábito— taparía lo demás. */
const SE_VEN: ReadonlySet<Origen> = new Set([
  'cita',
  'tarea',
  'iglesia',
  'predicacion',
  'ensenanza',
  'cumple',
  'sermon',
  'paso',
]);

/** Lo de todo el día, antes; lo que se hace a la hora que sea, después. */
const turno = ({ hora, de }: Renglon): string =>
  hora ?? (de === 'tarea' || de === 'sermon' || de === 'paso' ? '99' : '');

/** El de lo que es, que aquí dice más que «cita»: con Dios, con los suyos, para la iglesia. */
const tinteDe = (renglon: Renglon): NombreTinte => {
  const ambito = ambitoDe(renglon);
  return ambito === null ? TINTE_DE[renglon.de] : TINTE_DE_AMBITO[ambito];
};

export function Propuesta({
  plan,
  valores,
  contestado,
  dias,
  hoy,
  horario,
  conHorario,
  diaDeAntes,
  alIrAMiHorario,
  alAbrir,
  alTocar,
  alQuitar,
  alVolverAPoner,
}: PropsPropuesta) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useHoraLegible(true);
  const horaEntera = useHoraLegible();
  const deQueHoraAQueHora = useDeQueHoraAQueHora();
  const duracion = useDuracionLegible();
  const tituloDelDia = useTituloDelDia(hoy);

  const porRenglon = useMemo(
    () => new Map(plan.propuestas.map((una) => [una.borrador.id ?? una.clave, una])),
    [plan],
  );
  const reparto = useMemo(() => repartoDeHoras(plan.dias, dias), [plan, dias]);
  const otrosDias = [
    ...new Set(plan.propuestas.flatMap((una) => una.dias.filter((dia) => !dias.includes(dia)))),
  ].sort();

  const choquesDe = ({ choques }: UnaPropuesta, renglon: Renglon): readonly string[] => [
    ...new Set(
      choques.flatMap(({ clase, uno, otro, minutos, quizas }) => {
        if (uno.dia !== renglon.dia && otro.dia !== renglon.dia) return [];
        const conCual = uno.id === renglon.id ? otro : uno;
        return [
          t(
            `agenda.organizar.semana.propuesta.choque.${
              clase === 'sinLlegar' ? 'sinLlegar' : quizas ? 'quizas' : 'encima'
            }`,
            { titulo: conCual.titulo, minutos: duracion(minutos) },
          ),
        ];
      }),
    ),
  ];

  const fila = (renglon: Renglon): ReactNode => {
    const propuesta = porRenglon.get(renglon.id);
    const { hora, horaFin, de, lleva, id, tramo } = renglon;
    const cuando =
      hora !== null
        ? legible(hora)
        : turno(renglon) === '99'
          ? t('agenda.sinHora')
          : t('agenda.todoElDia');
    const detalle = [
      hora === null || horaFin === null ? null : deQueHoraAQueHora(renglon),
      de === 'tarea' && lleva !== undefined ? duracion(lleva) : null,
      tramo === null ? null : t('agenda.tramo', { ...tramo }),
      de === 'cita' || de === 'tarea' ? null : t(`agenda.origen.${de}`),
    ]
      .filter((uno) => uno !== null)
      .join(' · ');
    const antes = diaDeAntes.get(id);
    const seMueve = antes !== undefined && antes !== renglon.dia;
    return (
      <FilaDeSemana
        key={claveDe(renglon)}
        cuando={cuando}
        tinte={tinteDe(renglon)}
        titulo={renglon.titulo}
        detalle={detalle === '' ? null : detalle}
        deAntes={propuesta === undefined}
        {...(propuesta === undefined ? {} : { avisos: choquesDe(propuesta, renglon) })}
        marca={
          propuesta === undefined || (antes !== undefined && !seMueve)
            ? undefined
            : t(`agenda.organizar.semana.${seMueve && antes !== null ? 'cambia' : 'nuevo'}`)
        }
        alPulsar={() => (propuesta === undefined ? alAbrir(renglon) : alTocar(propuesta.clave))}
      />
    );
  };

  const unDia = (dia: string): ReactNode => {
    const suyos = (plan.dias.get(dia) ?? [])
      .filter(({ de, cancelado }) => SE_VEN.has(de) && cancelado !== true)
      .sort((uno, otro) => turno(uno).localeCompare(turno(otro)));
    const vistos = dias.includes(dia) ? suyos : suyos.filter(({ id }) => porRenglon.has(id));
    const descansa = diaDeLaSemanaDe(dia) === valores.descanso;
    return (
      <View key={dia} style={{ gap: espaciado.sm }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: espaciado.sm,
          }}
        >
          <Texto nivel="subtitulo" accessibilityRole="header" style={{ flexShrink: 1 }}>
            {tituloDelDia(dia)}
          </Texto>
          {descansa ? (
            <Insignia tinte="oliva" texto={t('agenda.organizar.semana.propuesta.descansas')} />
          ) : null}
        </View>
        {vistos.length === 0 ? (
          <Texto nivel="nota" tono="tenue">
            {t('agenda.organizar.semana.propuesta.libre')}
          </Texto>
        ) : (
          <GrupoFilas>{vistos.map(fila)}</GrupoFilas>
        )}
      </View>
    );
  };

  const jornada = horario.jornadas.find((una) => una !== null);
  return (
    <>
      {contestado ? null : (
        <Texto tono="secundario">{t('agenda.organizar.semana.propuesta.sinContestar')}</Texto>
      )}
      {conHorario || !contestado || !jornada ? null : (
        <AvisoPulsable
          icono="duracion"
          tinte="azul"
          texto={t('agenda.organizar.semana.propuesta.supuestas', {
            desde: horaEntera(jornada.desde),
            hasta: horaEntera(jornada.hasta),
          })}
          alPulsar={alIrAMiHorario}
        />
      )}
      <BarraDeReparto {...reparto} />
      {plan.sinSitio.length === 0 ? null : (
        <Superficie tinte="dorado" separacion="md">
          <View style={{ gap: espaciado.xs }}>
            <Texto nivel="boton" accessibilityRole="header">
              {t('agenda.organizar.semana.propuesta.sinSitio', { count: plan.sinSitio.length })}
            </Texto>
            <Texto nivel="nota" tono="secundario">
              {t('agenda.organizar.semana.propuesta.sinSitioDetalle', {
                count: plan.sinSitio.length,
              })}
            </Texto>
          </View>
          {plan.sinSitio.map(({ clave, borrador: { titulo }, minutos }) => (
            <View key={clave} style={{ gap: espaciado.sm }}>
              <Texto nivel="boton">
                {titulo}
                <Texto nivel="nota" tono="secundario">{`  ${duracion(minutos)}`}</Texto>
              </Texto>
              <Fichas>
                <Ficha
                  accion
                  icono="calendario"
                  etiqueta={t('agenda.organizar.semana.propuesta.ponerla')}
                  nombre={t('agenda.organizar.semana.propuesta.ponerlaA', { titulo })}
                  alPulsar={() => alTocar(clave)}
                />
                <Ficha
                  accion
                  etiqueta={t('agenda.organizar.semana.propuesta.dejarla')}
                  nombre={t('agenda.organizar.semana.propuesta.dejarlaA', { titulo })}
                  alPulsar={() => alQuitar(clave)}
                />
              </Fichas>
            </View>
          ))}
        </Superficie>
      )}
      {dias.map(unDia)}
      {otrosDias.length === 0 ? null : (
        <>
          <Texto nivel="nota" tono="secundario">
            {t('agenda.organizar.semana.propuesta.otrosDias')}
          </Texto>
          {otrosDias.map(unDia)}
        </>
      )}
      {plan.quitadas.length === 0 ? null : (
        <Boton
          variante="texto"
          icono="atrasar"
          etiqueta={t('agenda.organizar.semana.propuesta.volverAPoner', {
            count: plan.quitadas.length,
          })}
          onPress={alVolverAPoner}
        />
      )}
    </>
  );
}
