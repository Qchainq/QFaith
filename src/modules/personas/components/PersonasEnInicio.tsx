// Las personas, en Inicio: pocas, y con una razón que se pueda leer con cualquiera al lado.
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { moverDia } from '@shared/i18n/calendario';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useAlVolverAVerse } from '@shared/navigation/alVolverAVerse';
import { useTema } from '@shared/theme/ProveedorTema';

import { useLoSuyo } from '../hooks/useLoSuyo';
import { usePersonas } from '../hooks/usePersonas';
import { useSalenEnInicio } from '../hooks/useSalenEnInicio';
import { useSusAcompanamientos } from '../hooks/useSusAcompanamientos';
import { paraAcompanar } from '../use-cases/acompanar';
import {
  quienesEnInicio,
  sinLasDeGrupo,
  type EnInicio,
  type LoQueSeDiceEnInicio,
} from '../use-cases/enInicio';
import { DIAS_DE_PRONTO, enOrden, type Momento } from '../use-cases/loQueViene';
import { ES_LA_UNA } from './aspecto';
import { FilaDePersona } from './FilaDePersona';

export interface PropsPersonasEnInicio extends Momento {
  readonly alAbrir: (id: string) => void;
  readonly alVerTodas: () => void;
}

/** Sin nadie de quien decir algo, o si se quitaron de Inicio, no ocupa nada. */
export function PersonasEnInicio(props: PropsPersonasEnInicio) {
  const { t } = useTranslation();
  const hayAlguien = (usePersonas().data?.todos.length ?? 0) > 0;
  const { salen, cambiar, fallo } = useSalenEnInicio();
  // Se dice dónde volver a ponerlas, y al volver a Inicio ya no está.
  const [recienQuitadas, setRecienQuitadas] = useState(false);
  useAlVolverAVerse(useCallback(() => setRecienQuitadas(false), []));

  if (salen === false && recienQuitadas) {
    return (
      <Aviso clase="hecho" texto={t('inicio.personas.quitadas')}>
        <Boton
          compacto
          variante="texto"
          etiqueta={t('inicio.personas.volverAPonerlas')}
          onPress={() => {
            setRecienQuitadas(false);
            cambiar(true);
          }}
        />
      </Aviso>
    );
  }
  // Las charlas y las oraciones se abren solo si van a servir: Inicio es lo primero que se ve.
  if (salen !== true || !hayAlguien) return null;
  return (
    <DeLasSuyas
      {...props}
      fallo={fallo}
      alQuitarlas={() => {
        setRecienQuitadas(true);
        cambiar(false);
      }}
    />
  );
}

function DeLasSuyas({
  hoy,
  hora,
  ...props
}: PropsPersonasEnInicio & Omit<PropsLasDeInicio, 'quienes'>) {
  const { personas, reparto, cargando, sinCargar, faltaAlgo } = useLoSuyo();
  const { suyos, cargando: sinSaber } = useSusAcompanamientos();
  // Sin haber abierto las citas se propondría escribir a quien se ve esta tarde.
  const seSabe = !cargando && !sinSaber && sinCargar === null && faltaAlgo === null;
  const quienes = useMemo(() => {
    if (!seSabe) return [];
    const momento = { hoy, hora };
    return quienesEnInicio(
      enOrden(personas, sinLasDeGrupo(reparto), momento),
      paraAcompanar(personas, { reparto, acompanamientos: suyos }, momento, {
        hasta: moverDia(hoy, DIAS_DE_PRONTO - 1),
      }),
      hoy,
    );
  }, [seSabe, personas, reparto, suyos, hoy, hora]);
  return quienes.length === 0 ? null : <LasDeInicio quienes={quienes} {...props} />;
}

export interface PropsLasDeInicio {
  readonly quienes: readonly EnInicio[];
  readonly fallo?: string | null;
  readonly alAbrir: (id: string) => void;
  readonly alVerTodas: () => void;
  readonly alQuitarlas: () => void;
}

export function LasDeInicio({
  quienes,
  fallo = null,
  alAbrir,
  alVerTodas,
  alQuitarlas,
}: PropsLasDeInicio) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const decir = useLoQueSeDiceEnInicio();
  return (
    <Seccion
      titulo={t('inicio.personas.titulo')}
      accion={{
        etiqueta: t('inicio.personas.verTodas'),
        nombre: t('inicio.personas.verTodasNombre'),
        alPulsar: alVerTodas,
      }}
    >
      {fallo === null ? null : <Aviso clase="error" texto={t(fallo)} />}
      <GrupoFilas>
        {quienes.map(({ persona: { id, nombre }, dice }) => (
          <FilaDePersona
            key={id}
            nombre={nombre}
            nombreParaLeer={t('inicio.personas.abrir', { nombre })}
            linea={decir(dice)}
            alAbrir={() => alAbrir(id)}
          />
        ))}
      </GrupoFilas>
      {/* El aire que trae el botón ya separa: con el de la sección sobraría. */}
      <View style={{ marginTop: -espaciado.sm, marginBottom: -espaciado.md }}>
        <Boton
          compacto
          variante="texto"
          etiqueta={t('inicio.personas.quitar')}
          accessibilityLabel={t('inicio.personas.quitarNombre')}
          onPress={alQuitarlas}
        />
      </View>
    </Seccion>
  );
}

function useLoQueSeDiceEnInicio(): (dice: LoQueSeDiceEnInicio) => string {
  const { t } = useTranslation();
  const legible = useHoraLegible();
  return (dice) => {
    if (dice.que === 'escribirle') return t('inicio.personas.escribirle');
    if (dice.que === 'cumple') return t(`inicio.personas.cumple.${dice.dia}`);
    if (dice.hora === null) return t(`inicio.personas.seVen.${dice.dia}.sinHora`);
    const hora = legible(dice.hora);
    const como = ES_LA_UNA.test(hora) ? 'aLaUna' : 'aLas';
    return t(`inicio.personas.seVen.${dice.dia}.${como}`, { hora });
  };
}
