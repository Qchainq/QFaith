// El banco dice otra cifra: cuenta los días, suma seguros o cambia la tasa. Se deja la suya, y la
// diferencia queda apuntada en el historial.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { useDinero } from '../../hooks/useDinero';
import { useGuardarMovimiento } from '../../hooks/useFinanzas';
import type { Deuda } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { movimientoEnBlanco } from '../../use-cases/apuntar';
import { noVale } from '../../use-cases/noVale';
import { CampoDinero } from '../CampoDinero';

export function HojaDeCuadrar({
  deuda,
  segunElLibro,
  alCerrar,
}: {
  readonly deuda: Deuda;
  /** Lo que sale de lo apuntado. Negativo si se pagó de más. */
  readonly segunElLibro: number;
  readonly alCerrar: () => void;
}) {
  const { t } = useTranslation();
  const { hoy } = useEnFinanzas();
  const { dinero } = useDinero();
  const guardar = useGuardarMovimiento();
  const [valores, setValores] = useState<{ readonly hay: number | null }>({ hay: null });
  const { hay } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const { moneda, id } = deuda;
  const diferencia = hay === null ? 0 : hay - segunElLibro;

  const cuadrar = () =>
    intentar(async () => {
      if (hay === null) noVale('finanzas.deudas.errores.sinSaldo');
      if (diferencia !== 0) {
        await guardar.mutateAsync({
          contenido: movimientoEnBlanco(moneda, hoy, {
            tipo: 'ajuste',
            valor: diferencia,
            deudaId: id,
            descripcion: t('finanzas.deudas.cuadrar.descripcion'),
          }),
          marca: null,
        });
      }
      alCerrar();
    }, 'errores.guardar');

  return (
    <HojaInferior titulo={t('finanzas.deudas.cuadrar.titulo')} alCerrar={alCerrar}>
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t('finanzas.deudas.cuadrar.detalle', { valor: dinero(segunElLibro, moneda) })}
      </Texto>
      <CampoDinero
        etiqueta={t('finanzas.deudas.cuadrar.cuanto')}
        valor={hay}
        moneda={moneda}
        alCambiar={(valor) => setValores({ hay: valor })}
      />
      {diferencia === 0 ? null : (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {t(diferencia > 0 ? 'finanzas.deudas.cuadrar.sube' : 'finanzas.deudas.cuadrar.baja', {
            valor: dinero(Math.abs(diferencia), moneda),
          })}
        </Texto>
      )}
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        icono="hecho"
        etiqueta={t('finanzas.deudas.cuadrar.boton')}
        cargando={enMarcha}
        onPress={() => void cuadrar()}
      />
    </HojaInferior>
  );
}
