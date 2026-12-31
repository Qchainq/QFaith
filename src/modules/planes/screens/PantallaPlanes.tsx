// Planes de lectura. Pantalla pura.
//
// Arriba, lo que se sigue. Después, cómo encontrar otro: con tres preguntas, por el tiempo que se
// tiene o por lo que se está viviendo; hacérselo a medida y leer en grupo. Al final, lo que ya se
// leyó. El camino de arriba es el del primero de los que se siguen.
//
// Se cuenta lo leído, nunca lo que falta: «4 días leídos» dice cuánto se ha recorrido;
// «26 días pendientes» compara con un ideal (invariante 12).
import { useTranslation } from 'react-i18next';

import { AvisoPorTraer } from '@shared/components/AvisoPorTraer';
import { Desplazable } from '@shared/components/Desplazable';
import { ALTO_DE_SENDERO } from '@shared/components/dibujos/Sendero';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { useTema } from '@shared/theme/ProveedorTema';

import { CaminoDelPlan, type PropsCaminoDelPlan } from '../components/CaminoDelPlan';
import { DescubrirPlanes, ElegirPorTiempo } from '../components/descubrir/DescubrirPlanes';
import type { YaConocido } from '../components/descubrir/FilasDePlanes';
import { PuertasDePlanes } from '../components/PuertasDePlanes';
import {
  TarjetaDePlan,
  type AccionDePlan,
  type InscripcionConPlan,
} from '../components/TarjetaDePlan';
import type { PlanDeLaCasa } from '../contenido/planesDeLaCasa';
import type { Coleccion, MinutosDeUnDia } from '../models/guia';
import { estaViva, SITIOS_DEL_CAMINO, type Plan } from '../models/plan';

export interface PropsPantallaPlanes {
  readonly mios: readonly InscripcionConPlan[];
  readonly deLaCasa: readonly PlanDeLaCasa[];
  /** Los que publican otros. Llegan por la red: sin ella no están, y no falta nada. */
  readonly deOtros?: readonly Plan[];
  /** Los que ya se siguen o se terminaron, por `Plan.id`. */
  readonly conocidos?: ReadonlyMap<string, YaConocido>;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Aún están llegando planes de los que se siguen. */
  readonly bajando?: boolean;
  readonly cargando?: boolean;
  readonly empezando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly hoy: string;
  /** Con qué grupo se lee cada lectura en grupo, por la suya. Sin red, los de la última vez. */
  readonly grupos?: ReadonlyMap<string, string>;
  readonly alCrear: () => void;
  readonly alLeerEnGrupo: () => void;
  /** «Encuentra el tuyo». */
  readonly alEncontrar: () => void;
  readonly alElegirTiempo: (minutos: MinutosDeUnDia) => void;
  readonly alAbrirColeccion: (coleccion: Coleccion) => void;
  readonly alVerTodos: () => void;
  /** La ficha de uno, antes de empezarlo. */
  readonly alAbrirPlan: (planId: string) => void;
  readonly alRepetir: (inscripcionId: string) => void;
  /** Lee la que toca de un plan, por donde se vaya. */
  readonly alLeer: (inscripcionId: string, dia: number) => void;
  /** Una lectura de un plan, con lo que se escribió en ella. */
  readonly alAbrir: (inscripcionId: string, dia: number) => void;
  readonly alVerPlan: (inscripcionId: string) => void;
  readonly alCambiarEstado: (inscripcionId: string, accion: AccionDePlan) => void;
}

const NINGUNO: ReadonlyMap<string, YaConocido> = new Map();
const SIN_GRUPOS: ReadonlyMap<string, string> = new Map();

export function PantallaPlanes({
  mios,
  deLaCasa,
  deOtros = [],
  conocidos = NINGUNO,
  fallo = null,
  bajando = false,
  cargando = false,
  empezando = false,
  sitio,
  hoy,
  grupos = SIN_GRUPOS,
  alCrear,
  alLeerEnGrupo,
  alEncontrar,
  alElegirTiempo,
  alAbrirColeccion,
  alVerTodos,
  alAbrirPlan,
  alRepetir,
  alLeer,
  alAbrir,
  alVerPlan,
  alCambiarEstado,
}: PropsPantallaPlanes) {
  const { t } = useTranslation();
  const { escena } = useTema();

  // Uno en pausa no se va con los terminados: se puede retomar.
  const terminados = mios.filter(({ inscripcion }) => inscripcion.estado === 'completed');
  // De una vuelta que se dejó y se empezó otra vez solo queda lo leído.
  const paraReleer = mios.filter(
    ({ inscripcion, reemplazada }) => inscripcion.estado === 'completed' || reemplazada,
  );
  const enMarcha = mios.filter(({ inscripcion }) => estaViva(inscripcion));
  const dejados = mios.filter(
    ({ inscripcion, reemplazada }) => inscripcion.estado === 'abandoned' && !reemplazada,
  );
  const sinTerminar = [...enMarcha, ...dejados];

  const camino = ((): PropsCaminoDelPlan['plan'] => {
    const [seguido] = enMarcha;
    if (seguido !== undefined && seguido.plan !== null) {
      const { id, diaActual } = seguido.inscripcion;
      return {
        total: seguido.plan.dias,
        vaPor: diaActual,
        leidas: seguido.leidas,
        alAbrir: (numero) => alAbrir(id, numero),
      };
    }
    if (seguido !== undefined) return null;
    // Todo leído: el camino, andado entero.
    const [ultimo] = terminados;
    if (mios.length === 0) return { total: SITIOS_DEL_CAMINO, vaPor: 1 };
    if (ultimo === undefined || ultimo.plan === null || dejados.length > 0) return null;
    return {
      total: ultimo.plan.dias,
      vaPor: ultimo.plan.dias + 1,
      alAbrir: (numero) => alAbrir(ultimo.inscripcion.id, numero),
    };
  })();
  const dibujo = {
    alto: ALTO_DE_SENDERO,
    pintado: <CaminoDelPlan plan={cargando ? null : camino} />,
    tono: 'marino' as const,
    color: escena.sendero.cielo.colores[0],
  };

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('planes.titulo')}
        mensajeCargando={t('comun.cargando')}
        dibujo={dibujo}
      />
    );
  }

  const tarjeta = (entrada: InscripcionConPlan) => {
    const { id, diaActual } = entrada.inscripcion;
    return (
      <TarjetaDePlan
        key={id}
        {...entrada}
        hoy={hoy}
        nombreDelGrupo={grupos.get(entrada.inscripcion.propio?.grupo?.id ?? '') ?? null}
        bajando={bajando}
        empezando={empezando}
        alLeer={() => alLeer(id, diaActual)}
        alVerPlan={() => alVerPlan(id)}
        alRepetir={() => alRepetir(id)}
        alCambiarEstado={(accion) => alCambiarEstado(id, accion)}
      />
    );
  };

  return (
    <PantallaBase titulo={t('planes.titulo')} fallo={fallo} dibujo={dibujo}>
      <Desplazable separacion="lg" sitio={sitio}>
        {mios.length === 0 ? <AvisoPorTraer /> : null}
        {sinTerminar.map(tarjeta)}
        <TarjetaDestacada
          titulo={t('planes.encontrar.titulo')}
          detalle={t('planes.encontrar.puerta')}
          alPulsar={alEncontrar}
        />
        <ElegirPorTiempo alElegir={alElegirTiempo} />
        <PuertasDePlanes alCrear={alCrear} alLeerEnGrupo={alLeerEnGrupo} />
        <DescubrirPlanes
          deLaCasa={deLaCasa}
          deOtros={deOtros}
          conocidos={conocidos}
          alAbrirColeccion={alAbrirColeccion}
          alVerTodos={alVerTodos}
          alAbrirPlan={alAbrirPlan}
        />
        {paraReleer.length === 0 ? null : (
          <Seccion titulo={t('planes.terminados')}>{paraReleer.map(tarjeta)}</Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
