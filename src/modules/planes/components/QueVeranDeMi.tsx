// Qué verán de uno las demás personas del grupo, antes de entrar en él. Tres líneas, y la
// última es la que más importa.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const LINEAS = [
  { cual: 'nombre', icono: 'persona', tinte: 'oliva' },
  { cual: 'avance', icono: 'ver', tinte: 'dorado' },
  { cual: 'nunca', icono: 'privacidad', tinte: 'azul' },
] as const satisfies readonly { cual: string; icono: NombreIcono; tinte: string }[];

/** @param iglesia De cuál es, o `null` si no es de ninguna. */
export function QueVeranDeMi({ iglesia }: { readonly iglesia: string | null }) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <Seccion titulo={t('planes.grupo.queVeran.titulo')}>
      <Superficie separacion="md">
        {LINEAS.map(({ cual, icono, tinte }) => (
          <View
            key={cual}
            accessible
            style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md - 2 }}
          >
            <Icono nombre={icono} color={colores.tintes[tinte].color} tamano={20} />
            <Texto style={{ flex: 1 }}>
              {cual === 'nombre' && iglesia === null
                ? t('planes.grupo.queVeran.nombreElegido')
                : t(`planes.grupo.queVeran.${cual}`, { iglesia })}
            </Texto>
          </View>
        ))}
      </Superficie>
    </Seccion>
  );
}
