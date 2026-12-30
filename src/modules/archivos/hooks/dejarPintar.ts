/**
 * Deja que se pinte lo último antes de ocupar el hilo: cifrar y descifrar una nota larga
 * dura lo bastante para que, sin esto, no se viera ni que ha empezado.
 */
export const dejarPintar = (): Promise<void> => new Promise((seguir) => setTimeout(seguir, 50));
