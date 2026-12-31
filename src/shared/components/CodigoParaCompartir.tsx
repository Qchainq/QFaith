// Un código, en grande, y cómo hacérselo llegar a alguien: por donde se quiera, o copiado.
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { compartirTexto, copiarTexto } from '@shared/services/compartir/texto';
import { useTema } from '@shared/theme/ProveedorTema';

/** Todo ya traducido por quien llama. */
export interface PropsCodigoParaCompartir {
  readonly codigo: string;
  readonly rotulo: string;
  /** Lo que recibe la otra persona, con el código dentro y qué hacer con él. */
  readonly mensaje: string;
  readonly compartir: string;
  readonly copiar: string;
  readonly copiado: string;
  /** Para quién vale. */
  readonly nota?: string;
}

export function CodigoParaCompartir({
  codigo,
  rotulo,
  mensaje,
  compartir,
  copiar,
  copiado: yaCopiado,
  nota,
}: PropsCodigoParaCompartir) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { error, enMarcha, intentar } = useIntento();
  const [copiado, setCopiado] = useState(false);

  return (
    <Superficie separacion="md">
      <View style={{ alignItems: 'center', gap: espaciado.xs }}>
        <Texto nivel="etiqueta" style={{ textAlign: 'center' }}>
          {rotulo}
        </Texto>
        <Texto
          nivel="tituloSecundario"
          serif
          selectable
          style={{ textAlign: 'center', color: colores.acento }}
        >
          {codigo}
        </Texto>
        {nota === undefined ? null : (
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
            {nota}
          </Texto>
        )}
      </View>
      <Boton
        icono="compartir"
        etiqueta={compartir}
        deshabilitado={enMarcha}
        onPress={() => void intentar(() => compartirTexto(mensaje), 'errores.generico')}
      />
      <Boton
        variante="texto"
        compacto
        icono={copiado ? 'hecho' : 'copiar'}
        etiqueta={copiado ? yaCopiado : copiar}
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
