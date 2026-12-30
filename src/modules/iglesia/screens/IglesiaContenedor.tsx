// Contenedor del módulo Iglesia.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeEvento } from '@modules/notificaciones/components/AvisoDeEvento';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { PantallaBase } from '@shared/components/PantallaBase';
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
import { useAlternarOrando, useOrando } from '../hooks/useOrando';
import type { Iglesia } from '../models/iglesia';
import { proximos } from '../use-cases/gestionIglesia';
import { PantallaIglesia, type Parte } from './PantallaIglesia';
import { PantallaUnirse } from './PantallaUnirse';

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
  /** Cuál se está viendo, si se ha elegido. Se puede estar en más de una. */
  const [vista, setVista] = useState<string | null>(null);
  const [parte, setParte] = useState<Parte>('peticiones');
  const [uniendose, setUniendose] = useState(false);

  const usuarioId = useUsuarioId();
  const perfil = usePerfil().data;

  const mias = useMisIglesias(repositorio);
  const todas = mias.data ?? [];
  // Sin elegir, la primera en la que se está de verdad. Grupos y eventos son los suyos.
  const actual =
    todas.find(({ iglesia }) => iglesia.id === vista) ??
    todas.find(({ membresia }) => membresia.estado === 'active') ??
    todas[0];
  const iglesiaId = actual?.membresia.estado === 'active' ? actual.iglesia.id : null;

  const solicitudes = useSolicitudes(repositorio);
  const recibidas = useRecibidas({ iglesia: repositorio, comparticion });
  const sinRecibir = useSinRecibir({ iglesia: repositorio, comparticion });
  const grupos = useGrupos(iglesiaId, repositorio);
  const eventos = useEventos(iglesiaId, repositorio);
  const porVenir = useMemo(() => proximos(eventos.data ?? [], new Date()), [eventos.data]);
  const mentorias = useMentorias(repositorio);
  const acompanantes = useAcompanantes(iglesiaId, eligiendo, repositorio);

  const buscar = useBuscarIglesia(repositorio);
  const accion = useAccionDeIglesia(repositorio);
  const accionSobreLoRecibido = useAccionSobreLoRecibido(comparticion);
  const orando = useOrando();
  const alternarOrando = useAlternarOrando(recibidas.data?.peticiones ?? []);

  const sinIglesias = cargaFallida(mias);
  if (sinIglesias !== null) {
    return <PantallaConError titulo={t('iglesia.titulo')} carga={sinIglesias} />;
  }
  // El próximo evento va arriba del todo: puesto después, bajaría lo que ya se está leyendo.
  if (mias.isPending || (eventos.isPending && eventos.failureCount === 0)) {
    return <PantallaBase titulo={t('iglesia.titulo')} mensajeCargando={t('iglesia.cargando')} />;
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

  const fallo = falloDeLoUltimo(
    [buscar, 'errores.generico'],
    [accion, 'errores.cambio'],
    [accionSobreLoRecibido, 'errores.cambio'],
    [alternarOrando, 'errores.cambio'],
  );
  const trabajando = buscar.isPending || accion.isPending || accionSobreLoRecibido.isPending;

  if (actual === undefined || uniendose) {
    return (
      <PantallaUnirse
        esOtra={actual !== undefined}
        fallo={fallo}
        alCerrar={
          actual === undefined
            ? undefined
            : () => {
                setUniendose(false);
                setCodigo('');
                olvidarBusqueda();
              }
        }
        codigo={codigo}
        encontrada={
          encontrada === null
            ? null
            : {
                ...encontrada,
                mia: todas.some(
                  ({ iglesia, membresia }) =>
                    iglesia.id === encontrada.id && membresia.estado !== 'inactive',
                ),
              }
        }
        buscada={buscada}
        nombre={miNombre}
        trabajando={trabajando}
        alEscribirNombre={setNombre}
        alEscribirCodigo={(valor) => {
          setCodigo(valor);
          // Escribir de nuevo borra el resultado anterior: dejarlo llevaría a
          // unirse a una iglesia distinta de la que se acaba de teclear.
          olvidarBusqueda();
          buscar.reset();
        }}
        alBuscar={() => {
          // Lo anterior ya no vale. Si esta búsqueda falla, no se sabe si existe:
          // decir que no la hay mandaría a pedir otro código sin motivo.
          olvidarBusqueda();
          buscar.mutate(codigo, {
            onSuccess: (iglesia) => {
              setEncontrada(iglesia);
              setBuscada(true);
            },
          });
        }}
        alPedir={(id) =>
          accion.mutate(
            { hacer: 'pedirEntrar', iglesiaId: id, nombre: miNombre },
            {
              onSuccess: () => {
                olvidarBusqueda();
                setCodigo('');
                setUniendose(false);
                setVista(id);
              },
            },
          )
        }
      />
    );
  }

  return (
    <PantallaIglesia
      // Otra iglesia empieza por arriba, y sin nada abierto.
      key={actual.iglesia.id}
      {...actual}
      otras={todas.filter((una) => una !== actual)}
      parte={parte}
      solicitudes={solicitudes.data ?? []}
      recibidas={recibidas.data}
      orando={orando.data ?? []}
      sinRecibir={sinRecibir.data ?? []}
      grupos={grupos.data ?? []}
      eventos={porVenir}
      avisoDe={(evento) => <AvisoDeEvento evento={evento} />}
      mentorias={mentorias.data ?? []}
      usuarioId={usuarioId}
      sinCargar={cargaFallida(recibidas, sinRecibir, solicitudes, grupos, eventos, mentorias)}
      hecho={hecho}
      fallo={fallo}
      trabajando={trabajando}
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
      alElegirParte={(cual) => {
        setParte(cual);
        // Lo que se confirmó ya se ha leído.
        accionSobreLoRecibido.reset();
      }}
      alCambiarDeIglesia={(id) => {
        setVista(id);
        setEligiendo(false);
      }}
      alUnirseAOtra={() => setUniendose(true)}
      alOrar={(peticion) => alternarOrando.mutate(peticion)}
      alHacer={(que, alSalirBien) =>
        accion.mutate(que, alSalirBien === undefined ? {} : { onSuccess: alSalirBien })
      }
      alHacerConLoRecibido={(que, alSalirBien) =>
        accionSobreLoRecibido.mutate(
          que,
          alSalirBien === undefined ? {} : { onSuccess: alSalirBien },
        )
      }
    />
  );
}
