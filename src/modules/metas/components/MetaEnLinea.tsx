// Una meta en una línea: por qué se quiere, cuánto lleva y su barra. Sin nada hecho no hay barra:
// una vacía parecería algo que falta.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { CALLADO } from '@shared/components/dibujos/adornos';
import { Emblema } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { ProveedorTono, useTema } from '@shared/theme/ProveedorTema';

import type { MetaContada } from '../use-cases/avance';
import { frasesDeMeta } from '../use-cases/frases';
import { ASPECTO_DE_META } from './aspecto';

export interface PropsMetaEnLinea {
  readonly contada: MetaContada;
  readonly alAbrir: () => void;
}

export function MetaEnLinea({ contada, alAbrir }: PropsMetaEnLinea) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const { meta, avance, estado } = contada;
  const { icono, tono } = ASPECTO_DE_META[meta.clase];
  const { nombre, avance: lleva, paraOir } = frasesDeMeta(t, i18n.language, contada);
  const parte =
    avance.llego || estado === 'cumplida'
      ? 1
      : Math.min(1, avance.hecho / Math.max(1, avance.cuanto));
  const porque = meta.porque.trim();
  return (
    <Pulsable
      onPress={alAbrir}
      accessibilityLabel={paraOir}
      {...(porque === '' ? {} : { accessibilityHint: porque })}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        paddingVertical: espaciado.sm + espaciado.xs,
      }}
    >
      <Emblema icono={icono} tinte={tono} />
      <View style={{ flex: 1, gap: espaciado.xs }}>
        <Texto nivel="boton">{nombre}</Texto>
        {porque === '' ? null : (
          <Texto nivel="nota" serif tono="secundario" numberOfLines={2}>
            {porque}
          </Texto>
        )}
        {parte === 0 ? null : (
          // Ya lo dice el nombre de la línea entera.
          <View {...CALLADO} style={{ marginTop: 2 }}>
            <ProveedorTono tono={tono}>
              <BarraDeProgreso etiqueta={nombre} parte={parte} />
            </ProveedorTono>
          </View>
        )}
        {lleva === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {lleva}
          </Texto>
        )}
      </View>
      <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
    </Pulsable>
  );
}
