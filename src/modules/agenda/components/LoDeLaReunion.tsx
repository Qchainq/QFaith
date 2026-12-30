// Lo que se lleva a una reunión y lo que sale de ella: puntos, notas y acuerdos.
//
// Va debajo de cuándo y dónde, en la misma pantalla. En una cita con el dentista no hace
// falta nada de esto: ahí es una sola línea, que lo abre quien lo quiera.
import { useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Casilla } from '@shared/components/Casilla';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';

import { estaHecha, type Ocasion } from '../models/apunte';
import { claveDeFormulario } from '../models/clave';
import type { LoDeLaVez } from '../use-cases/encuentros';
import { useParaElDia } from './aspecto';
import {
  PuntosPorTratar,
  type ListaQueSeAsienta,
  type PropsPuntosPorTratar,
} from './PuntosPorTratar';

export interface PropsLoDeLaReunion {
  /** De cuál es. Otra es otra lista, con lo suyo a medio escribir. */
  readonly cual: string;
  /** Lo que hay escrito, o `null` si nada todavía. */
  readonly lo: LoDeLaVez | null;
  readonly hoy: string;
  /** Las tareas que salieron de ella, cada una en la vez que toca. */
  readonly acuerdos: readonly Ocasion[];
  /** La última vez en que se escribió algo, y cuánto quedó que no se haya traído. */
  readonly anterior?: { readonly dia: string; readonly quedan: number } | null;
  /** No se espera que haga falta: hasta que se pida, es una línea. */
  readonly plegado?: boolean;
  /** De una charla ya pasada no hay nada que preparar. */
  readonly sinPuntos?: boolean;
  readonly trabajando?: boolean;
  readonly ilegibles?: number;
  readonly sinCargar?: CargaFallida | null;
  readonly alGuardarPuntos: PropsPuntosPorTratar['alGuardar'];
  /** Para guardar el que se esté escribiendo antes de mover la cita. */
  readonly refDePuntos?: Ref<ListaQueSeAsienta>;
  readonly alTraer?: () => void;
  readonly alVerAnterior?: () => void;
  readonly alEscribirNotas: () => void;
  readonly alAcordar: () => void;
  readonly alAbrirAcuerdo: (ocasion: Ocasion) => void;
  readonly alMarcarAcuerdo: (ocasion: Ocasion) => void;
}

export function LoDeLaReunion(props: PropsLoDeLaReunion) {
  const { cual, lo, acuerdos, sinPuntos = false, ilegibles = 0, sinCargar = null } = props;
  const { plegado = false, trabajando = false } = props;
  const { alGuardarPuntos, alEscribirNotas, alAcordar, alAbrirAcuerdo, alMarcarAcuerdo } = props;
  const { t } = useTranslation();
  const [pedido, setPedido] = useState(false);
  const paraElDia = useParaElDia(props.hoy);

  // Sin saber lo que hay no se enseña un sitio vacío donde escribir.
  if (sinCargar !== null) {
    return <AvisoDeCarga carga={sinCargar} texto={t('agenda.encuentro.sinCargar')} />;
  }
  if (plegado && !pedido) {
    return (
      <GrupoFilas>
        <Fila
          icono="reunion"
          titulo={t('agenda.encuentro.abrir')}
          alPulsar={() => setPedido(true)}
        />
      </GrupoFilas>
    );
  }

  const notas = lo?.notas ?? '';
  return (
    <>
      {sinPuntos ? null : (
        <Seccion titulo={t('agenda.encuentro.puntos')}>
          <Superficie relleno="md">
            <PuntosPorTratar
              key={cual}
              ref={props.refDePuntos}
              puntos={lo?.puntos ?? []}
              alGuardar={alGuardarPuntos}
            />
          </Superficie>
        </Seccion>
      )}
      <DeLaVezAnterior {...props} />

      <Seccion
        titulo={t('agenda.encuentro.notas')}
        {...(notas === ''
          ? {}
          : {
              accion: {
                icono: 'editar',
                etiqueta: t('agenda.detalle.editar'),
                nombre: `${t('agenda.detalle.editar')}: ${t('agenda.encuentro.notas')}`,
                alPulsar: alEscribirNotas,
              },
            })}
      >
        {notas === '' ? (
          <GrupoFilas>
            <Fila
              icono="notas"
              titulo={t('agenda.encuentro.escribirNotas')}
              alPulsar={alEscribirNotas}
            />
          </GrupoFilas>
        ) : (
          <Superficie>
            <Texto selectable>{notas}</Texto>
          </Superficie>
        )}
      </Seccion>

      <Seccion
        titulo={t('agenda.encuentro.acuerdos')}
        accion={{
          icono: 'anadir',
          etiqueta: t('agenda.encuentro.anadir'),
          nombre: t('agenda.encuentro.anadirAcuerdo'),
          alPulsar: alAcordar,
        }}
      >
        {acuerdos.length === 0 ? (
          <CajaPunteada texto={t('agenda.encuentro.sinAcuerdos')} />
        ) : (
          <GrupoFilas>
            {acuerdos.map((ocasion) => {
              const { apunte, dia } = ocasion;
              const { encargadaA } = apunte;
              const cuando = dia === '' ? null : paraElDia(dia);
              return (
                <Casilla
                  key={claveDeFormulario({ id: apunte.id, dia })}
                  etiqueta={apunte.titulo}
                  detalle={[
                    encargadaA === '' ? t('agenda.encuentro.tu') : encargadaA,
                    cuando ?? (encargadaA === '' ? t('agenda.encuentro.enTusTareas') : null),
                  ]
                    .filter((uno) => uno !== null)
                    .join(' · ')}
                  marcada={estaHecha(ocasion)}
                  alCambiar={() => {
                    if (!trabajando) alMarcarAcuerdo(ocasion);
                  }}
                  alAbrir={() => alAbrirAcuerdo(ocasion)}
                />
              );
            })}
          </GrupoFilas>
        )}
      </Seccion>
      {ilegibles === 0 ? null : (
        <Aviso texto={t('agenda.encuentro.ilegibles', { count: ilegibles })} />
      )}
    </>
  );
}

/** Lo que quedó sin tratar no se trae solo: puede que ya no haga falta. */
function DeLaVezAnterior({
  anterior = null,
  trabajando = false,
  alTraer,
  alVerAnterior,
}: PropsLoDeLaReunion) {
  const { t, i18n } = useTranslation();
  if (anterior === null) return null;
  const { dia, quedan } = anterior;
  return (
    <Seccion titulo={t('agenda.encuentro.anterior')}>
      <GrupoFilas>
        <Fila
          icono="historial"
          titulo={t('agenda.encuentro.verAnterior')}
          detalle={diaDeLaSemanaLegible(dia, i18n.language)}
          {...(alVerAnterior === undefined ? {} : { alPulsar: alVerAnterior })}
        />
        {quedan === 0 ? null : (
          <Fila icono="reunion" titulo={t('agenda.encuentro.quedaron', { count: quedan })} />
        )}
      </GrupoFilas>
      {quedan === 0 || alTraer === undefined ? null : (
        <Boton
          variante="secundario"
          etiqueta={t('agenda.encuentro.traer', { count: quedan })}
          deshabilitado={trabajando}
          onPress={alTraer}
        />
      )}
    </Seccion>
  );
}
