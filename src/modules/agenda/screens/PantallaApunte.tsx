// Una cita o una tarea, entera, y lo que se puede hacer con ella.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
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
import { LoDeLaReunion, type PropsLoDeLaReunion } from '../components/LoDeLaReunion';
import { PreguntaDeAlcance } from '../components/PreguntaDeAlcance';
import { acabaEl, estaHecha, seRepite, type Ocasion } from '../models/apunte';
import { sonTodas, type Alcance } from '../use-cases/gestionAgenda';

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
  const { lugar, personas, notas, aviso, repeticion, encargadaA } = apunte;
  const ultimo = acabaEl(ocasion);
  const aQueHora = useDeQueHoraAQueHora()(apunte);
  const legible = (cual: string): string => diaDeLaSemanaLegible(cual, idioma);
  const hoy = diaDe(new Date().toISOString());

  return (
    <PantallaBase
      titulo={apunte.titulo}
      descripcion={t(`agenda.clases.${apunte.clase}`)}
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
          {lugar === '' ? null : <Fila icono="lugar" titulo={lugar} />}
          {personas.length === 0 ? null : <Fila icono="perfil" titulo={personas.join(', ')} />}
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
        </GrupoFilas>

        {notas === '' ? null : (
          <Seccion titulo={t('agenda.escribir.notas')}>
            <Superficie>
              <Texto selectable>{notas}</Texto>
            </Superficie>
          </Seccion>
        )}
        {reunion === undefined ? null : <LoDeLaReunion {...reunion} />}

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
