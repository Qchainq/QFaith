// Lo que se ha escrito sobre la Biblia, junto. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import type { NotaBiblica } from '../models/biblia';

export interface PropsPantallaNotas {
  readonly notas: readonly NotaBiblica[];
  readonly ilegibles?: number;
  readonly cargando?: boolean;
  readonly error?: boolean;
  readonly trayendoMas?: boolean;
  /** Las más antiguas no han llegado. */
  readonly sinMas?: CargaFallida | null;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alAbrir: (nota: NotaBiblica) => void;
  readonly alLlegarAlFinal: () => void;
  readonly alReintentar: () => void;
  readonly alVolver: () => void;
}

export function PantallaNotas({
  notas,
  ilegibles = 0,
  cargando = false,
  error = false,
  trayendoMas = false,
  sinMas = null,
  sitio,
  alAbrir,
  alLlegarAlFinal,
  alReintentar,
  alVolver,
}: PropsPantallaNotas) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();
  const base = { titulo: t('biblia.misNotas'), alVolver };

  if (cargando) return <PantallaBase {...base} mensajeCargando={t('comun.cargando')} />;
  if (error) {
    return (
      <PantallaBase {...base}>
        <ErrorDePantalla alReintentar={alReintentar} />
      </PantallaBase>
    );
  }

  return (
    <PantallaBase {...base}>
      <Lista
        testID="lista-notas"
        data={notas}
        sitio={sitio}
        keyExtractor={({ id }) => id}
        onEndReachedThreshold={0.5}
        onEndReached={alLlegarAlFinal}
        ListHeaderComponent={
          ilegibles === 0 ? null : (
            <View style={{ marginBottom: tema.espaciado.md }}>
              <Aviso texto={t('biblia.notas.ilegibles', { count: ilegibles })} />
            </View>
          )
        }
        ListFooterComponent={
          trayendoMas ? (
            <Texto nivel="nota" tono="secundario">
              {t('comun.cargando')}
            </Texto>
          ) : sinMas === null ? null : (
            <View style={{ marginTop: tema.espaciado.md }}>
              <AvisoDeCarga carga={sinMas} />
            </View>
          )
        }
        // Si las hay y no se pueden abrir, no se puede decir que no hay ninguna.
        ListEmptyComponent={
          ilegibles > 0 ? null : <EstadoVacio icono="diario" mensaje={t('biblia.notas.ninguna')} />
        }
        renderItem={({ item }) => {
          const pasaje = referenciaLegible(t, item);
          return (
            <TarjetaPulsable etiqueta={pasaje} alPulsar={() => alAbrir(item)}>
              <Texto nivel="subtitulo">{pasaje}</Texto>
              <Texto nivel="nota" tono="tenue">
                {legible(diaDe(item.actualizadaEn))}
              </Texto>
              <Texto nivel="texto" tono="secundario" numberOfLines={4}>
                {item.texto}
              </Texto>
            </TarjetaPulsable>
          );
        }}
      />
    </PantallaBase>
  );
}
