// Todavía no hay presupuesto: para qué sirve, y de dónde se puede partir.
//
// Si ya se han apuntado gastos, se enseña lo que se viene gastando. Es lo único que se propone: una
// proporción «correcta» no existe, y decirla dejaría a muchos pensando que lo hacen mal.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { escrituraDelCalendario } from '@shared/i18n/calendario';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { mesDeClave } from '../../use-cases/periodo';
import { segunLoGastado } from '../../use-cases/presupuesto';
import { aspectoDeCategoria } from '../aspecto';

/** Bastan para reconocerse. El resto se ve al escribirlo. */
const A_LA_VISTA = 4;

export interface PropsSinPresupuesto {
  readonly mes: string;
  readonly alEmpezar: () => void;
}

export function SinPresupuesto({ mes, alEmpezar }: PropsSinPresupuesto) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCategoria } = useNombres();
  const vieneGastando = useMemo(
    () => segunLoGastado(finanzas, libro, hoy).slice(0, A_LA_VISTA),
    [finanzas, libro, hoy],
  );
  const { mes: escribir } = useMemo(() => escrituraDelCalendario(i18n.language), [i18n.language]);

  return (
    <>
      <EstadoVacio
        loTuyo
        icono="presupuesto"
        tinte="oliva"
        titulo={t('finanzas.presupuesto.vacio.titulo')}
        mensaje={t('finanzas.presupuesto.vacio.mensaje')}
      >
        <Boton
          icono="anadir"
          etiqueta={t('finanzas.presupuesto.vacio.empezar')}
          accessibilityHint={escribir(mesDeClave(mes))}
          onPress={alEmpezar}
        />
      </EstadoVacio>
      {vieneGastando.length === 0 ? null : (
        <Seccion
          titulo={t('finanzas.presupuesto.vacio.vienesGastando')}
          descripcion={t('finanzas.presupuesto.vacio.puedesPartir')}
        >
          <GrupoFilas>
            {vieneGastando.map(({ categoria, valor }) => (
              <Fila
                key={categoria}
                {...aspectoDeCategoria(categoria)}
                titulo={deCategoria(categoria)}
                valor={t('finanzas.presupuesto.unosAlMes', {
                  valor: dinero(valor, finanzas.ajustes.moneda),
                })}
              />
            ))}
          </GrupoFilas>
        </Seccion>
      )}
    </>
  );
}
