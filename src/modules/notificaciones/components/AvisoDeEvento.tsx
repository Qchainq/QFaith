// Une la tarjeta de un evento con sus avisos. Lo pone Iglesia en los que se va a ir.
import { useTranslation } from 'react-i18next';

import type { Evento } from '@modules/iglesia/models/iglesia';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { aHora } from '@shared/services/notificaciones/programacion';

import { useAvisarDeEvento, useAvisosDeEventos } from '../hooks/useAvisosDeEventos';
import { useAvisosDelFormulario } from '../hooks/useAvisosDelFormulario';
import { avisoPara, type Antelacion } from '../models/avisoDeEvento';
import { antelacionesATiempo, pedidoDeEvento } from '../use-cases/avisosDeEventos';
import { OpcionesDeAviso } from './OpcionesDeAviso';

export function AvisoDeEvento({ evento }: { readonly evento: Evento }) {
  const { t } = useTranslation();
  const puestos = useAvisosDeEventos().data;
  const avisar = useAvisarDeEvento();
  const { avisos, trasGuardar } = useAvisosDelFormulario();

  const ahora = new Date();
  const antelaciones = antelacionesATiempo(evento.comienzaEn, ahora);
  if (!evento.inscrito || evento.estado !== 'scheduled') return null;
  if (puestos === undefined || antelaciones.length === 0) return null;

  const pedido = (antelacion: Antelacion) => pedidoDeEvento(avisoPara(evento, antelacion), ahora);
  const puesta = puestos.find(({ eventoId }) => eventoId === evento.id)?.antelacion ?? null;
  // La que ya sonó no se puede cambiar por la misma: queda elegir la que falta.
  const elegida = puesta !== null && antelaciones.includes(puesta) ? puesta : null;
  const suyo = elegida === null ? undefined : pedido(elegida);
  const fallo = falloDeLoUltimo([avisar, 'errores.cambio']);

  return (
    <>
      <OpcionesDeAviso
        antelaciones={antelaciones}
        elegida={elegida}
        cuando={
          suyo === undefined
            ? null
            : {
                hora: aHora(suyo.recordatorio.minutoDelDia),
                repeticion: suyo.recordatorio.repeticion,
              }
        }
        situacion={avisos.situacionDe(suyo)}
        avisos={avisos}
        alElegir={(antelacion) =>
          avisar.mutate(
            { evento, antelacion },
            {
              onSuccess: () =>
                void trasGuardar(antelacion === null ? undefined : pedido(antelacion)),
            },
          )
        }
      />
      {fallo === null ? null : (
        <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
          {t(fallo)}
        </Texto>
      )}
    </>
  );
}
