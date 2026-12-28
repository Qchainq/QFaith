// Lista del Diario.
//
// Es una pantalla tonta a propósito: pide los datos al hook y pinta. No sabe
// que existe una base local, ni un motor, ni Supabase.
//
// Cubre los cuatro estados que exige la definición de terminado: cargando,
// vacío, error y con contenido.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import type { Encima } from '@shared/components/CapaEncima';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Insignia } from '@shared/components/Insignia';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { masSinTraer } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { CalendarioDelDiario } from '../components/CalendarioDelDiario';
import { EtiquetasDelDiario } from '../components/EtiquetasDelDiario';
import { unirPaginas, useEntradasDiario } from '../hooks/useDiario';
import type { EntradaEnLista } from '../models/entradaDiario';
import type { Filtro } from '../models/filtro';

export interface PropsPantallaDiario {
  /** Lo único que se está viendo. Sin él, todo. */
  readonly filtro?: Filtro | null;
  readonly alFiltrar: (filtro: Filtro | null) => void;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (entrada: EntradaEnLista) => void;
  /** Lleva a la búsqueda. */
  readonly alBuscar?: (() => void) | undefined;
}

export function PantallaDiario({
  filtro = null,
  alFiltrar,
  sitio,
  alCrear,
  alAbrir,
  alBuscar,
}: PropsPantallaDiario) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();
  const consulta = useEntradasDiario(filtro);
  const [eligiendo, setEligiendo] = useState<Filtro['por'] | null>(null);

  if (consulta.isPending && filtro === null) {
    return <PantallaBase titulo={t('diario.titulo')} mensajeCargando={t('diario.cargando')} />;
  }

  if (consulta.isLoadingError) {
    return (
      <PantallaBase titulo={t('diario.titulo')}>
        <ErrorDePantalla alReintentar={() => void consulta.refetch()} />
      </PantallaBase>
    );
  }

  const { entradas, ilegibles, total } = unirPaginas(consulta.data?.pages ?? []);
  const sinMas = masSinTraer(consulta);

  const filtrar = (nuevo: Filtro): void => {
    setEligiendo(null);
    alFiltrar(nuevo);
  };
  const queSeVe =
    filtro === null ? null : filtro.por === 'dia' ? legible(filtro.dia) : filtro.nombre;
  const encima: Record<Filtro['por'], Omit<Encima, 'alCerrar'>> = {
    dia: {
      titulo: t('diario.calendario.titulo'),
      contenido: (
        <CalendarioDelDiario
          elegido={filtro?.por === 'dia' ? filtro.dia : null}
          alElegir={(dia) => filtrar({ por: 'dia', dia })}
        />
      ),
    },
    etiqueta: {
      titulo: t('diario.etiquetas.titulo'),
      contenido: (
        <EtiquetasDelDiario
          elegida={filtro?.por === 'etiqueta' ? filtro.clave : null}
          alElegir={({ clave, nombre }) => filtrar({ por: 'etiqueta', clave, nombre })}
        />
      ),
    },
  };

  return (
    <PantallaBase
      titulo={t('diario.titulo')}
      descripcion={t('diario.descripcion')}
      accion={{ etiqueta: t('diario.nueva'), icono: 'diario', alPulsar: alCrear }}
      encima={
        eligiendo === null ? null : { ...encima[eligiendo], alCerrar: () => setEligiendo(null) }
      }
      bajoElTitulo={
        // Sin nada escrito no hay nada que buscar.
        total === 0 && filtro === null ? null : (
          // Desde el principio: lo que se está viendo es lo primero.
          <Fichas key={queSeVe} enLinea>
            {queSeVe === null ? null : (
              <Ficha
                etiqueta={queSeVe}
                nombre={t('diario.verTodo', { filtro: queSeVe })}
                elegida
                conAspa
                alPulsar={() => alFiltrar(null)}
              />
            )}
            {alBuscar === undefined ? null : (
              <Ficha icono="buscar" etiqueta={t('diario.buscar')} alPulsar={alBuscar} />
            )}
            <Ficha
              icono="calendario"
              etiqueta={t('diario.calendario.titulo')}
              alPulsar={() => setEligiendo('dia')}
            />
            <Ficha
              icono="etiqueta"
              etiqueta={t('diario.etiquetas.titulo')}
              alPulsar={() => setEligiendo('etiqueta')}
            />
          </Fichas>
        )
      }
    >
      <Lista
        // Otra cosa que ver es otra lista, que empieza por arriba.
        key={queSeVe}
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
        ListEmptyComponent={
          consulta.isPending ? null : (
            <EstadoVacio
              icono="diario"
              mensaje={t(
                filtro === null
                  ? 'diario.sinEntradas'
                  : filtro.por === 'dia'
                    ? 'diario.calendario.sinNada'
                    : 'diario.etiquetas.sinNada',
              )}
            />
          )
        }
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
              {item.etiquetas.length === 0 ? null : (
                <Texto nivel="nota" tono="tenue" numberOfLines={1}>
                  {item.etiquetas.join(' · ')}
                </Texto>
              )}
            </TarjetaPulsable>
          )
        }
      />
    </PantallaBase>
  );
}
