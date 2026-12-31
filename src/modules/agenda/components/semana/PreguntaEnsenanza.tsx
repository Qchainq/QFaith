// «¿Qué enseñanza debes preparar?»: las que tienen día cerca, y cuánto rato apartarles. También
// otra que no esté en Predicaciones: una clase, un taller, un devocional.
import { useTranslation } from 'react-i18next';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { Preparacion } from '../../models/organizacion';
import type { Entendido } from '../../use-cases/entenderFrase';
import { conEnsenanza } from '../../use-cases/organizar/contestarSemana';
import type { FormularioSemana } from '../../use-cases/organizar/formularioSemana';
import type { EnsenanzaCerca } from '../../use-cases/organizar/paraLaSemana';
import { useDuracionLegible } from '../organizar/aspecto';
import { CampoDeMinutos } from '../organizar/CampoDeMinutos';
import { CampoParaAnadir } from './CampoParaAnadir';
import { useElDia, type PropsPregunta } from './comun';
import { FilaParaElegir } from './FilaParaElegir';

type Ensenanza = FormularioSemana['ensenanzas'][number];

export interface PropsPreguntaEnsenanza extends PropsPregunta {
  readonly cercanas: readonly EnsenanzaCerca[];
  readonly preparacion: Preparacion;
  readonly entender: (frase: string) => Entendido;
}

const MEDIDAS = [30, 60, 120, 180, 240, 360];
/** Menos no da para preparar nada, y más no cabe en una semana. */
const enSuSitio = (minutos: number): number => Math.min(720, Math.max(30, minutos));

export function PreguntaEnsenanza({
  valores,
  cambiar,
  dias,
  hoy,
  cercanas,
  preparacion,
  entender,
}: PropsPreguntaEnsenanza) {
  const { t, i18n } = useTranslation();
  const elDia = useElDia(hoy, dias);
  const duracion = useDuracionLegible();
  const { diaDeLaSemana } = escrituraDelCalendario(i18n.language);
  const { ensenanzas, tema } = valores;

  const poner = (cambio: readonly Ensenanza[]): void => cambiar({ ensenanzas: [...cambio] });
  const cambiarUna = (clave: string, cambio: Partial<Ensenanza>): void =>
    poner(ensenanzas.map((una) => (una.clave === clave ? { ...una, ...cambio } : una)));
  const anadir = (): void => cambiar(conEnsenanza(valores, entender(tema), generarUuid()));

  const suyas = ensenanzas.filter(({ id }) => id === '');
  const filas: readonly {
    readonly una: Ensenanza;
    readonly detalle: string | undefined;
  }[] = [
    ...cercanas.map(({ id, titulo, fecha, apartados, quedan }) => {
      const minutos = enSuSitio(quedan === 0 ? preparacion.rato : quedan);
      return {
        una: { clave: id, id, titulo, fecha, minutos },
        detalle:
          apartados === 0
            ? t('agenda.organizar.semana.ensenanza.es', { cuando: elDia(fecha) })
            : t('agenda.organizar.semana.ensenanza.conRato', {
                cuando: elDia(fecha),
                cuanto: duracion(apartados),
              }),
      };
    }),
    ...suyas.map((una) => ({
      una,
      detalle:
        una.fecha === null
          ? undefined
          : t('agenda.organizar.semana.ensenanza.es', { cuando: elDia(una.fecha) }),
    })),
  ];
  // Para el primero ya no hay antes.
  const paraCuando = dias.slice(1);

  const campo = (
    <CampoParaAnadir
      etiqueta={t('agenda.organizar.semana.ensenanza.campo')}
      ejemplo={t('agenda.organizar.semana.ensenanza.ejemplo')}
      anadir={t('agenda.organizar.semana.ensenanza.anadir')}
      escrito={tema}
      alEscribir={(escrito) => cambiar({ tema: escrito })}
      alAnadir={anadir}
    />
  );

  return (
    <>
      {filas.length === 0 ? campo : null}
      {filas.length === 0 ? (
        <Superficie>
          <Texto tono="secundario" style={{ textAlign: 'center' }}>
            {t('agenda.organizar.semana.ensenanza.nada')}
          </Texto>
        </Superficie>
      ) : (
        <GrupoFilas>
          {filas.map(({ una, detalle }) => {
            const elegida = ensenanzas.find(({ clave }) => clave === una.clave);
            return (
              <FilaParaElegir
                key={una.clave}
                titulo={una.titulo}
                detalle={detalle}
                elegida={elegida !== undefined}
                alCambiar={() =>
                  poner(
                    elegida === undefined
                      ? [...ensenanzas, una]
                      : ensenanzas.filter(({ clave }) => clave !== una.clave),
                  )
                }
              >
                {elegida === undefined ? null : (
                  <>
                    {elegida.id !== '' ? null : (
                      <Opciones<string>
                        titulo={t('agenda.organizar.semana.ensenanza.paraCuando')}
                        opciones={[
                          { valor: '', etiqueta: t('agenda.organizar.semana.ensenanza.sinDia') },
                          ...[
                            ...paraCuando,
                            ...(elegida.fecha === null || paraCuando.includes(elegida.fecha)
                              ? []
                              : [elegida.fecha]),
                          ].map((dia) => ({
                            valor: dia,
                            etiqueta: dias.includes(dia)
                              ? diaDeLaSemana(diaDeLaSemanaDe(dia))
                              : elDia(dia),
                          })),
                        ]}
                        valor={elegida.fecha ?? ''}
                        alElegir={(dia) =>
                          cambiarUna(una.clave, { fecha: dia === '' ? null : dia })
                        }
                      />
                    )}
                    <CampoDeMinutos
                      titulo={t('agenda.organizar.semana.ensenanza.cuanto')}
                      medidas={MEDIDAS}
                      valor={elegida.minutos}
                      alElegir={(minutos) => {
                        if (minutos !== null) cambiarUna(una.clave, { minutos });
                      }}
                    />
                    {elegida.minutos <= preparacion.rato ? null : (
                      <Texto nivel="nota" tono="secundario">
                        {t('agenda.organizar.semana.ensenanza.enRatos', {
                          rato: duracion(preparacion.rato),
                        })}
                      </Texto>
                    )}
                  </>
                )}
              </FilaParaElegir>
            );
          })}
        </GrupoFilas>
      )}
      {filas.length === 0 ? null : campo}
    </>
  );
}
