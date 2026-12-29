// Lo que se puede hacer mientras se escribe, siempre a la vista: poner una foto, decir de
// qué sermón se habla y ver quién va a poder leerlo.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ORIGENES } from '@modules/archivos/components/Adjuntos';
import type { AdjuntosDelFormulario } from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsBarraDeEscritura {
  readonly adjuntos?: Pick<AdjuntosDelFormulario, 'alAnadir' | 'anadiendo'> | undefined;
  /** Sin él, ya hay uno puesto. */
  readonly alEnlazarSermon?: (() => void) | undefined;
  readonly enArca: boolean;
  readonly arcaAbierta: boolean;
  readonly alVerArca: () => void;
}

export function BarraDeEscritura({
  adjuntos,
  alEnlazarSermon,
  enArca,
  arcaAbierta,
  alVerArca,
}: PropsBarraDeEscritura) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 56,
        paddingHorizontal: espaciado.sm,
        borderRadius: radios.xl,
        backgroundColor: colores.ficha,
        boxShadow: colores.sombraFlotante,
      }}
    >
      {adjuntos === undefined
        ? null
        : ORIGENES.map(({ deDonde, icono }) => (
            <Accion
              key={deDonde}
              icono={icono}
              etiqueta={t(`archivos.origen.${deDonde}`)}
              inactiva={adjuntos.anadiendo}
              alPulsar={() => adjuntos.alAnadir(deDonde)}
            />
          ))}
      {alEnlazarSermon === undefined ? null : (
        <Accion
          icono="sermones"
          etiqueta={t('sermones.enlace.enlazar')}
          alPulsar={alEnlazarSermon}
        />
      )}
      <Pulsable
        onPress={alVerArca}
        accessibilityLabel={t(enArca ? 'arca.enLista' : 'diario.soloTu')}
        accessibilityHint={t('arca.ver')}
        accessibilityState={{ expanded: arcaAbierta }}
        estilo={{ flex: 1 }}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: espaciado.sm - 2,
          paddingHorizontal: espaciado.sm,
        }}
      >
        <Icono
          nombre={enArca ? 'seguridad' : 'privacidad'}
          color={enArca ? colores.acento : colores.textoSecundario}
          tamano={14}
        />
        <Texto
          nivel="pie"
          tono={enArca ? 'acento' : 'secundario'}
          numberOfLines={2}
          style={{ flexShrink: 1 }}
        >
          {t(enArca ? 'diario.enElArca' : 'diario.soloTu')}
        </Texto>
      </Pulsable>
    </View>
  );
}

function Accion({
  icono,
  etiqueta,
  inactiva = false,
  alPulsar,
}: {
  readonly icono: NombreIcono;
  readonly etiqueta: string;
  readonly inactiva?: boolean;
  readonly alPulsar: () => void;
}) {
  const { colores } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={inactiva}
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: inactiva, busy: inactiva }}
      estiloInterior={{
        width: AREA_TACTIL_MINIMA,
        height: AREA_TACTIL_MINIMA,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: inactiva ? 0.45 : 1,
      }}
    >
      <Icono nombre={icono} color={colores.textoPrincipal} tamano={20} />
    </Pulsable>
  );
}
