// El código de una iglesia, en grande, y cómo hacérselo llegar a alguien.
//
// La invitación dice qué aplicación es y qué hacer con el código: quien la recibe puede no
// saber nada de esto. Con el código se pide entrar, y alguien de la iglesia contesta.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Rotulo } from '@shared/components/Rotulo';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { compartirTexto, copiarTexto } from '@shared/services/compartir/texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsCodigoDeIglesia {
  readonly nombre: string;
  readonly codigo: string;
}

export function CodigoDeIglesia({ nombre, codigo }: PropsCodigoDeIglesia) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { error, enMarcha, intentar } = useIntento();
  const [copiado, setCopiado] = useState(false);

  return (
    <Superficie separacion="md">
      <View style={{ alignItems: 'center', gap: espaciado.xs }}>
        <Rotulo texto={t('iglesia.invitar.codigo')} />
        <Texto
          nivel="tituloSecundario"
          serif
          selectable
          style={{ textAlign: 'center', color: colores.acento }}
        >
          {codigo}
        </Texto>
      </View>
      <Boton
        icono="compartir"
        etiqueta={t('iglesia.invitar.compartir')}
        deshabilitado={enMarcha}
        onPress={() =>
          void intentar(
            () => compartirTexto(t('iglesia.invitar.mensaje', { nombre, codigo })),
            'errores.generico',
          )
        }
      />
      <Boton
        variante="texto"
        compacto
        icono={copiado ? 'hecho' : 'copiar'}
        etiqueta={t(copiado ? 'iglesia.invitar.copiado' : 'iglesia.invitar.copiar')}
        deshabilitado={enMarcha}
        onPress={() =>
          void intentar(async () => {
            await copiarTexto(codigo);
            setCopiado(true);
          }, 'errores.generico')
        }
      />
      {error === null ? null : (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {t(error)}
        </Texto>
      )}
    </Superficie>
  );
}
