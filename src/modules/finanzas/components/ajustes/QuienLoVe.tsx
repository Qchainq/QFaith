// Qué se guarda de las finanzas y quién puede verlo, dicho donde uno se lo pregunta.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const LO_QUE_SE_DICE = [
  ['nadie', 'privacidad'],
  ['queSeGuarda', 'guardado'],
  ['sinBanco', 'banco'],
  ['borrar', 'papelera'],
] as const satisfies readonly (readonly [string, NombreIcono])[];

export function QuienLoVe() {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <Seccion titulo={t('finanzas.ajustes.quienLoVe.titulo')}>
      <Superficie separacion="md">
        {LO_QUE_SE_DICE.map(([id, icono]) => (
          <View key={id} style={{ flexDirection: 'row', gap: espaciado.md }}>
            <View style={{ paddingTop: 2 }}>
              <Icono nombre={icono} color={colores.acento} tamano={20} />
            </View>
            <Texto style={{ flex: 1 }}>{t(`finanzas.ajustes.quienLoVe.${id}`)}</Texto>
          </View>
        ))}
      </Superficie>
    </Seccion>
  );
}
