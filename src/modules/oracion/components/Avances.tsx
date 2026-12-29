// Lo que ha ido pasando con una petición: el día delante, y lo último lo primero.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { diaDe, mesCorto } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { AvancePeticion } from '../models/peticion';

export function Avances({ avances }: { readonly avances: readonly AvancePeticion[] }) {
  const { i18n } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const hoy = diaDe(new Date().toISOString());
  return (
    <GrupoFilas>
      {avances.map(({ id, texto, creadoEn }) => {
        const dia = diaDe(creadoEn);
        return (
          <View
            key={id}
            accessible
            accessibilityLabel={`${legible(dia)}. ${texto}`}
            style={{
              flexDirection: 'row',
              gap: espaciado.md,
              paddingVertical: espaciado.md - 2,
            }}
          >
            <View style={{ alignItems: 'center', minWidth: 32 }}>
              <Texto
                nivel="subtitulo"
                serif
                tono="acento"
                maxFontSizeMultiplier={1.4}
                style={{ fontSize: 20, lineHeight: 22 }}
              >
                {Number(dia.slice(8))}
              </Texto>
              <Texto
                nivel="pie"
                tono="secundario"
                maxFontSizeMultiplier={1.4}
                style={{ textAlign: 'center' }}
              >
                {mesCorto(dia, i18n.language, hoy)}
              </Texto>
            </View>
            <Texto nivel="nota" style={{ flex: 1 }}>
              {texto}
            </Texto>
          </View>
        );
      })}
    </GrupoFilas>
  );
}
