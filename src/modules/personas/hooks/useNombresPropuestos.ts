// Si se proponen los nombres que se escriben y no tienen ficha, y a quién buscar esta semana.
//
// Quien dice que no, no lo vuelve a ver hasta que se abra de nuevo la aplicación. Se guarda
// solo eso, y no los nombres: fuera de lo cifrado no puede quedar ninguno.
import { create } from 'zustand';

interface NombresPropuestos {
  readonly seProponen: boolean;
  dejarDeProponer(): void;
  readonly aQuienBuscar: boolean;
  dejarDeProponerAQuien(): void;
}

export const useNombresPropuestos = create<NombresPropuestos>((set) => ({
  seProponen: true,
  dejarDeProponer: () => set({ seProponen: false }),
  aQuienBuscar: true,
  dejarDeProponerAQuien: () => set({ aQuienBuscar: false }),
}));
