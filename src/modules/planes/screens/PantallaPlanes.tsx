// Planes de lectura. Pantalla pura.
//
// Arriba, las dos puertas: hacerse un plan y leer en grupo. Después lo que se sigue, lo que se
// puede empezar y lo que ya se leyó. El camino de arriba es el del primero de ellos.
//
// Se cuenta lo leído, nunca lo que falta: «4 días leídos» dice cuánto se ha recorrido;
// «26 días pendientes» compara con un ideal (invariante 12).
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { AvisoPorTraer } from '@shared/components/AvisoPorTraer';
import { Desplazable } from '@shared/components/Desplazable';
import { ALTO_DE_SENDERO } from '@shared/components/dibujos/Sendero';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { CatalogoDePlanes } from '../components/CatalogoDePlanes';
import { CaminoDelPlan, type PropsCaminoDelPlan } from '../components/CaminoDelPlan';
import { PuertasDePlanes } from '../components/PuertasDePlanes';
import {
  TarjetaDePlan,
  type AccionDePlan,
  type InscripcionConPlan,
} from '../components/TarjetaDePlan';
import { estaViva, type DiaPlan, type Plan } from '../models/plan';

export interface PropsPantallaPlanes {
  readonly mios: readonly InscripcionConPlan[];
  /** `null` mientras se está pidiendo, que no es lo mismo que vacío. */
  readonly catalogo: readonly Plan[] | null;
  /** Los primeros días de los que se pueden empezar, por plan. */
  readonly primerosDias?: ReadonlyMap<string, readonly DiaPlan[]>;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** El catálogo se pide por la red; los planes propios están en el teléfono. */
  readonly sinCatalogo?: CargaFallida | null;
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
  readonly alEmpezar: (planId: string) => void;
  readonly alRepetir: (inscripcionId: string) => void;
  /** Lee la que toca de un plan, por donde se vaya. */
  readonly alLeer: (inscripcionId: string, dia: number) => void;
  /** Una lectura de un plan, con lo que se escribió en ella. */
  readonly alAbrir: (inscripcionId: string, dia: number) => void;
  readonly alVerPlan: (inscripcionId: string) => void;
  readonly alCambiarEstado: (inscripcionId: string, accion: AccionDePlan) => void;
}

const NINGUNO: ReadonlyMap<string, readonly DiaPlan[]> = new Map();
const SIN_GRUPOS: ReadonlyMap<string, string> = new Map();

export function PantallaPlanes({
  mios,
  catalogo,
  primerosDias = NINGUNO,
  fallo = null,
  sinCatalogo = null,
  bajando = false,
  cargando = false,
  empezando = false,
  sitio,
  hoy,
  grupos = SIN_GRUPOS,
  alCrear,
  alLeerEnGrupo,
  alEmpezar,
  alRepetir,
  alLeer,
  alAbrir,
  alVerPlan,
  alCambiarEstado,
}: PropsPantallaPlanes) {
  const { t } = useTranslation();
  const { escena } = useTema();

  // Los que ya se siguen no vuelven a ofrecerse como novedad.
  const seguidos = new Set(mios.map((entrada) => entrada.inscripcion.planId));
  const porDescubrir = (catalogo ?? []).filter((plan) => !seguidos.has(plan.id));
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
    const [nuevo] = porDescubrir;
    if (nuevo !== undefined) return { total: nuevo.dias, vaPor: 1 };
    // Todo leído: el camino, andado entero.
    const [ultimo] = terminados;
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

  const nuevos =
    sinCatalogo !== null ? (
      <AvisoDeCarga carga={sinCatalogo} />
    ) : catalogo === null ? (
      <Texto nivel="nota" tono="secundario">
        {t('comun.cargando')}
      </Texto>
    ) : porDescubrir.length > 0 ? (
      <CatalogoDePlanes
        planes={porDescubrir}
        primerosDias={primerosDias}
        conElPrimeroAbierto={mios.length === 0}
        empezando={empezando}
        alEmpezar={alEmpezar}
      />
    ) : (
      // Sin catálogo no falta nada: arriba está cómo hacerse uno.
      <Texto nivel="nota" tono="secundario">
        {t(mios.length === 0 ? 'planes.sinCatalogo' : 'planes.todosSeguidos')}
      </Texto>
    );

  return (
    <PantallaBase titulo={t('planes.titulo')} fallo={fallo} dibujo={dibujo}>
      <Desplazable separacion="lg" sitio={sitio}>
        {mios.length === 0 ? <AvisoPorTraer /> : null}
        <PuertasDePlanes alCrear={alCrear} alLeerEnGrupo={alLeerEnGrupo} />
        {sinTerminar.map(tarjeta)}
        {/* Los ya escritos, que no se confundan con los que uno sigue o se hace. */}
        <Texto nivel="tituloSecundario" serif accessibilityRole="header">
          {t('planes.descubrir')}
        </Texto>
        {nuevos}
        {paraReleer.length === 0 ? null : (
          <Seccion titulo={t('planes.terminados')}>{paraReleer.map(tarjeta)}</Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
