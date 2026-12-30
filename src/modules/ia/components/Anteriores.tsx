// Las conversaciones que ya hay, para abrir una.
import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Lista } from '@shared/components/Lista';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Conversacion } from '../models/conversacion';

export interface PropsAnteriores {
  readonly conversaciones: readonly Conversacion[];
  readonly alAbrir: (id: string) => void;
  /** Encima de todas. */
  readonly antes?: ReactNode;
  /** En lugar de ellas, si no hay ninguna. */
  readonly siNoHay?: ReactElement | null;
}

export function Anteriores({
  conversaciones,
  alAbrir,
  antes = null,
  siNoHay = null,
}: PropsAnteriores) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  return (
    <Lista
      data={conversaciones}
      hastaAbajo={false}
      separacion="sm"
      keyExtractor={({ id }) => id}
      alPrincipio={
        antes === null && conversaciones.length === 0 ? undefined : (
          <View style={{ gap: espaciado.lg }}>
            {antes}
            {conversaciones.length === 0 ? null : (
              <Texto nivel="subtitulo" accessibilityRole="header">
                {t('ia.anteriores')}
              </Texto>
            )}
          </View>
        )
      }
      ListEmptyComponent={siNoHay}
      renderItem={({ item: { id, titulo, actualizadaEn } }) => (
        <TarjetaPulsable etiqueta={titulo} alPulsar={() => alAbrir(id)}>
          <Texto nivel="boton" numberOfLines={2}>
            {titulo}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {fechaBreve(diaDe(actualizadaEn), i18n.language, diaDe(new Date().toISOString()))}
          </Texto>
        </TarjetaPulsable>
      )}
    />
  );
}
