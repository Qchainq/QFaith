// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeHabito } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';

import {
  useAlternarDia,
  useBuscarHabito,
  useDiasCumplidos,
  useEliminarHabito,
  useGuardarHabito,
  useHabitos,
  usePausarHabito,
  useResumenes,
} from '../hooks/useHabitos';
import { esquemaFormularioHabito, type BorradorHabito, type Habito } from '../models/habito';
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
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** El hábito del aviso que se ha tocado, si se ha llegado así. */
  readonly delAviso?: string | null;
  readonly alAbrirBiblia?: () => void;
  readonly alVerAgenda?: () => void;
}

export function HabitosContenedor({
  porSeguir,
  alRegresar,
  delAviso = null,
  alAbrirBiblia,
  alVerAgenda,
}: PropsHabitosContenedor = {}) {
  const { t } = useTranslation();
  // El que es, también si se dejó abierta anoche: lo de ayer no está hecho hoy.
  const hoy = elDiaDe(useAhora());
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);
  // El aviso ya está visto: lo que se borre después no es que «ya no esté».
  const [visto, setVisto] = useState<string | null>(null);
  const consulta = useHabitos();
  const habitos = consulta.data?.habitos ?? [];
  const resumenesConsulta = useResumenes(
    habitos.map((habito) => habito.id),
    hoy,
  );

  const buscar = useBuscarHabito();
  const guardar = useGuardarHabito();
  const alternar = useAlternarDia();
  const pausar = usePausarHabito();
  const dias = useDiasCumplidos(vista.nombre === 'detalle' ? vista.habitoId : null);
  const eliminar = useEliminarHabito();

  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  const abrir = (destino: Vista): void => {
    alternar.reset();
    pausar.reset();
    setVisto(delAviso);
    setVista(destino);
  };
  const aLaLista = (): void => {
    olvidarFallo();
    alternar.reset();
    pausar.reset();
    setVista({ nombre: 'lista' });
  };

  usePorSeguir(porSeguir, (clave, { escribir }) => {
    // Con algo abierto no se cierra: se perdería.
    setVista((antes) => {
      if (antes.nombre === 'formulario') return antes;
      return clave === CLAVE_NUEVO || escribir === true
        ? { nombre: 'formulario', clave }
        : { nombre: 'detalle', habitoId: clave };
    });
  });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  if (vista.nombre === 'detalle') {
    const habito = habitos.find(({ id }) => id === vista.habitoId);
    if (habito !== undefined) {
      const sinDias = cargaFallida(dias);
      return (
        <PantallaDetalleHabito
          habito={habito}
          dias={dias.data}
          hoy={hoy}
          alReintentar={sinDias?.alReintentar}
          fallo={falloDeLoUltimo([alternar, 'errores.cambio'], [pausar, 'errores.cambio'])}
          alAlternarDia={(fecha) => alternar.mutate({ habitoId: habito.id, fecha })}
          alEditar={() => abrir({ nombre: 'formulario', clave: habito.id, habito })}
          alPausar={() => pausar.mutate(habito)}
          pausando={pausar.isPending}
          alVolver={aLaLista}
          alAbrirBiblia={alAbrirBiblia}
        />
      );
    }
  }

  // También si el que se miraba se ha borrado en otro teléfono.
  if (vista.nombre !== 'formulario') {
    // Los resúmenes también: sin saber si el de hoy está hecho, marcarlo lo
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
        hoy={hoy}
        ilegibles={consulta.data?.ilegibles ?? 0}
        cargando={consulta.isPending}
        error={sinCargar !== null}
        fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
        alReintentar={() => sinCargar?.alReintentar()}
        sitio={sitio}
        alVerAgenda={alVerAgenda}
        alCrear={() => abrir({ nombre: 'formulario', clave: CLAVE_NUEVO })}
        alAbrir={({ id }) => abrir({ nombre: 'detalle', habitoId: id })}
        alAlternarHoy={(habitoId) => alternar.mutate({ habitoId, fecha: hoy })}
      />
    );
  }

  // Se vuelve a donde se estaba: al hábito, si se ha entrado a corregirlo.
  const suyo = vista.habito?.id;
  const volver = (): void => {
    olvidarFallo();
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
      siNoEsta={
        vista.clave === CLAVE_NUEVO ? undefined : (
          <EstadoVacio icono="habitos" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
    >
      {({ registro: habito, aMedias, marca }) => (
        <PantallaHabito
          aMedias={aMedias}
          alGuardar={async (borrador: BorradorHabito) => {
            const guardado = await guardar.mutateAsync({ ...borrador, marca });
            await trasGuardar(recordatorioDeHabito(guardado));
            volver();
          }}
          avisos={avisos}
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
