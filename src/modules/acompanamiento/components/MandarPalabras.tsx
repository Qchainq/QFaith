// Hacerle llegar las palabras de despedida a quien no participa desde su aplicación: por donde
// hablen siempre, o copiadas. Se ve entero lo que va a salir, porque está justo encima.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Pareja } from '@shared/components/Pareja';
import { useIntento } from '@shared/errores/fallos';
import { compartirTexto, copiarTexto } from '@shared/services/compartir/texto';

import { useRepasarLoQueLeLlega } from '../hooks/useRepasarLoQueLeLlega';

export function MandarPalabras({ texto }: { readonly texto: string }) {
  const { t } = useTranslation();
  const { error, enMarcha, intentar } = useIntento();
  const repasar = useRepasarLoQueLeLlega();
  const [copiado, setCopiado] = useState<string | null>(null);
  const yaCopiado = copiado === texto;
  return (
    <>
      <Pareja>
        <Boton
          variante="secundario"
          compacto
          icono="enviar"
          etiqueta={t('acompanamiento.proceso.palabras.mandar')}
          deshabilitado={enMarcha}
          onPress={() =>
            void intentar(async () => {
              await repasar(texto);
              await compartirTexto(texto);
            }, 'errores.generico')
          }
        />
        <Boton
          variante="secundario"
          compacto
          icono={yaCopiado ? 'hecho' : 'copiar'}
          etiqueta={t(`acompanamiento.proceso.palabras.${yaCopiado ? 'copiadas' : 'copiar'}`)}
          deshabilitado={enMarcha}
          onPress={() =>
            void intentar(async () => {
              await repasar(texto);
              await copiarTexto(texto);
              setCopiado(texto);
            }, 'errores.generico')
          }
        />
      </Pareja>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
    </>
  );
}
