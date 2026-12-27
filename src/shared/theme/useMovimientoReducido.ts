// Si el teléfono tiene puesto «reducir movimiento».
//
// Se escucha una sola vez para toda la aplicación: hay decenas de cosas que se
// pueden pulsar en cada pantalla, y cada una preguntaría por su cuenta.
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

let reducido = false;
let escuchando = false;
const oyentes = new Set<() => void>();

function anotar(valor: boolean): void {
  if (valor === reducido) return;
  reducido = valor;
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  if (!escuchando) {
    escuchando = true;
    AccessibilityInfo.addEventListener('reduceMotionChanged', anotar);
    // Si no se puede saber, se anima: es lo que hace el resto del teléfono.
    void AccessibilityInfo.isReduceMotionEnabled().then(anotar, () => undefined);
  }
  return () => oyentes.delete(avisar);
}

export const useMovimientoReducido = (): boolean =>
  useSyncExternalStore(
    suscribir,
    () => reducido,
    () => reducido,
  );
