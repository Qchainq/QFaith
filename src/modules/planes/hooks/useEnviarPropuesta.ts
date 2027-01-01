// Proponer una lectura a un grupo y ponérsela uno mismo: con su recordatorio, y sin repetirla si la
// respuesta se pierde por el camino.
import { useRef, useState } from 'react';

import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { SitioDeLectura } from '../models/loDelGrupo';
import type { PlanPropio } from '../models/planPropio';
import { idDePropuesta } from '../use-cases/lecturaEnGrupo';
import { useProponerLectura } from './useLecturaEnGrupo';

export interface LoQueSePropone {
  readonly sitio: SitioDeLectura;
  readonly plan: PlanPropio;
  readonly comparto: boolean;
  /** El mío, si no es de una iglesia. */
  readonly nombre?: string | undefined;
}

export function useEnviarPropuesta(hoy: string): {
  readonly avisos: AvisosDelFormulario;
  /** Devuelve cuál es la lectura. */
  readonly enviar: (propuesta: LoQueSePropone) => Promise<string>;
} {
  // El mismo mientras no se cierre: si la respuesta se pierde, repetirlo no propone otra.
  const [formulario] = useState(generarUuid);
  /** Las que se han enviado sin saber si llegaron. */
  const intentadas = useRef(new Set<string>());
  const proponer = useProponerLectura();
  const { avisos, trasGuardar } = useAvisosDelFormulario();

  const enviar = async (propuesta: LoQueSePropone): Promise<string> => {
    const { plan } = propuesta;
    const id = idDePropuesta(formulario, propuesta);
    const enVezDe = [...intentadas.current].filter((otra) => otra !== id);
    intentadas.current.add(id);
    const { inscripcionId } = await proponer.mutateAsync({ id, ...propuesta, enVezDe });
    await trasGuardar(
      plan.aviso === null
        ? undefined
        : recordatorioDeLectura({
            inscripcionId,
            hora: plan.aviso,
            dias: plan.dias,
            desde: plan.empieza > hoy ? plan.empieza : null,
            descansos: [],
          }),
    );
    return id;
  };
  return { avisos, enviar };
}
