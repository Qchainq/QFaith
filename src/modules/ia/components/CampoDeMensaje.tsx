// Donde se escribe lo que se va a preguntar, con el botón de enviar dentro.
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Keyboard, View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCampoDeMensaje {
  readonly texto: string;
  readonly pensando: boolean;
  readonly demasiadoLargo: boolean;
  readonly alEscribir: (texto: string) => void;
  readonly alEnviar: () => void;
}

const LADO = 42;

export function CampoDeMensaje({
  texto,
  pensando,
  demasiadoLargo,
  alEscribir,
  alEnviar,
}: PropsCampoDeMensaje) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const inactivo = pensando || demasiadoLargo || texto.trim().length === 0;
  return (
    <CampoTexto
      etiqueta={t('ia.campoMensaje')}
      placeholder={t('ia.campoMensaje')}
      value={texto}
      onChangeText={alEscribir}
      enPildora="sinIcono"
      multiline
      lineas={1}
      // Está fijo encima del teclado: sin un tope no dejaría ver la conversación.
      lineasComoMucho={6}
      deshabilitado={pensando}
      {...(demasiadoLargo ? { error: t('ia.errores.largo') } : {})}
      accesorio={
        <Pulsable
          onPress={() => {
            // Con el teclado puesto casi no queda sitio para leer la respuesta.
            Keyboard.dismiss();
            alEnviar();
          }}
          disabled={inactivo}
          accessibilityLabel={t(pensando ? 'ia.pensando' : 'ia.enviar')}
          accessibilityState={{ disabled: inactivo, busy: pensando }}
          hitSlop={(AREA_TACTIL_MINIMA - LADO) / 2}
          estilo={{ marginRight: espaciado.xs + 1 }}
          estiloInterior={{
            width: LADO,
            height: LADO,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: LADO / 2,
            opacity: inactivo && !pensando ? 0.5 : 1,
          }}
        >
          <Relleno color="azul" />
          {pensando ? (
            <ActivityIndicator size="small" color={colores.botones.azul.texto} />
          ) : (
            <View>
              <Icono nombre="enviar" color={colores.botones.azul.texto} tamano={20} />
            </View>
          )}
        </Pulsable>
      }
    />
  );
}
