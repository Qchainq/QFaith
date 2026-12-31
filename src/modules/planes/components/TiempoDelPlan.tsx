// En cuánto tiempo se quiere leer: tres que van bien con lo elegido, o el que se quiera.
//
// De cada uno se dice cuánto pide al día, que es lo que de verdad se decide aquí.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoFecha } from '@shared/components/CampoFecha';
import { Contador } from '@shared/components/Contador';
import { Tramo } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { Segmentos } from '@shared/components/Segmentos';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import type { Plazo } from '../models/calendarioDelPlan';
import type { Eleccion, Orden } from '../models/planPropio';
import { contarCapitulos } from '../models/reparto';
import { LO_MAS_LARGO, type PlanEnProyecto } from '../use-cases/crearPlan';
import { nombreDeLoElegido, plazoDeEntrada, plazosPara, proponer } from '../use-cases/proponerPlan';
import { AvisosDelPlazo, hayAvisoDelPlazo } from './AvisosDelPlazo';

const OTRO = 'otro';
/** Más capítulos al día que estos no los lee nadie, y el formulario no los admite. */
const LO_MAS_AL_DIA = 100;

type Manera = 'dias' | 'hasta' | 'alDia';
const MANERAS: readonly Manera[] = ['dias', 'hasta', 'alDia'];
const ETIQUETA = { dias: 'enDias', hasta: 'hastaUnaFecha', alDia: 'alDia' } as const;

const igual = (uno: Plazo, otro: Plazo): boolean => JSON.stringify(uno) === JSON.stringify(otro);

const maneraDe = ({ clase }: Plazo): Manera =>
  clase === 'hasta' || clase === 'alDia' ? clase : 'dias';

const cuantosDias = (desde: string, hasta: string): number =>
  Math.max(1, Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000) + 1);

export interface PropsTiempoDelPlan {
  readonly eleccion: Eleccion;
  /** `null` es el que se propone. */
  readonly plazo: Plazo | null;
  readonly orden: Orden;
  readonly dias: readonly number[];
  readonly empieza: string;
  readonly hoy: string;
  /** El que saldría ahora mismo. `null` si no sale ninguno. */
  readonly proyecto: PlanEnProyecto | null;
  /** Lo que se propone a un grupo lo terminan todos. */
  readonly enGrupo?: boolean;
  readonly alElegir: (plazo: Plazo) => void;
  readonly alElegirDias: (dias: number[]) => void;
}

export function TiempoDelPlan({
  eleccion,
  plazo,
  orden,
  dias,
  empieza,
  hoy,
  proyecto,
  enGrupo = false,
  alElegir,
  alElegirDias,
}: PropsTiempoDelPlan) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const frases = useFrasesDelPlan(hoy);
  const fichas = useMemo(
    () =>
      plazosPara(eleccion).map((uno) => ({
        plazo: uno,
        propuesta: proponer({ libros: eleccion.libros, orden, plazo: uno, dias, empieza }),
      })),
    [eleccion, orden, dias, empieza],
  );
  const puesto = plazo ?? plazoDeEntrada(eleccion);
  const enFicha = puesto === null ? -1 : fichas.findIndex((una) => igual(una.plazo, puesto));
  // Se queda abierto aunque el número coincida con el de una ficha: se está escribiendo.
  const [conOtro, setConOtro] = useState(enFicha < 0);
  /** Solo lo que sale por haber tocado algo aquí se trae a la vista: al volver, no. */
  const [tocado, setTocado] = useState(false);
  const manera = puesto === null ? 'dias' : maneraDe(puesto);

  /** De una manera de decirlo a otra se conserva el tiempo: solo cambia cómo se cuenta. */
  const decirlo = (como: Manera): void => {
    const ahora = proyecto?.propuesta;
    const termina = ahora?.termina ?? empieza;
    if (como === 'hasta') alElegir({ clase: 'hasta', dia: termina });
    else if (como === 'alDia') {
      alElegir({ clase: 'alDia', capitulos: Math.min(LO_MAS_AL_DIA, ahora?.capitulosAlDia ?? 1) });
    } else {
      alElegir({ clase: 'dias', cuantos: Math.min(LO_MAS_LARGO, cuantosDias(empieza, termina)) });
    }
  };

  return (
    <>
      <Elecciones
        titulo={nombreDeLoElegido(t, i18n.language, eleccion)}
        opciones={[
          ...fichas.map((una, i) => ({
            valor: String(i),
            titulo: frases.plazo(una.plazo),
            detalle: una.propuesta === null ? undefined : frases.cuanto(una.propuesta, dias),
          })),
          {
            valor: OTRO,
            titulo: t('planes.propio.crear.otro'),
            detalle: t('planes.propio.crear.otroDetalle'),
          },
        ]}
        valor={conOtro ? OTRO : String(enFicha)}
        alElegir={(cual) => {
          setConOtro(cual === OTRO);
          setTocado(true);
          const ficha = fichas[Number(cual)];
          if (cual === OTRO) decirlo('dias');
          else if (ficha !== undefined) alElegir(ficha.plazo);
        }}
      />
      {conOtro && puesto !== null ? (
        <Tramo seTrae={tocado} style={{ gap: espaciado.ml }}>
          <Segmentos
            nombre={t('planes.propio.crear.comoDecirlo')}
            opciones={MANERAS.map((valor) => ({
              valor,
              etiqueta: t(`planes.propio.crear.${ETIQUETA[valor]}`),
            }))}
            valor={manera}
            alElegir={decirlo}
          />
          {puesto.clase === 'hasta' ? (
            <CampoFecha
              etiqueta={t('planes.propio.crear.hastaCuando', { context: enGrupo ? 'grupo' : '' })}
              valor={puesto.dia}
              alCambiar={(dia) => alElegir({ clase: 'hasta', dia })}
              cuando="porVenir"
              desde={empieza}
              obligatoria
            />
          ) : puesto.clase === 'alDia' ? (
            <Contador
              titulo={t('planes.propio.crear.cuantosAlDia')}
              unidad={t('planes.propio.crear.unidadAlDia')}
              valor={puesto.capitulos}
              maximo={Math.min(LO_MAS_AL_DIA, contarCapitulos(eleccion.libros))}
              alCambiar={(capitulos) => alElegir({ clase: 'alDia', capitulos })}
            />
          ) : (
            <Contador
              titulo={t('planes.propio.crear.cuantosDias')}
              unidad={t('planes.propio.crear.unidadDias')}
              valor={
                puesto.clase === 'dias'
                  ? puesto.cuantos
                  : cuantosDias(empieza, proyecto?.propuesta.termina ?? empieza)
              }
              maximo={LO_MAS_LARGO}
              alCambiar={(cuantos) => alElegir({ clase: 'dias', cuantos })}
            />
          )}
        </Tramo>
      ) : null}
      {proyecto === null || !hayAvisoDelPlazo(proyecto.propuesta) ? null : (
        // Mientras se escribe un número no se mueve nada: sale y se va con cada cifra.
        <Tramo seTrae={tocado && !conOtro}>
          <AvisosDelPlazo
            propuesta={proyecto.propuesta}
            conCalma={proyecto.conCalma}
            hoy={hoy}
            alElegirDias={alElegirDias}
            alElegirPlazo={(otro) => {
              setConOtro(false);
              alElegir(otro);
            }}
          />
        </Tramo>
      )}
    </>
  );
}
