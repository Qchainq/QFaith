// Qué es el acompañante, qué no es y qué sale del teléfono, antes de la primera palabra.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import type { NombreIcono } from '@shared/components/Icono';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { letraSinPartir, Texto } from '@shared/components/Texto';
import { medidaDe } from '@shared/theme/dimensiones';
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

const ANCHO_DEL_TITULO = 300;

export interface PropsAntesDeEmpezar {
  readonly alPermitir: () => void;
  /** Se puede escribir sin dar el permiso: pedir ayuda no puede depender de él. */
  readonly alSeguirSinPermiso: () => void;
}

export function AntesDeEmpezar({ alPermitir, alSeguirSinPermiso }: PropsAntesDeEmpezar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { width, height } = useWindowDimensions();
  const titulo = t('ia.primeraVez.titulo');
  const sitio = Math.min(ANCHO_DEL_TITULO, medidaDe(width, height).anchoDeContenido);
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
            maxFontSizeMultiplier={letraSinPartir(titulo, 'tituloPrincipal', sitio)}
            style={{ textAlign: 'center', maxWidth: ANCHO_DEL_TITULO }}
          >
            {titulo}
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
