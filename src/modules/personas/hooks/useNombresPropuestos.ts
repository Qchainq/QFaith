// Si se proponen los nombres que se escriben y no tienen ficha.
//
// Quien dice que no, no los vuelve a ver hasta que se abra de nuevo la aplicación. Se guarda
// solo eso, y no los nombres: fuera de lo cifrado no puede quedar ninguno.
import { create } from 'zustand';

interface NombresPropuestos {
  readonly seProponen: boolean;
  dejarDeProponer(): void;
}

export const useNombresPropuestos = create<NombresPropuestos>((set) => ({
  seProponen: true,
  dejarDeProponer: () => set({ seProponen: false }),
}));
