// De qué es. Salen antes las que más usa, y las demás se piden: veinte fichas de golpe no ayudan a
// encontrar una.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { useTema } from '@shared/theme/ProveedorTema';

import { useNombres } from '../hooks/useNombres';
import { useEnFinanzas } from '../services/contextoFinanzas';
import { aspectoDeCategoria } from './aspecto';

/** Las que se ven sin pedir más. */
const A_LA_VISTA = 8;
/** De cuántos movimientos se aprende cuáles usa: los de los últimos meses de casi todo el mundo. */
const DE_CUANTOS = 200;

export interface PropsElegirCategoria {
  readonly de: 'ingreso' | 'gasto';
  readonly valor: string | null;
  readonly alElegir: (categoria: string) => void;
  /** Las que no tienen sentido aquí: las que ya tienen su línea en un presupuesto. */
  readonly menos?: readonly string[];
  /** Ya traducido. Si no, «Categoría». */
  readonly titulo?: string;
}

export function ElegirCategoria({ de, valor, alElegir, menos = [], titulo }: PropsElegirCategoria) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas } = useEnFinanzas();
  const { categoriasDe, deCategoria } = useNombres();
  const [todas, setTodas] = useState(false);

  // Una vez al abrir: que cambien de sitio bajo el dedo sería peor que no ordenarlas.
  const usadas = useMemo(() => {
    const veces = new Map<string, number>();
    for (const { tipo, categoria } of finanzas.movimientos.slice(0, DE_CUANTOS)) {
      if (tipo === de && categoria !== null) veces.set(categoria, (veces.get(categoria) ?? 0) + 1);
    }
    return veces;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [de]);
  const hay = categoriasDe(de)
    .filter((una) => !menos.includes(una))
    .map((una, i) => ({ una, i }))
    .sort((a, b) => (usadas.get(b.una) ?? 0) - (usadas.get(a.una) ?? 0) || a.i - b.i)
    .map(({ una }) => una);
  const vistas = todas || hay.length <= A_LA_VISTA + 1 ? hay : hay.slice(0, A_LA_VISTA);
  // La puesta se ve siempre, aunque sea de las otras o ya no se ofrezca.
  const conLaPuesta = valor === null || vistas.includes(valor) ? vistas : [valor, ...vistas];

  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={titulo ?? t('finanzas.elegir.categoria')} />
      <Fichas>
        {conLaPuesta.map((una) => (
          <Ficha
            key={una}
            etiqueta={deCategoria(una)}
            icono={aspectoDeCategoria(una).icono}
            elegida={una === valor}
            alPulsar={() => alElegir(una)}
          />
        ))}
        {vistas.length === hay.length ? null : (
          <Ficha
            suelta
            accion
            icono="mas"
            etiqueta={t('finanzas.elegir.masCategorias')}
            alPulsar={() => setTodas(true)}
          />
        )}
      </Fichas>
    </View>
  );
}
