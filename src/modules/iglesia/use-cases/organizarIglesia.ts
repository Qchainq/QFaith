// Lo que hace quien organiza la iglesia. Quién puede qué lo decide el servidor (migración 0039).
import type { Motivo } from '@shared/services/supabase/repositorioComparticion';
import type {
  FichaDeIglesia,
  RepositorioOrganizarIglesia,
  SobreQueSeAvisa,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import type {
  EncargoQueSeDa,
  FormularioDatos,
  FormularioEvento,
  FormularioGrupo,
} from '../models/organizar';
import { datosQueSeGuardan } from './datosDeIglesia';
import { eventoQueSeGuarda } from './eventos';
import { grupoQueSeGuarda } from './grupos';

export type AccionDeOrganizar =
  | {
      readonly hacer: 'cambiarDatos';
      readonly ficha: FichaDeIglesia;
      readonly escrito: FormularioDatos;
    }
  | { readonly hacer: 'cerrarIglesia'; readonly iglesiaId: string }
  | {
      readonly hacer: 'darEncargo';
      readonly membresiaId: string;
      readonly encargo: EncargoQueSeDa;
    }
  | { readonly hacer: 'sacar'; readonly membresiaId: string }
  | {
      readonly hacer: 'guardarGrupo';
      readonly iglesiaId: string;
      readonly escrito: FormularioGrupo;
      readonly esNuevo: boolean;
    }
  | { readonly hacer: 'cerrarGrupo'; readonly grupoId: string }
  | {
      readonly hacer: 'ponerQuienLoLleva';
      readonly grupoId: string;
      readonly usuarioId: string | null;
    }
  | { readonly hacer: 'sacarDelGrupo'; readonly membresiaId: string }
  | {
      readonly hacer: 'crearEvento';
      readonly iglesiaId: string;
      readonly escrito: FormularioEvento;
    }
  | {
      readonly hacer: 'cambiarEvento';
      readonly escrito: FormularioEvento;
      readonly yLosSiguientes: boolean;
    }
  | {
      readonly hacer: 'cancelarEvento';
      readonly eventoId: string;
      readonly yLosSiguientes: boolean;
    }
  | {
      readonly hacer: 'marcarAsistencia';
      readonly eventoId: string;
      readonly usuarioId: string;
      readonly vino: boolean;
    }
  /** Puede cualquiera, no solo quien organiza. */
  | {
      readonly hacer: 'avisar';
      readonly sobre: SobreQueSeAvisa;
      readonly id: string;
      readonly motivo: Motivo;
    };

export async function hacerAlOrganizar(
  repositorio: RepositorioOrganizarIglesia,
  accion: AccionDeOrganizar,
): Promise<void> {
  switch (accion.hacer) {
    case 'cambiarDatos':
      return repositorio.cambiar(accion.ficha.id, datosQueSeGuardan(accion.escrito, accion.ficha));
    case 'cerrarIglesia':
      return repositorio.cerrar(accion.iglesiaId);
    case 'darEncargo':
      return repositorio.darEncargo(accion.membresiaId, accion.encargo);
    case 'sacar':
      return repositorio.sacar(accion.membresiaId);
    case 'guardarGrupo': {
      const grupo = grupoQueSeGuarda(accion.escrito, accion.iglesiaId);
      return accion.esNuevo
        ? repositorio.crearGrupo(grupo)
        : repositorio.cambiarGrupo({ ...grupo, grupoId: grupo.id });
    }
    case 'cerrarGrupo':
      return repositorio.cerrarGrupo(accion.grupoId);
    case 'ponerQuienLoLleva':
      return repositorio.ponerQuienLoLleva(accion.grupoId, accion.usuarioId);
    case 'sacarDelGrupo':
      return repositorio.sacarDelGrupo(accion.membresiaId);
    case 'crearEvento': {
      const { id, grupoId, semanas } = accion.escrito;
      return repositorio.crearEvento({
        ...eventoQueSeGuarda(accion.escrito),
        id,
        iglesiaId: accion.iglesiaId,
        grupoId,
        semanas,
      });
    }
    case 'cambiarEvento':
      return repositorio.cambiarEvento({
        ...eventoQueSeGuarda(accion.escrito),
        eventoId: accion.escrito.id,
        yLosSiguientes: accion.yLosSiguientes,
      });
    case 'cancelarEvento':
      return repositorio.cancelarEvento(accion.eventoId, accion.yLosSiguientes);
    case 'marcarAsistencia':
      return repositorio.marcarAsistencia(accion);
    case 'avisar':
      return repositorio.avisarDeAbuso(accion);
  }
}
