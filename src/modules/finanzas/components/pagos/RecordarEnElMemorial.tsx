// Guardar en el Memorial que se terminó de pagar una deuda, o que se cumplió un ahorro.
//
// No lleva ninguna cifra: en el Memorial se recuerda lo que pasó, y quien lo enseñe a alguien no
// tiene por qué enseñar cuánto debía.
import { useTranslation } from 'react-i18next';

import { useRecuerdo } from '@modules/memorial/hooks/useMemorial';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { ProveedorTono } from '@shared/theme/ProveedorTema';

import { useAnotarRecuerdoDeFinanzas } from '../../hooks/useFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export interface PropsRecordarEnElMemorial {
  readonly de: 'deuda' | 'ahorro';
  readonly id: string;
  /** A quién se le debía, o cómo se llama el ahorro. */
  readonly nombre: string;
  readonly personas: readonly string[];
  readonly ocurrioEl: string;
  /** El que ya se guardó, si se guardó. */
  readonly recuerdo: string | null;
}

export function RecordarEnElMemorial({
  de,
  id,
  nombre,
  personas,
  ocurrioEl,
  recuerdo,
}: PropsRecordarEnElMemorial) {
  const { t } = useTranslation();
  const { alTocar, volver } = useEnFinanzas();
  const anotar = useAnotarRecuerdoDeFinanzas();
  const guardado = useRecuerdo(recuerdo);
  return (
    <ProveedorTono tono="dorado">
      <MemorialContenedor
        // Si el que había tarda un instante en abrirse, se cambia ese y no se empieza otro.
        key={guardado?.id ?? 'nuevo'}
        borradorInicial={
          guardado ?? {
            finanzaId: id,
            titulo: t(`finanzas.pagos.celebrar.${de}.recuerdo`, { nombre }),
            relato: '',
            personas: [...personas],
            ocurrioEl,
          }
        }
        alTocar={alTocar}
        alRegresar={volver}
        alGuardado={async (recordado) => {
          // El recuerdo ya está a salvo. Si esto no se anota, lo peor es que se vuelva a ofrecer.
          await anotar.mutateAsync({ de, id, recuerdo: recordado }).catch(() => undefined);
        }}
      />
    </ProveedorTono>
  );
}
