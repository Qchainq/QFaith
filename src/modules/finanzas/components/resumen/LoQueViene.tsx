// Lo que toca pagar o apartar pronto. Tres, y el resto en su sitio.
//
// Lo que se pasó va delante y se dice como es: «tocaba el 5 de agosto». Puede que ya se pagara y
// solo falte apuntarlo.
import { useTranslation } from 'react-i18next';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

import { useEnFinanzas } from '../../services/contextoFinanzas';
import { porPagar } from '../../use-cases/pagos';
import { FilaDeVez } from '../pagos/FilaDeVez';

const A_LA_VISTA = 3;

export function LoQueViene() {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const { vencidas, pendientes } = porPagar(finanzas, libro, hoy);
  const todas = [...vencidas, ...pendientes];
  if (todas.length === 0) return null;
  return (
    <Seccion
      titulo={t('finanzas.resumen.viene')}
      accion={{
        etiqueta: t('finanzas.resumen.verTodo'),
        nombre: t('finanzas.resumen.verPagos', { count: todas.length }),
        alPulsar: () => ir({ nombre: 'pagos' }),
      }}
    >
      <GrupoFilas>
        {todas.slice(0, A_LA_VISTA).map((vez) => (
          <FilaDeVez key={`${vez.compromiso.id} ${vez.dia}`} vez={vez} />
        ))}
      </GrupoFilas>
    </Seccion>
  );
}
