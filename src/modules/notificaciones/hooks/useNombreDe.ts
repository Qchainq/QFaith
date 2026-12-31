// Cómo se llama lo que señalaba un aviso. Con la aplicación ya abierta y desbloqueada.
import { useTranslation } from 'react-i18next';

import { useApuntes } from '@modules/agenda/hooks/useAgenda';
import { herramientaDelAviso } from '@modules/agenda/models/clave';
import { useHabitos } from '@modules/habitos/hooks/useHabitos';
import { useEventosDeMisIglesias } from '@modules/iglesia/hooks/useIglesia';
import { usePeticionesConAviso } from '@modules/oracion/hooks/useOracion';
import { usePersonas } from '@modules/personas/hooks/usePersonas';
import { useMisPlanes, usePlanesGuardados } from '@modules/planes/hooks/usePlanes';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { useAccionesConAviso } from '@modules/sermones/hooks/useSermones';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import type { LoSenalado } from '@shared/services/notificaciones/puertoNotificaciones';

/** `null` si ya no existe, y sin definir si de ese módulo no se sabe el nombre aquí. */
export type NombreDe = (uno: LoSenalado) => string | null | undefined;

export function useNombreDe(): {
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
  readonly nombreDe: NombreDe;
} {
  const { t } = useTranslation();
  const habitos = useHabitos();
  const peticiones = usePeticionesConAviso();
  const acciones = useAccionesConAviso();
  const apuntes = useApuntes();
  const personas = usePersonas();
  const predicaciones = usePredicaciones();
  const planes = useMisPlanes();
  const guardados = usePlanesGuardados();
  // Del que no se encuentra no se dice que ya no está: puede ser que falte red.
  const { eventos } = useEventosDeMisIglesias();
  const consultas = [
    habitos,
    peticiones,
    acciones,
    apuntes,
    personas,
    predicaciones,
    planes,
    guardados,
  ];

  return {
    cargando: consultas.some(({ isPending }) => isPending),
    sinCargar: cargaFallida(...consultas),
    nombreDe: ({ ruta, entidadId }) => {
      const suyo = <Uno extends { readonly id: string }>(
        todos: readonly Uno[] | undefined,
        nombre: (uno: Uno) => string,
      ): string | null => {
        const uno = todos?.find(({ id }) => id === entidadId);
        return uno === undefined ? null : nombre(uno);
      };
      switch (ruta) {
        case 'Habitos':
          return suyo(habitos.data?.habitos, ({ titulo }) => titulo);
        case 'Oracion':
          return suyo(peticiones.data, ({ titulo }) => titulo);
        case 'Sermones':
          return suyo(acciones.data, ({ texto }) => texto);
        case 'Agenda': {
          const herramienta = herramientaDelAviso(entidadId);
          return herramienta === null
            ? suyo(apuntes.data?.apuntes, ({ titulo }) => titulo)
            : t(`agenda.organizar.${herramienta}.titulo`);
        }
        case 'Personas':
          return suyo(personas.data?.todos, ({ nombre }) => nombre);
        case 'Predicaciones':
          return suyo(predicaciones.data?.todos, ({ titulo }) => titulo);
        case 'Planes': {
          const plan = planes.data?.find(({ id }) => id === entidadId);
          // Uno del catálogo puede no haber bajado todavía: se sigue, y aún no se sabe su nombre.
          return plan === undefined ? null : guardados.data?.get(plan.planId)?.plan.titulo;
        }
        case 'Iglesia':
          return suyo(eventos, ({ titulo }) => titulo) ?? undefined;
        default:
          return undefined;
      }
    },
  };
}
