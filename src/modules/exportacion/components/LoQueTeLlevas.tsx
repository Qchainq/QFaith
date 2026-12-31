// Qué va en la copia y cuánto hay de cada cosa.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ASPECTO_DE_CONTENIDO, type Aspecto } from '@shared/components/aspectoDeContenido';
import { Emblema } from '@shared/components/Emblema';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Grupo, LoQueVa } from '../models/loQueTeLlevas';

const ASPECTO: Readonly<Record<Grupo, Aspecto>> = {
  agenda: ASPECTO_DE_CONTENIDO.agenda_items,
  reuniones: ASPECTO_DE_CONTENIDO.encounters,
  personas: ASPECTO_DE_CONTENIDO.people,
  acompanamiento: ASPECTO_DE_CONTENIDO.accompaniment_records,
  predicaciones: ASPECTO_DE_CONTENIDO.teachings,
  diario: ASPECTO_DE_CONTENIDO.journal_entries,
  oracion: ASPECTO_DE_CONTENIDO.prayers,
  habitos: ASPECTO_DE_CONTENIDO.habits,
  metas: ASPECTO_DE_CONTENIDO.goals,
  finanzas: ASPECTO_DE_CONTENIDO.finance_records,
  memorial: ASPECTO_DE_CONTENIDO.memorials,
  biblia: ASPECTO_DE_CONTENIDO.bible_notes,
  sermones: ASPECTO_DE_CONTENIDO.sermon_notes,
  planes: ASPECTO_DE_CONTENIDO.user_reading_plans,
  pulso: ASPECTO_DE_CONTENIDO.spiritual_pulses,
  ia: ASPECTO_DE_CONTENIDO.ai_conversations,
  archivos: ASPECTO_DE_CONTENIDO.private_media,
};

export function LoQueTeLlevas({ lista }: { readonly lista: readonly LoQueVa[] }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <Superficie separacion="md" relleno="md">
      <Texto nivel="boton" accessibilityRole="header">
        {t('exportacion.loQueTeLlevas')}
      </Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: espaciado.md }}>
        {lista.map(({ grupo, cuantos }) => {
          const nombre = t(`exportacion.grupos.${grupo}.nombre`);
          const cuenta = t(`exportacion.grupos.${grupo}.cuantos`, { count: cuantos });
          return (
            <View
              key={grupo}
              accessible
              accessibilityLabel={`${nombre}: ${cuenta}`}
              style={{
                // Dos por línea, y una si la letra es grande.
                flexGrow: 1,
                flexBasis: '45%',
                minWidth: 136,
                flexDirection: 'row',
                alignItems: 'center',
                gap: espaciado.sm + 2,
              }}
            >
              <Emblema {...ASPECTO[grupo]} />
              <View style={{ flex: 1 }}>
                <Texto nivel="etiqueta">{nombre}</Texto>
                <Texto nivel="pie" tono="secundario">
                  {cuenta}
                </Texto>
              </View>
            </View>
          );
        })}
        {/* Con un número impar, la última no se estira a lo ancho. */}
        {lista.length % 2 === 0 ? null : (
          <View style={{ flexGrow: 1, flexBasis: '45%', minWidth: 136 }} />
        )}
      </View>
      <Texto nivel="pie" tono="secundario">
        {t('exportacion.tambien')}
      </Texto>
    </Superficie>
  );
}
