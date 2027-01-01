// Un plan antes de empezarlo: de qué va, cómo es un día y qué se recorre. Pantalla pura.
//
// Empezar es un toque, y se ve sin bajar. La hora se puede poner ahí mismo, que es cuando se
// tienen las ganas; quien no la quiera no tiene que decir nada.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  SeccionRecordatorio,
  type AvisosDelFormulario,
} from '@modules/notificaciones/components/SeccionRecordatorio';
import { HORA_PROPUESTA } from '@modules/notificaciones/models/aviso';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { leerHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

import { AsiEsUnDia } from '../components/descubrir/AsiEsUnDia';
import { DiasDeUnPlan, SemanaASemana } from '../components/descubrir/SemanaASemana';
import { entreQuienes } from '../models/guia';
import { fichaEnFrase, tituloDePlan } from '../models/nombreDeLectura';
import type { DiaPlan, Inscripcion, Plan } from '../models/plan';
import { SIN_AJUSTES, type AjustesDePlan } from '../models/planPropio';
import { tieneGuia } from '../use-cases/loGuiado';

/** De uno de otros se enseñan los primeros, que pueden ser muchos. */
const DIAS_A_LA_VISTA = 7;

export interface PropsPantallaFichaDePlan {
  readonly plan: Plan;
  /** Los que tenga. Vacío mientras no se sepan. */
  readonly dias: readonly DiaPlan[];
  /** La vuelta que ya hay de este plan, la que está en marcha antes que las demás. */
  readonly suya: Inscripcion | null;
  readonly avisos: AvisosDelFormulario;
  readonly ocupado: boolean;
  readonly fallo: string | null;
  readonly sitio?: Sitio;
  /** Con el recordatorio, si se ha puesto: su permiso se pide después de empezar. */
  readonly alEmpezar: (ajustes: AjustesDePlan, pedido: RecordatorioPedido | undefined) => void;
  /** El suyo, por dentro. */
  readonly alSeguir: (inscripcion: Inscripcion) => void;
  readonly alRepetir: (inscripcion: Inscripcion) => void;
  /** Con su pareja, su familia, unos amigos o su grupo. Sin ello no se ofrece: no es uno de la casa. */
  readonly alHacerloEnGrupo?: (() => void) | undefined;
  readonly alRecomendar: () => void;
  readonly alVolver: () => void;
}

export function PantallaFichaDePlan({
  plan,
  dias,
  suya,
  avisos,
  ocupado,
  fallo,
  sitio,
  alEmpezar,
  alSeguir,
  alRepetir,
  alHacerloEnGrupo,
  alRecomendar,
  alVolver,
}: PropsPantallaFichaDePlan) {
  const { t } = useTranslation();
  const [aviso, setAviso] = useState<string | null>(null);
  const { guia } = plan;
  const [primero] = dias;
  const hora = aviso === null ? null : leerHora(aviso);
  const pedido =
    hora === null
      ? undefined
      : recordatorioDeLectura({
          inscripcionId: '',
          hora,
          dias: SIN_AJUSTES.dias,
          desde: null,
          descansos: [],
        });
  const terminado = suya?.estado === 'completed';
  const entre = entreQuienes(guia?.para ?? []);
  const deAlguien = (guia?.para ?? []).filter((quien) => quien !== 'todos');

  return (
    <PantallaBase
      titulo={tituloDePlan(plan.titulo)}
      descripcion={fichaEnFrase(t, plan)}
      cabeceraSeVa
      alVolver={alVolver}
      fallo={fallo}
      pie={
        suya === null ? (
          <Boton
            etiqueta={t(ocupado ? 'planes.empezando' : 'planes.empezar')}
            // Con la hora a medio escribir no se sabe cuándo avisar.
            deshabilitado={ocupado || (aviso !== null && hora === null)}
            onPress={() => alEmpezar({ ...SIN_AJUSTES, aviso }, pedido)}
          />
        ) : terminado ? (
          <Boton
            icono="repetir"
            etiqueta={t('planes.ficha.repetir')}
            deshabilitado={ocupado}
            onPress={() => alRepetir(suya)}
          />
        ) : (
          <Boton
            iconoFinal="seguir"
            etiqueta={t(
              suya.estado === 'active' ? 'planes.seguirConElDia' : 'planes.propio.tarjeta.verPlan',
              { dia: suya.diaActual },
            )}
            onPress={() => alSeguir(suya)}
          />
        )
      }
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {plan.esDePago ? <Insignia tinte="dorado" texto={t('planes.dePago')} /> : null}
        {terminado ? (
          <Aviso clase="hecho" texto={t('planes.ficha.yaLoHiciste')}>
            <Boton
              variante="texto"
              compacto
              etiqueta={t('planes.ficha.verLoQueEscribiste')}
              onPress={() => alSeguir(suya)}
            />
          </Aviso>
        ) : null}
        <Texto nivel="lectura" serif>
          {plan.descripcion}
        </Texto>
        {guia === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {[
              ...(deAlguien.length === 0
                ? []
                : [
                    t('planes.ficha.para', {
                      quien: deAlguien.map((quien) => t(`planes.para.${quien}`)).join(' · '),
                    }),
                  ]),
              t(`planes.nivelesDetalle.${guia.nivel}`),
            ].join('\n')}
          </Texto>
        )}

        {primero === undefined || !tieneGuia(primero) ? null : (
          <Seccion titulo={t('planes.ficha.unDia')} descripcion={t('planes.ficha.unDiaDetalle')}>
            <AsiEsUnDia dia={primero} />
          </Seccion>
        )}

        {dias.length === 0 ? null : guia === undefined ? (
          <Seccion titulo={t('planes.ficha.primerosDias')}>
            <Superficie>
              <DiasDeUnPlan dias={dias.slice(0, DIAS_A_LA_VISTA)} />
            </Superficie>
          </Seccion>
        ) : (
          <Tramo>
            <Seccion
              titulo={t(
                guia.semanas.length === 1 ? 'planes.ficha.elCamino' : 'planes.ficha.semanas',
              )}
            >
              <Tramo>
                <SemanaASemana semanas={guia.semanas} dias={dias} />
              </Tramo>
            </Seccion>
          </Tramo>
        )}

        {suya === null ? (
          <SeccionRecordatorio
            paraLeer
            activo={aviso !== null}
            hora={aviso ?? HORA_PROPUESTA}
            cuando={
              hora === null || pedido === undefined
                ? null
                : { hora, repeticion: pedido.recordatorio.repeticion }
            }
            situacion={aviso === null ? null : avisos.situacionDe(pedido)}
            avisos={avisos}
            alCambiarActivo={(activo) => setAviso(activo ? HORA_PROPUESTA : null)}
            alCambiarHora={setAviso}
          />
        ) : null}

        <GrupoFilas>
          {alHacerloEnGrupo === undefined ? null : (
            <Fila
              icono={entre === null ? 'iglesia' : 'inicio'}
              tinte="oliva"
              titulo={t('planes.ficha.enGrupo', { context: entre ?? '' })}
              detalle={t('planes.ficha.enGrupoDetalle', { context: entre ?? '' })}
              alPulsar={alHacerloEnGrupo}
            />
          )}
          <Fila
            icono="compartir"
            tinte="oliva"
            titulo={t('planes.ficha.recomendar')}
            detalle={t('planes.ficha.recomendarDetalle')}
            alPulsar={alRecomendar}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
