// Que un trabajo largo no congele la pantalla.

/**
 * Se espera entre un paso y otro. Casi nunca hace nada: solo cede el turno cuando ya se
 * lleva un rato seguido, porque cederlo a cada paso tarda más que el propio trabajo.
 */
export function crearRespiro(cadaMs = 12): () => Promise<void> {
  let desde = Date.now();
  return async () => {
    if (Date.now() - desde < cadaMs) return;
    await new Promise<void>((seguir) => setTimeout(seguir, 0));
    desde = Date.now();
  };
}
