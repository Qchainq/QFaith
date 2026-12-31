// «¿Qué espacio vas a reservar para tu familia?»: qué días, en qué momento y cuánto. Y qué día
// se descansa, que casi siempre es también suyo.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';

import type { FormularioSemana } from '../../use-cases/organizar/formularioSemana';
import { MOMENTOS } from '../../use-cases/organizar/huecos';
import type { RatoPuesto } from '../../use-cases/organizar/paraLaSemana';
import { CampoDeMinutos } from '../organizar/CampoDeMinutos';
import { useYaPuesto, type PropsPregunta } from './comun';
import { DiasParaElegir } from './DiasParaElegir';

type Rato = FormularioSemana['familia'][number];

export interface PropsPreguntaFamilia extends PropsPregunta {
  readonly yaPuesto: readonly RatoPuesto[];
  /** El día que descansa siempre, o `null` si no lo ha dicho. */
  readonly descansoDeSiempre: number | null;
  /** Que lo sea siempre, y no solo esta semana. */
  readonly alDejarSiempre: (descanso: number | null) => void;
}

const MEDIDAS = [60, 90, 120, 180, 240];
const SABADO = 6;

/** Entre semana, la cena y lo que sigue; el fin de semana, una tarde. */
const deEntrada = (dia: number): Rato =>
  dia >= SABADO
    ? { clave: String(dia), dia, momento: 'tarde', minutos: 180 }
    : { clave: String(dia), dia, momento: 'noche', minutos: 120 };

export function PreguntaFamilia({
  valores,
  cambiar,
  dias,
  yaPuesto,
  descansoDeSiempre,
  alDejarSiempre,
}: PropsPreguntaFamilia) {
  const { t, i18n } = useTranslation();
  const comoEsta = useYaPuesto()(yaPuesto);
  const { diaDeLaSemana, diaEnFrase } = escrituraDelCalendario(i18n.language);
  const { familia, familiaCadaSemana, descanso } = valores;
  const cambiarUno = (clave: string, cambio: Partial<Rato>): void =>
    cambiar({
      familia: familia.map((uno) => (uno.clave === clave ? { ...uno, ...cambio } : uno)),
    });

  return (
    <>
      <Superficie separacion="md">
        {comoEsta === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {comoEsta}
          </Texto>
        )}
        <DiasParaElegir
          titulo={t('agenda.organizar.semana.queDias')}
          dias={dias}
          cadaSemana={familiaCadaSemana}
          elegidos={familia.map(({ dia }) => dia)}
          alElegir={(elegidos) =>
            cambiar({
              familia: elegidos.map(
                (dia) => familia.find((uno) => uno.dia === dia) ?? deEntrada(dia),
              ),
            })
          }
        />
      </Superficie>
      {familia.map((uno) => (
        <Seccion key={uno.clave} titulo={diaDeLaSemana(uno.dia)}>
          <Superficie separacion="md">
            <Opciones
              titulo={t('agenda.organizar.semana.queMomento')}
              opciones={MOMENTOS.map((valor) => ({
                valor,
                etiqueta: t(`agenda.organizar.semana.momentos.${valor}`),
              }))}
              valor={uno.momento}
              alElegir={(momento) => cambiarUno(uno.clave, { momento })}
            />
            <CampoDeMinutos
              titulo={t('agenda.organizar.semana.cuantoRato')}
              medidas={MEDIDAS}
              valor={uno.minutos}
              alElegir={(minutos) => {
                if (minutos !== null) cambiarUno(uno.clave, { minutos });
              }}
            />
          </Superficie>
        </Seccion>
      ))}
      {familia.length === 0 ? null : (
        <GrupoFilas>
          <Interruptor
            icono="repetir"
            tinte="azul"
            etiqueta={t('agenda.organizar.semana.cadaSemana')}
            detalle={t('agenda.organizar.semana.cadaSemanaDetalle')}
            valor={familiaCadaSemana}
            alCambiar={(cada) => cambiar({ familiaCadaSemana: cada })}
          />
        </GrupoFilas>
      )}
      <Seccion
        titulo={t('agenda.organizar.semana.familia.descanso')}
        descripcion={t('agenda.organizar.semana.familia.descansoDetalle')}
      >
        <Opciones<number>
          opciones={[
            { valor: 0, etiqueta: t('agenda.organizar.semana.familia.ninguno') },
            ...[
              ...new Set([...dias.map(diaDeLaSemanaDe), ...(descanso === null ? [] : [descanso])]),
            ]
              .sort()
              .map((dia) => ({ valor: dia, etiqueta: diaDeLaSemana(dia) })),
          ]}
          valor={descanso ?? 0}
          alElegir={(dia) => cambiar({ descanso: dia === 0 ? null : dia })}
        />
        {descanso === descansoDeSiempre ? null : (
          <Boton
            variante="texto"
            etiqueta={
              descanso === null
                ? t('agenda.organizar.semana.familia.siempreNinguno')
                : t('agenda.organizar.semana.familia.siempre', { dia: diaEnFrase(descanso) })
            }
            onPress={() => alDejarSiempre(descanso)}
          />
        )}
      </Seccion>
    </>
  );
}
