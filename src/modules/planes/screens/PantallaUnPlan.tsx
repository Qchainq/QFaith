// Un plan por dentro: la lectura que toca, la semana y lo que se lleva. Pantalla pura.
//
// Lo primero es leer, y se ve sin bajar. Lo demás está debajo para quien lo busque: todas las
// lecturas y cambiar el plan son otra pantalla.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDe } from '@shared/i18n/fechas';

import { HoyEnElPlan } from '../components/guiado/HoyEnElPlan';
import { SemanaGuiada } from '../components/guiado/SemanaGuiada';
import { LecturaDeHoy, type LeidaHoy } from '../components/LecturaDeHoy';
import { LoQueSeLleva } from '../components/LoQueSeLleva';
import { SemanaDelPlan } from '../components/SemanaDelPlan';
import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { PlanPorDentro } from '../hooks/usePlanes';
import type { Practica, SitioDeLaAccion } from '../models/guia';
import { tituloDePlan } from '../models/nombreDeLectura';
import { diasLeidos, posicionEnPlan } from '../models/plan';
import { aMedida } from '../models/planPropio';
import { cuantasHechas, semanaDeAhora, tieneGuia, type DiaConGuia } from '../use-cases/loGuiado';
import { porDondeVa } from '../use-cases/porDondeVa';
import { librosQueTermina } from '../use-cases/recorrido';

export interface PropsPantallaUnPlan {
  readonly plan: PlanPorDentro;
  readonly hoy: string;
  /** De otra vez que se empezó y se dejó: se relee, y se puede borrar. */
  readonly reemplazada: boolean;
  /** «Hoy leen juntos…», si el plan viene de un grupo. */
  readonly delGrupo?: ReactNode;
  /** Mientras se guarda algo: el mismo botón no se pulsa dos veces. */
  readonly ocupado: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo: string | null;
  readonly sitio?: Sitio;
  /** Lee la que toca, por donde se vaya. */
  readonly alLeer: (numero: number) => void;
  /** Una lectura por dentro. */
  readonly alAbrir: (numero: number) => void;
  readonly alMarcar: (numero: number) => void;
  readonly alDeshacer: (numero: number) => void;
  readonly alRetomar: () => void;
  /** En uno guiado: qué pasó con la acción de un día, y el objetivo de una semana. */
  readonly alPonerPractica: (numero: number, practica: Practica | null) => void;
  readonly alMarcarObjetivo: (semana: number, cumplido: boolean) => void;
  /** Lleva la acción de un día a la agenda. */
  readonly alApuntar?: ((dia: DiaConGuia) => void) | undefined;
  readonly alAbrirSitio?: ((sitio: SitioDeLaAccion) => void) | undefined;
  readonly alVerTodas: () => void;
  readonly alAjustar: () => void;
  readonly alBorrar: () => void;
  readonly alVolver: () => void;
}

/** La última que se ha leído hoy, y los libros que se han terminado con ella. */
function leidaHoyDe({ dias, delUsuario, inscripcion }: PlanPorDentro, hoy: string) {
  const ultimo = delUsuario
    .flatMap(({ numero, completadoEn }) =>
      completadoEn !== null && diaDe(completadoEn) === hoy ? [{ numero, completadoEn }] : [],
    )
    .sort((a, b) => a.completadoEn.localeCompare(b.completadoEn))
    .at(-1);
  const dia = dias.find(({ numero }) => numero === ultimo?.numero);
  if (dia === undefined) return null;
  const propio = aMedida(inscripcion);
  return {
    dia,
    libros: propio === null ? [] : librosQueTermina(propio.lecturas, delUsuario, dia.numero),
    escrito: delUsuario.some(
      ({ numero, reflexion, ilegible }) =>
        numero === dia.numero && (ilegible || reflexion.trim() !== ''),
    ),
  } satisfies LeidaHoy;
}

export function PantallaUnPlan({
  plan,
  hoy,
  reemplazada,
  delGrupo = null,
  ocupado,
  fallo,
  sitio,
  alLeer,
  alAbrir,
  alMarcar,
  alDeshacer,
  alRetomar,
  alPonerPractica,
  alMarcarObjetivo,
  alApuntar,
  alAbrirSitio,
  alVerTodas,
  alAjustar,
  alBorrar,
  alVolver,
}: PropsPantallaUnPlan) {
  const { t } = useTranslation();
  const frases = useFrasesDelPlan(hoy);
  const { inscripcion, dias, recorrido, delUsuario, lleva } = plan;
  const { estado } = inscripcion;
  // Uno guiado no lo es: viene escrito, y no se reparte.
  const propio = aMedida(inscripcion);
  const { actual, calendario, termina } = recorrido;
  const parado = estado === 'paused' || estado === 'abandoned' ? estado : null;
  const posicion = posicionEnPlan(inscripcion, plan.plan.dias);
  const diaDeAhora = dias.find(({ numero }) => numero === actual);
  const leidos = diasLeidos(delUsuario);
  const semana = semanaDeAhora(plan);
  const { guia } = plan.plan;
  const leidaHoy = leidaHoyDe(plan, hoy);

  return (
    <PantallaBase
      titulo={tituloDePlan(plan.plan.titulo)}
      descripcion={
        // En uno a medida cuentan las lecturas, y lo que se quiere saber es hacia cuándo.
        propio === null
          ? t(posicion.clave, posicion.valores)
          : termina !== null && parado === null
            ? frases.termina(termina)
            : t('planes.propio.lectura.posicion', {
                numero: inscripcion.diaActual,
                total: plan.plan.dias,
              })
      }
      cabeceraSeVa
      alVolver={alVolver}
      fallo={fallo}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {delGrupo}
        {actual !== null && diaDeAhora === undefined && parado === null ? (
          // El catálogo cambió y ese día ya no está. Dentro se ofrece cómo seguir.
          <Superficie separacion="md">
            <Texto tono="secundario">{t('planes.sinDia')}</Texto>
            <Boton
              etiqueta={t('planes.propio.plan.seguirLeyendo')}
              onPress={() => alAbrir(actual)}
            />
          </Superficie>
        ) : guia !== undefined && parado === null ? (
          <HoyEnElPlan
            toca={diaDeAhora !== undefined && tieneGuia(diaDeAhora) ? diaDeAhora : null}
            minutos={guia.minutos}
            leidoHoy={
              leidaHoy !== null && tieneGuia(leidaHoy.dia)
                ? {
                    dia: leidaHoy.dia,
                    practica:
                      delUsuario.find(({ numero }) => numero === leidaHoy.dia.numero)?.practica ??
                      null,
                  }
                : null
            }
            ocupado={ocupado}
            alAbrir={alAbrir}
            alPonerPractica={alPonerPractica}
            alApuntar={alApuntar}
            alAbrirSitio={alAbrirSitio}
          />
        ) : (
          <LecturaDeHoy
            toca={
              diaDeAhora === undefined
                ? null
                : {
                    dia: diaDeAhora,
                    cuando: calendario[0]?.dia ?? hoy,
                    va: porDondeVa(
                      diaDeAhora,
                      delUsuario.find(({ numero }) => numero === actual)?.hechos ?? [],
                    ),
                  }
            }
            leidaHoy={leidaHoy}
            parado={parado}
            reemplazada={reemplazada}
            hoy={hoy}
            ocupado={ocupado}
            alLeer={alLeer}
            alAbrir={alAbrir}
            alMarcar={alMarcar}
            alDeshacer={alDeshacer}
            alRetomar={alRetomar}
          />
        )}

        {semana === null ? (
          <SemanaDelPlan plan={plan} hoy={hoy} alAbrir={alAbrir} />
        ) : (
          <SemanaGuiada
            semana={semana}
            ahora={parado === null ? actual : null}
            alAbrir={alAbrir}
            alMarcarObjetivo={alMarcarObjetivo}
          />
        )}

        {leidos === 0 && (lleva === null || lleva.capitulos === 0) ? null : (
          <Seccion titulo={t('planes.propio.plan.llevas')}>
            <LoQueSeLleva
              lecturas={leidos}
              lleva={lleva}
              hechas={guia === undefined ? undefined : cuantasHechas(delUsuario)}
            />
          </Seccion>
        )}

        <GrupoFilas>
          <Fila
            icono="indice"
            tinte="oliva"
            titulo={t('planes.propio.plan.todas')}
            detalle={t('planes.propio.plan.todasDetalle')}
            alPulsar={alVerTodas}
          />
          {reemplazada ? null : (
            <Fila
              icono="organizar"
              tinte="oliva"
              titulo={t('planes.propio.plan.ajustar')}
              detalle={t(
                propio === null
                  ? 'planes.propio.plan.ajustarDetalleSinRitmo'
                  : 'planes.propio.plan.ajustarDetalle',
              )}
              alPulsar={alAjustar}
            />
          )}
        </GrupoFilas>
        {reemplazada ? (
          <BotonConPregunta
            etiqueta={t('planes.propio.ajustar.borrar')}
            pregunta={t('planes.propio.ajustar.borrarPregunta')}
            confirmar={t('planes.propio.ajustar.borrarConfirmar')}
            deshabilitado={ocupado}
            alConfirmar={alBorrar}
          />
        ) : null}
      </Desplazable>
    </PantallaBase>
  );
}
