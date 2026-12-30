// Proveedor del tema. Resuelve claro u oscuro según lo que haya elegido la
// persona o, si no eligió, según el sistema, y expone los tokens a toda la
// aplicación.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useEstadoApariencia } from '@shared/state/estadoApariencia';

import {
  coloresClaro,
  coloresDeAtril,
  coloresOscuro,
  cristal,
  escena,
  espaciado,
  movimiento,
  radios,
  tipografia,
  type NombreBoton,
  type NombreTono,
  type TemaColores,
} from './tokens';
import { BOTON_DEL_TONO, coloresDelTono, coloresSobreElTono } from './tono';

export interface Tema {
  readonly esOscuro: boolean;
  /** El del módulo en el que se está. */
  readonly tono: NombreTono;
  /** De qué color es el botón principal aquí. */
  readonly boton: NombreBoton;
  /** La loma de abajo de la cabecera: la llevan las pantallas de la cuenta. */
  readonly conOla: boolean;
  /** Se está encima de una cabecera de color, donde lo elegido es blanco. */
  readonly enLaCabecera: boolean;
  readonly colores: TemaColores;
  /** Los de la pantalla, también encima de la cabecera: un campo es blanco igual. */
  readonly delCampo: TemaColores;
  readonly escena: typeof escena;
  readonly espaciado: typeof espaciado;
  readonly radios: typeof radios;
  readonly tipografia: typeof tipografia;
  readonly movimiento: typeof movimiento;
  readonly cristal: typeof cristal;
}

const ContextoTema = createContext<Tema | undefined>(undefined);

export function ProveedorTema({ children }: { readonly children: ReactNode }) {
  const delSistema = useColorScheme();
  const elegido = useEstadoApariencia((estado) => estado.tema);
  const esOscuro = (elegido === 'system' ? delSistema : elegido) === 'dark';

  const tema = useMemo<Tema>(
    () => ({
      esOscuro,
      tono: 'marino',
      boton: BOTON_DEL_TONO.marino,
      conOla: true,
      enLaCabecera: false,
      colores: esOscuro ? coloresOscuro : coloresClaro,
      delCampo: esOscuro ? coloresOscuro : coloresClaro,
      escena,
      espaciado,
      radios,
      tipografia,
      movimiento,
      cristal,
    }),
    [esOscuro],
  );

  return <ContextoTema.Provider value={tema}>{children}</ContextoTema.Provider>;
}

export function useTema(): Tema {
  const tema = useContext(ContextoTema);
  if (tema === undefined) {
    throw new Error('useTema debe usarse dentro de ProveedorTema');
  }
  return tema;
}

export interface PropsProveedorTono {
  readonly tono: NombreTono;
  readonly conOla?: boolean;
  readonly children: ReactNode;
}

/** Todo lo de dentro es de un módulo, y lleva su color. */
export function ProveedorTono({ tono, conOla = false, children }: PropsProveedorTono) {
  const tema = useTema();
  const propio = useMemo<Tema>(() => {
    const base = tema.esOscuro ? coloresOscuro : coloresClaro;
    const colores = coloresDelTono(base, tono, tema.esOscuro);
    return {
      ...tema,
      tono,
      boton: BOTON_DEL_TONO[tono],
      conOla,
      enLaCabecera: false,
      colores,
      delCampo: colores,
    };
  }, [tema, tono, conOla]);
  return <ContextoTema.Provider value={propio}>{children}</ContextoTema.Provider>;
}

export interface PropsProveedorAtril {
  /** Da el sol, o hay mucha luz: letra oscura sobre blanco. */
  readonly claro: boolean;
  readonly children: ReactNode;
}

/** Lo que se lee al hablar en público. Tiene su claro y su oscuro, vaya como vaya lo demás. */
export function ProveedorAtril({ claro, children }: PropsProveedorAtril) {
  const tema = useTema();
  const propio = useMemo<Tema>(() => {
    const colores = coloresDeAtril[claro ? 'claro' : 'oscuro'];
    return { ...tema, esOscuro: !claro, enLaCabecera: false, colores, delCampo: colores };
  }, [tema, claro]);
  return <ContextoTema.Provider value={propio}>{children}</ContextoTema.Provider>;
}

/** Todo lo de dentro va encima de la cabecera del módulo. */
export function SobreLaCabecera({ children }: { readonly children: ReactNode }) {
  const tema = useTema();
  const encima = useMemo<Tema>(
    () => ({
      ...tema,
      enLaCabecera: true,
      colores: coloresSobreElTono(tema.colores, tema.tono),
    }),
    [tema],
  );
  return <ContextoTema.Provider value={encima}>{children}</ContextoTema.Provider>;
}
