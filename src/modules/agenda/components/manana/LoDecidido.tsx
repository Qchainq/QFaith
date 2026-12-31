// Lo que se acaba de decidir, en una línea, y cómo volver atrás.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Decision } from '../../use-cases/organizar/decidir';
import { useParaElDia } from '../aspecto';

/** «Queda para mañana», «La hace Rosa», «Hecha». */
export function useLoDecidido(hoy: string): (decision: Decision) => string {
  const { t } = useTranslation();
  const paraElDia = useParaElDia(hoy);
  return (decision) => {
    if (decision.que === 'pasar') {
      return t('agenda.organizar.repasar.queda.pasar', { paraCuando: paraElDia(decision.a) });
    }
    return t(
      `agenda.organizar.repasar.queda.${decision.que}`,
      decision.que === 'encargar' ? { quien: decision.quien } : {},
    );
  };
}

export interface PropsLoDecidido {
  /** De qué. Se lee en voz alta en «Deshacer». */
  readonly de: string;
  /** Se escribe también, porque lo suyo ya no se está viendo. */
  readonly conSuNombre?: boolean;
  readonly decision: Decision;
  readonly hoy: string;
  readonly ocupado: boolean;
  readonly alDeshacer: () => void;
}

export function LoDecidido({
  de,
  conSuNombre = false,
  decision,
  hoy,
  ocupado,
  alDeshacer,
}: PropsLoDecidido) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const comoQueda = useLoDecidido(hoy)(decision);
  const apilado = esLetraGrande(useWindowDimensions().fontScale);
  return (
    <View
      style={{
        flexDirection: apilado ? 'column' : 'row',
        alignItems: apilado ? 'flex-start' : 'center',
        gap: apilado ? 0 : espaciado.sm,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.sm,
          flex: apilado ? undefined : 1,
        }}
      >
        <Icono nombre="hecho" color={colores.exito} tamano={18} />
        <View accessible accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
          {conSuNombre ? (
            <Texto nivel="etiqueta" numberOfLines={1}>
              {de}
            </Texto>
          ) : null}
          <Texto nivel="nota" tono="secundario">
            {comoQueda}
          </Texto>
        </View>
      </View>
      <Boton
        compacto
        variante="texto"
        icono="atrasar"
        etiqueta={t('agenda.organizar.repasar.deshacer')}
        accessibilityLabel={t('agenda.organizar.repasar.deshacerNombre', { titulo: de })}
        deshabilitado={ocupado}
        onPress={alDeshacer}
      />
    </View>
  );
}
