// Pedirle compañía a alguien con un mensaje ya empezado.
//
// Cuando cuesta, lo que más cuesta es la primera frase. Lo que sale de aquí es ese texto y
// nada de lo que la persona haya escrito en la aplicación; a quién, y con qué palabras al
// final, se decide en el menú del teléfono.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { useIntento } from '@shared/errores/fallos';
import { compartirTexto } from '@shared/services/compartir/texto';

export interface PropsEscribirAAlguien {
  /** Donde es estrecho y se parte en dos líneas, el dibujo se queda lejos de lo que dice. */
  readonly estrecho?: boolean;
  /** Inyectable para las pruebas. */
  readonly enviar?: (texto: string) => Promise<void>;
}

export function EscribirAAlguien({
  estrecho = false,
  enviar = compartirTexto,
}: PropsEscribirAAlguien) {
  const { t } = useTranslation();
  const { error, intentar } = useIntento();
  return (
    <>
      <Boton
        color="arcilla"
        {...(estrecho ? {} : { icono: 'enviar' as const })}
        etiqueta={t('ayuda.ahora.escribir')}
        accessibilityHint={t('ayuda.ahora.escribirAyuda')}
        onPress={() =>
          void intentar(() => enviar(t('ayuda.ahora.mensaje')), 'ayuda.ahora.sinEscribir')
        }
      />
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </>
  );
}
