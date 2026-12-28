// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import {
  usePedirPermisoNotificaciones,
  useSituacionDeAviso,
} from '@modules/notificaciones/hooks/useRecordatorios';
import { usePreferenciasDeAviso } from '@modules/notificaciones/services/contextoNotificaciones';
import { useGuardarAjustes } from '@modules/perfil/hooks/usePerfil';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import { SILENCIO_POR_DEFECTO, LIMITES_MAXIMOS } from '@shared/services/notificaciones/politica';
import { aHora } from '@shared/services/notificaciones/programacion';

import {
  useAlternarDia,
  useBuscarHabito,
  useDiasCumplidos,
  useEliminarHabito,
  useGuardarHabito,
  useHabitos,
  useResumenes,
} from '../hooks/useHabitos';
import {
  esquemaFormularioHabito,
  fechaDeHoy,
  type BorradorHabito,
  type Habito,
} from '../models/habito';
import type { ResumenHabito } from '../use-cases/gestionHabitos';
import { PantallaDetalleHabito } from './PantallaDetalleHabito';
import { PantallaHabito } from './PantallaHabito';
import { PantallaHabitos } from './PantallaHabitos';

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'detalle'; readonly habitoId: string }
  | { readonly nombre: 'formulario'; readonly clave: string; readonly habito?: Habito };

export interface PropsHabitosContenedor {
  /** Lo que se dejó a medias y se quiere seguir. */
  readonly porSeguir?: PorSeguir | undefined;
  /** El hábito del aviso que se ha tocado, si se ha llegado así. */
  readonly delAviso?: string | null;
}

export function HabitosContenedor({ porSeguir, delAviso = null }: PropsHabitosContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);
  // El aviso ya está visto: lo que se borre después no es que «ya no esté».
  const [visto, setVisto] = useState<string | null>(null);
  const consulta = useHabitos();
  const habitos = consulta.data?.habitos ?? [];
  const resumenesConsulta = useResumenes(habitos.map((habito) => habito.id));

  const buscar = useBuscarHabito();
  const guardar = useGuardarHabito();
  const alternar = useAlternarDia();
  const dias = useDiasCumplidos(vista.nombre === 'detalle' ? vista.habitoId : null);
  const eliminar = useEliminarHabito();

  const situacionDe = useSituacionDeAviso();
  const pedirPermiso = usePedirPermisoNotificaciones();
  const preferencias = usePreferenciasDeAviso();
  const ajustes = useGuardarAjustes();
  const silencio = preferencias?.silencio ?? SILENCIO_POR_DEFECTO;

  const abrir = (destino: Vista): void => {
    alternar.reset();
    setVisto(delAviso);
    setVista(destino);
  };
  const aLaLista = (): void => {
    ajustes.reset();
    alternar.reset();
    setVista({ nombre: 'lista' });
  };

  usePorSeguir(porSeguir, (clave) => {
    // Con algo abierto no se cierra: se perdería.
    setVista((antes) => (antes.nombre === 'formulario' ? antes : { nombre: 'formulario', clave }));
  });

  if (vista.nombre === 'detalle') {
    const habito = habitos.find(({ id }) => id === vista.habitoId);
    if (habito !== undefined) {
      const sinDias = cargaFallida(dias);
      return (
        <PantallaDetalleHabito
          habito={habito}
          dias={dias.data}
          hoy={fechaDeHoy()}
          alReintentar={sinDias?.alReintentar}
          fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
          alAlternarDia={(fecha) => alternar.mutate({ habitoId: habito.id, fecha })}
          alEditar={() => abrir({ nombre: 'formulario', clave: habito.id, habito })}
          alVolver={aLaLista}
        />
      );
    }
  }

  // También si el que se miraba se ha borrado en otro teléfono.
  if (vista.nombre !== 'formulario') {
    // Los resúmenes también: sin saber si el de hoy está hecho, «Marcar hoy» lo
    // desmarcaría.
    const sinCargar = cargaFallida(consulta, ...resumenesConsulta);
    const resumenes: Record<string, ResumenHabito | undefined> = {};
    habitos.forEach((habito, indice) => {
      resumenes[habito.id] = resumenesConsulta[indice]?.data;
    });

    return (
      <PantallaHabitos
        // El del aviso, delante: es el que se viene a marcar.
        habitos={[
          ...habitos.filter(({ id }) => id === delAviso),
          ...habitos.filter(({ id }) => id !== delAviso),
        ]}
        yaNoEsta={
          delAviso !== null && delAviso !== visto && !habitos.some(({ id }) => id === delAviso)
        }
        resumenes={resumenes}
        ilegibles={consulta.data?.ilegibles ?? 0}
        cargando={consulta.isPending}
        error={sinCargar !== null}
        fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
        alReintentar={() => sinCargar?.alReintentar()}
        sitio={sitio}
        alCrear={() => abrir({ nombre: 'formulario', clave: CLAVE_NUEVO })}
        alAbrir={({ id }) => abrir({ nombre: 'detalle', habitoId: id })}
        alAlternarHoy={(habitoId) => alternar.mutate({ habitoId })}
      />
    );
  }

  // Se vuelve a donde se estaba: al hábito, si se ha entrado a corregirlo.
  const suyo = vista.habito?.id;
  const volver = (): void => {
    ajustes.reset();
    setVista(suyo === undefined ? { nombre: 'lista' } : { nombre: 'detalle', habitoId: suyo });
  };

  return (
    <FormularioAbierto
      tipo="habits"
      clave={vista.clave}
      esquema={esquemaFormularioHabito}
      registro={vista.habito}
      buscar={buscar}
      titulo={t('habitos.titulo')}
      alVolver={volver}
    >
      {({ registro: habito, aMedias }) => (
        <PantallaHabito
          aMedias={aMedias}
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
          {...(habito === undefined
            ? {}
            : {
                habito,
                alEliminar: async (id: string) => {
                  await eliminar.mutateAsync(id);
                  aLaLista();
                },
              })}
        />
      )}
    </FormularioAbierto>
  );
}
