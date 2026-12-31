// Las líneas de un presupuesto mientras se escribe: cada categoría con su importe, y cómo añadir más.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { Seccion } from '@shared/components/Seccion';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import { LINEA_DE_AHORRO, type Linea } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  conPropuestas,
  esDeSiempre,
  ponerLinea,
  quitarLinea,
  valorDeLinea,
  type FormularioPresupuesto,
} from '../../use-cases/escribirPresupuesto';
import { gastoMedio } from '../../use-cases/periodo';
import { segunLoGastado } from '../../use-cases/presupuesto';
import { CampoDinero } from '../CampoDinero';
import { ElegirCategoria } from '../ElegirCategoria';

export interface PropsLineasDelFormulario {
  readonly valores: FormularioPresupuesto;
  readonly moneda: Moneda;
  /** Lo que se movió solo en este mes: aquí se cambia lo de todos. */
  readonly soloEsteMes: readonly Linea[];
  readonly alCambiar: (lineas: FormularioPresupuesto['lineas']) => void;
}

export function LineasDelFormulario({
  valores,
  moneda,
  soloEsteMes,
  alCambiar,
}: PropsLineasDelFormulario) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, hoy } = useEnFinanzas();
  const { aLaVista } = useDinero();
  const { deCategoria } = useNombres();
  const { propuestas, medio } = useMemo(
    () => ({
      propuestas: segunLoGastado(finanzas, libro, hoy),
      medio: gastoMedio(finanzas, libro, hoy, moneda).porCategoria,
    }),
    [finanzas, libro, hoy, moneda],
  );
  const suyas = valores.lineas.filter(({ categoria }) => !esDeSiempre(categoria));
  const nuevas = propuestas.filter(({ categoria }) => valorDeLinea(valores, categoria) === null);

  const ayudaDe = (categoria: string): string | undefined => {
    const movido = soloEsteMes.find((una) => una.categoria === categoria);
    if (movido !== undefined) {
      return t('finanzas.presupuesto.escribir.movido', { valor: aLaVista(movido.valor, moneda) });
    }
    const cuanto = medio.get(categoria);
    return cuanto === undefined
      ? undefined
      : t('finanzas.presupuesto.escribir.vienes', { valor: aLaVista(cuanto, moneda) });
  };
  const campo = (categoria: string, valor: number | null, opcional = false) => {
    const ayuda = ayudaDe(categoria);
    return (
      <CampoDinero
        etiqueta={deCategoria(categoria)}
        valor={valor}
        moneda={moneda}
        opcional={opcional}
        alCambiar={(cuanto) => alCambiar(ponerLinea(valores, categoria, cuanto))}
        {...(ayuda === undefined ? {} : { ayuda })}
      />
    );
  };

  return (
    <>
      <Seccion titulo={t('finanzas.presupuesto.escribir.enQue')}>
        {nuevas.length === 0 ? null : (
          <Aviso
            icono="historial"
            texto={t(
              suyas.length === 0
                ? 'finanzas.presupuesto.escribir.partir'
                : 'finanzas.presupuesto.escribir.faltan',
              { count: nuevas.length },
            )}
          >
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('finanzas.presupuesto.escribir.poner')}
              onPress={() => alCambiar(conPropuestas(valores, propuestas))}
              estilo={{ alignSelf: 'flex-start', marginTop: espaciado.xs }}
            />
          </Aviso>
        )}
        {suyas.map(({ categoria, valor }) => (
          <View
            key={categoria}
            style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs }}
          >
            <View style={{ flex: 1 }}>{campo(categoria, valor)}</View>
            <BotonDeIcono
              icono="cerrar"
              etiqueta={t('finanzas.presupuesto.escribir.quitar', {
                categoria: deCategoria(categoria),
              })}
              alPulsar={() => alCambiar(quitarLinea(valores, categoria))}
            />
          </View>
        ))}
        <ElegirCategoria
          de="gasto"
          valor={null}
          titulo={t('finanzas.presupuesto.escribir.anadir')}
          menos={[...suyas.map(({ categoria }) => categoria), 'generosidad']}
          alElegir={(categoria) => alCambiar(ponerLinea(valores, categoria, null))}
        />
      </Seccion>
      <Seccion
        titulo={t('finanzas.presupuesto.escribir.ahorrarYDar')}
        descripcion={t('finanzas.presupuesto.escribir.ahorrarYDarDetalle')}
      >
        {campo(LINEA_DE_AHORRO, valorDeLinea(valores, LINEA_DE_AHORRO), true)}
        {campo('generosidad', valorDeLinea(valores, 'generosidad'), true)}
      </Seccion>
    </>
  );
}
