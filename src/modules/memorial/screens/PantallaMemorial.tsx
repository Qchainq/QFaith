// Cronología del Memorial. Pantalla pura.
//
// Se agrupa por años porque así se lee: «lo de 2025», «lo de 2024». Los
// memoriales sin fecha van en su propio tramo al final, nunca repartidos en
// un año que nadie eligió.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Insignia } from '@shared/components/Insignia';
import { Lista } from '@shared/components/Lista';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Memorial } from '../models/memorial';
import type { TramoCronologia } from '../use-cases/gestionMemoriales';

export interface PropsPantallaMemorial {
  readonly tramos: readonly TramoCronologia[];
  readonly ilegibles: number;
  readonly soloFavoritos: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (memorial: Memorial) => void;
  readonly alAlternarFavorito: (id: string) => void;
  readonly alFiltrar: (soloFavoritos: boolean) => void;
}

export function PantallaMemorial({
  tramos,
  ilegibles,
  soloFavoritos,
  fallo = null,
  cargando = false,
  sitio,
  alCrear,
  alAbrir,
  alAlternarFavorito,
  alFiltrar,
}: PropsPantallaMemorial) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();

  if (cargando) {
    return <PantallaBase titulo={t('memorial.titulo')} mensajeCargando={t('memorial.cargando')} />;
  }

  return (
    <PantallaBase
      titulo={t('memorial.titulo')}
      descripcion={t('memorial.descripcion')}
      fallo={fallo}
      accion={{ etiqueta: t('memorial.nuevo'), icono: 'memorial', alPulsar: alCrear }}
    >
      <Lista
        separacion="lg"
        data={tramos}
        sitio={sitio}
        keyExtractor={(tramo) => tramo.ano ?? 'sin-fecha'}
        ListHeaderComponent={
          <View style={{ gap: tema.espaciado.md, marginBottom: tema.espaciado.md }}>
            {ilegibles > 0 ? <Aviso texto={t('memorial.ilegibles', { count: ilegibles })} /> : null}
            <Opciones
              opciones={[
                { valor: 'todos', etiqueta: t('memorial.todos') },
                { valor: 'favoritos', etiqueta: t('memorial.favoritos') },
              ]}
              valor={soloFavoritos ? 'favoritos' : 'todos'}
              alElegir={(valor) => alFiltrar(valor === 'favoritos')}
            />
          </View>
        }
        ListEmptyComponent={
          <EstadoVacio icono="memorial" tinte="dorado" mensaje={t('memorial.sinMemoriales')} />
        }
        renderItem={({ item: tramo }) => (
          <View style={{ gap: tema.espaciado.sm + tema.espaciado.xs }}>
            <Texto nivel="tituloSecundario" espiritual tono="secundario">
              {tramo.ano ?? t('memorial.sinFecha')}
            </Texto>

            {tramo.memoriales.map((memorial) => (
              <Superficie key={memorial.id} separacion="sm">
                <Pulsable
                  accessibilityLabel={memorial.titulo}
                  onPress={() => alAbrir(memorial)}
                  estiloInterior={{ gap: tema.espaciado.xs }}
                >
                  {memorial.ocurrioEl === null ? null : (
                    <Texto nivel="nota" tono="tenue">
                      {legible(memorial.ocurrioEl)}
                    </Texto>
                  )}
                  <Texto nivel="subtitulo">{memorial.titulo}</Texto>
                  <Texto nivel="texto" tono="secundario" numberOfLines={3}>
                    {memorial.relato}
                  </Texto>
                  {memorial.peticionId === null ? null : (
                    <View style={{ marginTop: tema.espaciado.xs }}>
                      <Insignia tinte="dorado" texto={t('memorial.desdeOracion')} />
                    </View>
                  )}
                </Pulsable>

                <Boton
                  variante={memorial.favorito ? 'secundario' : 'texto'}
                  icono="suscripcion"
                  etiqueta={
                    memorial.favorito ? t('memorial.quitarFavorito') : t('memorial.marcarFavorito')
                  }
                  onPress={() => alAlternarFavorito(memorial.id)}
                />
              </Superficie>
            ))}
          </View>
        )}
      />
    </PantallaBase>
  );
}
