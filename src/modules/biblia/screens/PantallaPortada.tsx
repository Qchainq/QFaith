// La portada de la Biblia: seguir por donde se iba, elegir un libro, y lo suyo. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Cargando } from '@shared/components/Cargando';
import { ALTO_DE_AMANECER } from '@shared/components/dibujos/Amanecer';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import { EntradaDeBusqueda } from '@shared/components/EntradaDeBusqueda';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaConPaisaje } from '@shared/components/TarjetaConPaisaje';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { esCompacta, esLetraGrande, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Libro, PorqueEmpezarAqui } from '../models/biblia';

/** Una traducción que ya no se puede tener en el teléfono. */
export interface Retirada {
  readonly id: string;
  readonly nombre: string;
  readonly alEnterarse: () => void;
}

/** Lo que se propone leer: por donde se iba, o por dónde empezar. */
export type Propuesta = {
  /** «Éxodo 20». */
  readonly nombre: string;
  readonly alAbrir: () => void;
} & (
  | { readonly es: 'seguir'; readonly capitulo: number; readonly capitulos: number }
  | { readonly es: 'empezar'; readonly porque: PorqueEmpezarAqui }
);

/** Un testamento que trae la traducción, y cuántos libros tiene en ella. */
export interface UnTestamento {
  readonly testamento: Libro['testamento'];
  readonly libros: number;
}

export interface LecturaDeAntes {
  readonly id: string;
  /** «Salmo 23». */
  readonly nombre: string;
  /** «Ayer». Ya traducido. */
  readonly dia: string;
  readonly alAbrir: () => void;
}

export interface PropsPantallaPortada {
  /** El nombre de la que se está leyendo. `null` si no hay ninguna, o aún no se sabe. */
  readonly traduccion: string | null;
  /** Por qué se lee en esa y no en la elegida. Ya traducido. */
  readonly aviso?: string | null;
  readonly alVerTraducciones: () => void;
  readonly alBuscar?: (() => void) | undefined;
  readonly propuesta: Propuesta | null;
  /** Los que trae. Ninguno mientras no se tengan los libros. */
  readonly testamentos: readonly UnTestamento[];
  readonly alElegirTestamento: (testamento: Libro['testamento']) => void;
  /** Las últimas, sin la que ya se propone. */
  readonly lecturas: readonly LecturaDeAntes[];
  readonly alVerHistorial: () => void;
  /** Cuántos pasajes tiene guardados. */
  readonly guardados: number;
  readonly alVerLoGuardado: () => void;
  /** Lo suyo que no se ha podido leer. */
  readonly sinLoMio?: CargaFallida | null;
  readonly retiradas: readonly Retirada[];
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Por dónde se iba en ella. */
  readonly sitio?: Sitio;
  readonly cargando?: boolean;
  /** Clave de i18n de por qué no llegan los libros. Puede haber los de la última vez. */
  readonly error?: string | null;
  readonly alReintentar?: () => void;
}

/** Lo que pide la pantalla, con la letra de siempre, para dos tarjetas una al lado de la otra. */
const ANCHO_PARA_LAS_DOS = 300;
/** La tarjeta del amanecer, el título de «Elegir un libro» y las de los dos testamentos. */
const ALTO_DE_LO_QUE_LLEGA = ALTO_DE_AMANECER + 192;

export function PantallaPortada({
  traduccion,
  aviso = null,
  alVerTraducciones,
  alBuscar,
  propuesta,
  testamentos,
  alElegirTestamento,
  lecturas,
  alVerHistorial,
  guardados,
  alVerLoGuardado,
  sinLoMio = null,
  retiradas,
  fallo = null,
  sitio,
  cargando = false,
  error = null,
  alReintentar,
}: PropsPantallaPortada) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { width, height } = useWindowDimensions();
  const base = {
    titulo: t('biblia.titulo'),
    tituloEnLaFila: 'grande' as const,
    fallo,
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
  const hayLecturas = lecturas.length > 0;
  // Lo suyo está en el teléfono: ni espera a la red ni desaparece sin ella.
  const hayAlgoSuyo = hayLecturas || guardados > 0;
  if (cargando && !hayAlgoSuyo) {
    return <PantallaBase {...base} mensajeCargando={t('biblia.cargandoLibros')} />;
  }
  // Tumbado, uno al lado del otro: debajo, no se vería que se puede elegir un libro.
  const medida = medidaDe(width, height);
  const aLosLados = esCompacta(medida) && propuesta !== null && testamentos.length > 0 && !cargando;
  const laTarjeta =
    propuesta === null ? null : (
      <TarjetaConPaisaje
        accion={t(propuesta.es === 'seguir' ? 'biblia.seguirLeyendo' : 'biblia.empezar.titulo')}
        titulo={propuesta.nombre}
        detalle={
          propuesta.es === 'seguir'
            ? t('biblia.capitulos.deCuantos', {
                numero: propuesta.capitulo,
                count: propuesta.capitulos,
              })
            : t(`biblia.empezar.porque.${propuesta.porque}`)
        }
        alPulsar={propuesta.alAbrir}
        {...(aLosLados ? { anchoDeTarjeta: (medida.anchoDeContenido - espaciado.ml) / 2 } : {})}
      />
    );
  return (
    <PantallaBase {...base}>
      <Desplazable separacion="ml" sitio={sitio}>
        {aviso === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {aviso}
          </Texto>
        )}
        {retiradas.map(({ id, nombre, alEnterarse }) => (
          <Aviso key={id} texto={t('biblia.descarga.retirada', { nombre })}>
            <Boton
              variante="texto"
              etiqueta={t('biblia.descarga.entendido')}
              onPress={alEnterarse}
            />
          </Aviso>
        ))}
        {sinLoMio === null ? null : <AvisoDeCarga carga={sinLoMio} />}
        {aLosLados ? null : laTarjeta}
        {cargando ? (
          // Con el alto de lo que va a llegar: al llegar, lo de debajo no se mueve del dedo.
          <View style={{ minHeight: ALTO_DE_LO_QUE_LLEGA, justifyContent: 'center' }}>
            <Cargando mensaje={t('biblia.cargandoLibros')} />
          </View>
        ) : error !== null && testamentos.length === 0 ? (
          <ErrorDePantalla
            mensaje={t(error)}
            {...(alReintentar === undefined ? {} : { alReintentar })}
          />
        ) : testamentos.length === 0 ? (
          <EstadoVacio icono="biblia" mensaje={t('biblia.sinTraducciones')} />
        ) : (
          <View style={aLosLados ? { flexDirection: 'row', gap: espaciado.ml } : undefined}>
            {aLosLados ? <View style={{ flex: 1 }}>{laTarjeta}</View> : null}
            <View style={aLosLados ? { flex: 1 } : undefined}>
              <Seccion titulo={t('biblia.elegirLibro')}>
                <Testamentos
                  testamentos={testamentos}
                  enColumna={aLosLados}
                  alElegir={alElegirTestamento}
                />
              </Seccion>
            </View>
          </View>
        )}
        {hayAlgoSuyo ? (
          <View style={{ gap: espaciado.sm + 2 }}>
            {hayLecturas ? (
              <Seccion
                titulo={t('biblia.historial.titulo')}
                accion={{
                  etiqueta: t('biblia.historial.verTodas'),
                  nombre: t('biblia.historial.verTodasLeido'),
                  alPulsar: alVerHistorial,
                }}
              >
                <GrupoFilas ajustado>
                  {lecturas.map(({ id, nombre, dia, alAbrir }) => (
                    <Fila key={id} ajustada titulo={nombre} valor={dia} alPulsar={alAbrir} />
                  ))}
                </GrupoFilas>
              </Seccion>
            ) : null}
            {guardados === 0 ? null : (
              <GrupoFilas ajustado>
                <Fila
                  icono="guardado"
                  tinte="dorado"
                  iconoSuelto
                  titulo={t('biblia.guardado.titulo')}
                  valor={t('biblia.guardado.pasajes', { count: guardados })}
                  alPulsar={alVerLoGuardado}
                />
              </GrupoFilas>
            )}
          </View>
        ) : null}
        {error === null || alReintentar === undefined || testamentos.length === 0 ? null : (
          // Lo último: llega cuando ya se está eligiendo, y arriba lo movería todo del dedo.
          <AvisoDeCarga carga={{ error, alReintentar }} />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

const DE_CADA_UNO = {
  antiguo: { icono: 'tablas', nombre: 'biblia.antiguoTestamento' },
  nuevo: { icono: 'cruz', nombre: 'biblia.nuevoTestamento' },
} as const;

function Testamentos({
  testamentos,
  enColumna,
  alElegir,
}: {
  readonly testamentos: readonly UnTestamento[];
  readonly enColumna: boolean;
  readonly alElegir: (testamento: Libro['testamento']) => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { width, fontScale } = useWindowDimensions();
  // Una sola, o con la letra grande, ocupa todo el ancho: lo escrito va al lado del icono.
  const aLoAncho =
    enColumna ||
    testamentos.length === 1 ||
    esLetraGrande(fontScale) ||
    width / Math.max(1, fontScale) < ANCHO_PARA_LAS_DOS;
  const seguir = <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />;
  return (
    <View style={{ flexDirection: aLoAncho ? 'column' : 'row', gap: espaciado.sm + 2 }}>
      {testamentos.map(({ testamento, libros }) => {
        const { icono, nombre } = DE_CADA_UNO[testamento];
        const cuantos = t('biblia.cuantosLibros', { count: libros });
        const emblema = <Emblema icono={icono} tamano="mediano" />;
        const escrito = (
          <View style={aLoAncho ? { flex: 1 } : undefined}>
            <Texto nivel="subtitulo" serif style={{ lineHeight: 21 }}>
              {t(nombre)}
            </Texto>
            <Texto nivel="nota" tono="secundario">
              {cuantos}
            </Texto>
          </View>
        );
        return (
          <Pulsable
            key={testamento}
            onPress={() => alElegir(testamento)}
            accessibilityLabel={t(nombre)}
            accessibilityValue={{ text: cuantos }}
            {...(aLoAncho ? {} : { estilo: { flex: 1 }, estiloInterior: { flexGrow: 1 } })}
          >
            <Superficie
              relleno="md"
              separacion="sm"
              estilo={{ flexGrow: 1, paddingVertical: espaciado.md - 2 }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: espaciado.md,
                }}
              >
                {emblema}
                {aLoAncho ? escrito : null}
                {seguir}
              </View>
              {aLoAncho ? null : escrito}
            </Superficie>
          </Pulsable>
        );
      })}
    </View>
  );
}
