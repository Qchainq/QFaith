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
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import type { Trozo } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { FilaHallada } from '../components/FilaHallada';
import type { Grupo } from '../models/busqueda';

/** Todo ya traducido. */
export interface ResultadoALaVista {
  readonly id: string;
  readonly titulo: string;
  readonly trozos?: readonly Trozo[];
  readonly temas?: readonly string[];
  readonly fecha?: string | null;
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
  /** Los que se han escrito por su nombre: «Juan 3:16». */
  readonly pasajes: readonly ResultadoALaVista[];
  /** `null` mientras no se haya pedido buscar en el texto. */
  readonly versiculos: readonly ResultadoALaVista[] | null;
  readonly alVerMas: (() => void) | null;
  /** Hay más de los que se traen. */
  readonly hayDemasiados: boolean;
  readonly buscando: boolean;
  readonly fallida: boolean;
  readonly alBuscar: () => void;
}

export interface PropsPantallaBusqueda {
  readonly escrito: string;
  readonly alEscribir: (texto: string) => void;
  /** Lo escrito da para buscar. */
  readonly seBusca: boolean;
  /** Se está abriendo lo propio. */
  readonly cargando?: boolean;
  readonly sinCargar?: CargaFallida | null;
  /** Cuánto se ha encontrado de lo propio. */
  readonly total: number;
  readonly grupos: readonly GrupoALaVista[];
  readonly biblia: BibliaALaVista | null;
  readonly ilegibles?: number;
  readonly alVolver?: (() => void) | undefined;
}

export function PantallaBusqueda({
  escrito,
  alEscribir,
  seBusca,
  cargando = false,
  sinCargar = null,
  total,
  grupos,
  biblia,
  ilegibles = 0,
  alVolver,
}: PropsPantallaBusqueda) {
  const { t } = useTranslation();
  const tema = useTema();
  const pasajes = biblia?.pasajes ?? [];

  return (
    <PantallaBase
      titulo={t('busqueda.titulo')}
      {...(alVolver === undefined ? {} : { alVolver })}
      bajoElTitulo={
        <CampoTexto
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
                <Icono nombre="cerrar" color={tema.colores.textoTenue} tamano={20} />
              </Pulsable>
            )
          }
        />
      }
    >
      <Desplazable separacion="lg">
        {!seBusca ? (
          <EstadoVacio icono="buscar" mensaje={t('busqueda.queSeBusca')}>
            <Texto nivel="nota" tono="tenue" style={{ textAlign: 'center', maxWidth: 300 }}>
              {t('busqueda.privacidad')}
            </Texto>
          </EstadoVacio>
        ) : (
          <>
            {pasajes.length === 0 ? null : (
              <Seccion titulo={t('busqueda.pasajes')}>
                <Filas resultados={pasajes} />
              </Seccion>
            )}

            <AvisoDeCarga carga={sinCargar} />
            {cargando ? (
              <Cargando mensaje={t('busqueda.preparando')} />
            ) : sinCargar !== null ? null : (
              <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
                {total === 0 ? t('busqueda.nada') : t('busqueda.encontrado', { count: total })}
              </Texto>
            )}

            {grupos.map(({ grupo, resultados, alVerMas }) => (
              <Seccion key={grupo} titulo={t(`busqueda.grupos.${grupo}`)}>
                <Filas resultados={resultados} />
                <VerMas
                  alVerMas={alVerMas}
                  etiqueta={t('busqueda.masEn', { grupo: t(`busqueda.grupos.${grupo}`) })}
                />
              </Seccion>
            ))}

            {biblia === null ? null : <EnLaBiblia biblia={biblia} />}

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

/** El lector de pantalla no ve de qué grupo es: se lo dice la etiqueta. */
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

function EnLaBiblia({ biblia }: { readonly biblia: BibliaALaVista }) {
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
        <Boton
          variante="secundario"
          icono="buscar"
          etiqueta={t('busqueda.biblia.buscar')}
          onPress={biblia.alBuscar}
        />
        <Texto nivel="nota" tono="tenue">
          {t(biblia.enElTelefono ? 'busqueda.biblia.aqui' : 'busqueda.biblia.seEnvia')}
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
    <Seccion titulo={t('busqueda.biblia.titulo')} descripcion={biblia.traduccion}>
      {dentro}
    </Seccion>
  );
}
