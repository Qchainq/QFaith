// Contenedor de lo que se prepara para predicar o enseñar: la lista, y lo que hay abierto
// encima.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useLetraAlLeer } from '@modules/biblia/hooks/useLetraAlLeer';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

import {
  useBuscarPredicacion,
  useEliminarPredicacion,
  useGuardarPasos,
  useGuardarPredicacion,
  usePredicaciones,
  useUsarOtraVez,
} from '../hooks/usePredicaciones';
import { leerClaveDeParte } from '../models/clave';
import { esquemaFormularioPredicacion } from '../models/predicacion';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { avisoPedido } from '../use-cases/formularioPredicacion';
import { PantallaEditarPredicacion } from './PantallaEditarPredicacion';
import { PantallaLeerBosquejo } from './PantallaLeerBosquejo';
import { AL_EMPEZAR, DE_UNA_VEZ, PantallaListaPredicaciones } from './PantallaListaPredicaciones';
import { PantallaPreparar } from './PantallaPreparar';

/** Lo que se abre sobre la lista. Al cerrar una cosa se ve la de debajo. */
type Vista =
  | { readonly nombre: 'ver'; readonly id: string; readonly recienSacada?: true }
  | { readonly nombre: 'leer'; readonly id: string }
  | { readonly nombre: 'escribir'; readonly clave: string; readonly dia?: string | undefined };

/** Lo que se pide al llegar desde fuera: seguir escribiendo, o mirar. */
const vistaDe = ({ clave, escribir, dia }: PorSeguir): Vista =>
  clave === CLAVE_NUEVO || (escribir === true && leerClaveDeParte(clave) === null)
    ? { nombre: 'escribir', clave, dia }
    : // Lo que quedó sin guardar en una parada es de su predicación.
      { nombre: 'ver', id: leerClaveDeParte(clave)?.id ?? clave };

export interface PropsPredicacionesContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, encontrado al buscar, o una nueva. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia) => void;
}

export function PredicacionesContenedor({
  porSeguir,
  alRegresar,
  alBuscar,
  alLeer,
}: PropsPredicacionesContenedor) {
  const { t } = useTranslation();
  const [abiertas, setAbiertas] = useState<readonly Vista[]>([]);
  const vista = abiertas.at(-1);
  const [seVen, setSeVen] = useState(AL_EMPEZAR);
  const sitio = useRef(0);
  const [sinGuardar, setSinGuardar] = useState(false);
  const ahora = useAhora();
  const [letra, cambiarLetra] = useLetraAlLeer();
  const consulta = usePredicaciones();
  const buscar = useBuscarPredicacion();
  const guardar = useGuardarPredicacion();
  const guardarPasos = useGuardarPasos();
  const usarOtraVez = useUsarOtraVez();
  const eliminar = useEliminarPredicacion();
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  usePorSeguir(porSeguir, (_clave, pedido) => {
    // Puede haber otra abierta. Si solo se estaba mirando, se cambia por la que se pide; si
    // tiene algo escrito, no.
    if (vista === undefined || !sinGuardar) setAbiertas([vistaDe(pedido)]);
  });
  useRegresar(porSeguir, vista === undefined, alRegresar);

  const abrir = (otra: Vista): void => setAbiertas((antes) => [...antes, otra]);
  const volver = (): void => {
    olvidarFallo();
    setSinGuardar(false);
    setAbiertas((antes) => antes.slice(0, -1));
  };

  if (vista?.nombre === 'escribir') {
    const { clave, dia } = vista;
    return (
      <FormularioAbierto
        tipo={TIPO_PREDICACION}
        clave={clave}
        esquema={esquemaFormularioPredicacion}
        // Se lee al abrirlo: un paso recién marcado puede no haber llegado a la lista.
        buscar={buscar}
        titulo={t(
          clave === CLAVE_NUEVO ? 'predicaciones.formulario.nueva' : 'predicaciones.editar',
        )}
        alVolver={volver}
        alTocar={setSinGuardar}
        siNoEsta={clave === CLAVE_NUEVO ? undefined : <NoEsta />}
      >
        {({ registro: predicacion, aMedias, marca }) => (
          <PantallaEditarPredicacion
            predicacion={predicacion}
            dia={dia}
            aMedias={aMedias}
            avisos={avisos}
            alGuardar={async (borrador) => {
              const guardada = await guardar.mutateAsync({ ...borrador, marca });
              await trasGuardar(avisoPedido(guardada, new Date()));
              volver();
            }}
            alCancelar={volver}
            alLeer={alLeer}
          />
        )}
      </FormularioAbierto>
    );
  }

  const titulo = t('predicaciones.titulo');
  const salida = vista === undefined ? {} : { alVolver: volver };
  const sinCargar = cargaFallida(consulta);
  if (sinCargar !== null) return <PantallaConError titulo={titulo} carga={sinCargar} {...salida} />;
  if (consulta.data === undefined) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('predicaciones.cargando')} {...salida} />
    );
  }
  const { todos, ilegibles } = consulta.data;

  if (vista === undefined) {
    return (
      <PantallaListaPredicaciones
        predicaciones={todos}
        ilegibles={ilegibles}
        ahora={ahora}
        seVen={seVen}
        alVerMas={(grupo) => setSeVen({ ...seVen, [grupo]: seVen[grupo] + DE_UNA_VEZ })}
        sitio={sitio}
        alCrear={() => abrir({ nombre: 'escribir', clave: CLAVE_NUEVO })}
        alAbrir={(id) => abrir({ nombre: 'ver', id })}
        alBuscar={alBuscar}
      />
    );
  }

  // Se enseña como esté ahora: puede cambiar en otro teléfono mientras se mira.
  const { id } = vista;
  const predicacion = todos.find((una) => una.id === id);
  if (predicacion === undefined) {
    return (
      <PantallaBase titulo={titulo} alVolver={volver}>
        <NoEsta />
      </PantallaBase>
    );
  }
  if (vista.nombre === 'leer') {
    return (
      <PantallaLeerBosquejo
        predicacion={predicacion}
        letra={letra}
        alCambiarLetra={cambiarLetra}
        alLeer={alLeer}
        alVolver={volver}
      />
    );
  }
  return (
    <PantallaPreparar
      key={id}
      predicacion={predicacion}
      ahora={ahora}
      recienSacada={vista.recienSacada === true}
      trabajando={usarOtraVez.isPending || eliminar.isPending}
      alGuardarPasos={async (cambio) => (await guardarPasos.mutateAsync({ id, ...cambio })).pasos}
      alTocar={setSinGuardar}
      alEditar={() => abrir({ nombre: 'escribir', clave: id })}
      alLeerBosquejo={() => abrir({ nombre: 'leer', id })}
      alUsarOtraVez={async () => {
        const nueva = await usarOtraVez.mutateAsync(id);
        // En el sitio de la de antes: volver lleva a la lista, y no a otra igual.
        setAbiertas((antes) => [
          ...antes.slice(0, -1),
          { nombre: 'ver', id: nueva.id, recienSacada: true },
        ]);
      }}
      alEliminar={async () => {
        await eliminar.mutateAsync(id);
        volver();
      }}
      alLeer={alLeer}
      alVolver={volver}
    />
  );
}

function NoEsta() {
  const { t } = useTranslation();
  return (
    <EstadoVacio icono="predicacion" tinte="azul" mensaje={t('notificaciones.apertura.noExiste')} />
  );
}
