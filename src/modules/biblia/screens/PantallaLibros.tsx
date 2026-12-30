// La portada de la Biblia: seguir por donde se iba, lo que se guarda en ella, y los libros.
// Pantalla pura.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EntradaDeBusqueda } from '@shared/components/EntradaDeBusqueda';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { Libro } from '../models/biblia';
import { porPartes } from '../models/libros';

/** Una traducción que ya no se puede tener en el teléfono. */
export interface Retirada {
  readonly id: string;
  readonly nombre: string;
  readonly alEnterarse: () => void;
}

export interface PropsPantallaLibros {
  /** El nombre de la que se está leyendo. `null` si no hay ninguna, o aún no se sabe. */
  readonly traduccion: string | null;
  readonly alVerTraducciones: () => void;
  readonly alVerHistorial: () => void;
  readonly alBuscar?: (() => void) | undefined;
  /** Por dónde se iba. `null` si no se ha leído nada. */
  readonly seguir: { readonly nombre: string; readonly alAbrir: () => void } | null;
  /** Cuántos pasajes tiene guardados. */
  readonly guardados: number;
  readonly alVerLoGuardado: () => void;
  /** Lo suyo que no se ha podido leer. */
  readonly sinLoMio?: CargaFallida | null;
  readonly retiradas: readonly Retirada[];
  readonly libros: readonly Libro[];
  readonly testamento: Libro['testamento'];
  readonly alElegirTestamento: (testamento: Libro['testamento']) => void;
  readonly alAbrirLibro: (libro: Libro) => void;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly cargando?: boolean;
  /** Clave de i18n de por qué no se tienen. */
  readonly error?: string | null;
  readonly alReintentar?: () => void;
}

/** Lo que pide el nombre de un libro para leerse entero. */
const ANCHO_DE_LIBRO = 101;
const MAXIMO_DE_COLUMNAS = 6;
/** Los más largos van con la letra de un pie: partidos en dos se leen peor. */
const NOMBRE_LARGO = 13;

export function PantallaLibros({
  traduccion,
  alVerTraducciones,
  alVerHistorial,
  alBuscar,
  seguir,
  guardados,
  alVerLoGuardado,
  sinLoMio = null,
  retiradas,
  libros,
  testamento,
  alElegirTestamento,
  alAbrirLibro,
  sitio,
  cargando = false,
  error = null,
  alReintentar,
}: PropsPantallaLibros) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const base = {
    titulo: t('biblia.titulo'),
    botones: [
      {
        icono: 'historial' as const,
        etiqueta: t('biblia.historial.titulo'),
        alPulsar: alVerHistorial,
      },
    ],
    ...(traduccion === null
      ? {}
      : {
          selector: {
            etiqueta: traduccion,
            nombre: t('biblia.traducciones.cambiar', { nombre: traduccion }),
            alPulsar: alVerTraducciones,
          },
        }),
    ...(alBuscar === undefined
      ? {}
      : {
          bajoElTitulo: (
            <EntradaDeBusqueda
              nombre={t('biblia.buscar')}
              donde={t('biblia.buscarQue')}
              alPulsar={alBuscar}
            />
          ),
        }),
  };

  const avisos = retiradas.map(({ id, nombre, alEnterarse }) => (
    <Aviso key={id} texto={t('biblia.descarga.retirada', { nombre })}>
      <Boton variante="texto" etiqueta={t('biblia.descarga.entendido')} onPress={alEnterarse} />
    </Aviso>
  ));
  const tarjetas =
    seguir === null && guardados === 0 ? null : (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>
        {seguir === null ? null : (
          <Tarjeta
            rotulo={t('biblia.seguirLeyendo')}
            valor={seguir.nombre}
            destacada
            alPulsar={seguir.alAbrir}
          />
        )}
        {guardados === 0 ? null : (
          <Tarjeta
            rotulo={t('biblia.guardado.titulo')}
            valor={t('biblia.guardado.pasajes', { count: guardados })}
            alPulsar={alVerLoGuardado}
          />
        )}
      </View>
    );
  // Lo suyo está en el teléfono: ni espera a la red ni desaparece sin ella.
  const loMio = (
    <>
      {avisos}
      <AvisoDeCarga carga={sinLoMio} />
      {tarjetas}
    </>
  );

  if (cargando) return <PantallaBase {...base} mensajeCargando={t('biblia.cargandoLibros')} />;
  if (error !== null || libros.length === 0) {
    return (
      <PantallaBase {...base}>
        <Desplazable>
          {loMio}
          {error !== null ? (
            <ErrorDePantalla
              mensaje={t(error)}
              {...(alReintentar === undefined ? {} : { alReintentar })}
            />
          ) : (
            <EstadoVacio icono="biblia" mensaje={t('biblia.sinTraducciones')} />
          )}
        </Desplazable>
      </PantallaBase>
    );
  }

  const deLosDos = new Set(libros.map((libro) => libro.testamento)).size === 2;
  return (
    <PantallaBase {...base}>
      <Lista
        data={porPartes(
          deLosDos ? libros.filter((libro) => libro.testamento === testamento) : libros,
        )}
        sitio={sitio}
        separacion="ml"
        keyExtractor={({ parte }) => parte}
        alPrincipio={
          <View style={{ gap: espaciado.sm + espaciado.xs }}>
            {loMio}
            {deLosDos ? (
              <Segmentos
                nombre={t('biblia.testamentos')}
                opciones={[
                  { valor: 'antiguo', etiqueta: t('biblia.antiguoTestamento') },
                  { valor: 'nuevo', etiqueta: t('biblia.nuevoTestamento') },
                ]}
                valor={testamento}
                color="marino"
                alElegir={alElegirTestamento}
              />
            ) : null}
          </View>
        }
        renderItem={({ item: { parte, libros: suyos } }) => (
          <Seccion titulo={t(`biblia.partes.${parte}`)}>
            <Rejilla libros={suyos} alAbrir={alAbrirLibro} />
          </Seccion>
        )}
      />
    </PantallaBase>
  );
}

function Tarjeta({
  rotulo,
  valor,
  destacada = false,
  alPulsar,
}: {
  readonly rotulo: string;
  readonly valor: string;
  readonly destacada?: boolean;
  readonly alPulsar: () => void;
}) {
  const { colores, espaciado, radios } = useTema();
  const { fontScale } = useWindowDimensions();
  const { fondo, color } = destacada
    ? { fondo: undefined, color: colores.botones.azul.texto }
    : colores.tintes.dorado;
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={`${rotulo}: ${valor}`}
      // Con la letra grande no caben dos por fila.
      estilo={{ flexGrow: 1, flexBasis: 140 * Math.max(1, fontScale) }}
      estiloInterior={{
        flexGrow: 1,
        minHeight: 68,
        justifyContent: 'center',
        gap: 1,
        paddingHorizontal: espaciado.md - 1,
        paddingVertical: espaciado.sm + 1,
        borderRadius: radios.lg - 4,
        backgroundColor: fondo,
        boxShadow: colores.fichaSombra,
      }}
    >
      {destacada ? <Relleno color="azul" radio={radios.lg - 4} /> : null}
      <Texto nivel="pie" style={{ color }}>
        {rotulo}
      </Texto>
      <Texto nivel="subtitulo" serif style={{ color, fontSize: 20, lineHeight: 26 }}>
        {valor}
      </Texto>
    </Pulsable>
  );
}

function Rejilla({
  libros,
  alAbrir,
}: {
  readonly libros: readonly Libro[];
  readonly alAbrir: (libro: Libro) => void;
}) {
  const { colores, espaciado, radios } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  // Con la letra grande caben menos por fila. En una tableta, más.
  const hueco = espaciado.sm;
  const caben =
    (medidaDe(width, height).anchoDeContenido + hueco) / (ANCHO_DE_LIBRO * fontScale + hueco);
  const columnas = Math.min(MAXIMO_DE_COLUMNAS, Math.max(1, Math.floor(caben)));
  const filas = Array.from({ length: Math.ceil(libros.length / columnas) }, (_, fila) =>
    libros.slice(fila * columnas, (fila + 1) * columnas),
  );
  return (
    <View style={{ gap: espaciado.sm }}>
      {filas.map((fila) => (
        <View key={fila[0]?.codigo} style={{ flexDirection: 'row', gap: espaciado.sm }}>
          {fila.map((libro) => (
            <Pulsable
              key={libro.codigo}
              onPress={() => alAbrir(libro)}
              accessibilityLabel={libro.nombre}
              estilo={{ flex: 1 }}
              estiloInterior={{
                minHeight: AREA_TACTIL_MINIMA,
                justifyContent: 'center',
                paddingHorizontal: espaciado.xs + 2,
                borderRadius: radios.completo,
                backgroundColor: colores.fondoElevado,
                boxShadow: colores.fichaSombra,
              }}
            >
              <Texto
                nivel={libro.nombre.length > NOMBRE_LARGO ? 'pie' : 'etiqueta'}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{ textAlign: 'center', fontWeight: '600' }}
              >
                {libro.nombre}
              </Texto>
            </Pulsable>
          ))}
          {/* Los últimos no se estiran a todo lo ancho. */}
          {Array.from({ length: columnas - fila.length }, (_, i) => (
            <View key={i} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
