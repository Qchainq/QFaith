// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import {
  useOlvidarLoAMedias,
  usePorSeguir,
  useRegresar,
} from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeHabito } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';

import {
  useAlternarDia,
  useAnotarComoFue,
  useBuscarDia,
  useBuscarHabito,
  useDiasCumplidos,
  useEliminarHabito,
  useGuardarHabito,
  useHabitos,
  useNotasDeHabito,
  usePausarHabito,
  useResumenes,
} from '../hooks/useHabitos';
import {
  claveDeComoFue,
  diaDeComoFue,
  esquemaFormularioComoFue,
  esquemaFormularioHabito,
  type BorradorHabito,
  type Habito,
} from '../models/habito';
import { ideaDeHabito, type Idea } from '../models/ideas';
import type { ResumenHabito } from '../use-cases/gestionHabitos';
import { PantallaComoFue } from './PantallaComoFue';
import { PantallaDetalleHabito, type PropsPantallaDetalleHabito } from './PantallaDetalleHabito';
import { PantallaHabito } from './PantallaHabito';
import { PantallaHabitos } from './PantallaHabitos';

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'detalle'; readonly habitoId: string }
  | { readonly nombre: 'comoFue'; readonly habitoId: string; readonly fecha: string }
  | {
      readonly nombre: 'formulario';
      readonly clave: string;
      readonly habito?: Habito;
      readonly idea?: Idea | undefined;
    };

export interface PropsHabitosContenedor {
  /** Lo que se dejó a medias y se quiere seguir, o el hábito que se quiere ver. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alAbrirBiblia?: () => void;
  readonly alVerAgenda?: () => void;
}

export function HabitosContenedor({
  porSeguir,
  alRegresar,
  alAbrirBiblia,
  alVerAgenda,
}: PropsHabitosContenedor = {}) {
  const { t } = useTranslation();
  // El que es, también si se dejó abierta anoche: lo de ayer no está hecho hoy.
  const hoy = elDiaDe(useAhora());
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);
  const [sinGuardar, setSinGuardar] = useState(false);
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
  const buscarDia = useBuscarDia();
  const anotar = useAnotarComoFue();
  const olvidarLoAMedias = useOlvidarLoAMedias();

  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  const abrir = (destino: Vista): void => {
    alternar.reset();
    pausar.reset();
    setSinGuardar(false);
    setVista(destino);
  };
  const aLaLista = (): void => {
    olvidarFallo();
    alternar.reset();
    pausar.reset();
    setSinGuardar(false);
    setVista({ nombre: 'lista' });
  };

  // Si solo se estaba mirando otro, se cambia por el que se pide.
  const abierto = vista.nombre === 'formulario' || vista.nombre === 'comoFue';
  const abrirLoPedido = (clave: string, { escribir, idea }: PorSeguir): void => {
    const suDia = diaDeComoFue(clave);
    if (suDia !== null) setVista({ nombre: 'comoFue', ...suDia });
    else if (clave === CLAVE_NUEVO || escribir === true)
      setVista({ nombre: 'formulario', clave, idea: ideaDeHabito(idea) });
    else setVista({ nombre: 'detalle', habitoId: clave });
  };
  usePorSeguir(porSeguir, abrirLoPedido, { abierto, sinGuardar });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  if (vista.nombre === 'detalle') {
    const habito = habitos.find(({ id }) => id === vista.habitoId);
    if (habito !== undefined) {
      const sinDias = cargaFallida(dias);
      return (
        <DetalleHabito
          // De uno a otro, el día del que se ofrece contar algo vuelve a ser hoy.
          key={habito.id}
          habito={habito}
          dias={dias.data}
          hoy={hoy}
          alReintentar={sinDias?.alReintentar}
          fallo={falloDeLoUltimo([alternar, 'errores.cambio'], [pausar, 'errores.cambio'])}
          alAlternarDia={(fecha) => alternar.mutate({ habitoId: habito.id, fecha })}
          alEscribir={(fecha) => abrir({ nombre: 'comoFue', habitoId: habito.id, fecha })}
          alEditar={() => abrir({ nombre: 'formulario', clave: habito.id, habito })}
          alPausar={() => pausar.mutate(habito)}
          pausando={pausar.isPending}
          alVolver={aLaLista}
          alAbrirBiblia={alAbrirBiblia}
        />
      );
    }
  }

  if (vista.nombre === 'comoFue') {
    const { habitoId, fecha } = vista;
    const volver = (): void => abrir({ nombre: 'detalle', habitoId });
    return (
      <FormularioAbierto
        tipo="habits"
        clave={claveDeComoFue(habitoId, fecha)}
        esquema={esquemaFormularioComoFue}
        buscar={() => buscarDia(habitoId, fecha)}
        titulo={t('habitos.comoFue.titulo')}
        alVolver={volver}
        alTocar={setSinGuardar}
      >
        {({ registro, aMedias }) => (
          <PantallaComoFue
            titulo={habitos.find(({ id }) => id === habitoId)?.titulo ?? ''}
            fecha={fecha}
            hoy={hoy}
            nota={registro?.nota ?? ''}
            aMedias={aMedias}
            alGuardar={async (nota) => {
              await anotar.mutateAsync({ habitoId, fecha, nota });
              volver();
            }}
            alCancelar={volver}
          />
        )}
      </FormularioAbierto>
    );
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
        habitos={habitos}
        yaNoEsta={vista.nombre === 'detalle'}
        resumenes={resumenes}
        hoy={hoy}
        ilegibles={consulta.data?.ilegibles ?? 0}
        cargando={consulta.isPending}
        error={sinCargar !== null}
        fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
        alReintentar={() => sinCargar?.alReintentar()}
        sitio={sitio}
        alVerAgenda={alVerAgenda}
        alCrear={(idea) => abrir({ nombre: 'formulario', clave: CLAVE_NUEVO, idea })}
        alAbrir={({ id }) => abrir({ nombre: 'detalle', habitoId: id })}
        alAlternarHoy={(habitoId) => alternar.mutate({ habitoId, fecha: hoy })}
      />
    );
  }

  // Se vuelve a donde se estaba: al hábito, si se ha entrado a corregirlo.
  const suyo = vista.habito?.id;
  const volver = (): void => {
    olvidarFallo();
    setSinGuardar(false);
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
      alTocar={setSinGuardar}
      siNoEsta={
        vista.clave === CLAVE_NUEVO ? undefined : (
          <EstadoVacio icono="habitos" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
    >
      {({ registro: habito, aMedias, marca }) => (
        <PantallaHabito
          idea={vista.idea}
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
                  await olvidarLoAMedias('habits', (clave) => diaDeComoFue(clave)?.habitoId === id);
                  aLaLista();
                },
              })}
        />
      )}
    </FormularioAbierto>
  );
}

/** Aparte porque lo que se escribió de cada día solo se abre con él delante. */
function DetalleHabito(
  props: Omit<PropsPantallaDetalleHabito, 'notas' | 'sinNotas' | 'alVerAntes'>,
) {
  const { habito, hoy, dias = [] } = props;
  const { consulta, desde, verTodas } = useNotasDeHabito(habito.id, hoy);
  return (
    <PantallaDetalleHabito
      {...props}
      notas={consulta.data ?? []}
      sinNotas={cargaFallida(consulta)}
      alVerAntes={dias.some((dia) => dia < desde) ? verTodas : undefined}
    />
  );
}
