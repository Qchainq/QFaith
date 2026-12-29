// Una cita o una tarea, entera, y lo que se puede hacer con ella.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDeLaSemanaLegible } from '@shared/i18n/fechas';
import { antelacionLegible, repeticionLegible } from '@shared/services/contenido/agenda';

import { preguntaDeAlcance } from '../components/PreguntaDeAlcance';
import { acabaEl, estaHecha, seRepite, type Ocasion } from '../models/apunte';
import type { Alcance } from '../use-cases/gestionAgenda';

export interface PropsPantallaApunte {
  readonly ocasion: Ocasion;
  readonly trabajando?: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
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
  const { hora, horaFin, lugar, personas, notas, aviso, repeticion } = apunte;
  const ultimo = acabaEl(ocasion);
  const legible = (cual: string): string => diaDeLaSemanaLegible(cual, idioma);

  return (
    <PantallaBase
      titulo={apunte.titulo}
      descripcion={t(`agenda.clases.${apunte.clase}`)}
      fallo={fallo}
      alVolver={alVolver}
      volverInactivo={trabajando}
      encima={
        borrando
          ? preguntaDeAlcance(t('agenda.detalle.preguntaSerie'), () => setBorrando(false), {
              destructiva: true,
              alElegir: (alcance) => {
                // Si no sale, el aviso está en la pantalla de debajo.
                setBorrando(false);
                alBorrar(alcance);
              },
            })
          : null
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
          />
          {apunte.fecha === null ? null : (
            <Fila
              icono="historial"
              titulo={
                hora === null
                  ? t(apunte.clase === 'cita' ? 'agenda.todoElDia' : 'agenda.sinHora')
                  : horaFin === null
                    ? hora
                    : t('agenda.deHasta', { hora, horaFin })
              }
            />
          )}
          {lugar === '' ? null : <Fila icono="lugar" titulo={lugar} />}
          {personas.length === 0 ? null : <Fila icono="perfil" titulo={personas.join(', ')} />}
          {repeticion === null ? null : (
            <Fila icono="repetir" titulo={repeticionLegible(t, idioma, repeticion, apunte.fecha)} />
          )}
          {aviso === null ? null : (
            <Fila
              icono="notificaciones"
              titulo={t('agenda.escribir.avisoDe', { cuando: antelacionLegible(t, aviso) })}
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

        {apunte.clase === 'cita' ? null : (
          <Boton
            icono="hecho"
            etiqueta={t(estaHecha(ocasion) ? 'agenda.detalle.desmarcar' : 'agenda.detalle.marcar')}
            variante={estaHecha(ocasion) ? 'secundario' : 'primario'}
            deshabilitado={trabajando}
            onPress={alMarcar}
          />
        )}
        <Boton
          variante="secundario"
          icono="idea"
          etiqueta={t('agenda.detalle.editar')}
          deshabilitado={trabajando}
          onPress={alEditar}
        />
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
        {!seRepite(apunte) ? (
          <BotonConPregunta
            etiqueta={t('agenda.detalle.borrar')}
            pregunta={t('agenda.detalle.preguntaBorrar')}
            confirmar={t('agenda.detalle.confirmarBorrar')}
            deshabilitado={trabajando}
            alConfirmar={() => alBorrar('siguientes')}
          />
        ) : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('agenda.detalle.borrar')}
            deshabilitado={trabajando}
            onPress={() => setBorrando(true)}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
