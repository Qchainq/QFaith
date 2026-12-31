// Mover de una categoría a otra, solo este mes. Va en el `pie` de la pantalla, encima del presupuesto
// que se está mirando.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Icono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { ErrorApp } from '@shared/errores/erroresApp';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useGuardarPresupuesto } from '../../hooks/useFinanzas';
import { useNombres } from '../../hooks/useNombres';
import type { ContenidoPresupuesto } from '../../models/finanzas';
import { deDondeTomar, mover, type PresupuestoDelMes } from '../../use-cases/presupuesto';
import { aspectoDeCategoria } from '../aspecto';
import { CampoDinero } from '../CampoDinero';

/** Las más holgadas. Con todas, elegir sería otro trabajo. */
const A_LA_VISTA = 5;

export interface PropsReorganizar {
  readonly presupuesto: PresupuestoDelMes;
  /** La que se ha pasado. */
  readonly para: string;
  readonly alCerrar: () => void;
}

export function Reorganizar({ presupuesto, para, alCerrar }: PropsReorganizar) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const { aLaVista, dinero } = useDinero();
  const { deCategoria } = useNombres();
  const guardar = useGuardarPresupuesto();
  const { mes, moneda, deCual, lineas } = presupuesto;
  const suya = lineas.find(({ categoria }) => categoria === para);
  const falta = Math.max(0, -(suya?.queda ?? 0));
  const hay = deDondeTomar(presupuesto, para).slice(0, A_LA_VISTA);

  // Se empieza por la que más holgada va, y con lo justo para cubrirlo.
  const [de, setDe] = useState(hay[0]?.categoria ?? null);
  const elegida = hay.find(({ categoria }) => categoria === de);
  const [cuanto, setCuanto] = useState<number | null>(Math.min(falta, hay[0]?.queda ?? 0));
  const { error, enMarcha, intentar } = useIntento();
  const nombre = deCategoria(para);
  const deMasiado = elegida !== undefined && cuanto !== null && cuanto > elegida.queda;

  const hacerlo = async (): Promise<void> => {
    if (elegida === undefined || cuanto === null || cuanto === 0 || deMasiado) return;
    const pasar = (lo: ContenidoPresupuesto): ContenidoPresupuesto => {
      // Cambió de moneda y volvió: hay otro guardado de este mes, que no es el que se está viendo.
      if (lo.moneda !== moneda) {
        throw new ErrorApp({
          codigo: 'PRESUPUESTO_EN_OTRA_MONEDA',
          categoria: 'validacion',
          claveMensaje: 'finanzas.presupuesto.reorganizar.otraMoneda',
          puedeReintentarse: false,
        });
      }
      return mover(lo, mes, { de: elegida.categoria, a: para, cuanto });
    };
    // El de este mes puede no existir aún: vale el último, y a partir de él se guarda el suyo.
    const { clase, espacio, ingreso, lineas: deSiempre, soloEsteMes } = deCual;
    const base: ContenidoPresupuesto = {
      clase,
      espacio,
      mes,
      moneda,
      ingreso,
      lineas: deSiempre,
      soloEsteMes: deCual.mes === mes ? soloEsteMes : [],
    };
    const bien = await intentar(
      () => guardar.mutateAsync({ contenido: base, cambio: pasar }),
      'errores.guardar',
    );
    if (bien) alCerrar();
  };

  return (
    <HojaInferior
      titulo={t('finanzas.presupuesto.reorganizar.titulo', { categoria: nombre })}
      alCerrar={() => {
        // Ya se ha pulsado: cerrar no lo pararía.
        if (!enMarcha) alCerrar();
      }}
    >
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      {hay.length === 0 ? (
        <Texto tono="secundario">{t('finanzas.presupuesto.reorganizar.deNinguna')}</Texto>
      ) : (
        <>
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.presupuesto.reorganizar.explica', { valor: dinero(falta, moneda) })}
          </Texto>
          <GrupoFilas ajustado>
            {hay.map(({ categoria, queda }) => (
              <Fila
                key={categoria}
                {...aspectoDeCategoria(categoria)}
                titulo={deCategoria(categoria)}
                detalle={t('finanzas.presupuesto.reorganizar.quedan', {
                  valor: dinero(queda, moneda),
                })}
                detalleEnElNombre
                elegida={categoria === de}
                fin={
                  <Icono
                    nombre="hecho"
                    color={categoria === de ? colores.acento : 'transparent'}
                    tamano={20}
                  />
                }
                alPulsar={() => {
                  setDe(categoria);
                  setCuanto(Math.min(falta, queda));
                }}
              />
            ))}
          </GrupoFilas>
          <CampoDinero
            etiqueta={t('finanzas.presupuesto.reorganizar.cuanto')}
            valor={cuanto}
            moneda={moneda}
            alCambiar={setCuanto}
            {...(deMasiado
              ? {
                  error: t('finanzas.presupuesto.reorganizar.noHayTanto', {
                    categoria: deCategoria(elegida.categoria),
                    valor: aLaVista(elegida.queda, moneda),
                  }),
                }
              : {})}
          />
          <Boton
            etiqueta={t('finanzas.presupuesto.reorganizar.mover')}
            onPress={() => void hacerlo()}
            cargando={enMarcha}
            deshabilitado={cuanto === null || cuanto === 0 || deMasiado}
          />
        </>
      )}
    </HojaInferior>
  );
}
