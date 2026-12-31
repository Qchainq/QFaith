// En cuánto tiempo se quiere leer: tres que van bien con lo elegido, o el que se quiera.
//
// De cada uno se dice cuánto pide al día, que es lo que de verdad se decide aquí.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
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
import {
  nombreDeLoElegido,
  plazoDeEntrada,
  plazosPara,
  proponer,
  type Propuesta,
} from '../use-cases/proponerPlan';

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

  const conMenosDias = proyecto === null ? null : proyecto.propuesta;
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
          { valor: OTRO, titulo: t('planes.propio.crear.otro') },
        ]}
        valor={conOtro ? OTRO : String(enFicha)}
        alElegir={(cual) => {
          setConOtro(cual === OTRO);
          const ficha = fichas[Number(cual)];
          if (cual === OTRO) decirlo('dias');
          else if (ficha !== undefined) alElegir(ficha.plazo);
        }}
      />
      {conOtro && puesto !== null ? (
        <Tramo style={{ gap: espaciado.ml }}>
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
              etiqueta={t('planes.propio.crear.hastaCuando')}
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
      {conMenosDias === null ? null : (
        <SobraTiempo propuesta={conMenosDias} hoy={hoy} alElegirDias={alElegirDias} />
      )}
    </>
  );
}

/** Se ha pedido más tiempo del que da de sí. Se dice, y se ofrece cómo llenarlo. */
export function SobraTiempo({
  propuesta: { sobraTiempo, conEstosDias },
  hoy,
  alElegirDias,
}: {
  readonly propuesta: Propuesta;
  readonly hoy: string;
  readonly alElegirDias: (dias: number[]) => void;
}) {
  const { t } = useTranslation();
  const frases = useFrasesDelPlan(hoy);
  if (!sobraTiempo) return null;
  const dias = conEstosDias === null ? null : frases.queDias(conEstosDias);
  return (
    <Aviso
      tinte="oliva"
      icono="calendario"
      texto={[
        t('planes.propio.vista.sobraTiempo'),
        ...(dias === null ? [] : [t('planes.propio.vista.conEstosDias', { dias })]),
      ].join(' ')}
    >
      {conEstosDias === null || dias === null ? null : (
        <Boton
          variante="secundario"
          compacto
          etiqueta={t('planes.propio.vista.leerEsosDias', { dias })}
          onPress={() => alElegirDias([...conEstosDias])}
        />
      )}
    </Aviso>
  );
}
