// Un botón que, antes de hacer algo sin vuelta atrás, cuenta qué va a pasar.
//
// La pregunta sale en su sitio y no en una ventana del sistema: una ventana se
// quedaría por encima del bloqueo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

/** Todo ya traducido por quien llama. */
export interface PropsBotonConPregunta {
  readonly etiqueta: string;
  readonly pregunta: string;
  readonly confirmar: string;
  readonly alConfirmar: () => void;
  readonly deshabilitado?: boolean;
}

export function BotonConPregunta({
  etiqueta,
  pregunta,
  confirmar,
  alConfirmar,
  deshabilitado = false,
}: PropsBotonConPregunta) {
  const { t } = useTranslation();
  const tema = useTema();
  const [preguntando, setPreguntando] = useState(false);

  if (!preguntando) {
    return (
      <Boton
        variante="texto"
        destructivo
        etiqueta={etiqueta}
        onPress={() => setPreguntando(true)}
        deshabilitado={deshabilitado}
      />
    );
  }

  return (
    <View style={{ gap: tema.espaciado.sm }}>
      <Texto nivel="nota" accessibilityLiveRegion="polite">
        {pregunta}
      </Texto>
      <Boton
        variante="secundario"
        destructivo
        etiqueta={confirmar}
        onPress={() => {
          setPreguntando(false);
          alConfirmar();
        }}
      />
      <Boton
        variante="texto"
        etiqueta={t('comun.cancelar')}
        onPress={() => setPreguntando(false)}
      />
    </View>
  );
}
