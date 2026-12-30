// Los eventos, para quien los pone: la lista, uno por dentro y su formulario.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { SIN_ABRIR } from '@shared/components/sitio';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type {
  EventoDeIglesia,
  GrupoDeIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { ParaOrganizar } from '../components/comunesDeOrganizar';
import {
  useAccionDeOrganizar,
  useCuantosVienen,
  useEventosQueSeOrganizan,
  useGruposDeIglesia,
  useMarcarAsistencia,
  useQuienViene,
  useRepositorioOrganizar,
} from '../hooks/useOrganizar';
import {
  BORRADORES_DE_IGLESIA,
  claveDeBorrador,
  esquemaFormularioEvento,
  llevaElGrupo,
  organizaTodo,
} from '../models/organizar';
import { formularioDeEvento, haySiguientes } from '../use-cases/eventos';
import { PantallaEscribirEvento } from './PantallaEscribirEvento';
import { PantallaEventoQueSeOrganiza } from './PantallaEventoQueSeOrganiza';
import { PantallaEventosQueSeOrganizan } from './PantallaEventosQueSeOrganizan';

/** Por dónde se entra: la lista, uno en concreto, o a poner uno nuevo. */
export type QueEvento =
  | { readonly que: 'lista' }
  | { readonly que: 'evento'; readonly id: string }
  | { readonly que: 'escribir'; readonly id: string | null; readonly grupoId: string | null };

export interface PropsEventosContenedor extends ParaOrganizar {
  readonly empezar: QueEvento;
}

export function EventosContenedor({
  iglesia,
  quien,
  repositorio,
  empezar,
  alVolver,
}: PropsEventosContenedor) {
  const { t } = useTranslation();
  // Volver de lo primero que se abrió es salir de aquí.
  const [pila, setPila] = useState<readonly QueEvento[]>([empezar]);
  const sitio = useRef(SIN_ABRIR);
  const abrir = (vista: QueEvento): void => setPila((antes) => [...antes, vista]);
  const volver = (): void => {
    if (pila.length <= 1) alVolver();
    else setPila((antes) => antes.slice(0, -1));
  };

  const eventos = useEventosQueSeOrganizan(iglesia.id, repositorio);
  const cuantos = useCuantosVienen(iglesia.id, repositorio);
  const grupos = useGruposDeIglesia(iglesia.id, repositorio);
  const titulo = t('iglesia.organizar.partes.eventos.titulo');

  const sinCargar = cargaFallida(eventos, grupos);
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={volver} />;
  }
  if (eventos.data === undefined || grupos.data === undefined) {
    return <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={volver} />;
  }

  // Quien solo lleva un grupo, los de su grupo.
  const suyos = eventos.data.filter(
    ({ grupoId }) => organizaTodo(quien) || (grupoId !== null && llevaElGrupo(quien, grupoId)),
  );
  const comun = { iglesia, quien, repositorio, alVolver: volver };
  const vista = pila.at(-1) ?? empezar;

  if (vista.que === 'escribir') {
    return (
      <EscribirEvento
        {...comun}
        key={vista.id ?? 'nuevo'}
        evento={suyos.find(({ id }) => id === vista.id)}
        grupoId={vista.grupoId}
        eventos={suyos}
        grupos={grupos.data.filter(({ id }) => llevaElGrupo(quien, id))}
        alGuardado={(id) =>
          // De uno nuevo se vuelve a lo que se acaba de poner.
          setPila((antes) => [
            ...antes.slice(0, -1),
            ...(vista.id === null ? [{ que: 'evento' as const, id }] : []),
          ])
        }
      />
    );
  }
  if (vista.que === 'evento') {
    const evento = suyos.find(({ id }) => id === vista.id);
    if (evento === undefined) {
      return (
        <PantallaBase titulo={titulo} alVolver={volver}>
          <EstadoVacio
            icono="calendario"
            tinte="arcilla"
            titulo={t('iglesia.evento.noEsta')}
            mensaje={t('iglesia.evento.noEstaTexto')}
          />
        </PantallaBase>
      );
    }
    return (
      <EventoPorDentro
        {...comun}
        key={evento.id}
        evento={evento}
        grupo={grupos.data.find(({ id }) => id === evento.grupoId)?.nombre ?? null}
        hayMas={haySiguientes(evento, suyos)}
        alEditar={() => abrir({ que: 'escribir', id: evento.id, grupoId: evento.grupoId })}
      />
    );
  }
  return (
    <PantallaEventosQueSeOrganizan
      iglesia={iglesia.nombre}
      eventos={suyos}
      cuantos={cuantos.data}
      sinCargar={cargaFallida(cuantos)}
      ahora={new Date()}
      sitio={sitio}
      alAbrir={(id) => abrir({ que: 'evento', id })}
      alCrear={() =>
        abrir({
          que: 'escribir',
          id: null,
          grupoId: organizaTodo(quien) ? null : (quien.llevaGrupos[0] ?? null),
        })
      }
      alVolver={volver}
    />
  );
}

function EventoPorDentro({
  repositorio,
  evento,
  alVolver,
  ...resto
}: ParaOrganizar & {
  readonly evento: EventoDeIglesia;
  readonly grupo: string | null;
  readonly hayMas: boolean;
  readonly alEditar: () => void;
}) {
  const vienen = useQuienViene(evento.id, repositorio);
  const accion = useAccionDeOrganizar(repositorio);
  const marcar = useMarcarAsistencia(evento.id, repositorio);
  const { grupo, hayMas, alEditar } = resto;
  return (
    <PantallaEventoQueSeOrganiza
      evento={evento}
      grupo={grupo}
      hayMas={hayMas}
      vienen={vienen.data}
      sinCargar={cargaFallida(vienen)}
      ahora={new Date()}
      trabajando={accion.isPending}
      fallo={falloDeLoUltimo([accion, 'errores.cambio'], [marcar, 'errores.cambio'])}
      alEditar={alEditar}
      alCancelar={(yLosSiguientes, alSalirBien) =>
        accion.mutate(
          { hacer: 'cancelarEvento', eventoId: evento.id, yLosSiguientes },
          { onSuccess: alSalirBien },
        )
      }
      alMarcar={(usuarioId, vino) => marcar.mutate({ usuarioId, vino })}
      alVolver={alVolver}
    />
  );
}

function EscribirEvento({
  iglesia,
  quien,
  repositorio,
  evento,
  grupoId,
  eventos,
  grupos,
  alGuardado,
  alVolver,
}: ParaOrganizar & {
  /** `undefined` si es nuevo. */
  readonly evento: EventoDeIglesia | undefined;
  /** Para quién se empieza a escribir. */
  readonly grupoId: string | null;
  readonly eventos: readonly EventoDeIglesia[];
  /** Los que puede poner quien escribe. */
  readonly grupos: readonly GrupoDeIglesia[];
  readonly alGuardado: (eventoId: string) => void;
}) {
  const { t } = useTranslation();
  const repo = useRepositorioOrganizar(repositorio);
  const accion = useAccionDeOrganizar(repositorio);
  const esNuevo = evento === undefined;
  const [idNuevo] = useState(generarUuid);
  // Lo de la red puede cambiar mientras se escribe. Lo que se abrió, no.
  const [partida] = useState(() => formularioDeEvento(evento?.id ?? idNuevo, evento, grupoId));

  return (
    <FormularioAbierto
      tipo={BORRADORES_DE_IGLESIA}
      clave={claveDeBorrador('evento', evento?.id ?? null, iglesia.id)}
      esquema={esquemaFormularioEvento}
      titulo={t(`iglesia.organizar.evento.${esNuevo ? 'nuevo' : 'editar'}`)}
      alVolver={alVolver}
    >
      {({ aMedias }) => (
        <PantallaEscribirEvento
          partida={partida}
          esNuevo={esNuevo}
          aMedias={aMedias}
          hayMas={evento !== undefined && haySiguientes(evento, eventos)}
          grupos={grupos}
          paraTodos={organizaTodo(quien)}
          leerLoDeAhora={
            evento === undefined
              ? undefined
              : async () => {
                  const ahora = (await repo.eventos(iglesia.id)).find(({ id }) => id === evento.id);
                  return ahora === undefined ? null : formularioDeEvento(evento.id, ahora);
                }
          }
          alGuardar={async (escrito, yLosSiguientes) => {
            await accion.mutateAsync(
              esNuevo
                ? { hacer: 'crearEvento', iglesiaId: iglesia.id, escrito }
                : { hacer: 'cambiarEvento', escrito, yLosSiguientes },
            );
            alGuardado(escrito.id);
          }}
          alCancelar={alVolver}
        />
      )}
    </FormularioAbierto>
  );
}
