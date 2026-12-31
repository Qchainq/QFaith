// Un botón que, antes de hacer algo sin vuelta atrás, cuenta qué va a pasar.
//
// La pregunta sale en su sitio y no en una ventana del sistema: una ventana se
// quedaría por encima del bloqueo. Suele estar al final de la pantalla, así que se trae a la
// vista: si no, parece que el botón ha desaparecido.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Tramo } from '@shared/components/Desplazable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

/** Todo ya traducido por quien llama. */
export interface PropsBotonConPregunta {
  readonly etiqueta: string;
  readonly pregunta: string;
  readonly confirmar: string;
  readonly alConfirmar: () => void;
  /** Otra manera de hacerlo, si la hay: borrar algo, o solo una parte. */
  readonly oTambien?: {
    readonly etiqueta: string;
    readonly alPulsar: () => void;
  };
  readonly deshabilitado?: boolean;
}

export function BotonConPregunta({
  etiqueta,
  pregunta,
  confirmar,
  alConfirmar,
  oTambien,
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
    <Tramo seTrae style={{ gap: tema.espaciado.sm }}>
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
      {oTambien === undefined ? null : (
        <Boton
          variante="secundario"
          destructivo
          etiqueta={oTambien.etiqueta}
          onPress={() => {
            setPreguntando(false);
            oTambien.alPulsar();
          }}
        />
      )}
      <Boton
        variante="texto"
        etiqueta={t('comun.cancelar')}
        onPress={() => setPreguntando(false)}
      />
    </Tramo>
  );
}
