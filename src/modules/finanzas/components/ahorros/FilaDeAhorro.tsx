// Un ahorro en la lista: para qué es, cuánto lleva y cuánto le falta.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Fila } from '@shared/components/Fila';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import type { Ahorro } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { comoVaElAhorro } from '../../use-cases/ahorros';
import { aPorCiento } from '../../use-cases/porMoneda';
import { ASPECTO_DE_AHORRO } from '../aspecto';

export function FilaDeAhorro({ ahorro }: { readonly ahorro: Ahorro }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { libro, hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { id, nombre, para, moneda, objetivo, cerrado } = ahorro;
  const { apartado, parte, cumplido } = comoVaElAhorro(ahorro, libro.ahorros.get(id) ?? 0, hoy);
  const detalle = cerrado
    ? t('finanzas.ahorros.fila.cerrado')
    : cumplido
      ? t('finanzas.ahorros.fila.cumplido')
      : parte === null || objetivo === null
        ? t('finanzas.ahorros.fila.sinObjetivo')
        : t('finanzas.ahorros.fila.avance', {
            por: aPorCiento(parte),
            total: dinero(objetivo, moneda),
          });
  const conBarra = parte !== null && !cerrado;
  return (
    <View style={{ paddingBottom: conBarra ? espaciado.sm : 0 }}>
      <Fila
        {...ASPECTO_DE_AHORRO[para]}
        titulo={nombre}
        detalle={detalle}
        detalleEnElNombre
        valor={dinero(apartado, moneda)}
        alPulsar={() => ir({ nombre: 'ahorro', id })}
      />
      {conBarra ? (
        <BarraDeProgreso
          fina
          etiqueta={t('finanzas.ahorros.uno.avance', { nombre })}
          parte={parte}
        />
      ) : null}
    </View>
  );
}
