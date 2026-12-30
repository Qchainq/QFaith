// «Continuar con Apple» y «Continuar con Google», debajo del formulario.
//
// Los dos ocupan lo mismo, y el de Apple va primero y lo pinta el sistema: son sus normas
// para poder ofrecerlo.
import * as Apple from 'expo-apple-authentication';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ALTO_BOTON, Boton } from '@shared/components/Boton';
import { MarcaDeGoogle } from '@shared/components/dibujos/MarcaDeGoogle';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Puerta } from '../use-cases/entrarPorPuerta';

export interface PropsOtrasPuertas {
  readonly puertas: readonly Puerta[];
  /** Por la que se está entrando ahora. */
  readonly entrandoPor: Puerta | null;
  readonly deshabilitado: boolean;
  readonly alEntrar: (puerta: Puerta) => void;
}

export function OtrasPuertas({ puertas, entrandoPor, deshabilitado, alEntrar }: PropsOtrasPuertas) {
  const { t } = useTranslation();
  const { colores, espaciado, esOscuro } = useTema();
  if (puertas.length === 0) return null;

  const inactivo = deshabilitado || entrandoPor !== null;
  const raya = <View style={{ flex: 1, height: 1, backgroundColor: colores.separador }} />;

  return (
    <View style={{ gap: espaciado.sm + espaciado.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
        {raya}
        <Texto nivel="nota" tono="secundario">
          {t('autenticacion.puertas.o')}
        </Texto>
        {raya}
      </View>

      {puertas.map((puerta) =>
        puerta === 'apple' ? (
          <View
            key={puerta}
            pointerEvents={inactivo ? 'none' : 'auto'}
            // El botón del sistema no se puede apagar: se atenúa como los demás.
            style={{ opacity: inactivo ? 0.5 : 1 }}
          >
            <Apple.AppleAuthenticationButton
              buttonType={Apple.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={
                esOscuro
                  ? Apple.AppleAuthenticationButtonStyle.WHITE
                  : Apple.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={ALTO_BOTON / 2}
              style={{ height: ALTO_BOTON }}
              accessibilityLabel={t('autenticacion.puertas.conApple')}
              accessibilityState={{ disabled: inactivo, busy: entrandoPor === puerta }}
              onPress={() => {
                if (!inactivo) alEntrar(puerta);
              }}
            />
          </View>
        ) : (
          <Boton
            key={puerta}
            variante="secundario"
            etiqueta={t('autenticacion.puertas.conGoogle')}
            marca={<MarcaDeGoogle />}
            deshabilitado={inactivo}
            cargando={entrandoPor === puerta}
            onPress={() => alEntrar(puerta)}
          />
        ),
      )}

      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t('autenticacion.puertas.queSaben')}
      </Texto>
    </View>
  );
}
