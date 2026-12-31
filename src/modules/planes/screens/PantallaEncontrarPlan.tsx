// «Encuentra el tuyo»: tres preguntas, de una en una, y tres planes con su porqué. Pantalla pura.
//
// Lo que se contesta dice mucho de lo que alguien está viviendo. No se guarda, no sale del
// teléfono y al salir de aquí se olvida.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HojaHablarAhora, TarjetaHablarAhora } from '@modules/ayuda/components/HablarAhora';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { Emblema } from '@shared/components/Emblema';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { Tramos } from '@shared/components/Tramos';
import { useTema } from '@shared/theme/ProveedorTema';

import { aspectoDePlan } from '../components/aspectoDePlanes';
import type { PlanDeLaCasa } from '../contenido/planesDeLaCasa';
import { MINUTOS, type MinutosDeUnDia } from '../models/guia';
import { fichaEnFrase, tituloDePlan } from '../models/nombreDeLectura';
import {
  BUSCO,
  recomendarPlanes,
  TRATO_CON_LA_BIBLIA,
  type Respuestas,
} from '../use-cases/elegirPlan';

/** Lo que se lleva contestado. Las preguntas van en este orden. */
export type Contestado = Partial<Respuestas>;

const PREGUNTAS = ['busco', 'minutos', 'trato'] as const satisfies readonly (keyof Respuestas)[];

const completas = ({ busco, minutos, trato }: Contestado): Respuestas | null =>
  busco === undefined || minutos === undefined || trato === undefined
    ? null
    : { busco, minutos, trato };

/** Sin la última que se contestó. `null` si no había ninguna: entonces se sale. */
export function sinLaUltima(contestado: Contestado): Contestado | null {
  const ultima = PREGUNTAS.filter((una) => contestado[una] !== undefined).at(-1);
  if (ultima === undefined) return null;
  const { [ultima]: _quitada, ...resto } = contestado;
  return resto;
}

export interface PropsPantallaEncontrarPlan {
  readonly planes: readonly PlanDeLaCasa[];
  readonly contestado: Contestado;
  readonly alContestar: (contestado: Contestado) => void;
  readonly alAbrir: (planId: string) => void;
  readonly alVerTodos: () => void;
  readonly alVolver: () => void;
}

export function PantallaEncontrarPlan({
  planes,
  contestado,
  alContestar,
  alAbrir,
  alVerTodos,
  alVolver,
}: PropsPantallaEncontrarPlan) {
  const { t } = useTranslation();
  const listas = completas(contestado);
  const cual = PREGUNTAS.findIndex((una) => contestado[una] === undefined);
  const pregunta = PREGUNTAS[cual];
  const [ayuda, setAyuda] = useState(false);
  return (
    <PantallaBase
      titulo={t(listas === null ? 'planes.encontrar.titulo' : 'planes.encontrar.estos')}
      descripcion={t(
        listas === null ? 'planes.encontrar.descripcion' : 'planes.encontrar.estosDetalle',
      )}
      alVolver={alVolver}
      pie={ayuda ? <HojaHablarAhora alCerrar={() => setAyuda(false)} /> : undefined}
      {...(listas !== null
        ? {}
        : {
            bajoElTitulo: (
              <Tramos
                etiqueta={t('planes.propio.crear.paso', {
                  paso: cual + 1,
                  total: PREGUNTAS.length,
                })}
                total={PREGUNTAS.length}
                hechos={cual}
                actual={cual + 1}
              />
            ),
          })}
    >
      <Desplazable
        // De una pregunta a otra se empieza por arriba.
        key={pregunta ?? 'listas'}
        separacion="lg"
      >
        {listas !== null ? (
          <Encontrados
            planes={planes}
            respuestas={listas}
            alAbrir={alAbrir}
            alVerTodos={alVerTodos}
            alEmpezarOtraVez={() => alContestar({})}
            alHablar={() => setAyuda(true)}
          />
        ) : (
          <>
            {pregunta === 'busco' ? (
              <Elecciones
                titulo={t('planes.encontrar.busco.pregunta')}
                opciones={BUSCO.map((valor) => ({
                  valor,
                  titulo: t(`planes.encontrar.busco.${valor}`),
                }))}
                valor={null}
                alElegir={(busco) => alContestar({ ...contestado, busco })}
              />
            ) : pregunta === 'minutos' ? (
              <Elecciones
                titulo={t('planes.encontrar.minutos.pregunta')}
                opciones={MINUTOS.map((minutos) => ({
                  valor: String(minutos),
                  titulo: t('planes.encontrar.minutos.unos', { count: minutos }),
                  detalle: t(`planes.encontrar.minutos.${minutos}`),
                }))}
                valor={null}
                alElegir={(valor) =>
                  alContestar({ ...contestado, minutos: Number(valor) as MinutosDeUnDia })
                }
              />
            ) : (
              <Elecciones
                titulo={t('planes.encontrar.trato.pregunta')}
                opciones={TRATO_CON_LA_BIBLIA.map((valor) => ({
                  valor,
                  titulo: t(`planes.encontrar.trato.${valor}`),
                }))}
                valor={null}
                alElegir={(trato) => alContestar({ ...contestado, trato })}
              />
            )}
            <NotaPrivada alineada="inicio" texto={t('planes.encontrar.noSeGuarda')} />
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

function Encontrados({
  planes,
  respuestas,
  alAbrir,
  alVerTodos,
  alEmpezarOtraVez,
  alHablar,
}: {
  readonly planes: readonly PlanDeLaCasa[];
  readonly respuestas: Respuestas;
  readonly alAbrir: (planId: string) => void;
  readonly alVerTodos: () => void;
  readonly alEmpezarOtraVez: () => void;
  readonly alHablar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <>
      {/* Un plan acompaña, pero quien lo está pasando mal puede necesitar hablar hoy. */}
      {respuestas.busco !== 'momentoDificil' ? null : <TarjetaHablarAhora alPulsar={alHablar} />}
      {recomendarPlanes(planes, respuestas).map(({ plan, motivos }) => (
        <TarjetaPulsable
          key={plan.id}
          etiqueta={plan.titulo}
          pista={plan.descripcion}
          alPulsar={() => alAbrir(plan.id)}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
            <Emblema {...aspectoDePlan(plan)} />
            <View style={{ flex: 1, gap: 2 }}>
              <Texto nivel="tituloSecundario" serif>
                {tituloDePlan(plan.titulo)}
              </Texto>
              <Texto nivel="nota" tono="secundario">
                {fichaEnFrase(t, plan)}
              </Texto>
            </View>
          </View>
          <Texto tono="secundario">{plan.descripcion}</Texto>
          <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
            {motivos.map((motivo) => t(`planes.encontrar.motivos.${motivo}`)).join(' · ')}
          </Texto>
        </TarjetaPulsable>
      ))}
      <View style={{ gap: espaciado.sm }}>
        <Boton
          variante="secundario"
          etiqueta={t('planes.encontrar.verTodos')}
          onPress={alVerTodos}
        />
        <Boton
          variante="texto"
          etiqueta={t('planes.encontrar.otraVez')}
          onPress={alEmpezarOtraVez}
        />
      </View>
    </>
  );
}
