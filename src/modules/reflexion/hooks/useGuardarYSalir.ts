// Guardar lo escrito y salir, por ese orden.
//
// No se sale hasta que la pantalla sabe que ya no queda nada por guardar: si no, preguntaría si
// se quiere perder lo que se acaba de guardar. Ni mientras sigue en marcha: entonces no se deja
// salir a nadie, y se quedaría abierta sin decir nada.
import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

import type { Formulario } from '@modules/borradores/hooks/useFormulario';
import { useIntento, type Intento } from '@shared/errores/fallos';

export interface GuardarYSalir extends Pick<Intento, 'error' | 'enMarcha'> {
  readonly guardar: () => void;
}

export function useGuardarYSalir<V extends object>(
  { valores, sinGuardar, asentar }: Pick<Formulario<V>, 'valores' | 'sinGuardar' | 'asentar'>,
  /** Devuelve el identificador de la entrada del diario. */
  alGuardar: (valores: V) => Promise<string>,
  alTerminar: (entradaId: string | null) => void,
): GuardarYSalir {
  const { error, enMarcha, intentar } = useIntento(valores);
  const [guardada, setGuardada] = useState<string | null>(null);
  useEffect(() => {
    if (guardada === null || sinGuardar || enMarcha) return;
    // Una sola vez, aunque quien la monta la deje puesta.
    setGuardada(null);
    alTerminar(guardada);
  }, [guardada, sinGuardar, enMarcha, alTerminar]);
  return {
    error,
    enMarcha,
    guardar: () => {
      Keyboard.dismiss();
      void intentar(async () => {
        const id = await alGuardar(valores);
        await asentar(valores);
        setGuardada(id);
      }, 'errores.guardar');
    },
  };
}
