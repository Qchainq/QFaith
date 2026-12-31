// Antes de mandar algo a la papelera, qué se va y qué se queda.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { useEliminarDeFinanzas } from '../../hooks/useFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export interface PropsHojaDeEliminar {
  readonly id: string;
  /** Ya traducidos. */
  readonly titulo: string;
  readonly detalle: string;
  readonly alCerrar: () => void;
}

export function HojaDeEliminar({ id, titulo, detalle, alCerrar }: PropsHojaDeEliminar) {
  const { t } = useTranslation();
  const { volver } = useEnFinanzas();
  const eliminar = useEliminarDeFinanzas();
  const { error, enMarcha, intentar } = useIntento();
  return (
    <HojaInferior
      titulo={titulo}
      alCerrar={() => {
        if (!enMarcha) alCerrar();
      }}
    >
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {detalle}
      </Texto>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        destructivo
        icono="papelera"
        etiqueta={t('finanzas.pagos.eliminar.boton')}
        cargando={enMarcha}
        onPress={() =>
          void intentar(() => eliminar.mutateAsync(id), 'errores.eliminar').then((bien) => {
            if (bien) volver();
          })
        }
      />
    </HojaInferior>
  );
}
