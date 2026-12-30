// Las metas en Inicio: hasta tres anillos, y la puerta a todas.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { cabenEnColumna, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import type { MisMetas } from '../hooks/useMetas';
import { EN_INICIO_COMO_MUCHO } from '../models/meta';
import type { MetaContada } from '../use-cases/avance';
import { nombreDeMeta } from '../use-cases/frases';
import { AnilloDeMeta } from './AnilloDeMeta';

export interface PropsTusMetas {
  readonly metas: Pick<MisMetas, 'enInicio' | 'enMarcha' | 'cabeOtra' | 'vacia'>;
  /** El día que es. */
  readonly hoy: string;
  readonly alAbrir: (contada: MetaContada) => void;
  /** Pone lo de hoy, o lo quita si ya estaba. */
  readonly alMarcarHoy: (contada: MetaContada) => void;
  readonly alVerTodas: () => void;
  readonly alPonerUna: () => void;
}

const LADO = 96;
const LADO_EN_FILA = 84;
/** Cuánto lleva y cómo se llama, en dos renglones. */
const BAJO_EL_ANILLO = 72;
/** Uno detrás de otro, sin llegar a parecer una espera. */
const ENTRE_ANILLOS_MS = 140;

/** La tercera parte de lo que hay, que es donde va cada una. */
function useColumna() {
  const { espaciado } = useTema();
  const { width, height } = useWindowDimensions();
  const hueco = espaciado.sm + espaciado.xs;
  const ancho =
    (medidaDe(width, height).anchoDeContenido - hueco * (EN_INICIO_COMO_MUCHO - 1)) /
    EN_INICIO_COMO_MUCHO;
  return { hueco, ancho, lado: Math.min(LADO, ancho) };
}

/** Mientras se cuentan se guarda su sitio, y lo de debajo no salta al llegar. */
export function SitioDeTusMetas() {
  const { colores, tipografia } = useTema();
  const { hueco, ancho, lado } = useColumna();
  return (
    <View
      {...CALLADO}
      style={{
        flexDirection: 'row',
        gap: hueco,
        paddingTop: tipografia.escala.subtitulo.alturaLinea + hueco,
        paddingBottom: BAJO_EL_ANILLO,
      }}
    >
      {Array.from({ length: EN_INICIO_COMO_MUCHO }, (_nada, cual) => (
        <View key={cual} style={{ width: ancho, alignItems: 'center' }}>
          <View
            style={{
              width: lado,
              height: lado,
              borderRadius: lado / 2,
              backgroundColor: colores.fondoElevado,
              opacity: 0.5,
            }}
          />
        </View>
      ))}
    </View>
  );
}

/** La puerta a poner una, cuando no hay ninguna que enseñar. */
function PonerUna({ alPulsar }: { readonly alPulsar: () => void }) {
  const { t } = useTranslation();
  return (
    <GrupoFilas>
      <Fila
        icono="metas"
        tinte="oliva"
        titulo={t('metas.ponerUna.titulo')}
        detalle={t('metas.ponerUna.detalle')}
        alPulsar={alPulsar}
      />
    </GrupoFilas>
  );
}

/**
 * El sitio de esa puerta, mientras se sabe si toca ella o las tres sugerencias. Es ella misma
 * sin verse: ocupa lo mismo con cualquier letra y en cualquier idioma.
 */
export function SitioDePonerUna() {
  return (
    <View {...CALLADO} style={{ opacity: 0, pointerEvents: 'none' }}>
      <PonerUna alPulsar={() => undefined} />
    </View>
  );
}

export function TusMetas({
  metas: { enInicio, enMarcha, cabeOtra, vacia },
  hoy,
  alAbrir,
  alMarcarHoy,
  alVerTodas,
  alPonerUna,
}: PropsTusMetas) {
  const { t } = useTranslation();
  const { espaciado, tipografia } = useTema();
  const { fontScale } = useWindowDimensions();
  const { hueco, ancho, lado } = useColumna();
  // La que se cumple hoy sigue aquí, y ya no está entre las que están en marcha.
  const cuantas = new Set([...enMarcha, ...enInicio]).size;
  const verTodas = {
    // Si hay más de las que se ven, se dice.
    etiqueta: cuantas > enInicio.length ? t('metas.verLas', { cuantas }) : t('metas.verTodas'),
    alPulsar: alVerTodas,
  };

  if (enInicio.length === 0) {
    const ponerUna = <PonerUna alPulsar={alPonerUna} />;
    // Con todas en pausa o cumplidas, siguen a un toque.
    return vacia ? (
      ponerUna
    ) : (
      <Seccion titulo={t('metas.titulo')} accion={verTodas}>
        {ponerUna}
      </Seccion>
    );
  }

  const conHueco = cabeOtra && enInicio.length < EN_INICIO_COMO_MUCHO;
  const nombres = enInicio.map(({ meta, nombre }) => nombreDeMeta(t, { ...meta, titulo: nombre }));
  const letra = tipografia.escala.nota.tamano * fontScale;
  const enColumnas = cabenEnColumna(
    conHueco ? [...nombres, t('metas.otra')] : nombres,
    ancho,
    letra,
  );
  const otra = conHueco ? (
    <OtraMeta
      ancho={enColumnas ? ancho : null}
      lado={enColumnas ? lado : LADO_EN_FILA}
      alPulsar={alPonerUna}
    />
  ) : null;

  return (
    <Seccion titulo={t('metas.titulo')} accion={verTodas}>
      <View
        style={
          enColumnas
            ? {
                flexDirection: 'row',
                gap: hueco,
                alignItems: 'flex-start',
                // Lo que se guardó mientras se contaban, aunque los nombres sean cortos.
                minHeight: lado + BAJO_EL_ANILLO,
              }
            : { gap: espaciado.md }
        }
      >
        {enInicio.map((contada, cual) => (
          <View key={contada.meta.id} style={enColumnas ? { width: ancho } : undefined}>
            <AnilloDeMeta
              contada={contada}
              hoy={hoy}
              lado={enColumnas ? lado : LADO_EN_FILA}
              enFila={!enColumnas}
              espera={cual * ENTRE_ANILLOS_MS}
              alAbrir={() => alAbrir(contada)}
              alMarcarHoy={() => alMarcarHoy(contada)}
            />
          </View>
        ))}
        {otra}
      </View>
    </Seccion>
  );
}

/** El sitio que queda libre en la línea. Invita, y ya: no es una meta que falte. */
function OtraMeta({
  ancho,
  lado,
  alPulsar,
}: {
  /** El de su columna, o `null` si va en su propio renglón. */
  readonly ancho: number | null;
  readonly lado: number;
  readonly alPulsar: () => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const enFila = ancho === null;
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={t('metas.otra')}
      {...(enFila ? {} : { estilo: { width: ancho } })}
      estiloInterior={{
        flexDirection: enFila ? 'row' : 'column',
        alignItems: 'center',
        gap: enFila ? espaciado.md : espaciado.sm,
      }}
    >
      <View
        style={{
          width: lado,
          height: lado,
          borderRadius: lado / 2,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: colores.campoBorde,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icono nombre="anadir" tamano={24} color={colores.acento} />
      </View>
      <Texto nivel="etiqueta" tono="acento" style={enFila ? { flex: 1 } : { textAlign: 'center' }}>
        {t('metas.otra')}
      </Texto>
    </Pulsable>
  );
}
