// Elegir la moneda por su nombre: «COP» a secas no se lo dice a todo el mundo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { MONEDAS, type Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsListaDeMonedas {
  readonly valor: Moneda;
  readonly alElegir: (moneda: Moneda) => void;
  /** Todas a la vista desde el principio. */
  readonly enteras?: boolean;
}

/** Las primeras son las que más se usan (`MONEDAS`). */
const A_LA_VISTA = 4;
const SENAL = 20;

export function ListaDeMonedas({ valor, alElegir, enteras = false }: PropsListaDeMonedas) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const [todas, setTodas] = useState(enteras);
  // La puesta se ve siempre, aunque no sea de las primeras.
  const vistas = todas ? MONEDAS : [...new Set([...MONEDAS.slice(0, A_LA_VISTA), valor])];
  return (
    <>
      <GrupoFilas ajustado>
        {vistas.map((una) => (
          <Fila
            key={una}
            titulo={t(`finanzas.monedas.${una}`)}
            valor={una}
            elegida={una === valor}
            fin={
              una === valor ? (
                <Icono nombre="hecho" color={colores.acento} tamano={SENAL} />
              ) : (
                <View style={{ width: SENAL }} />
              )
            }
            alPulsar={() => alElegir(una)}
          />
        ))}
      </GrupoFilas>
      {todas ? null : (
        <Boton
          variante="texto"
          etiqueta={t('finanzas.empezar.moneda.todas')}
          onPress={() => setTodas(true)}
        />
      )}
    </>
  );
}
