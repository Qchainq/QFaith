// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useState } from 'react';
import { Linking } from 'react-native';

import {
  usePedirPermisoNotificaciones,
  useSituacionDeAviso,
} from '@modules/notificaciones/hooks/useRecordatorios';
import { usePreferenciasDeAviso } from '@modules/notificaciones/services/contextoNotificaciones';
import { useGuardarAjustes } from '@modules/perfil/hooks/usePerfil';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { SILENCIO_POR_DEFECTO, LIMITES_MAXIMOS } from '@shared/services/notificaciones/politica';
import { aHora } from '@shared/services/notificaciones/programacion';

import {
  useAlternarHoy,
  useEliminarHabito,
  useGuardarHabito,
  useHabitos,
  useResumenes,
} from '../hooks/useHabitos';
import type { BorradorHabito, Habito } from '../models/habito';
import type { ResumenHabito } from '../use-cases/gestionHabitos';
import { PantallaHabito } from './PantallaHabito';
import { PantallaHabitos } from './PantallaHabitos';

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'nuevo' }
  | { readonly nombre: 'editar'; readonly habito: Habito };

export function HabitosContenedor() {
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const consulta = useHabitos();
  const habitos = consulta.data?.habitos ?? [];
  const resumenesConsulta = useResumenes(habitos.map((habito) => habito.id));

  const guardar = useGuardarHabito();
  const alternar = useAlternarHoy();
  const eliminar = useEliminarHabito();

  const situacionDe = useSituacionDeAviso();
  const pedirPermiso = usePedirPermisoNotificaciones();
  const preferencias = usePreferenciasDeAviso();
  const ajustes = useGuardarAjustes();
  const silencio = preferencias?.silencio ?? SILENCIO_POR_DEFECTO;

  const abrir = (destino: Vista): void => {
    alternar.reset();
    setVista(destino);
  };
  const volver = (): void => {
    ajustes.reset();
    setVista({ nombre: 'lista' });
  };

  if (vista.nombre === 'lista') {
    // Los resúmenes también: sin saber si el de hoy está hecho, «Marcar hoy» lo
    // desmarcaría.
    const sinCargar = cargaFallida(consulta, ...resumenesConsulta);
    const resumenes: Record<string, ResumenHabito | undefined> = {};
    habitos.forEach((habito, indice) => {
      resumenes[habito.id] = resumenesConsulta[indice]?.data;
    });

    return (
      <PantallaHabitos
        habitos={habitos}
        resumenes={resumenes}
        ilegibles={consulta.data?.ilegibles ?? 0}
        cargando={consulta.isPending}
        error={sinCargar !== null}
        fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
        alReintentar={() => sinCargar?.alReintentar()}
        alCrear={() => abrir({ nombre: 'nuevo' })}
        alAbrir={(habito) => abrir({ nombre: 'editar', habito })}
        alAlternarHoy={(habitoId) => alternar.mutate(habitoId)}
      />
    );
  }

  const enEdicion = vista.nombre === 'editar' ? vista.habito : undefined;

  return (
    <PantallaHabito
      {...(enEdicion === undefined ? {} : { habito: enEdicion })}
      guardando={guardar.isPending}
      alGuardar={async (borrador: BorradorHabito) => {
        const guardado = await guardar.mutateAsync(borrador);
        // El hábito ya está guardado: diga lo que diga la persona, o falle el
        // teléfono, no se pierde. El formulario ya ha explicado para qué es.
        if (situacionDe(guardado) === 'porPedir') {
          await pedirPermiso.mutateAsync().catch(() => undefined);
        }
        volver();
      }}
      avisos={{
        situacionDe,
        silencio: { desde: aHora(silencio.desdeMinuto), hasta: aHora(silencio.hastaMinuto) },
        maximo: (preferencias?.limites ?? LIMITES_MAXIMOS).espiritualesAlDia,
        error: falloDeLoUltimo([ajustes, 'errores.cambio']),
        alEncender: () => ajustes.mutate({ notificaciones: true }),
        alAbrirAjustes: () => void Linking.openSettings(),
      }}
      alCancelar={volver}
      {...(enEdicion === undefined
        ? {}
        : {
            alEliminar: async (id: string) => {
              await eliminar.mutateAsync(id);
              volver();
            },
          })}
    />
  );
}
