// Elegir traducción y libro. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Libro, Traduccion } from '../models/biblia';

export interface PropsPantallaLibros {
  readonly traducciones: readonly Traduccion[];
  readonly traduccionActiva: Traduccion | null;
  readonly libros: readonly Libro[];
  readonly cargando?: boolean;
  readonly error?: boolean;
  readonly alElegirTraduccion: (traduccion: Traduccion) => void;
  readonly alAbrirLibro: (libro: Libro) => void;
  readonly alReintentar?: () => void;
}

export function PantallaLibros({
  traducciones,
  traduccionActiva,
  libros,
  cargando = false,
  error = false,
  alElegirTraduccion,
  alAbrirLibro,
  alReintentar,
}: PropsPantallaLibros) {
  const { t } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return (
      <PantallaBase titulo={t('biblia.titulo')} mensajeCargando={t('biblia.cargandoLibros')} />
    );
  }

  if (error) {
    return (
      <PantallaBase titulo={t('biblia.titulo')}>
        <ErrorDePantalla
          mensaje={t('biblia.sinConexion')}
          {...(alReintentar === undefined ? {} : { alReintentar })}
        />
      </PantallaBase>
    );
  }

  if (traduccionActiva === null) {
    return (
      <PantallaBase titulo={t('biblia.titulo')}>
        {traducciones.length === 0 ? (
          <EstadoVacio icono="biblia" mensaje={t('biblia.sinTraducciones')} />
        ) : (
          <Seccion titulo={t('biblia.elegirTraduccion')}>
            <GrupoFilas>
              {traducciones.map((traduccion) => (
                <Fila
                  key={traduccion.id}
                  icono="biblia"
                  titulo={traduccion.nombre}
                  alPulsar={() => alElegirTraduccion(traduccion)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
      </PantallaBase>
    );
  }

  return (
    <PantallaBase titulo={traduccionActiva.nombre}>
      <Lista
        data={libros}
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
            >
              <Superficie relleno="md" separacion="xs">
                <Texto nivel="subtitulo" numberOfLines={1}>
                  {item.nombre}
                </Texto>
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
