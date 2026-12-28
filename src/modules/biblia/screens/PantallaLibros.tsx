// La portada de la Biblia: buscar en ella, lo que se tiene en ella, y elegir traducción
// y libro. Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Cargando } from '@shared/components/Cargando';
import { Desplazable } from '@shared/components/Desplazable';
import { EntradaDeBusqueda } from '@shared/components/EntradaDeBusqueda';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  DescargaDeTraduccion,
  type PropsDescargaDeTraduccion,
} from '../components/DescargaDeTraduccion';
import type { Libro, Traduccion } from '../models/biblia';

/** Un capítulo que se guardó para seguir leyendo por él. */
export interface LoDejado {
  readonly id: string;
  /** «Rut 4». */
  readonly nombre: string;
  /** El nombre de la traducción, cuando hay varias y aún no se ha elegido. */
  readonly traduccion?: string | undefined;
  readonly alAbrir: () => void;
}

/** Una de las listas de lo que se ha ido señalando o escribiendo. */
export interface LoGuardado {
  readonly id: string;
  readonly icono: NombreIcono;
  /** Ya traducido. */
  readonly titulo: string;
  readonly alAbrir: () => void;
}

/** Una traducción que ya no se puede tener en el teléfono. */
export interface Retirada {
  readonly id: string;
  readonly nombre: string;
  readonly alEnterarse: () => void;
}

export interface PropsPantallaLibros {
  /** Está en el teléfono: ni espera a la red ni desaparece sin ella. */
  readonly dejados: readonly LoDejado[];
  readonly sinDejados?: CargaFallida | null;
  /** Solo las que tienen algo. */
  readonly guardado: readonly LoGuardado[];
  readonly alBuscar?: (() => void) | undefined;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly traducciones: readonly Traduccion[];
  /** Las que se pueden leer sin conexión. */
  readonly enElTelefono: ReadonlySet<string>;
  /** No se han podido traer las demás: solo están las del teléfono. */
  readonly faltanTraducciones?: CargaFallida | null;
  readonly retiradas: readonly Retirada[];
  readonly traduccionActiva: Traduccion | null;
  /** Tener la traducción activa en el teléfono. `null` si su licencia no lo permite. */
  readonly descarga: PropsDescargaDeTraduccion | null;
  /** Pedirla o quitarla no ha salido. Clave de i18n. */
  readonly falloAlDescargar?: string | null;
  readonly libros: readonly Libro[];
  readonly cargando?: boolean;
  readonly error?: boolean;
  readonly alElegirTraduccion: (traduccion: Traduccion) => void;
  readonly alCambiarTraduccion: () => void;
  readonly alAbrirLibro: (libro: Libro) => void;
  readonly alReintentar?: () => void;
}

export function PantallaLibros({
  dejados,
  sinDejados = null,
  guardado,
  alBuscar,
  traducciones,
  enElTelefono,
  faltanTraducciones = null,
  retiradas,
  traduccionActiva,
  descarga,
  falloAlDescargar = null,
  libros,
  cargando = false,
  error = false,
  sitio,
  alElegirTraduccion,
  alCambiarTraduccion,
  alAbrirLibro,
  alReintentar,
}: PropsPantallaLibros) {
  const { t } = useTranslation();
  const tema = useTema();

  // A «Dónde lo dejé» se entra con la traducción ya puesta: tiene que haber cómo
  // elegir otra.
  const salida =
    traduccionActiva !== null && traducciones.length > 1 ? { alVolver: alCambiarTraduccion } : {};
  const loDejado =
    dejados.length === 0 && sinDejados === null ? null : (
      <Seccion titulo={t('biblia.marcas.marcadores')}>
        <AvisoDeCarga carga={sinDejados} />
        {dejados.length === 0 ? null : (
          <GrupoFilas>
            {dejados.map(({ id, nombre, traduccion, alAbrir }) => (
              <Fila
                key={id}
                icono="memorial"
                titulo={nombre}
                {...(traduccion === undefined ? {} : { detalle: traduccion })}
                alPulsar={alAbrir}
              />
            ))}
          </GrupoFilas>
        )}
      </Seccion>
    );
  const loMio =
    alBuscar === undefined &&
    loDejado === null &&
    guardado.length === 0 &&
    descarga === null &&
    retiradas.length === 0 ? null : (
      <View style={{ gap: tema.espaciado.lg }}>
        {alBuscar === undefined ? null : (
          <EntradaDeBusqueda
            nombre={t('biblia.buscar')}
            donde={t('biblia.buscarQue')}
            alPulsar={alBuscar}
          />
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
        {loDejado}
        {guardado.length === 0 && descarga === null ? null : (
          <GrupoFilas>
            {guardado.map(({ id, icono, titulo, alAbrir }) => (
              <Fila key={id} icono={icono} titulo={titulo} alPulsar={alAbrir} />
            ))}
            {descarga === null ? null : (
              // Otra traducción, o esta ya entera, es otra pregunta: la que estuviera
              // abierta no vale.
              <DescargaDeTraduccion
                key={`${traduccionActiva?.id}:${descarga.situacion.nombre === 'entera'}`}
                {...descarga}
              />
            )}
          </GrupoFilas>
        )}
        {falloAlDescargar === null ? null : <Aviso clase="error" texto={t(falloAlDescargar)} />}
      </View>
    );
  /** Lo suyo va primero, y lo demás debajo. */
  const debajoDeLoMio = (resto: ReactNode): ReactNode =>
    loMio === null ? (
      resto
    ) : (
      <Desplazable separacion="lg">
        {loMio}
        {resto}
      </Desplazable>
    );

  if (cargando) {
    const mensaje = t('biblia.cargandoLibros');
    if (loMio === null) {
      return <PantallaBase titulo={t('biblia.titulo')} mensajeCargando={mensaje} {...salida} />;
    }
    return (
      <PantallaBase titulo={t('biblia.titulo')} {...salida}>
        {debajoDeLoMio(<Cargando mensaje={mensaje} />)}
      </PantallaBase>
    );
  }

  if (error) {
    return (
      <PantallaBase titulo={t('biblia.titulo')} {...salida}>
        {debajoDeLoMio(
          <ErrorDePantalla
            mensaje={t('biblia.librosSinConexion')}
            {...(alReintentar === undefined ? {} : { alReintentar })}
          />,
        )}
      </PantallaBase>
    );
  }

  if (traduccionActiva === null) {
    return (
      <PantallaBase titulo={t('biblia.titulo')}>
        {debajoDeLoMio(
          traducciones.length === 0 ? (
            <EstadoVacio icono="biblia" mensaje={t('biblia.sinTraducciones')} />
          ) : (
            <Seccion titulo={t('biblia.elegirTraduccion')}>
              <GrupoFilas>
                {traducciones.map((traduccion) => (
                  <Fila
                    key={traduccion.id}
                    icono="biblia"
                    titulo={traduccion.nombre}
                    {...(enElTelefono.has(traduccion.id)
                      ? { detalle: t('biblia.descarga.entera') }
                      : {})}
                    alPulsar={() => alElegirTraduccion(traduccion)}
                  />
                ))}
              </GrupoFilas>
              <AvisoDeCarga carga={faltanTraducciones} />
            </Seccion>
          ),
        )}
      </PantallaBase>
    );
  }

  return (
    <PantallaBase titulo={traduccionActiva.nombre} {...salida}>
      <Lista
        data={libros}
        sitio={sitio}
        ListHeaderComponent={
          loMio === null ? null : <View style={{ marginBottom: tema.espaciado.lg }}>{loMio}</View>
        }
        // Dos columnas: son sesenta y seis, y su nombre cabe de sobra en media.
        numColumns={2}
        columnWrapperStyle={{ gap: tema.espaciado.sm }}
        separacion="sm"
        keyExtractor={(libro) => libro.codigo}
        renderItem={({ item, index }) => (
          <>
            <Pulsable
              accessibilityLabel={item.nombre}
              onPress={() => alAbrirLibro(item)}
              estilo={{ flex: 1 }}
              estiloInterior={{ flexGrow: 1 }}
            >
              {/* Con la letra grande un nombre largo ocupa dos líneas, y su pareja crece
                  con él. */}
              <Superficie relleno="md" separacion="xs" estilo={{ flexGrow: 1 }}>
                <Texto nivel="subtitulo">{item.nombre}</Texto>
                <Texto nivel="pie" tono="secundario">
                  {item.testamento === 'nuevo'
                    ? t('biblia.nuevoTestamento')
                    : t('biblia.antiguoTestamento')}
                </Texto>
              </Superficie>
            </Pulsable>
            {/* El último sin pareja no se estira a todo lo ancho. */}
            {index === libros.length - 1 && index % 2 === 0 ? <View style={{ flex: 1 }} /> : null}
          </>
        )}
      />
    </PantallaBase>
  );
}
