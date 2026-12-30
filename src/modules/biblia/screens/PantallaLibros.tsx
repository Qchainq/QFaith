// Elegir un libro: el segundo paso. Los de un testamento, por partes. Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { Desplazable, useAbrirPor } from '@shared/components/Desplazable';
import { Icono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Segmentos } from '@shared/components/Segmentos';
import { letraMaximaDe, Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { anchoEscrito, letraQueCabe } from '@shared/theme/anchoDeLetra';
import { esLetraGrande, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, espaciado, tipografia } from '@shared/theme/tokens';

import type { Capitulo, Libro } from '../models/biblia';
import { porPartes, type ParteDeLaBiblia } from '../models/libros';

export interface PropsPantallaLibros {
  /** Todos los de la traducción. Se ven los del testamento elegido. */
  readonly libros: readonly Libro[];
  readonly testamento: Libro['testamento'];
  readonly alElegirTestamento: (testamento: Libro['testamento']) => void;
  /** Por dónde se va. `null` si no se ha leído nada. */
  readonly actual: Capitulo | null;
  /** Cuántos capítulos lleva leídos de un libro. */
  readonly leidosDe: (libro: Libro) => number;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alAbrirLibro: (libro: Libro) => void;
  readonly alVolver: () => void;
}

/** Lo que piden los nombres de los dos testamentos, uno al lado del otro. */
const PARA_LOS_DOS_ENTEROS = 320;

const MAXIMO_DE_COLUMNAS = 4;
const LETRA = tipografia.escala.boton.tamano;
const LETRA_MINIMA = 12.5;
/**
 * Lo que ocupan, en veces su letra, los nombres más largos de siempre: «2 Tesalonicenses». Si
 * una traducción trae alguno más largo, ese va en dos renglones y no encoge a los demás.
 */
const NOMBRE_LARGO = 8.7;
const ENTRE_LOS_DOS = espaciado.xs + 2;
const HUECO = espaciado.sm;

/** Lo que se dice de un libro al lado de su nombre. */
type LoSuyo =
  { readonly es: 'actual' | 'empezado'; readonly escrito: string } | { readonly es: 'entero' };
const ICONO = 17;
const anchoDeLoSuyo = (suyo: LoSuyo): number =>
  suyo.es === 'entero'
    ? ICONO
    : anchoEscrito(suyo.escrito) * tipografia.escala[suyo.es === 'actual' ? 'nota' : 'pie'].tamano;

/** Cómo van las tarjetas: iguales todas, para que se lean como una tabla. */
interface Molde {
  readonly columnas: number;
  /** Lo que queda para escribir en cada una. */
  readonly libre: number;
  readonly aLosLados: number;
  readonly letra: number;
  readonly alto: number;
  /** Lo que se lleva de cada libro, en su renglón y no al lado del nombre. */
  readonly debajo: boolean;
}

/** Más de dos por fila solo si caben con su letra de siempre; dos, aunque encoja un poco. */
function moldeDe(
  nombres: readonly string[],
  /** Los que llevan algo al lado: su nombre, y lo que ocupa eso. */
  conAlgo: readonly { readonly nombre: string; readonly ancho: number }[],
  ancho: number,
  fontScale: number,
): Molde {
  const crece = Math.min(letraMaximaDe('boton'), fontScale);
  const largo = Math.min(NOMBRE_LARGO, Math.max(1, ...nombres.map((uno) => anchoEscrito(uno))));
  const con = (columnas: number, aLosLados: number) => {
    const libre = (ancho - HUECO * (columnas - 1)) / columnas - aLosLados * 2;
    return { columnas, aLosLados, libre, letra: Math.min(LETRA, libre / largo / crece) };
  };
  const holgado = espaciado.md - 2;
  const justo = espaciado.sm + 2;
  const elegido =
    Array.from({ length: MAXIMO_DE_COLUMNAS - 1 }, (_, i) =>
      con(MAXIMO_DE_COLUMNAS - i, holgado),
    ).find(({ letra }) => letra >= LETRA) ??
    [con(2, justo)].find(({ letra }) => letra >= LETRA_MINIMA) ??
    con(1, holgado);
  const debajo = conAlgo.some(
    (uno) =>
      (anchoEscrito(uno.nombre) * elegido.letra + uno.ancho) * crece + ENTRE_LOS_DOS >
      elegido.libre,
  );
  const renglones = tipografia.escala.boton.alturaLinea + tipografia.escala.pie.alturaLinea;
  return {
    ...elegido,
    debajo,
    alto: Math.max(
      AREA_TACTIL_MINIMA + espaciado.xs,
      debajo ? renglones * crece + espaciado.xs * 2 : 0,
    ),
  };
}

export function PantallaLibros({
  libros,
  testamento,
  alElegirTestamento,
  actual,
  leidosDe,
  sitio,
  alAbrirLibro,
  alVolver,
}: PropsPantallaLibros) {
  const { t } = useTranslation();
  const { width, height, fontScale } = useWindowDimensions();
  const { anchoDeContenido } = medidaDe(width, height);
  // «Antiguo Testame…» es peor que «Antiguo».
  const sinSitio = esLetraGrande(fontScale) || anchoDeContenido < PARA_LOS_DOS_ENTEROS;
  const deLosDos = new Set(libros.map((libro) => libro.testamento)).size === 2;
  const losDeAqui = deLosDos ? libros.filter((libro) => libro.testamento === testamento) : libros;
  const partes = porPartes(losDeAqui);
  const loSuyo = (libro: Libro): LoSuyo | null => {
    const leidos = leidosDe(libro);
    const cuantos = { leidos, total: libro.capitulos };
    if (libro.codigo === actual?.libro) {
      return { es: 'actual', escrito: t('biblia.capitulos.corto', { numero: actual.capitulo }) };
    }
    if (leidos === 0) return null;
    return leidos >= libro.capitulos
      ? { es: 'entero' }
      : { es: 'empezado', escrito: t('biblia.capitulos.van', cuantos) };
  };
  // El de los dos testamentos: al cambiar de uno a otro no cambian ni la letra ni las columnas.
  const molde = moldeDe(
    libros.map(({ nombre }) => nombre),
    losDeAqui.flatMap((libro) => {
      const suyo = loSuyo(libro);
      return suyo === null ? [] : [{ nombre: libro.nombre, ancho: anchoDeLoSuyo(suyo) }];
    }),
    anchoDeContenido,
    fontScale,
  );
  return (
    <PantallaBase
      titulo={t('biblia.elegirLibro')}
      tituloEnLaFila="pequeno"
      alVolver={alVolver}
      {...(deLosDos
        ? {
            bajoLaCabecera: (
              <Segmentos
                nombre={t('biblia.testamentos')}
                opciones={[
                  {
                    valor: 'antiguo',
                    etiqueta: t(sinSitio ? 'biblia.antiguo' : 'biblia.antiguoTestamento'),
                    nombre: t('biblia.antiguoTestamento'),
                  },
                  {
                    valor: 'nuevo',
                    etiqueta: t(sinSitio ? 'biblia.nuevo' : 'biblia.nuevoTestamento'),
                    nombre: t('biblia.nuevoTestamento'),
                  },
                ]}
                valor={testamento}
                color="marino"
                alElegir={alElegirTestamento}
              />
            ),
          }
        : {})}
    >
      {/* Cada testamento tiene su sitio: el de uno no dice nada del otro. */}
      <Desplazable key={testamento} separacion="lg" sitio={sitio}>
        {partes.map(({ parte, libros: suyos }) => (
          <Parte
            key={parte}
            parte={parte}
            libros={suyos}
            molde={molde}
            actual={actual}
            leidosDe={leidosDe}
            loSuyo={loSuyo}
            alAbrir={alAbrirLibro}
          />
        ))}
      </Desplazable>
    </PantallaBase>
  );
}

function Parte({
  parte,
  libros,
  molde,
  actual,
  leidosDe,
  loSuyo,
  alAbrir,
}: {
  readonly parte: ParteDeLaBiblia;
  readonly libros: readonly Libro[];
  readonly molde: Molde;
  readonly actual: Capitulo | null;
  readonly leidosDe: (libro: Libro) => number;
  readonly loSuyo: (libro: Libro) => LoSuyo | null;
  readonly alAbrir: (libro: Libro) => void;
}) {
  const { t } = useTranslation();
  const { alColocarParte, alColocarLinea } = useAbrirPor();
  const { columnas } = molde;
  const filas = Array.from({ length: Math.ceil(libros.length / columnas) }, (_, fila) =>
    libros.slice(fila * columnas, (fila + 1) * columnas),
  );
  const esElActual = ({ codigo }: Libro): boolean => codigo === actual?.libro;
  const conElActual = libros.some(esElActual);
  return (
    <View {...(conElActual ? { onLayout: alColocarParte } : {})} style={{ gap: HUECO }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: espaciado.md,
        }}
      >
        <Texto
          nivel="subtitulo"
          serif
          accessibilityRole="header"
          style={{ flexShrink: 1, fontSize: 20, lineHeight: 26 }}
        >
          {t(`biblia.partes.${parte}`)}
        </Texto>
        <Texto nivel="nota" tono="secundario" numberOfLines={1} style={{ flexShrink: 0 }}>
          {t('biblia.cuantosLibros', { count: libros.length })}
        </Texto>
      </View>
      {filas.map((fila) => (
        <Fila key={fila[0]?.codigo} alColocar={fila.some(esElActual) ? alColocarLinea : undefined}>
          {fila.map((libro) => (
            <UnLibro
              key={libro.codigo}
              libro={libro}
              molde={molde}
              capitulo={esElActual(libro) ? actual?.capitulo : undefined}
              leidos={leidosDe(libro)}
              suyo={loSuyo(libro)}
              alAbrir={() => alAbrir(libro)}
            />
          ))}
          {/* Los últimos no se estiran a todo lo ancho. */}
          {Array.from({ length: columnas - fila.length }, (_, i) => (
            <View key={i} style={{ flex: 1 }} />
          ))}
        </Fila>
      ))}
    </View>
  );
}

const Fila = ({
  alColocar,
  children,
}: {
  readonly alColocar: ((evento: LayoutChangeEvent) => void) | undefined;
  readonly children: ReactNode;
}) => (
  <View
    {...(alColocar === undefined ? {} : { onLayout: alColocar })}
    style={{ flexDirection: 'row', gap: HUECO }}
  >
    {children}
  </View>
);

/** Del que no se ha leído nada no se dice nada: no es una lista de lo que falta. */
function UnLibro({
  libro: { nombre, capitulos },
  molde: { letra, libre, aLosLados, alto, debajo },
  capitulo,
  leidos,
  suyo,
  alAbrir,
}: {
  readonly libro: Libro;
  readonly molde: Molde;
  /** Por el que se va, si es este. */
  readonly capitulo: number | undefined;
  readonly leidos: number;
  readonly suyo: LoSuyo | null;
  readonly alAbrir: () => void;
}) {
  const { t } = useTranslation();
  const { colores, radios } = useTema();
  const { fontScale } = useWindowDimensions();
  const esActual = capitulo !== undefined;
  const { fondo, color } = esActual
    ? colores.tintes.dorado
    : { fondo: colores.fondoElevado, color: colores.textoPrincipal };
  // El de una traducción que lo llame de otra manera, más larga, se queda en su letra y baja a
  // otro renglón. Si es una palabra sola no se parte: encoge.
  const cabe = letraQueCabe(nombre, libre) / Math.min(letraMaximaDe('boton'), fontScale);
  const enDos = cabe < LETRA_MINIMA && /\s\S/.test(nombre);
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={
        esActual ? t('biblia.vasPor', { libro: nombre, numero: capitulo }) : nombre
      }
      {...(leidos === 0
        ? {}
        : {
            accessibilityValue: {
              text:
                leidos >= capitulos
                  ? t('biblia.lectura.leido')
                  : t('biblia.capitulos.llevas', { leidos, total: capitulos }),
            },
          })}
      estilo={{ flex: 1 }}
      estiloInterior={{
        flexGrow: 1,
        minHeight: alto,
        ...(debajo
          ? { justifyContent: 'center' }
          : {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              columnGap: ENTRE_LOS_DOS,
            }),
        paddingHorizontal: aLosLados,
        paddingVertical: espaciado.xs,
        borderRadius: radios.md,
        backgroundColor: fondo,
        boxShadow: colores.sombraCasilla,
      }}
    >
      <Texto
        nivel="boton"
        numberOfLines={enDos ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={{ color, flexShrink: 1, fontSize: enDos ? letra : Math.min(letra, cabe) }}
      >
        {nombre}
      </Texto>
      {suyo === null ? null : suyo.es === 'entero' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs }}>
          <Icono nombre="hecho" color={colores.acento} tamano={debajo ? 13 : ICONO} />
          {/* Sola en su renglón, la señal parecería que se ha caído de algún sitio. */}
          {debajo ? (
            <Texto nivel="pie" numberOfLines={1} style={{ color: colores.acento }}>
              {t('biblia.lectura.leido')}
            </Texto>
          ) : null}
        </View>
      ) : (
        <Texto
          nivel={suyo.es === 'actual' && !debajo ? 'nota' : 'pie'}
          numberOfLines={1}
          style={{ color: esActual ? color : colores.acento }}
        >
          {suyo.escrito}
        </Texto>
      )}
    </Pulsable>
  );
}
