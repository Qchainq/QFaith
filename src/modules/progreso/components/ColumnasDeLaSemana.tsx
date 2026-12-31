// Hasta tres cosas de la semana, una al lado de otra: lo que se cuida, con su «4 de 5» y su
// barra, y lo que se ha ido haciendo, con su número.
//
// Nunca un cero, ni una barra vacía: la meta que está por empezar dice cuánto se quiere, y ya.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { ASPECTO_DE_META } from '@modules/metas/components/aspecto';
import type { MetaContada } from '@modules/metas/use-cases/avance';
import { fraseEnBreve, frasesDeMeta } from '@modules/metas/use-cases/frases';
import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { CALLADO } from '@shared/components/dibujos/adornos';
import { Emblema, MEDIDAS } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { cabenEnColumna, medidaDe } from '@shared/theme/dimensiones';
import { ProveedorTono, useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte, NombreTono } from '@shared/theme/tokens';

import type { CosaDeLaSemana } from '../models/semana';
import type { CosaHecha } from '../models/progreso';
import type { Columna } from '../use-cases/columnasDeLaSemana';
import { fraseDelIndicador } from '../use-cases/frasesDeLaSemana';
import { ASPECTO } from './aspecto';

export interface PropsColumnasDeLaSemana {
  /** Una por lo menos. */
  readonly columnas: readonly Columna[];
  readonly alAbrirMeta: (contada: MetaContada) => void;
  readonly alAbrirCifra: (que: CosaDeLaSemana) => void;
}

/** De qué color es cada cosa: el de donde se hace. */
const COMO: Readonly<Record<CosaDeLaSemana, CosaHecha>> = {
  habitos: 'habitos',
  lectura: 'capitulos',
  personas: 'encuentros',
  tareas: 'tareas',
  respondidas: 'oraciones',
  diario: 'diario',
};

const ALTO_DE_BARRA = 6;

interface Puesta {
  readonly clave: string;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  readonly valor: string;
  /** Aún no hay nada: se dice más bajo, que no es de lo que presumir. */
  readonly porEmpezar: boolean;
  readonly nombre: string;
  readonly paraOir: string;
  /** Lo que lleva, de 0 a 1. `null` si no tiene un «de cuántos», o si aún no hay nada. */
  readonly parte: { readonly cuanta: number; readonly tono: NombreTono } | null;
  readonly alAbrir: () => void;
}

export function ColumnasDeLaSemana({
  columnas,
  alAbrirMeta,
  alAbrirCifra,
}: PropsColumnasDeLaSemana) {
  const { t, i18n } = useTranslation();
  const { espaciado, tipografia } = useTema();
  const { width, height, fontScale } = useWindowDimensions();

  const puestas = columnas.map((columna): Puesta => {
    if (columna.de === 'indicador') {
      const { que, cuantos } = columna.indicador;
      return {
        clave: que,
        ...ASPECTO[COMO[que]],
        valor: String(cuantos),
        porEmpezar: false,
        nombre: t(`semana.que.${que}`, { count: cuantos }),
        paraOir: t('progreso.semana.cifra', {
          cuanto: fraseDelIndicador(t, columna.indicador),
        }),
        parte: null,
        alAbrir: () => alAbrirCifra(que),
      };
    }
    const { contada } = columna;
    const { hecho, cuanto, llego } = contada.avance;
    const { icono, tono } = ASPECTO_DE_META[contada.meta.clase];
    const { nombre, paraOir } = frasesDeMeta(t, i18n.language, contada);
    const cuanta = llego || contada.estado === 'cumplida' ? 1 : hecho / Math.max(1, cuanto);
    return {
      clave: contada.meta.id,
      icono,
      tinte: tono,
      valor: fraseEnBreve(t, contada),
      porEmpezar: cuanta === 0,
      nombre,
      paraOir,
      parte: cuanta === 0 ? null : { cuanta: Math.min(1, cuanta), tono },
      alAbrir: () => alAbrirMeta(contada),
    };
  });

  const hueco = espaciado.sm + espaciado.xs;
  const ancho =
    (medidaDe(width, height).anchoDeContenido - espaciado.md * 2 - hueco * (puestas.length - 1)) /
    puestas.length;
  // Una sola, en medio de toda la tarjeta, se quedaría perdida.
  const enColumnas =
    puestas.length > 1 &&
    cabenEnColumna(
      puestas.flatMap(({ nombre, valor }) => [nombre, valor]),
      ancho,
      tipografia.escala.nota.tamano * fontScale,
    );
  const algunaConBarra = puestas.some(({ parte }) => parte !== null);

  return (
    <View
      style={{
        flexDirection: enColumnas ? 'row' : 'column',
        gap: enColumnas ? hueco : espaciado.md,
      }}
    >
      {puestas.map((puesta) => (
        <UnaColumna
          key={puesta.clave}
          {...puesta}
          ancho={enColumnas ? ancho : null}
          // Con barra en una y en otra no, los nombres quedarían cada uno a su altura.
          guardaSuSitio={enColumnas && algunaConBarra}
        />
      ))}
    </View>
  );
}

function UnaColumna({
  icono,
  tinte,
  valor,
  porEmpezar,
  nombre,
  paraOir,
  parte,
  ancho,
  guardaSuSitio,
  alAbrir,
}: Puesta & {
  /** `null` si va en su propio renglón. */
  readonly ancho: number | null;
  readonly guardaSuSitio: boolean;
}) {
  const { espaciado, tipografia } = useTema();
  const enFila = ancho === null;
  const alineado = { textAlign: enFila ? 'left' : 'center' } as const;
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={paraOir}
      {...(enFila ? {} : { estilo: { width: ancho } })}
      estiloInterior={{
        flexDirection: enFila ? 'row' : 'column',
        alignItems: 'center',
        gap: enFila ? espaciado.md : espaciado.sm,
      }}
    >
      <Emblema icono={icono} tinte={tinte} tamano="mediano" />
      <View style={enFila ? { flex: 1, gap: espaciado.xs } : { alignSelf: 'stretch', gap: 6 }}>
        <Texto
          {...(porEmpezar
            ? { nivel: 'etiqueta' as const }
            : { nivel: 'subtitulo' as const, serif: true })}
          style={{ ...alineado, lineHeight: tipografia.escala.subtitulo.alturaLinea }}
        >
          {valor}
        </Texto>
        {parte !== null ? (
          // Ya lo dice el nombre de la columna entera.
          <View {...CALLADO}>
            <ProveedorTono tono={parte.tono}>
              <BarraDeProgreso etiqueta={nombre} parte={parte.cuanta} />
            </ProveedorTono>
          </View>
        ) : guardaSuSitio ? (
          <View style={{ height: ALTO_DE_BARRA }} />
        ) : null}
        <Texto nivel="nota" tono="secundario" numberOfLines={3} style={alineado}>
          {nombre}
        </Texto>
      </View>
    </Pulsable>
  );
}

/** Mientras se cuentan se guarda su sitio, y lo de debajo no salta al llegar. */
export function SitioDeLasColumnas() {
  const { colores, espaciado, radios, tipografia } = useTema();
  const { nota, subtitulo } = tipografia.escala;
  return (
    <View {...CALLADO} style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
      {[0, 1, 2].map((cual) => (
        <View
          key={cual}
          style={{
            flex: 1,
            alignItems: 'center',
            height:
              MEDIDAS.mediano.lado +
              espaciado.sm +
              subtitulo.alturaLinea +
              ALTO_DE_BARRA +
              nota.alturaLinea * 2 +
              12,
          }}
        >
          <View
            style={{
              width: MEDIDAS.mediano.lado,
              height: MEDIDAS.mediano.lado,
              borderRadius: radios.completo,
              backgroundColor: colores.separador,
              opacity: 0.5,
            }}
          />
        </View>
      ))}
    </View>
  );
}
