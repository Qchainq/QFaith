// El campo de la contraseña, que se puede ver mientras se escribe.
//
// No es solo comodidad. La contraseña cierra el contenido: quien la escriba mal
// al elegirla y no se dé cuenta no podrá abrirlo en otro teléfono. Verla una vez
// evita más fallos que pedirla dos veces a ciegas.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { CampoTexto, type PropsCampoTexto } from '@shared/components/CampoTexto';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsCampoContrasena extends Omit<
  PropsCampoTexto,
  'accesorio' | 'secureTextEntry' | 'multiline' | 'textContentType' | 'autoComplete'
> {
  /** Si se está eligiendo, el teléfono puede proponer una y guardarla. */
  readonly nueva?: boolean;
}

export function CampoContrasena({ nueva = false, ...resto }: PropsCampoContrasena) {
  const { t } = useTranslation();
  const tema = useTema();
  const [aLaVista, setALaVista] = useState(false);

  return (
    <CampoTexto
      autoCapitalize="none"
      autoCorrect={false}
      textContentType={nueva ? 'newPassword' : 'password'}
      autoComplete={nueva ? 'new-password' : 'current-password'}
      {...resto}
      secureTextEntry={!aLaVista}
      accesorio={
        <Pulsable
          accessibilityLabel={t(aLaVista ? 'comun.ocultarContrasena' : 'comun.verContrasena')}
          onPress={() => setALaVista(!aLaVista)}
          estiloInterior={styles.boton}
        >
          <Icono
            nombre={aLaVista ? 'ocultar' : 'ver'}
            color={tema.colores.textoSecundario}
            tamano={tema.tipografia.escala.subtitulo.tamano}
          />
        </Pulsable>
      }
    />
  );
}

const styles = StyleSheet.create({
  boton: {
    width: AREA_TACTIL_MINIMA,
    height: AREA_TACTIL_MINIMA,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
