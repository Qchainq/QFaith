// Un avance propio, y quién lo puede leer.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDiaDicho } from '../../hooks/useDeDos';
import type { AvancePropio } from '../../models/registros';

/** Lo largo se abre para leerlo entero. */
const RENGLONES = 4;

export function FilaDeAvance({
  avance: { texto, dia, compartido },
  quien,
  enPausa,
  yaNoVe = false,
  hoy,
  alPulsar,
}: {
  readonly avance: Pick<AvancePropio, 'texto' | 'dia' | 'compartido'>;
  readonly quien: string;
  readonly enPausa: boolean;
  /** Ha terminado: ya no lo ve nadie más. */
  readonly yaNoVe?: boolean;
  readonly hoy: string;
  /** Sin esto solo se lee, y entero. */
  readonly alPulsar?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const dicho = useDiaDicho(hoy);
  const paraQuien =
    !compartido || yaNoVe
      ? t('miProceso.avances.soloTuyo')
      : enPausa
        ? t('miProceso.avances.enPausa', { quien })
        : t('miProceso.avances.compartido', { quien });
  const cuerpo = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm,
        paddingVertical: espaciado.sm + espaciado.xs,
      }}
    >
      <View style={{ flex: 1, gap: espaciado.xs }}>
        <Texto {...(alPulsar === undefined ? {} : { numberOfLines: RENGLONES })}>{texto}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm - 2 }}>
          <Icono
            nombre={compartido && !enPausa && !yaNoVe ? 'ver' : 'privacidad'}
            color={colores.textoSecundario}
            tamano={16}
          />
          <Texto nivel="nota" tono="secundario" style={{ flex: 1 }}>
            {`${dicho(dia)} · ${paraQuien}`}
          </Texto>
        </View>
      </View>
      {alPulsar === undefined ? null : (
        <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
      )}
    </View>
  );
  return alPulsar === undefined ? (
    <View accessible>{cuerpo}</View>
  ) : (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={texto}
      accessibilityHint={`${dicho(dia)}. ${paraQuien}`}
    >
      {cuerpo}
    </Pulsable>
  );
}
