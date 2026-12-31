// Apuntar un movimiento, o cambiar uno. Todos pasan por aquí: un gasto, un traspaso, la cuota de
// una deuda o lo que se aparta para un ahorro.
import { useTranslation } from 'react-i18next';

import { ConAdjuntos } from '@modules/archivos/components/ConAdjuntos';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { EstadoVacio } from '@shared/components/EstadoVacio';

import { FormularioDeMovimiento } from '../../components/movimientos/FormularioDeMovimiento';
import { useBuscarEnFinanzas } from '../../hooks/useFinanzas';
import type { CualFormulario } from '../../models/clave';
import type { ContenidoMovimiento, Movimiento } from '../../models/finanzas';
import { TIPO_FINANZAS } from '../../repositories/repositorioFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import {
  esquemaFormularioMovimiento,
  type FormularioMovimiento,
} from '../../use-cases/formularioMovimiento';

export interface PropsEscribirMovimiento {
  readonly clave: string;
  readonly cual: CualFormulario;
}

export function EscribirMovimiento({ clave, cual }: PropsEscribirMovimiento) {
  const { t } = useTranslation();
  const { volver, alTocar } = useEnFinanzas();
  const buscar = useBuscarEnFinanzas<ContenidoMovimiento>('movimiento');
  const { id } = cual;
  return (
    <FormularioAbierto<FormularioMovimiento, Movimiento>
      tipo={TIPO_FINANZAS}
      clave={clave}
      esquema={esquemaFormularioMovimiento}
      // La clave dice también de qué formulario es. Lo guardado se conoce por su identificador.
      {...(id === null ? {} : { buscar: () => buscar(id), idDe: () => id })}
      titulo={t(`finanzas.movimientos.escribir.${id === null ? 'nuevo' : 'cambiar'}`)}
      alVolver={volver}
      alTocar={alTocar}
      siNoEsta={
        id === null ? undefined : (
          <EstadoVacio icono="finanzas" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
    >
      {({ registro, aMedias, marca }) => (
        <ConAdjuntos
          origen="finance"
          registroId={registro?.id}
          clave={id ?? clave}
          aMedias={aMedias}
        >
          {({ aMedias: conId, adjuntos }) => (
            <FormularioDeMovimiento
              cual={cual}
              registro={registro}
              aMedias={conId}
              marca={marca}
              adjuntos={adjuntos}
            />
          )}
        </ConAdjuntos>
      )}
    </FormularioAbierto>
  );
}
