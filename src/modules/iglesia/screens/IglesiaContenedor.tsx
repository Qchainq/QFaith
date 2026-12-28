// Contenedor del módulo Iglesia.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import { useAccionSobreLoRecibido, useRecibidas, useSinRecibir } from '../hooks/useCompartir';
import {
  useAccionDeIglesia,
  useAcompanantes,
  useBuscarIglesia,
  useEventos,
  useGrupos,
  useMentorias,
  useMisIglesias,
  useSolicitudes,
  useUsuarioId,
} from '../hooks/useIglesia';
import type { Iglesia } from '../models/iglesia';
import { PantallaIglesia } from './PantallaIglesia';

export interface PropsIglesiaContenedor {
  /** Inyectables para las pruebas: evitan depender de la red. */
  readonly repositorio?: RepositorioIglesia;
  readonly comparticion?: RepositorioComparticion;
}

export function IglesiaContenedor({ repositorio, comparticion }: PropsIglesiaContenedor = {}) {
  const { t } = useTranslation();
  const [codigo, setCodigo] = useState('');
  const [encontrada, setEncontrada] = useState<Iglesia | null>(null);
  const [buscada, setBuscada] = useState(false);
  /** Lo que se ha escrito. Mientras no se escriba nada, vale el del perfil. */
  const [nombre, setNombre] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState(false);

  const usuarioId = useUsuarioId();
  const perfil = usePerfil().data;

  const mias = useMisIglesias(repositorio);
  // La primera iglesia activa manda: grupos y eventos son los suyos. Con más
  // de una, el selector llega cuando haga falta; hoy no hay quien tenga dos.
  const activa = (mias.data ?? []).find((entrada) => entrada.membresia.estado === 'active');
  const iglesiaId = activa?.iglesia.id ?? null;

  const solicitudes = useSolicitudes(repositorio);
  const recibidas = useRecibidas({ iglesia: repositorio, comparticion });
  const sinRecibir = useSinRecibir({ iglesia: repositorio, comparticion });
  const grupos = useGrupos(iglesiaId, repositorio);
  const eventos = useEventos(iglesiaId, repositorio);
  const mentorias = useMentorias(repositorio);
  const acompanantes = useAcompanantes(iglesiaId, eligiendo, repositorio);

  const buscar = useBuscarIglesia(repositorio);
  const accion = useAccionDeIglesia(repositorio);
  const accionSobreLoRecibido = useAccionSobreLoRecibido(comparticion);

  const sinIglesias = cargaFallida(mias);
  if (sinIglesias !== null) {
    return <PantallaConError titulo={t('iglesia.titulo')} carga={sinIglesias} />;
  }

  // Hasta que se haga otra cosa.
  const hecho =
    accionSobreLoRecibido.isSuccess && accionSobreLoRecibido.submittedAt >= accion.submittedAt
      ? `compartir.recibidas.hecho.${accionSobreLoRecibido.variables.hacer}`
      : null;
  const miNombre = nombre ?? perfil?.nombre ?? '';
  const olvidarBusqueda = (): void => {
    setEncontrada(null);
    setBuscada(false);
  };

  return (
    <PantallaIglesia
      mias={mias.data ?? []}
      solicitudes={solicitudes.data ?? []}
      recibidas={recibidas.data}
      sinRecibir={sinRecibir.data ?? []}
      grupos={grupos.data ?? []}
      eventos={eventos.data ?? []}
      mentorias={mentorias.data ?? []}
      usuarioId={usuarioId}
      cargando={mias.isPending}
      sinCargar={cargaFallida(recibidas, sinRecibir, solicitudes, grupos, eventos, mentorias)}
      hecho={hecho}
      fallo={falloDeLoUltimo(
        [buscar, 'errores.generico'],
        [accion, 'errores.cambio'],
        [accionSobreLoRecibido, 'errores.cambio'],
      )}
      trabajando={buscar.isPending || accion.isPending || accionSobreLoRecibido.isPending}
      eleccion={
        iglesiaId === null
          ? null
          : {
              iglesiaId,
              abierta: eligiendo,
              alAbrir: setEligiendo,
              // A quien no se quiere recibir no se le va a pedir que acompañe.
              personas: acompanantes.data?.filter(
                (persona) =>
                  !sinRecibir.data?.some(({ personaId }) => personaId === persona.usuarioId),
              ),
              sinCargar: cargaFallida(acompanantes),
            }
      }
      unirse={{
        codigo,
        encontrada,
        buscada,
        nombre: miNombre,
        alEscribirNombre: setNombre,
        alEscribirCodigo: (valor) => {
          setCodigo(valor);
          // Escribir de nuevo borra el resultado anterior: dejarlo llevaría a
          // unirse a una iglesia distinta de la que se acaba de teclear.
          olvidarBusqueda();
          buscar.reset();
        },
        alBuscar: () => {
          // Lo anterior ya no vale. Si esta búsqueda falla, no se sabe si existe:
          // decir que no la hay mandaría a pedir otro código sin motivo.
          olvidarBusqueda();
          buscar.mutate(codigo, {
            onSuccess: (iglesia) => {
              setEncontrada(iglesia);
              setBuscada(true);
            },
          });
        },
        alPedir: (id) =>
          accion.mutate(
            { hacer: 'pedirEntrar', iglesiaId: id, nombre: miNombre },
            {
              onSuccess: () => {
                olvidarBusqueda();
                setCodigo('');
              },
            },
          ),
      }}
      alHacer={(que, alSalirBien) =>
        accion.mutate(que, alSalirBien === undefined ? {} : { onSuccess: alSalirBien })
      }
      alHacerConLoRecibido={(que) => accionSobreLoRecibido.mutate(que)}
    />
  );
}
