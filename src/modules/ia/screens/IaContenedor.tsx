// Contenedor del módulo de IA.
//
// El permiso de envío vive aquí, en estado de pantalla, y **no se persiste a
// propósito**: se pide de nuevo cada vez que se entra. Guardarlo lo
// convertiría en una casilla que alguien marcó hace meses, que es justo lo
// contrario de un consentimiento (Documento 6).
//
// Sin permiso la pantalla sigue funcionando. Hace falta que siga funcionando:
// la detección de crisis es local y previa al envío, así que quien escribe a
// las tres de la mañana recibe respuesta aunque no haya autorizado nada y
// aunque no haya red.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import { CLAVE_NUEVO, type AMedias } from '@modules/borradores/models/borrador';
import type { Referencia } from '@shared/services/contenido/referencia';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type { ProveedorIa } from '@shared/services/ia/tipos';

import { AvisarDeRespuesta } from '../components/AvisarDeRespuesta';
import {
  useBorrarMemoria,
  useConversaciones,
  useEnviarMensaje,
  useMensajes,
  usePrepararDeteccion,
  useSeEsperaRespuesta,
  useServicioIa,
} from '../hooks/useIa';
import { esquemaMensajeSinEnviar, type MensajeSinEnviar } from '../models/conversacion';
import type { RepositorioAvisos } from '../repositories/repositorioAvisos';
import { esDemasiadoLargo } from '../use-cases/conversar';
import { PantallaIa } from './PantallaIa';

export interface PropsIaContenedor {
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia) => void;
  /** Inyectables para las pruebas: evitan depender del proveedor real y de la red. */
  readonly proveedor?: ProveedorIa;
  readonly avisos?: RepositorioAvisos;
}

export function IaContenedor(props: PropsIaContenedor = {}) {
  const { t } = useTranslation();
  return (
    <FormularioAbierto
      tipo="ai_messages"
      clave={CLAVE_NUEVO}
      esquema={esquemaMensajeSinEnviar}
      titulo={t('ia.titulo')}
      // Quien pide ayuda tiene que poder escribir aunque no se pueda leer nada.
      siFalla={<Conversar {...props} />}
    >
      {({ aMedias }) => <Conversar {...props} aMedias={aMedias} />}
    </FormularioAbierto>
  );
}

function Conversar({
  proveedor,
  avisos,
  alLeer,
  aMedias,
}: PropsIaContenedor & { readonly aMedias?: AMedias<MensajeSinEnviar> }) {
  usePrepararDeteccion();
  const [conversacionId, setConversacionId] = useState<string | null>(null);
  const formulario = useFormulario<MensajeSinEnviar>({
    partida: { texto: '' },
    esNuevo: true,
    aMedias,
  });
  const { texto } = formulario.valores;
  const [autorizado, setAutorizado] = useState(false);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  /** El aviso que se está preparando. No dice de cuál de las respuestas: tampoco se envía. */
  const [avisoId, setAvisoId] = useState<string | null>(null);

  const conversaciones = useConversaciones();
  const mensajes = useMensajes(conversacionId);
  const enviar = useEnviarMensaje({ servicioCon: useServicioIa(proveedor), conversacionId });
  // También la que se pidió antes de salir de aquí y volver.
  const pensando = useSeEsperaRespuesta(conversacionId) || enviar.isPending;
  const borrar = useBorrarMemoria();

  // Por qué se quedó sin respuesta lo último, si se acaba de intentar. Al volver a una
  // conversación ya no se sabe, y basta con decir que lo está.
  const intentado = enviar.data;
  const sinRespuesta =
    intentado?.sinRespuesta ??
    (enviar.isIdle ||
    (enviar.isSuccess && intentado?.respuesta === null && intentado.sinGuardar === null)
      ? 'pendiente'
      : null);

  return (
    <PantallaIa
      mensajes={mensajes.data ?? []}
      conversaciones={conversaciones.data ?? []}
      conversacionId={conversacionId}
      borrador={texto}
      // Lo recuperado está en el campo y se explica solo. Lo que no se abre, no.
      avisoDeBorrador={
        formulario.aviso === 'ilegible' ? <AvisoDeBorrador formulario={formulario} /> : null
      }
      autorizado={autorizado}
      sinPermiso={sinPermiso}
      // Sin saber si ya se ha hablado antes, no se sabe por dónde empezar.
      cargando={mensajes.isPending || conversaciones.isPending}
      pensando={pensando}
      demasiadoLargo={esDemasiadoLargo(texto)}
      falloAlCargar={mensajes.isError || conversaciones.isError}
      falloAlEnviar={enviar.isError}
      falloAlBorrar={borrar.isError}
      sinGuardar={intentado?.sinGuardar ?? null}
      sinRespuesta={sinRespuesta}
      borrando={borrar.isPending}
      confirmandoBorrado={confirmandoBorrado}
      alEscribir={(escrito) => formulario.cambiar({ texto: escrito })}
      alEnviar={() => {
        if (texto.trim().length === 0) return;
        enviar.mutate({
          texto,
          autorizado,
          // El campo se limpia solo cuando el mensaje quedó guardado, y sin esperar a que
          // se conteste. Si algo falla, lo escrito sigue ahí.
          alGuardarla: (pregunta) => {
            setConversacionId(pregunta.conversacionId);
            formulario.cambiar({ texto: '' });
          },
        });
      }}
      alSeguirSinPermiso={() => setSinPermiso(true)}
      alLeer={alLeer}
      alAvisar={() => setAvisoId(generarUuid())}
      hoja={
        avisoId === null ? null : (
          <AvisarDeRespuesta
            key={avisoId}
            id={avisoId}
            repositorio={avisos}
            alCerrar={() => setAvisoId(null)}
          />
        )
      }
      alReintentarCarga={() => {
        void mensajes.refetch();
        void conversaciones.refetch();
      }}
      alReintentarRespuesta={() => enviar.mutate({ texto: null, autorizado })}
      alAutorizar={() => {
        setAutorizado(true);
        enviar.mutate({ texto: null, autorizado: true });
      }}
      alAbrirConversacion={(id) => {
        // Lo que se estaba escribiendo se queda en el campo. Lo que no se pudo
        // guardar era de la otra conversación.
        enviar.reset();
        setAvisoId(null);
        setConversacionId(id);
      }}
      alPedirBorrado={() => {
        borrar.reset();
        setAvisoId(null);
        setConfirmandoBorrado(true);
      }}
      alCancelarBorrado={() => setConfirmandoBorrado(false)}
      alConfirmarBorrado={() => {
        borrar.mutate(undefined, {
          onSuccess: () => {
            enviar.reset();
            setConfirmandoBorrado(false);
            setConversacionId(null);
          },
        });
      }}
    />
  );
}
