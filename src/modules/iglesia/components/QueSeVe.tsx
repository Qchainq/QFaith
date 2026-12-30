// Qué ve de uno su iglesia, y qué no verá nunca.
//
// Se lee antes de unirse y no después. Quien lo duda merece saberlo antes de decidir.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { configuracion } from '@shared/constants/configuracion';
import { useTema } from '@shared/theme/ProveedorTema';

const LADOS = [
  { cual: 'si', icono: 'ver', tinte: 'oliva' },
  { cual: 'no', icono: 'privacidad', tinte: 'azul' },
] as const;

export function QueSeVe() {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    // Con la letra grande no caben una al lado de la otra: se ponen debajo.
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm + espaciado.xs }}>
      {LADOS.map(({ cual, icono, tinte }) => {
        const { color } = colores.tintes[tinte];
        return (
          <Superficie
            key={cual}
            tinte={tinte}
            relleno="md"
            separacion="sm"
            estilo={{ flexGrow: 1, flexBasis: 150 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
              <Icono nombre={icono} color={color} tamano={17} />
              <Texto nivel="boton" style={{ color, flexShrink: 1 }}>
                {t(`iglesia.queSeVe.${cual}.titulo`)}
              </Texto>
            </View>
            <Texto nivel="nota" style={{ color }}>
              {t(`iglesia.queSeVe.${cual}.texto`, {
                // Con él hay algo más que nunca ve.
                context: configuracion.acompanante ? 'conAcompanante' : '',
              })}
            </Texto>
          </Superficie>
        );
      })}
    </View>
  );
}
