// Cómo de fuertes se ven los subrayados.
//
// Es de este teléfono y no de la cuenta: cuánto molesta un color depende de la pantalla y
// del brillo. No cambia lo subrayado, solo cómo se pinta, y vale para todo lo que ya había.
import * as AlmacenSeguro from 'expo-secure-store';
import { useEffect } from 'react';
import { create } from 'zustand';

import { rebajar } from '@shared/theme/contraste';
import { useTema } from '@shared/theme/ProveedorTema';

import type { EstiloSubrayado } from '../models/biblia';

const CLAVE = 'qfaith.subrayado_intensidad';
const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

/** De menos a más, en el orden en que se ofrecen. */
export const INTENSIDADES = ['suave', 'media', 'fuerte'] as const;
export type Intensidad = (typeof INTENSIDADES)[number];

/**
 * Qué parte del color se pone sobre la página. En oscuro, más: rebajados igual que en claro,
 * el amarillo y el coral se quedan en gris y no se sabe cuál es cuál.
 */
export const PARTE_DEL_COLOR: Readonly<
  Record<'claro' | 'oscuro', Readonly<Record<Intensidad, number>>>
> = {
  claro: { suave: 0.4, media: 0.7, fuerte: 1 },
  oscuro: { suave: 0.65, media: 0.85, fuerte: 1 },
};

/** Suave: lo que se viene a leer es el texto, y un color de más se nota en cada renglón. */
const DE_ENTRADA: Intensidad = 'suave';

interface EstadoIntensidad {
  readonly intensidad: Intensidad;
  /** Ya se sabe cuál es: se leyó, o se acaba de elegir. */
  readonly sabida: boolean;
}

export const useEstadoIntensidad = create<EstadoIntensidad>(() => ({
  intensidad: DE_ENTRADA,
  sabida: false,
}));

/** Lo que se eligió en este teléfono. Lo que no se entienda, como si no se hubiera elegido. */
async function cargar(): Promise<void> {
  const guardada = await AlmacenSeguro.getItemAsync(CLAVE, OPCIONES).catch(() => null);
  const intensidad = INTENSIDADES.find((una) => una === guardada) ?? DE_ENTRADA;
  // Mientras se leía se ha podido elegir otra.
  useEstadoIntensidad.setState((estado) => (estado.sabida ? estado : { intensidad, sabida: true }));
}

export function elegirIntensidad(intensidad: Intensidad): void {
  useEstadoIntensidad.setState({ intensidad, sabida: true });
  // Si no se puede guardar, vale hasta que se cierre la aplicación.
  void AlmacenSeguro.setItemAsync(CLAVE, intensidad, OPCIONES).catch(() => undefined);
}

export function useIntensidadDeSubrayado(): Intensidad {
  const { intensidad, sabida } = useEstadoIntensidad();
  useEffect(() => {
    if (!sabida) void cargar();
  }, [sabida]);
  return intensidad;
}

/** De qué color se pinta cada uno, con la intensidad elegida y en claro o en oscuro. */
export function useColorDeSubrayado(): (estilo: EstiloSubrayado) => string {
  const { colores, esOscuro } = useTema();
  const parte = PARTE_DEL_COLOR[esOscuro ? 'oscuro' : 'claro'][useIntensidadDeSubrayado()];
  // Rebajado y no translúcido: dos renglones translúcidos que se tocan dejan una raya más
  // oscura entre ellos.
  return (estilo) => rebajar(colores.subrayados[estilo], parte, colores.fondoElevado);
}
