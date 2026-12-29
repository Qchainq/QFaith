// Qué es el acompañante, qué no es y qué sale del teléfono, antes de la primera palabra.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

const PARTES = [
  { parte: 'estudiar', icono: 'biblia', tinte: 'azul' },
  { parte: 'autoridad', icono: 'oracion', tinte: 'arcilla' },
  { parte: 'envio', icono: 'privacidad', tinte: 'oliva' },
] as const satisfies readonly {
  readonly parte: string;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}[];

export interface PropsAntesDeEmpezar {
  readonly alPermitir: () => void;
  /** Se puede escribir sin dar el permiso: pedir ayuda no puede depender de él. */
  readonly alSeguirSinPermiso: () => void;
}

export function AntesDeEmpezar({ alPermitir, alSeguirSinPermiso }: PropsAntesDeEmpezar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <PantallaBase
      titulo={t('ia.titulo')}
      forma="centrada"
      enMedio={<View />}
      pie={
        <>
          <Boton etiqueta={t('ia.permitir')} onPress={alPermitir} />
          <Boton
            variante="texto"
            compacto
            etiqueta={t('ia.ahoraNo')}
            onPress={alSeguirSinPermiso}
          />
        </>
      }
    >
      <Desplazable separacion="lg">
        <View style={{ alignItems: 'center', gap: espaciado.md }}>
          <Ilustracion icono="conversacion" tamano="suelta" tinte="azul" />
          <Texto
            nivel="tituloPrincipal"
            serif
            accessibilityRole="header"
            style={{ textAlign: 'center', maxWidth: 300 }}
          >
            {t('ia.primeraVez.titulo')}
          </Texto>
        </View>
        <Superficie separacion="ml">
          {PARTES.map(({ parte, icono, tinte }) => (
            <View key={parte} style={{ flexDirection: 'row', gap: espaciado.md }}>
              <Emblema icono={icono} tinte={tinte} />
              <View style={{ flex: 1, gap: 2 }}>
                <Texto nivel="boton">{t(`ia.primeraVez.${parte}.titulo`)}</Texto>
                <Texto nivel="nota" tono="secundario">
                  {t(`ia.primeraVez.${parte}.texto`)}
                </Texto>
              </View>
            </View>
          ))}
        </Superficie>
      </Desplazable>
    </PantallaBase>
  );
}
