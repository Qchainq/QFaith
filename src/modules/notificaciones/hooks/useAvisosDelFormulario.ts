// Lo que un formulario con recordatorio necesita de los avisos, sea de lo que sea.
import { Linking } from 'react-native';

import { useHabitos } from '@modules/habitos/hooks/useHabitos';
import { useGuardarAjustes } from '@modules/perfil/hooks/usePerfil';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { useIrAAvisos } from '@shared/navigation/irAAvisos';
import { DETALLE_POR_DEFECTO } from '@shared/services/notificaciones/contenidoVisible';
import { LIMITES_MAXIMOS, SILENCIO_POR_DEFECTO } from '@shared/services/notificaciones/politica';
import { aHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

import type { AvisosDelFormulario } from '../components/SeccionRecordatorio';
import { usePreferenciasDeAviso } from '../services/contextoNotificaciones';
import { habitoDeLeer } from '../use-cases/recordatoriosDeHabitos';
import { usePedirPermisoNotificaciones, useSituacionDeAviso } from './useRecordatorios';

export interface AvisosParaFormulario {
  readonly avisos: AvisosDelFormulario;
  /**
   * Pide el permiso del teléfono, si hace falta para lo que se acaba de guardar.
   *
   * Después de guardar y nunca antes: diga lo que diga la persona, o falle el
   * teléfono, lo suyo ya no se pierde. El formulario ya ha explicado para qué es.
   */
  readonly trasGuardar: (pedido: RecordatorioPedido | undefined) => Promise<void>;
  /** Se cierra el formulario: su fallo no puede esperar en el siguiente. */
  readonly olvidarFallo: () => void;
}

export function useAvisosDelFormulario(): AvisosParaFormulario {
  const situacionDe = useSituacionDeAviso();
  const pedirPermiso = usePedirPermisoNotificaciones();
  const preferencias = usePreferenciasDeAviso();
  const ajustes = useGuardarAjustes();
  const alIrAAvisos = useIrAAvisos();
  const habitos = useHabitos().data?.habitos;
  const silencio = preferencias?.silencio ?? SILENCIO_POR_DEFECTO;

  return {
    avisos: {
      situacionDe,
      silencio: { desde: aHora(silencio.desdeMinuto), hasta: aHora(silencio.hastaMinuto) },
      maximo: (preferencias?.limites ?? LIMITES_MAXIMOS).espiritualesAlDia,
      detalle: preferencias?.detalle ?? DETALLE_POR_DEFECTO,
      error: falloDeLoUltimo([ajustes, 'errores.cambio']),
      alEncender: (tipo) =>
        ajustes.mutate(
          tipo === undefined ? { notificaciones: true } : { avisos: { [tipo]: true } },
        ),
      alAbrirAjustes: () => void Linking.openSettings(),
      alIrAAvisos,
      // Con los de los hábitos apagados no hay dos avisos: solo sonará este.
      habitoDeLeer:
        preferencias?.apagadas.has('habito') === true
          ? null
          : habitoDeLeer(habitos ?? [], diaDe(new Date().toISOString())),
    },
    trasGuardar: async (pedido) => {
      if (pedido !== undefined && situacionDe(pedido) === 'porPedir') {
        await pedirPermiso.mutateAsync().catch(() => undefined);
      }
    },
    olvidarFallo: ajustes.reset,
  };
}
