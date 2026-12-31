// Un plan guiado para hacerlo en grupo: ya se sabe cuál y con quién, y queda decir cuándo. Pantalla
// pura.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import {
  SeccionRecordatorio,
  type AvisosDelFormulario,
} from '@modules/notificaciones/components/SeccionRecordatorio';
import { HORA_PROPUESTA } from '@modules/notificaciones/models/aviso';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { Boton } from '@shared/components/Boton';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { leerHora } from '@shared/services/notificaciones/programacion';

import { FilaDeComienzo } from '../components/FilaDeComienzo';
import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import { cuandoTerminaElGrupo } from '../models/grupo';
import { fichaEnFrase, tituloDePlan } from '../models/nombreDeLectura';
import type { Plan } from '../models/plan';
import { TODOS_LOS_DIAS } from '../models/planPropio';
import { elLunesQueViene } from '../use-cases/crearPlan';

/** Cuándo se hace. */
export interface CuandoSeHace {
  readonly empieza: string;
  readonly dias: readonly number[];
  /** El recordatorio de quien lo propone. Cada quien se pone el suyo. */
  readonly aviso: string | null;
}

export interface PropsPantallaProponerGuiado {
  readonly plan: Plan;
  readonly lecturas: readonly string[];
  readonly hoy: string;
  readonly avisos: AvisosDelFormulario;
  /** Se acaba de tocar en la lista, sin pasar por su ficha: aquí se dice de qué va. */
  readonly recienElegido?: boolean;
  /** Con quién es, y si se comparte el avance. */
  readonly conQuien: ReactNode;
  readonly alProponer: (cuando: CuandoSeHace) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaProponerGuiado({
  plan,
  lecturas,
  hoy,
  avisos,
  recienElegido = false,
  conQuien,
  alProponer,
  alVolver,
}: PropsPantallaProponerGuiado) {
  const { t } = useTranslation();
  const frases = useFrasesDelPlan(hoy, true);
  const [cuando, setCuando] = useState<CuandoSeHace>(() => ({
    // Da tiempo a contarlo y a que se unan.
    empieza: elLunesQueViene(hoy),
    dias: TODOS_LOS_DIAS,
    aviso: null,
  }));
  const [abierta, setAbierta] = useState<'empieza' | 'dias' | null>(null);
  const { error, enMarcha, intentar } = useIntento(cuando);
  const { empieza, dias, aviso } = cuando;
  const cambiar = (cambio: Partial<CuandoSeHace>): void => setCuando({ ...cuando, ...cambio });
  const alternar = (cual: 'empieza' | 'dias') => () => setAbierta(abierta === cual ? null : cual);
  const sinDias = dias.length === 0;
  const hora = aviso === null ? null : leerHora(aviso);
  const pedido =
    hora === null || sinDias
      ? undefined
      : recordatorioDeLectura({
          inscripcionId: '',
          hora,
          dias,
          desde: empieza > hoy ? empieza : null,
          descansos: [],
        });

  return (
    <PantallaBase
      forma="clara"
      titulo={t('planes.grupo.guiado.titulo')}
      sinPestanas
      seCierra={!recienElegido}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      fallo={error}
      pie={
        <Boton
          etiqueta={t('planes.grupo.proponer.enviar')}
          cargando={enMarcha}
          // Con la hora a medio escribir no se sabe cuándo avisar.
          deshabilitado={sinDias || (aviso !== null && hora === null)}
          onPress={() =>
            void intentar(() => alProponer({ empieza, dias, aviso: hora }), 'errores.guardar')
          }
        />
      }
    >
      <Desplazable separacion="lg">
        <Superficie separacion="sm">
          <Texto nivel="subtitulo" serif accessibilityRole="header">
            {tituloDePlan(plan.titulo)}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {fichaEnFrase(t, plan)}
          </Texto>
          {recienElegido ? <Texto>{plan.descripcion}</Texto> : null}
          <Texto>{t('planes.grupo.guiado.cadaDia')}</Texto>
          <Texto nivel="nota" tono="secundario">
            {t('planes.grupo.guiado.nota')}
          </Texto>
        </Superficie>
        {conQuien}
        <Tramo>
          <GrupoFilas>
            <FilaDeComienzo
              empieza={empieza}
              hoy={hoy}
              enGrupo
              abierta={abierta === 'empieza'}
              alAlternar={alternar('empieza')}
              alElegir={(dia) => cambiar({ empieza: dia })}
            />
            <FilaDesplegable
              icono="calendario"
              nombre={t('planes.propio.crear.queDias', { context: 'grupo' })}
              valor={
                sinDias
                  ? t('planes.propio.crear.sinDias')
                  : t('planes.propio.crear.lees', { dias: frases.queDias(dias), context: 'grupo' })
              }
              detalle={
                sinDias
                  ? undefined
                  : frases.termina(cuandoTerminaElGrupo({ empieza, dias, descansos: [], lecturas }))
              }
              abierta={abierta === 'dias'}
              alAlternar={alternar('dias')}
            >
              <DiasDeLaSemana
                titulo={t('planes.propio.crear.queDias', { context: 'grupo' })}
                elegidos={dias}
                alElegir={(elegidos) => cambiar({ dias: elegidos })}
              />
            </FilaDesplegable>
          </GrupoFilas>
        </Tramo>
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
          alCambiarActivo={(activo) => cambiar({ aviso: activo ? HORA_PROPUESTA : null })}
          alCambiarHora={(escrita) => cambiar({ aviso: escrita })}
        />
      </Desplazable>
    </PantallaBase>
  );
}
