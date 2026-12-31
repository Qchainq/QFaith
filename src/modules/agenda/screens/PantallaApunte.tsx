// Una cita o una tarea, entera, y lo que se puede hacer con ella.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import type { Nombrado } from '@modules/personas/use-cases/enLaAgenda';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDe, diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { antelacionLegible, repeticionLegible } from '@shared/services/contenido/agenda';

import { useDeQueHoraAQueHora } from '../components/aspecto';
import { useSalida } from '../components/escribir/useSalida';
import { AvancesDeQuienes, filasDeQuienes } from '../components/ConQuienEs';
import { LoDeLaReunion, type PropsLoDeLaReunion } from '../components/LoDeLaReunion';
import { useDuracionLegible } from '../components/organizar/aspecto';
import { PreguntaDeAlcance } from '../components/PreguntaDeAlcance';
import { acabaEl, estaHecha, seRepite, type Ocasion } from '../models/apunte';
import { ambitoDe } from '../models/renglon';
import { queEs } from '../use-cases/formularioApunte';
import { sonTodas, type Alcance } from '../use-cases/gestionAgenda';

/** Otra tarea, que va antes o después que esta. */
export interface OtraTarea {
  readonly id: string;
  readonly titulo: string;
  readonly hecha: boolean;
  readonly alAbrir: () => void;
}

export interface PropsPantallaApunte {
  readonly ocasion: Ocasion;
  readonly trabajando?: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Lo que se quiere hablar y lo que se habló. */
  readonly reunion?: PropsLoDeLaReunion | undefined;
  /** De una tarea que se acordó, la reunión de la que salió. */
  readonly salioDe?:
    { readonly titulo: string; readonly dia: string; readonly alAbrir: () => void } | undefined;
  /** De un rato apartado para prepararla, la predicación. */
  readonly paraPreparar?:
    | { readonly titulo: string; readonly dia: string | null; readonly alAbrir: () => void }
    | undefined;
  /** Lo que hay que hacer antes que esta tarea, y lo que no puede empezar hasta que esté. */
  readonly vanAntes?: readonly OtraTarea[];
  readonly laEsperan?: readonly OtraTarea[];
  /** Con quién es. */
  readonly quienes: readonly Nombrado[];
  readonly alAbrirPersona?: ((id: string) => void) | undefined;
  /** Solo si ya se ha escrito lo que se habló. */
  readonly alApuntarAvance?: ((id: string) => void) | undefined;
  readonly alVolver: () => void;
  readonly alEditar: () => void;
  readonly alMarcar: () => void;
  /** Sin ellos no se ofrece: es de más adelante, o de ningún día. */
  readonly alPasarAHoy?: (() => void) | undefined;
  readonly alPasarAManana?: (() => void) | undefined;
  readonly alBorrar: (alcance: Alcance) => void;
}

export function PantallaApunte({
  ocasion,
  trabajando = false,
  fallo = null,
  reunion,
  salioDe,
  paraPreparar,
  vanAntes = [],
  laEsperan = [],
  quienes,
  alAbrirPersona,
  alApuntarAvance,
  alVolver,
  alEditar,
  alMarcar,
  alPasarAHoy,
  alPasarAManana,
  alBorrar,
}: PropsPantallaApunte) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const [borrando, setBorrando] = useState(false);
  const { apunte, dia } = ocasion;
  const { lugar, notas, aviso, repeticion, encargadaA } = apunte;
  const { ambito, bloque, prioridad, lleva, traslado } = apunte;
  const duracion = useDuracionLegible();
  const sal = useSalida()(apunte.hora, traslado);
  const deQueEs = ambitoDe({
    de: apunte.clase,
    ...(ambito === null ? {} : { ambito }),
    ...(bloque === null ? {} : { bloque }),
  });
  // «Bloque de tiempo · Familia», y no «Familia» dos veces.
  const queEsEsto = new Set([
    t(`agenda.escribir.que.${queEs(apunte)}`),
    ...(bloque === null || bloque === 'preparacion' ? [] : [t(`agenda.bloques.${bloque}`)]),
    ...(deQueEs === null ? [] : [t(`agenda.ambitos.${deQueEs}`)]),
  ]);
  const ultimo = acabaEl(ocasion);
  const aQueHora = useDeQueHoraAQueHora()(apunte);
  const legible = (cual: string): string => diaDeLaSemanaLegible(cual, idioma);
  const hoy = diaDe(new Date().toISOString());

  return (
    <PantallaBase
      titulo={apunte.titulo}
      descripcion={[...queEsEsto].join(' · ')}
      fallo={fallo}
      alVolver={alVolver}
      volverInactivo={trabajando}
      botones={[
        {
          icono: 'editar',
          etiqueta: t('agenda.detalle.editar'),
          alPulsar: alEditar,
          inactivo: trabajando,
        },
      ]}
      menu={[
        {
          icono: 'papelera',
          etiqueta: t('agenda.detalle.borrar'),
          destructivo: true,
          alPulsar: () => {
            if (trabajando) return;
            // A la papelera, como todo: solo hay algo que preguntar si son varias veces.
            if (seRepite(apunte)) setBorrando(true);
            else alBorrar('siguientes');
          },
        },
      ]}
      sinPestanas={borrando}
      pie={
        borrando ? (
          <PreguntaDeAlcance
            titulo={t('agenda.detalle.preguntaSerie')}
            yaPaso={dia < hoy}
            nota={t(
              sonTodas(apunte, dia, 'siguientes', hoy)
                ? 'agenda.alcance.alBorrarTodas'
                : 'agenda.alcance.alBorrar',
            )}
            destructiva
            alCerrar={() => setBorrando(false)}
            alElegir={(alcance) => {
              // Si no sale, el aviso está en la pantalla.
              setBorrando(false);
              alBorrar(alcance);
            }}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="ml">
        <GrupoFilas>
          <Fila
            icono="calendario"
            titulo={
              apunte.fecha === null
                ? t('agenda.escribir.sinDia')
                : ultimo === dia
                  ? legible(dia)
                  : t('agenda.escribir.delAl', { desde: legible(dia), hasta: legible(ultimo) })
            }
            // En una sola línea: debajo están los puntos por tratar, que es a lo que se viene.
            {...(apunte.fecha === null
              ? {}
              : {
                  detalle: [
                    aQueHora ?? t(apunte.clase === 'cita' ? 'agenda.todoElDia' : 'agenda.sinHora'),
                    repeticion === null
                      ? null
                      : repeticionLegible(t, idioma, repeticion, apunte.fecha),
                  ]
                    .filter((parte) => parte !== null)
                    .join(' · '),
                })}
          />
          {traslado === null || sal === null ? null : (
            <Fila
              icono="accion"
              titulo={sal}
              detalle={t('agenda.escribir.trasladoDe', { cuanto: duracion(traslado) })}
            />
          )}
          {prioridad === null || prioridad === 'normal' ? null : (
            <Fila icono="bandera" titulo={t(`agenda.prioridades.${prioridad}`)} />
          )}
          {lleva === null ? null : (
            <Fila
              icono="duracion"
              titulo={t('agenda.escribir.llevaTanto', { cuanto: duracion(lleva) })}
            />
          )}
          {lugar === '' ? null : <Fila icono="lugar" titulo={lugar} />}
          {filasDeQuienes({ quienes, alAbrirPersona })}
          {encargadaA === '' ? null : (
            <Fila icono="persona" titulo={t('agenda.detalle.encargadaA', { quien: encargadaA })} />
          )}
          {aviso === null ? null : (
            <Fila
              icono="notificaciones"
              titulo={t('agenda.escribir.avisoDe', { cuando: antelacionLegible(t, aviso) })}
            />
          )}
          {salioDe === undefined ? null : (
            <Fila
              icono="reunion"
              titulo={t('agenda.detalle.salioDe', { titulo: salioDe.titulo })}
              detalle={legible(salioDe.dia)}
              alPulsar={salioDe.alAbrir}
            />
          )}
          {paraPreparar === undefined ? null : (
            <Fila
              icono="predicacion"
              titulo={t('agenda.detalle.paraPreparar', { titulo: paraPreparar.titulo })}
              {...(paraPreparar.dia === null ? {} : { detalle: legible(paraPreparar.dia) })}
              alPulsar={paraPreparar.alAbrir}
            />
          )}
        </GrupoFilas>

        {(
          [
            ['esperaA', vanAntes],
            ['laEsperan', laEsperan],
          ] as const
        ).map(([cual, tareas]) =>
          tareas.length === 0 ? null : (
            <Seccion key={cual} titulo={t(`agenda.detalle.${cual}`)}>
              <GrupoFilas>
                {tareas.map(({ id, titulo, hecha, alAbrir }) => (
                  <Fila
                    key={id}
                    icono={hecha ? 'hecho' : 'tarea'}
                    tinte={hecha ? 'oliva' : 'dorado'}
                    titulo={titulo}
                    {...(hecha ? { detalle: t('agenda.escribir.yaHecha') } : {})}
                    alPulsar={alAbrir}
                  />
                ))}
              </GrupoFilas>
            </Seccion>
          ),
        )}

        {notas === '' ? null : (
          <Seccion titulo={t('agenda.escribir.notas')}>
            <Superficie>
              <Texto selectable>{notas}</Texto>
            </Superficie>
          </Seccion>
        )}
        {reunion === undefined ? null : <LoDeLaReunion {...reunion} />}
        {alApuntarAvance === undefined ? null : (
          <AvancesDeQuienes quienes={quienes} alApuntarAvance={alApuntarAvance} />
        )}

        {apunte.clase === 'cita' ? null : (
          <Boton
            icono="hecho"
            color="oliva"
            etiqueta={t(estaHecha(ocasion) ? 'agenda.detalle.desmarcar' : 'agenda.detalle.marcar')}
            variante={estaHecha(ocasion) ? 'secundario' : 'primario'}
            deshabilitado={trabajando}
            onPress={alMarcar}
          />
        )}
        {(
          [
            ['aHoy', alPasarAHoy],
            ['aManana', alPasarAManana],
          ] as const
        ).map(([cual, alPasar]) =>
          alPasar === undefined ? null : (
            <Boton
              key={cual}
              variante="secundario"
              icono="calendario"
              etiqueta={t(`agenda.detalle.${cual}`)}
              deshabilitado={trabajando}
              onPress={alPasar}
            />
          ),
        )}
      </Desplazable>
    </PantallaBase>
  );
}
