// Lo que se ha dicho en una conversación, de arriba abajo.
//
// Lo comparten la pantalla de hablar y la de releer lo de antes: la ayuda de una persona tiene
// que salir igual en las dos.
import { useMemo, type ReactElement } from 'react';
import { View } from 'react-native';

import { Lista } from '@shared/components/Lista';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Mensaje } from '../models/conversacion';
import { conAyudaAlLado } from '../use-cases/ayudaAlLado';
import { AyudaAlLado, Burbuja } from './Burbuja';

export type Dicho = Pick<Mensaje, 'id' | 'rol' | 'texto' | 'categoriaSeguridad' | 'cortada'>;

export interface PropsDichos {
  readonly dichos: readonly Dicho[];
  /** Algo que decir de uno, ya traducido. */
  readonly notaDe: (dicho: Dicho) => string | undefined;
  readonly alFinal?: ReactElement | null;
  /** En lugar de los mensajes, si no hay ninguno. */
  readonly siNoHay?: ReactElement | null;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alAvisar?: (() => void) | undefined;
}

export function Dichos({
  dichos,
  notaDe,
  alFinal = null,
  siNoHay = null,
  alLeer,
  alAvisar,
}: PropsDichos) {
  const { espaciado } = useTema();
  const conAyuda = useMemo(() => conAyudaAlLado(dichos), [dichos]);
  return (
    <Lista
      data={dichos}
      hastaAbajo={false}
      sigue="ultimo"
      separacion="md"
      keyExtractor={(dicho) => dicho.id}
      ListEmptyComponent={siNoHay}
      ListFooterComponent={
        alFinal === null ? null : <View style={{ marginTop: espaciado.md }}>{alFinal}</View>
      }
      renderItem={({ item }) => {
        const nota = notaDe(item);
        return (
          <View style={{ gap: espaciado.md }}>
            <Burbuja
              propia={item.rol === 'usuario'}
              texto={item.texto}
              esCrisis={item.categoriaSeguridad === 'crisis'}
              alLeer={alLeer}
              alAvisar={alAvisar}
              {...(nota === undefined ? {} : { nota })}
            />
            {conAyuda.has(item.id) ? <AyudaAlLado /> : null}
          </View>
        );
      }}
    />
  );
}
