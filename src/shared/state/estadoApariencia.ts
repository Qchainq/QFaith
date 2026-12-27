// El tema que se está usando.
//
// Es global porque lo necesita el proveedor del tema, que envuelve también las
// pantallas de antes de entrar. Quién lo elige es la persona, en sus ajustes; de
// ahí llega (ver `aplicarPreferencias`).
//
// No se le pide al sistema que cambie él de tema: eso afectaría también a lo que
// no es nuestro, y volver a «el del sistema» dependería de que nos devolviera el
// suyo.
import { create } from 'zustand';

export type TemaElegido = 'system' | 'light' | 'dark';

interface EstadoApariencia {
  readonly tema: TemaElegido;
  elegirTema(tema: TemaElegido): void;
}

export const useEstadoApariencia = create<EstadoApariencia>((set) => ({
  tema: 'system',
  elegirTema: (tema) => set({ tema }),
}));
