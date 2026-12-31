// Cerrar un ahorro: ya se usó, o ya no hace falta. Lo apartado vuelve a contar como disponible, y
// eso se dice antes, porque cambia la cifra del resumen.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { useCerrarAhorro } from '../../hooks/useFinanzas';

export interface PropsHojaDeCerrar {
  readonly id: string;
  /** Lo que queda apartado, ya escrito. `null` si no queda nada. */
  readonly queda: string | null;
  readonly alCerrar: () => void;
}

export function HojaDeCerrar({ id, queda, alCerrar }: PropsHojaDeCerrar) {
  const { t } = useTranslation();
  const cerrarAhorro = useCerrarAhorro();
  const { error, enMarcha, intentar } = useIntento();
  return (
    <HojaInferior titulo={t('finanzas.ahorros.cerrar.titulo')} alCerrar={alCerrar}>
      <Texto tono="secundario" style={{ textAlign: 'center' }}>
        {queda === null
          ? t('finanzas.ahorros.cerrar.detalle')
          : t('finanzas.ahorros.cerrar.detalleConSaldo', { valor: queda })}
      </Texto>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        icono="hecho"
        etiqueta={t('finanzas.ahorros.cerrar.boton')}
        cargando={enMarcha}
        onPress={() =>
          void intentar(
            () => cerrarAhorro.mutateAsync({ id, cerrado: true }),
            'errores.cambio',
          ).then((bien) => {
            if (bien) alCerrar();
          })
        }
      />
    </HojaInferior>
  );
}
