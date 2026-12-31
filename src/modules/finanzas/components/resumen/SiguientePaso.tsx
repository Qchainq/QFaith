// Un solo paso, el que ahora más ayuda. Si no falta nada, no sale.
import { useTranslation } from 'react-i18next';

import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';

import { claveDe } from '../../models/clave';
import type { Vista } from '../../models/vistas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { proximoPaso, type Paso } from '../../use-cases/proximoPaso';

const escribir = (que: Parameters<typeof claveDe>[0]): Vista => ({
  nombre: 'escribir',
  clave: claveDe(que),
});

function aDonde(paso: Paso): Vista {
  switch (paso.paso) {
    case 'movimiento':
      return escribir('movimiento');
    case 'cuenta':
      return escribir('cuenta');
    case 'presupuesto':
      return { nombre: 'presupuesto' };
    case 'deuda':
      return escribir('deuda');
    case 'plan':
      return { nombre: 'planDeDeudas' };
    case 'ahorro':
      return escribir('ahorro');
    case 'cuadrar':
      return { nombre: 'cuadrar', id: paso.cuenta };
    case 'tema':
      return { nombre: 'tema', tema: paso.tema };
  }
}

export function SiguientePaso() {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const paso = proximoPaso(finanzas, libro, hoy);
  if (paso === null) return null;
  return (
    <TarjetaDestacada
      titulo={t(`finanzas.resumen.paso.${paso.paso}.titulo`, {
        cuenta: paso.paso === 'cuadrar' ? paso.nombre : '',
      })}
      detalle={
        paso.paso === 'tema'
          ? t(`finanzas.mayordomia.temas.${paso.tema}.titulo`)
          : t(`finanzas.resumen.paso.${paso.paso}.detalle`)
      }
      alPulsar={() => ir(aDonde(paso))}
    />
  );
}
