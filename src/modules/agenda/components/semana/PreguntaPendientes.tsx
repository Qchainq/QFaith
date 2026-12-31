// «¿Qué responsabilidades tienes pendientes?»: lo que ya está apuntado, para tocarlo, y lo que
// ronda la cabeza, para escribirlo. De lo de otros días no se dice cuánto hace.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { PRIORIDADES } from '@shared/services/contenido/agenda';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Entendido } from '../../use-cases/entenderFrase';
import { conPendiente } from '../../use-cases/organizar/contestarSemana';
import { SIN_CUANDO, type FormularioSemana } from '../../use-cases/organizar/formularioSemana';
import type { PorHacer, TareaPorHacer } from '../../use-cases/organizar/paraLaSemana';
import { useDuracionLegible } from '../organizar/aspecto';
import { CampoDeMinutos } from '../organizar/CampoDeMinutos';
import { CampoParaAnadir } from './CampoParaAnadir';
import { useElDia, type PropsPregunta } from './comun';
import { FilaParaElegir } from './FilaParaElegir';

type Pendiente = FormularioSemana['pendientes'][number];

export interface PropsPreguntaPendientes extends PropsPregunta {
  readonly porHacer: PorHacer;
  readonly entender: (frase: string) => Entendido;
}

const MEDIDAS = [15, 30, 60, 120, 180];
/** Los que se ven sin pedir más. */
const A_LA_VISTA = 6;
const GRUPOS = ['deOtroDia', 'sinDia', 'deLaSemana'] as const;

const comoPendiente = ({ id, titulo, minutos, prioridad }: TareaPorHacer): Pendiente => ({
  ...SIN_CUANDO,
  clave: id,
  id,
  titulo,
  minutos,
  prioridad,
  personas: [],
});

export function PreguntaPendientes({
  valores,
  cambiar,
  dias,
  hoy,
  porHacer,
  entender,
}: PropsPreguntaPendientes) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const elDia = useElDia(hoy, dias);
  const legible = useHoraLegible();
  const [enteros, setEnteros] = useState<readonly string[]>([]);
  const { pendientes, tarea } = valores;

  const poner = (cambio: readonly Pendiente[]): void => cambiar({ pendientes: [...cambio] });
  const quitar = (claves: readonly string[]): readonly Pendiente[] =>
    pendientes.filter(({ clave }) => !claves.includes(clave));
  const anadir = (): void => cambiar(conPendiente(valores, entender(tarea), generarUuid()));

  const nuevas = pendientes.filter(({ id }) => id === '');
  const nada = nuevas.length === 0 && GRUPOS.every((cual) => porHacer[cual].length === 0);

  const fila = (una: Pendiente, detalle: string | undefined) => {
    const elegida = pendientes.find(({ clave }) => clave === una.clave);
    return (
      <FilaParaElegir
        key={una.clave}
        titulo={una.titulo}
        detalle={detalle}
        elegida={elegida !== undefined}
        alCambiar={() => poner(elegida === undefined ? [...pendientes, una] : quitar([una.clave]))}
      >
        {elegida === undefined ? null : (
          <ComoEs
            una={elegida}
            alCambiar={(cambio) =>
              poner(
                pendientes.map((otra) =>
                  otra.clave === una.clave ? { ...otra, ...cambio } : otra,
                ),
              )
            }
          />
        )}
      </FilaParaElegir>
    );
  };

  return (
    <>
      <CampoParaAnadir
        etiqueta={t('agenda.organizar.semana.pendientes.campo')}
        ejemplo={t('agenda.organizar.semana.pendientes.ejemplo')}
        anadir={t('agenda.organizar.semana.pendientes.anadir')}
        escrito={tarea}
        alEscribir={(escrito) => cambiar({ tarea: escrito })}
        alAnadir={anadir}
      />
      {nada ? (
        <Superficie>
          <Texto tono="secundario" style={{ textAlign: 'center' }}>
            {t('agenda.organizar.semana.pendientes.nada')}
          </Texto>
        </Superficie>
      ) : null}
      {nuevas.length === 0 ? null : (
        <Seccion titulo={t('agenda.organizar.semana.pendientes.nuevas')}>
          <GrupoFilas>
            {nuevas.map((una) =>
              fila(
                una,
                una.dia === null
                  ? undefined
                  : t('agenda.organizar.semana.pendientes.para', {
                      cuando: [elDia(una.dia), una.hora === null ? null : legible(una.hora)]
                        .filter((uno) => uno !== null)
                        .join(', '),
                    }),
              ),
            )}
          </GrupoFilas>
        </Seccion>
      )}
      {GRUPOS.map((cual) => {
        const suyas = porHacer[cual];
        if (suyas.length === 0) return null;
        const claves = suyas.map(({ id }) => id);
        const todas = claves.every((id) => pendientes.some(({ clave }) => clave === id));
        const entero = enteros.includes(cual);
        const faltan = entero ? 0 : suyas.length - A_LA_VISTA;
        return (
          <Seccion
            key={cual}
            titulo={t(`agenda.organizar.semana.pendientes.${cual}`)}
            {...(suyas.length === 1
              ? {}
              : {
                  accion: {
                    etiqueta: t(
                      `agenda.organizar.semana.pendientes.${todas ? 'soltarTodas' : 'elegirTodas'}`,
                    ),
                    alPulsar: () =>
                      poner(
                        todas
                          ? quitar(claves)
                          : [
                              ...pendientes,
                              ...suyas
                                .filter(({ id }) => !pendientes.some(({ clave }) => clave === id))
                                .map(comoPendiente),
                            ],
                      ),
                  },
                })}
          >
            <View style={{ gap: espaciado.sm }}>
              <GrupoFilas>
                {suyas
                  .slice(0, faltan > 0 ? A_LA_VISTA : undefined)
                  .map((una) =>
                    fila(
                      comoPendiente(una),
                      cual === 'deLaSemana'
                        ? t('agenda.organizar.semana.pendientes.para', { cuando: elDia(una.dia) })
                        : undefined,
                    ),
                  )}
              </GrupoFilas>
              {faltan <= 0 ? null : (
                <Boton
                  variante="texto"
                  etiqueta={t('agenda.organizar.semana.pendientes.verMas', { count: faltan })}
                  onPress={() => setEnteros([...enteros, cual])}
                />
              )}
            </View>
          </Seccion>
        );
      })}
    </>
  );
}

/** Cuánto corre y cuánto lleva: dos fichas que se abren. Con lo que traen ya se puede seguir. */
function ComoEs({
  una,
  alCambiar,
}: {
  readonly una: Pendiente;
  readonly alCambiar: (cambio: Partial<Pendiente>) => void;
}) {
  const { t } = useTranslation();
  const duracion = useDuracionLegible();
  const [abierta, setAbierta] = useState<'prioridad' | 'minutos' | null>(null);
  const alternar = (cual: 'prioridad' | 'minutos') => () =>
    setAbierta(abierta === cual ? null : cual);
  return (
    <>
      <Fichas>
        <Ficha
          despliega
          etiqueta={t(`agenda.prioridades.${una.prioridad}`)}
          nombre={t('agenda.organizar.semana.pendientes.prioridadDe', {
            titulo: una.titulo,
            valor: t(`agenda.prioridades.${una.prioridad}`),
          })}
          elegida={abierta === 'prioridad'}
          alPulsar={alternar('prioridad')}
        />
        <Ficha
          despliega
          etiqueta={duracion(una.minutos)}
          nombre={t('agenda.organizar.semana.pendientes.minutosDe', {
            titulo: una.titulo,
            valor: duracion(una.minutos),
          })}
          elegida={abierta === 'minutos'}
          alPulsar={alternar('minutos')}
        />
      </Fichas>
      {abierta === 'prioridad' ? (
        <Opciones
          titulo={t('agenda.organizar.semana.pendientes.prioridad')}
          opciones={PRIORIDADES.map((valor) => ({
            valor,
            etiqueta: t(`agenda.prioridades.${valor}`),
          }))}
          valor={una.prioridad}
          alElegir={(prioridad) => {
            alCambiar({ prioridad });
            setAbierta(null);
          }}
        />
      ) : abierta === 'minutos' ? (
        <CampoDeMinutos
          titulo={t('agenda.organizar.semana.pendientes.cuantoLleva')}
          medidas={MEDIDAS}
          valor={una.minutos}
          alElegir={(minutos) => {
            if (minutos !== null) alCambiar({ minutos });
            setAbierta(null);
          }}
        />
      ) : null}
    </>
  );
}
