// Los pasajes a los que se vuelve al escribir. Tocar uno enseña dónde se citó, y lo abre.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { referenciaLegible } from '@shared/services/contenido/referencia';

import type { Pieza } from '../models/biblioteca';
import { pasajesQueVuelven } from '../use-cases/vistas';

const DE_UNA_VEZ = 20;

export interface PropsVistaDePasajes {
  readonly piezas: readonly Pieza[];
  /** Con la clave de `pasajesQueVuelven`. */
  readonly alVer: (clave: string) => void;
}

export function VistaDePasajes({ piezas, alVer }: PropsVistaDePasajes) {
  const { t } = useTranslation();
  const [cuantos, setCuantos] = useState(DE_UNA_VEZ);
  const pasajes = useMemo(() => pasajesQueVuelven(piezas), [piezas]);
  if (pasajes.length === 0) {
    return (
      <EstadoVacio
        icono="biblia"
        tinte="dorado"
        titulo={t('biblioteca.pasajes.vacioTitulo')}
        mensaje={t('biblioteca.pasajes.vacio')}
      />
    );
  }
  return (
    <Seccion titulo={t('biblioteca.pasajes.descripcion')}>
      <GrupoFilas>
        {pasajes.slice(0, cuantos).map(({ clave, pasaje, piezas: suyas }) => (
          <Fila
            key={clave}
            icono="biblia"
            tinte="azul"
            titulo={referenciaLegible(t, pasaje)}
            detalle={t('biblioteca.textos', { count: suyas.length })}
            alPulsar={() => alVer(clave)}
          />
        ))}
      </GrupoFilas>
      {pasajes.length <= cuantos ? null : (
        <Boton
          variante="texto"
          etiqueta={t('biblioteca.verMas')}
          onPress={() => setCuantos(cuantos + DE_UNA_VEZ)}
        />
      )}
    </Seccion>
  );
}
