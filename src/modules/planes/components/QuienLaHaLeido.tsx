// Quién ha leído una lectura del grupo, y el ánimo que ha dejado.
//
// Solo lo bueno, y solo de quien ha querido contarlo. No se dice de cuántas personas, para que
// nadie pueda restar: lo que falta no se enseña a nadie, ni a quien organiza.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { tinteDePersona } from '@modules/iglesia/components/PersonaDeIglesia';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Monograma } from '@shared/components/Monograma';
import { Rotulo } from '@shared/components/Rotulo';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { ANIMOS, type Animo } from '@shared/services/supabase/repositorioLecturaEnGrupo';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import type { QuienLaHaLeido as Alguien } from '../models/loDelGrupo';

/** Más redondeles no dicen más. */
const SE_VEN = 5;
const SE_PISAN = 10;

export interface PropsQuienLaHaLeido {
  readonly personas: readonly Alguien[];
  /** La que toca hoy, u otra: se dice de otra manera. */
  readonly esLaDeHoy: boolean;
  readonly hoy: string;
}

export function QuienLaHaLeido({ personas, esLaDeHoy, hoy }: PropsQuienLaHaLeido) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const frases = useFrasesDelGrupo(hoy);
  const otras = personas.filter(({ soyYo }) => !soyYo);
  const conAnimo = ANIMOS.flatMap((animo) => {
    const quienes = otras.filter((una) => una.animo === animo);
    return quienes.length === 0 ? [] : [{ animo, quienes }];
  });

  if (otras.length === 0) {
    return (
      <Superficie>
        <Texto tono="secundario">
          {t(`planes.grupo.quienes.${personas.length === 0 ? 'nadie' : 'soloTu'}`)}
        </Texto>
      </Superficie>
    );
  }
  return (
    <Superficie separacion="md">
      <View style={{ alignItems: 'flex-start', gap: espaciado.sm }}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={{ flexDirection: 'row' }}>
            {otras.slice(0, SE_VEN).map(({ usuarioId, nombre }, i) => (
              <View
                key={usuarioId}
                style={{
                  marginLeft: i === 0 ? 0 : -SE_PISAN,
                  borderRadius: radios.completo,
                  // El borde es de la tarjeta: parece que uno tapa al otro.
                  borderWidth: 2,
                  borderColor: colores.fondoElevado,
                }}
              >
                <Monograma nombre={nombre} tinte={tinteDePersona(nombre)} />
              </View>
            ))}
          </View>
        </View>
        <Texto>
          {t(`planes.grupo.quienes.${esLaDeHoy ? 'hoy' : 'otra'}`, {
            count: otras.length,
            nombres: frases.nombres(otras),
          })}
        </Texto>
      </View>
      {conAnimo.length === 0 ? null : (
        <View style={{ gap: espaciado.sm }}>
          {conAnimo.map(({ animo, quienes }) => (
            <View
              key={animo}
              accessible
              style={{
                paddingLeft: espaciado.md,
                borderLeftWidth: 3,
                borderLeftColor: colores.tintes.dorado.vivo,
              }}
            >
              <Texto serif>{t(`planes.grupo.animo.${animo}`)}</Texto>
              <Texto nivel="nota" tono="secundario">
                {frases.nombres(quienes)}
              </Texto>
            </View>
          ))}
        </View>
      )}
    </Superficie>
  );
}

export interface PropsElegirAnimo {
  readonly elegido: Animo | null;
  readonly trabajando: boolean;
  /** Con `null` se quita. */
  readonly alElegir: (animo: Animo | null) => void;
}

/** De una lista cerrada: no es un chat, y así nadie tiene que pensar qué decir. */
export function ElegirAnimo({ elegido, trabajando, alElegir }: PropsElegirAnimo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={t('planes.grupo.animo.titulo')} />
      <Fichas>
        {ANIMOS.map((animo) => (
          <Ficha
            key={animo}
            etiqueta={t(`planes.grupo.animo.${animo}`)}
            elegida={animo === elegido}
            deshabilitada={trabajando}
            alPulsar={() => alElegir(animo === elegido ? null : animo)}
          />
        ))}
      </Fichas>
    </View>
  );
}
