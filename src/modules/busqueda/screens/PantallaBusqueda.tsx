// Buscar en todo lo propio y en la Biblia (Documento 10). Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Cargando } from '@shared/components/Cargando';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import type { Trozo } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

import { FilaHallada } from '../components/FilaHallada';
import { GRUPOS, type Filtro, type Grupo } from '../models/busqueda';

/** Todo ya traducido. */
export interface ResultadoALaVista {
  readonly id: string;
  readonly titulo: string;
  /** El mismo título, con lo que se buscaba señalado. */
  readonly enTitulo?: readonly Trozo[];
  readonly trozos?: readonly Trozo[];
  readonly temas?: readonly string[];
  /** De dónde y de cuándo es. */
  readonly donde?: string | null;
  readonly alAbrir: () => void;
}

export interface GrupoALaVista {
  readonly grupo: Grupo;
  readonly resultados: readonly ResultadoALaVista[];
  /** `null` si ya están todos. */
  readonly alVerMas: (() => void) | null;
}

export interface BibliaALaVista {
  readonly traduccion: string;
  /** Si no, para buscar en el texto hay que enviar lo escrito. */
  readonly enElTelefono: boolean;
  /** Y no solo a nuestro servidor: también a quien sirve esa traducción. */
  readonly deFuera?: boolean;
  /** Los que se han escrito por su nombre: «Juan 3:16». */
  readonly pasajes: readonly ResultadoALaVista[];
  /** Los que empiezan como lo escrito, cuando falta el capítulo: «salm». */
  readonly libros?: readonly ResultadoALaVista[];
  /** `null` mientras no se haya pedido buscar en el texto. */
  readonly versiculos: readonly ResultadoALaVista[] | null;
  readonly alVerMas: (() => void) | null;
  /** Hay más de los que se traen. */
  readonly hayDemasiados: boolean;
  readonly buscando: boolean;
  readonly fallida: boolean;
  readonly alBuscar: () => void;
}

/** Una parte de la aplicación. Todo ya traducido. */
export interface SitioALaVista {
  readonly id: string;
  readonly titulo: string;
  readonly detalle: string;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
  readonly alAbrir: () => void;
}

export interface PropsPantallaBusqueda {
  readonly escrito: string;
  readonly alEscribir: (texto: string) => void;
  /** Lo escrito da para buscar. */
  readonly seBusca: boolean;
  /** `null`: en todo. */
  readonly filtro: Filtro;
  readonly alFiltrar: (filtro: Filtro) => void;
  /** Se está abriendo lo propio. */
  readonly cargando?: boolean;
  readonly sinCargar?: CargaFallida | null;
  /** Cuánto se ha encontrado de lo propio. */
  readonly total: number;
  /** Hay algo donde no se está mirando. */
  readonly hayFuera?: boolean;
  /** Las partes de la aplicación que se llaman así. */
  readonly sitios?: readonly SitioALaVista[];
  readonly grupos: readonly GrupoALaVista[];
  readonly biblia: BibliaALaVista | null;
  readonly ilegibles?: number;
}

export function PantallaBusqueda({
  escrito,
  alEscribir,
  seBusca,
  filtro,
  alFiltrar,
  cargando = false,
  sinCargar = null,
  total,
  hayFuera = false,
  sitios = [],
  grupos,
  biblia,
  ilegibles = 0,
}: PropsPantallaBusqueda) {
  const { t } = useTranslation();
  const tema = useTema();
  const { pasajes = [], libros = [] } = biblia ?? {};
  const irA = pasajes.length > 0 ? pasajes : libros;
  const enLaBiblia = filtro === 'notas';
  // Quien ha escrito un pasaje, o el nombre de un sitio, ya lo tiene: que no haya nada suyo no
  // le dice nada.
  const elNada =
    irA.length + sitios.length > 0 && !hayFuera ? null : (
      <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
        {t(hayFuera ? 'busqueda.nadaAqui' : 'busqueda.nada')}
      </Texto>
    );
  const noHay = !cargando && sinCargar === null && total === 0;
  // Buscando en la Biblia, lo primero es ella, y no que falten notas.
  const nadaDebajo = enLaBiblia && biblia !== null;

  return (
    <PantallaBase
      titulo={t('busqueda.titulo')}
      enMedio={
        <CampoTexto
          enPildora="buscar"
          etiqueta={t('busqueda.campo')}
          placeholder={t('busqueda.ejemplo')}
          value={escrito}
          onChangeText={alEscribir}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          accesorio={
            escrito === '' ? undefined : (
              <Pulsable
                onPress={() => alEscribir('')}
                accessibilityLabel={t('busqueda.borrar')}
                estiloInterior={{
                  width: AREA_TACTIL_MINIMA,
                  height: AREA_TACTIL_MINIMA,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icono nombre="cerrar" color={tema.colores.textoTenue} tamano={18} />
              </Pulsable>
            )
          }
        />
      }
      bajoElTitulo={
        <Fichas enLinea>
          <Ficha
            etiqueta={t('busqueda.filtros.todo')}
            nombre={t('busqueda.enTodo')}
            elegida={filtro === null}
            alPulsar={() => alFiltrar(null)}
          />
          {GRUPOS.map((grupo) => (
            <Ficha
              key={grupo}
              etiqueta={t(`busqueda.filtros.${grupo}`)}
              nombre={t('busqueda.soloEn', { donde: t(`busqueda.filtros.${grupo}`) })}
              elegida={filtro === grupo}
              alPulsar={() => alFiltrar(grupo)}
            />
          ))}
        </Fichas>
      }
    >
      <Desplazable key={filtro ?? 'todo'} separacion="lg">
        {!seBusca ? (
          <EstadoVacio
            icono="buscar"
            mensaje={t(enLaBiblia ? 'busqueda.queSeBuscaEnLaBiblia' : 'busqueda.queSeBusca')}
          >
            <Texto nivel="nota" tono="tenue" style={{ textAlign: 'center', maxWidth: 300 }}>
              {t('busqueda.privacidad')}
            </Texto>
          </EstadoVacio>
        ) : (
          <>
            {sitios.length === 0 ? null : (
              <Seccion titulo={t('busqueda.sitios')}>
                <GrupoFilas>
                  {sitios.map(({ id, alAbrir, ...sitio }) => (
                    <Fila key={id} {...sitio} alPulsar={alAbrir} />
                  ))}
                </GrupoFilas>
              </Seccion>
            )}

            {irA.length === 0 ? null : (
              <Seccion titulo={t(irA === pasajes ? 'busqueda.pasajes' : 'busqueda.libros')}>
                <GrupoFilas>
                  {irA.map(({ id, titulo, alAbrir }) => (
                    <Fila
                      key={id}
                      icono="lectura"
                      tinte="azul"
                      titulo={titulo}
                      alPulsar={alAbrir}
                    />
                  ))}
                </GrupoFilas>
              </Seccion>
            )}

            <AvisoDeCarga carga={sinCargar} />
            {cargando ? (
              <Cargando mensaje={t('busqueda.preparando')} />
            ) : sinCargar !== null ? null : noHay ? (
              nadaDebajo ? null : (
                elNada
              )
            ) : (
              <Seccion titulo={t('busqueda.encontrado', { count: total })}>
                {grupos.map(({ grupo, resultados, alVerMas }) => (
                  <View key={grupo}>
                    <Filas resultados={resultados} />
                    <VerMas
                      alVerMas={alVerMas}
                      etiqueta={
                        filtro === null
                          ? t('busqueda.masEn', { grupo: t(`busqueda.grupos.${grupo}`) })
                          : t('busqueda.verMas')
                      }
                    />
                  </View>
                ))}
              </Seccion>
            )}

            {biblia === null ? null : <EnLaBiblia biblia={biblia} escrito={escrito.trim()} />}
            {noHay && nadaDebajo ? elNada : null}

            {ilegibles > 0 ? <Aviso texto={t('busqueda.ilegibles', { count: ilegibles })} /> : null}
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

const Filas = ({ resultados }: { readonly resultados: readonly ResultadoALaVista[] }) => (
  <GrupoFilas>
    {resultados.map(({ id, ...resultado }) => (
      <FilaHallada key={id} {...resultado} />
    ))}
  </GrupoFilas>
);

function VerMas({
  alVerMas,
  etiqueta,
}: {
  readonly alVerMas: (() => void) | null;
  readonly etiqueta: string;
}) {
  return alVerMas === null ? null : (
    <Boton variante="texto" etiqueta={etiqueta} onPress={alVerMas} />
  );
}

function EnLaBiblia({
  biblia,
  escrito,
}: {
  readonly biblia: BibliaALaVista;
  readonly escrito: string;
}) {
  const { t } = useTranslation();
  const tema = useTema();
  const { versiculos, buscando, fallida, alVerMas } = biblia;

  let dentro: ReactNode;
  if (buscando) {
    dentro = <Cargando mensaje={t('busqueda.biblia.buscando')} />;
  } else if (versiculos === null) {
    dentro = (
      <View style={{ gap: tema.espaciado.sm }}>
        {!fallida ? null : biblia.enElTelefono ? (
          <Aviso texto={t('busqueda.biblia.fallidaAqui')} />
        ) : (
          <Aviso icono="sinConexion" texto={t('busqueda.biblia.fallida')} />
        )}
        <GrupoFilas>
          <Fila
            icono="lectura"
            tinte="azul"
            titulo={t('busqueda.biblia.buscar', { texto: escrito })}
            detalle={biblia.traduccion}
            alPulsar={biblia.alBuscar}
          />
        </GrupoFilas>
        <Texto nivel="nota" tono="tenue">
          {t(
            biblia.enElTelefono
              ? 'busqueda.biblia.aqui'
              : biblia.deFuera === true
                ? 'busqueda.biblia.seEnviaFuera'
                : 'busqueda.biblia.seEnvia',
          )}
        </Texto>
      </View>
    );
  } else if (versiculos.length === 0) {
    dentro = (
      <Texto nivel="nota" tono="secundario">
        {t('busqueda.biblia.nada')}
      </Texto>
    );
  } else {
    dentro = (
      <>
        <Filas resultados={versiculos} />
        <VerMas alVerMas={alVerMas} etiqueta={t('busqueda.biblia.verMas')} />
        {biblia.hayDemasiados && alVerMas === null ? (
          <Texto nivel="nota" tono="tenue">
            {t('busqueda.biblia.demasiados')}
          </Texto>
        ) : null}
      </>
    );
  }

  return (
    <Seccion
      titulo={t('busqueda.biblia.titulo')}
      // Antes de buscar ya lo dice la línea que se toca.
      {...(versiculos === null ? {} : { descripcion: biblia.traduccion })}
    >
      {dentro}
    </Seccion>
  );
}
