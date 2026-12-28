// Lista del Diario.
//
// Es una pantalla tonta a propósito: pide los datos al hook y pinta. No sabe
// que existe una base local, ni un motor, ni Supabase.
//
// Cubre los cuatro estados que exige la definición de terminado: cargando,
// vacío, error y con contenido.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Insignia } from '@shared/components/Insignia';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { masSinTraer } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { EntradaEnLista } from '../models/entradaDiario';
import { unirPaginas, useEntradasDiario } from '../hooks/useDiario';

export interface PropsPantallaDiario {
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (entrada: EntradaEnLista) => void;
}

export function PantallaDiario({ sitio, alCrear, alAbrir }: PropsPantallaDiario) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();
  const consulta = useEntradasDiario();

  if (consulta.isPending) {
    return <PantallaBase titulo={t('diario.titulo')} mensajeCargando={t('diario.cargando')} />;
  }

  if (consulta.isLoadingError) {
    return (
      <PantallaBase titulo={t('diario.titulo')}>
        <ErrorDePantalla alReintentar={() => void consulta.refetch()} />
      </PantallaBase>
    );
  }

  const { entradas, ilegibles } = unirPaginas(consulta.data.pages);
  const sinMas = masSinTraer(consulta);

  return (
    <PantallaBase
      titulo={t('diario.titulo')}
      descripcion={t('diario.descripcion')}
      accion={{ etiqueta: t('diario.nueva'), icono: 'diario', alPulsar: alCrear }}
    >
      <Lista
        testID="lista-diario"
        data={entradas}
        sitio={sitio}
        keyExtractor={(entrada) => entrada.id}
        // La lista llega por páginas: cada entrada hay que descifrarla, y
        // hacerlo con todas al abrir la pantalla dejaba esperando a quien
        // lleva años escribiendo. Se pide la siguiente al llegar abajo.
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (consulta.hasNextPage && !consulta.isFetchingNextPage) {
            void consulta.fetchNextPage();
          }
        }}
        ListHeaderComponent={
          ilegibles > 0 ? (
            // No se esconden: a quien le falte una entrada le corresponde saberlo.
            <View style={{ marginBottom: tema.espaciado.md }}>
              <Aviso texto={t('diario.ilegibles', { count: ilegibles })} />
            </View>
          ) : null
        }
        ListFooterComponent={
          consulta.isFetchingNextPage ? (
            <Texto nivel="nota" tono="secundario">
              {t('diario.cargando')}
            </Texto>
          ) : sinMas === null ? null : (
            <View style={{ marginTop: tema.espaciado.md }}>
              <AvisoDeCarga carga={sinMas} />
            </View>
          )
        }
        ListEmptyComponent={<EstadoVacio icono="diario" mensaje={t('diario.sinEntradas')} />}
        renderItem={({ item }) =>
          item.cerrada === true ? (
            <TarjetaPulsable
              etiqueta={t('arca.entrada', { fecha: legible(item.fecha) })}
              alPulsar={() => alAbrir(item)}
            >
              <Texto nivel="nota" tono="tenue">
                {legible(item.fecha)}
              </Texto>
              <Texto nivel="subtitulo" tono="secundario">
                {t('arca.enLista')}
              </Texto>
            </TarjetaPulsable>
          ) : (
            <TarjetaPulsable etiqueta={item.titulo} alPulsar={() => alAbrir(item)}>
              <Texto nivel="nota" tono="tenue">
                {legible(item.fecha)}
              </Texto>
              <Texto nivel="subtitulo">{item.titulo}</Texto>
              <Texto nivel="texto" tono="secundario" numberOfLines={2}>
                {item.cuerpo}
              </Texto>
              <View style={{ marginTop: tema.espaciado.sm }}>
                <Insignia tinte="acento" texto={t(`diario.tipos.${item.tipo}`)} />
              </View>
            </TarjetaPulsable>
          )
        }
      />
    </PantallaBase>
  );
}
