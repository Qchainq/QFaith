// Organizar una iglesia: cada parte en su sitio, y volver a la de antes al cerrarla.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PublicarContenedor } from '@modules/sermones/screens/PublicarContenedor';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import type { RepositorioOrganizarIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { PropsGruposDeIglesia } from '../components/GruposDeIglesia';
import type { ParaOrganizar } from '../components/comunesDeOrganizar';
import { TodaviaNo } from '../components/TodaviaNo';
import { useAccionDeIglesia, useSolicitudes } from '../hooks/useIglesia';
import {
  useFichaDeIglesia,
  useGruposDeIglesia,
  useQuienOrganiza,
  useSePuedeOrganizar,
} from '../hooks/useOrganizar';
import {
  cambiaLosDatos,
  llevaElGrupo,
  organizaTodo,
  tieneAlgoQueOrganizar,
  type QuienOrganiza,
} from '../models/organizar';
import type { IglesiaConRol } from '../use-cases/gestionIglesia';
import { DatosContenedor } from './DatosContenedor';
import { EscribirGrupoContenedor } from './EscribirGrupoContenedor';
import { EventosContenedor, type QueEvento } from './EventosContenedor';
import { GrupoContenedor } from './GrupoContenedor';
import { PantallaGrupos } from './PantallaGrupos';
import { PantallaOrganizar, type ParteDeOrganizar } from './PantallaOrganizar';
import { PantallaSolicitudes } from './PantallaSolicitudes';
import { PersonasContenedor } from './PersonasContenedor';

/** Por dónde se entra: por el principio, por un evento, o a poner lo primero. */
export type PorDondeEmpezar =
  | { readonly que: 'inicio' }
  | { readonly que: 'evento'; readonly id: string }
  | { readonly que: 'escribir'; readonly cual: 'grupo' | 'evento' };

type Vista =
  | { readonly que: 'inicio' }
  | { readonly que: 'solicitudes' | 'personas' | 'grupos' | 'sermones' | 'datos' }
  | { readonly que: 'eventos'; readonly empezar: QueEvento }
  | { readonly que: 'grupo'; readonly id: string }
  | { readonly que: 'escribirGrupo'; readonly id: string | null };

const EVENTO_NUEVO = { que: 'escribir', id: null, grupoId: null } as const;

function pilaPara(empezar: PorDondeEmpezar): readonly Vista[] {
  if (empezar.que === 'inicio') return [{ que: 'inicio' }];
  if (empezar.que === 'evento') return [{ que: 'eventos', empezar }];
  // Al acabar se queda en «Organizar», donde está lo demás que se puede hacer.
  return [
    { que: 'inicio' },
    empezar.cual === 'grupo'
      ? { que: 'escribirGrupo', id: null }
      : { que: 'eventos', empezar: EVENTO_NUEVO },
  ];
}

function partesPara(quien: QuienOrganiza): readonly ParteDeOrganizar[] {
  if (!organizaTodo(quien)) return ['solicitudes', 'grupos', 'eventos'];
  return [
    'solicitudes',
    'personas',
    'grupos',
    'eventos',
    'sermones',
    ...(cambiaLosDatos(quien) ? (['datos'] as const) : []),
  ];
}

export interface PropsOrganizarContenedor extends Pick<PropsGruposDeIglesia, 'lecturaDe'> {
  readonly suya: IglesiaConRol;
  readonly empezar: PorDondeEmpezar;
  /** Inyectables para las pruebas: evitan depender de la red. */
  readonly iglesia?: RepositorioIglesia | undefined;
  readonly organizar?: RepositorioOrganizarIglesia | undefined;
  readonly alCerrar: () => void;
}

export function OrganizarContenedor({
  suya,
  empezar,
  iglesia: comoMiembro,
  organizar: repositorio,
  lecturaDe,
  alCerrar,
}: PropsOrganizarContenedor) {
  const { t } = useTranslation();
  const [pila, setPila] = useState(() => pilaPara(empezar));
  const abrir = (vista: Vista): void => setPila((antes) => [...antes, vista]);
  const volver = (): void => {
    if (pila.length <= 1) alCerrar();
    else setPila((antes) => antes.slice(0, -1));
  };

  const { iglesia } = suya;
  const quien = useQuienOrganiza(suya, comoMiembro);
  const sePuede = useSePuedeOrganizar(repositorio);
  const ficha = useFichaDeIglesia(iglesia.id, repositorio);
  const grupos = useGruposDeIglesia(iglesia.id, repositorio);
  const solicitudes = useSolicitudes(comoMiembro);
  const contestar = useAccionDeIglesia(comoMiembro);
  const titulo = t('iglesia.organizar.titulo');

  if (sePuede.data === false) return <TodaviaNo titulo={titulo} alVolver={alCerrar} />;
  if (quien === null || !tieneAlgoQueOrganizar(quien)) {
    // Ha dejado su encargo, o se lo han quitado con esto abierto.
    return (
      <PantallaBase titulo={titulo} descripcion={iglesia.nombre} alVolver={alCerrar}>
        <EstadoVacio
          icono="iglesia"
          tinte="arcilla"
          titulo={t('iglesia.organizar.yaNo.titulo')}
          mensaje={t('iglesia.organizar.yaNo.texto')}
        />
      </PantallaBase>
    );
  }

  const comun: ParaOrganizar = { iglesia, quien, repositorio, alVolver: volver };
  const codigo = ficha.data?.codigo ?? iglesia.slug;
  // Las de aquí: se puede llevar más de una iglesia. Los acompañamientos no son de ninguna.
  const suyas = (solicitudes.data ?? []).filter(({ iglesiaId }) => iglesiaId === iglesia.id);
  const vista = pila.at(-1) ?? { que: 'inicio' as const };

  switch (vista.que) {
    case 'inicio':
      return (
        <PantallaOrganizar
          nombre={iglesia.nombre}
          codigo={codigo}
          partes={partesPara(quien)}
          solicitudes={suyas.length}
          sinCargar={cargaFallida(solicitudes)}
          alAbrir={(que) => abrir(que === 'eventos' ? { que, empezar: { que: 'lista' } } : { que })}
          alCerrar={volver}
        />
      );
    case 'solicitudes':
      return (
        <PantallaSolicitudes
          nombre={iglesia.nombre}
          codigo={codigo}
          solicitudes={suyas}
          sinCargar={cargaFallida(solicitudes)}
          fallo={falloDeLoUltimo([contestar, 'errores.cambio'])}
          trabajando={contestar.isPending}
          alHacer={(accion) => contestar.mutate(accion)}
          alVolver={volver}
        />
      );
    case 'personas':
      return <PersonasContenedor {...comun} />;
    case 'eventos':
      return <EventosContenedor {...comun} empezar={vista.empezar} />;
    case 'sermones':
      return (
        <PublicarContenedor
          iglesia={iglesia}
          repositorio={repositorio}
          miNombre={suya.membresia.nombre}
          alVolver={volver}
        />
      );
    case 'datos':
      return <DatosContenedor {...comun} alCerrada={alCerrar} />;
    default:
  }

  const deGrupos = t('iglesia.organizar.partes.grupos.titulo');
  const sinGrupos = cargaFallida(grupos);
  if (sinGrupos !== null) {
    return <PantallaConError titulo={deGrupos} carga={sinGrupos} alVolver={volver} />;
  }
  if (grupos.data === undefined) {
    return (
      <PantallaBase titulo={deGrupos} mensajeCargando={t('comun.cargando')} alVolver={volver} />
    );
  }
  const losQueLleva = grupos.data.filter(({ id }) => llevaElGrupo(quien, id));
  if (vista.que === 'escribirGrupo') {
    return (
      <EscribirGrupoContenedor
        {...comun}
        key={vista.id ?? 'nuevo'}
        grupo={losQueLleva.find(({ id }) => id === vista.id)}
        alGuardado={(id) =>
          // De uno nuevo se vuelve a lo que se acaba de crear.
          setPila((antes) => [
            ...antes.slice(0, -1),
            ...(vista.id === null ? [{ que: 'grupo' as const, id }] : []),
          ])
        }
      />
    );
  }
  const grupo = vista.que === 'grupo' ? losQueLleva.find(({ id }) => id === vista.id) : undefined;
  if (grupo !== undefined) {
    return (
      <GrupoContenedor
        {...comun}
        key={grupo.id}
        grupo={grupo}
        comoMiembro={comoMiembro}
        lecturaDe={lecturaDe}
        alEditar={() => abrir({ que: 'escribirGrupo', id: grupo.id })}
        alPonerEvento={() =>
          abrir({ que: 'eventos', empezar: { ...EVENTO_NUEVO, grupoId: grupo.id } })
        }
      />
    );
  }
  return (
    <PantallaGrupos
      iglesia={iglesia.nombre}
      grupos={losQueLleva}
      alAbrir={(id) => abrir({ que: 'grupo', id })}
      alCrear={organizaTodo(quien) ? () => abrir({ que: 'escribirGrupo', id: null }) : undefined}
      alVolver={volver}
    />
  );
}
