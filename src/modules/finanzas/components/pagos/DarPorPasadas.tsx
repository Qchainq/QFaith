// Quien vuelve después de un tiempo no tiene que contestar una por una a veinte veces que pasaron.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { useSaltarVeces } from '../../hooks/useFinanzas';
import type { Vez } from '../../use-cases/pagos';

export function DarPorPasadas({
  veces,
  alCerrar,
}: {
  readonly veces: readonly Vez[];
  readonly alCerrar: () => void;
}) {
  const { t } = useTranslation();
  const saltar = useSaltarVeces();
  const { error, enMarcha, intentar } = useIntento();
  return (
    <HojaInferior titulo={t('finanzas.pagos.pasadas.titulo')} alCerrar={alCerrar}>
      <Texto tono="secundario" style={{ textAlign: 'center' }}>
        {t('finanzas.pagos.pasadas.detalle', { count: veces.length })}
      </Texto>
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        icono="hecho"
        etiqueta={t('finanzas.pagos.pasadas.boton')}
        cargando={enMarcha}
        onPress={() =>
          void intentar(() => saltar.mutateAsync({ veces }), 'errores.cambio').then((bien) => {
            if (bien) alCerrar();
          })
        }
      />
    </HojaInferior>
  );
}
