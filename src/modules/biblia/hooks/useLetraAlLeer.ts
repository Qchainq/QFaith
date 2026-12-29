import { useAjustes, useGuardarAjustes } from '@modules/perfil/hooks/usePerfil';

/** Cuánto se agranda la letra al leer, y cómo cambiarlo. Va con la cuenta, como el tema. */
export function useLetraAlLeer(): readonly [number, (letra: number) => void] {
  const { data: ajustes } = useAjustes();
  const guardar = useGuardarAjustes();
  return [ajustes?.letraAlLeer ?? 1, (letraAlLeer) => guardar.mutate({ letraAlLeer })];
}
