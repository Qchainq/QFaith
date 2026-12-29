// Los colores de cada módulo, y los de lo que va encima de una cabecera de color.
//
// Los componentes piden `acento` o `textoPrincipal` y no saben dónde están: es el sitio
// el que cambia lo que eso significa. Así una ficha es la misma en el Diario, en Oración
// y dentro de una cabecera, y no hay que decírselo en cada pantalla.
import type { NombreBoton, NombreTono, TemaColores } from './tokens';

/**
 * De qué color es lo que se pulsa en cada módulo. El dorado no se lee sobre blanco: ahí se
 * pulsa en azul.
 */
export const BOTON_DEL_TONO: Readonly<Record<NombreTono, NombreBoton>> = {
  marino: 'azul',
  azul: 'azul',
  oliva: 'oliva',
  arcilla: 'arcilla',
  dorado: 'azul',
};

/** Texto que se toca y mancha de lo elegido, en los dos módulos que no van en azul. */
const PROPIOS = {
  claro: {
    oliva: { acento: '#4E5F2A', relleno: '#56682F' },
    arcilla: { acento: '#A33E22', relleno: '#B5482D' },
  },
  oscuro: {
    oliva: { acento: '#BFD08F', relleno: '#63763A' },
    arcilla: { acento: '#F2A68C', relleno: '#BE573C' },
  },
} as const;

export function coloresDelTono(
  base: TemaColores,
  tono: NombreTono,
  esOscuro: boolean,
): TemaColores {
  if (tono !== 'oliva' && tono !== 'arcilla') return base;
  const propios = PROPIOS[esOscuro ? 'oscuro' : 'claro'][tono];
  return { ...base, ...propios, tintes: { ...base.tintes, acento: base.tintes[tono] } };
}

/** Lo que va dentro de una cabecera de color: claro sobre hondo, y lo elegido en blanco. */
export function coloresSobreElTono(base: TemaColores, tono: NombreTono): TemaColores {
  const { sobre, sobreSecundario, cristal, cristalBorde } = base.tonos[tono];
  return {
    ...base,
    textoPrincipal: sobre,
    textoSecundario: sobreSecundario,
    textoTenue: sobreSecundario,
    acento: sobre,
    relleno: '#FFFFFF',
    sobreRelleno: '#14223D',
    ficha: cristal,
    fichaBorde: cristalBorde,
    fichaSombra: '0px 4px 12px rgba(0, 0, 0, 0.10)',
    pista: cristal,
    pistaBorde: cristalBorde,
    separador: cristalBorde,
  };
}
