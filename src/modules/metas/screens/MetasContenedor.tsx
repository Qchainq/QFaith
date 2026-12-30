// Contenedor de las metas: la lista, y lo que hay abierto encima.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { useHechosRecientes } from '@modules/progreso/hooks/useHechosRecientes';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import { ProveedorTono } from '@shared/theme/ProveedorTema';

import { ASPECTO_DE_META } from '../components/aspecto';
import { useHoySi } from '../hooks/useHoySi';
import { useLoQueSeElige } from '../hooks/useLoQueSeElige';
import {
  useAnotarRecuerdo,
  useApuntarEnMeta,
  useBuscarMeta,
  useCumplirMeta,
  useEliminarMeta,
  useGuardarMeta,
  useMetas,
  usePausarMeta,
  useQuitarMarca,
  useRetomarMeta,
} from '../hooks/useMetas';
import { useRecuerdoDeMeta } from '../hooks/useRecuerdoDeMeta';
import { claveDeSugerida, leerSugerida } from '../models/clave';
import { esquemaFormularioMeta, type FormularioMeta, type Meta } from '../models/meta';
import { TIPO_META } from '../repositories/repositorioMetas';
import { loQueSeApunta, type MetaContada } from '../use-cases/avance';
import { frasesDeMeta } from '../use-cases/frases';
import { PantallaEscribirMeta } from './PantallaEscribirMeta';
import { PantallaMetas } from './PantallaMetas';
import { PantallaUnaMeta, type ClaseDeOtroSitio } from './PantallaUnaMeta';

export type { ClaseDeOtroSitio };

export interface PropsMetasContenedor {
  /**
   * Lo que se quiere abrir al llegar: una meta por su identificador, una nueva con
   * `CLAVE_NUEVO`, o una ya rellena con `claveDeSugerida`.
   */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /**
   * A donde se hace, que no es aquí: la Biblia, su hábito, una cita. Sin `id`, a empezar
   * algo nuevo, o a su lista.
   */
  readonly alIrA: (clase: ClaseDeOtroSitio, id: string | null) => void;
}

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'ver'; readonly id: string }
  /** Con `clave` de una que ya está, se cambia. */
  | { readonly nombre: 'escribir'; readonly clave: string }
  | { readonly nombre: 'recordar'; readonly id: string };

const esDeUnaNueva = (clave: string): boolean =>
  clave === CLAVE_NUEVO || leerSugerida(clave) !== null;

export function MetasContenedor({ porSeguir, alRegresar, alIrA }: PropsMetasContenedor) {
  const { t } = useTranslation();
  const ahora = useAhora();
  const hoy = elDiaDe(ahora);
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const [sinGuardar, setSinGuardar] = useState(false);
  const sitio = useRef(0);

  const { metas, sinCargar } = useMetas(useHechosRecientes(ahora), ahora);
  const loQueSeElige = useLoQueSeElige(ahora);
  const buscar = useBuscarMeta();
  const guardar = useGuardarMeta();
  const hoySi = useHoySi();

  const abrir = (destino: Vista): void => {
    hoySi.olvidarFallo();
    setSinGuardar(false);
    setVista(destino);
  };
  const aLaLista = (): void => abrir({ nombre: 'lista' });
  const ver = (id: string): void => abrir({ nombre: 'ver', id });

  const abrirLoPedido = (clave: string, { escribir }: PorSeguir): void =>
    setVista(
      esDeUnaNueva(clave) || escribir === true
        ? { nombre: 'escribir', clave }
        : { nombre: 'ver', id: clave },
    );
  const abierto = vista.nombre === 'escribir' || vista.nombre === 'recordar';
  usePorSeguir(porSeguir, abrirLoPedido, { abierto, sinGuardar });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  if (vista.nombre === 'escribir') {
    const { clave } = vista;
    const esNueva = esDeUnaNueva(clave);
    const volver = (): void => (esNueva ? aLaLista() : ver(clave));
    return (
      <FormularioAbierto<FormularioMeta, Meta>
        tipo={TIPO_META}
        clave={clave}
        esquema={esquemaFormularioMeta}
        buscar={buscar}
        titulo={t(esNueva ? 'metas.escribir.nueva' : 'metas.escribir.cambiar')}
        alVolver={volver}
        alTocar={setSinGuardar}
        siNoEsta={
          esNueva ? undefined : (
            <EstadoVacio icono="metas" mensaje={t('notificaciones.apertura.noExiste')} />
          )
        }
      >
        {({ registro, aMedias, marca }) => (
          <PantallaEscribirMeta
            {...(registro === undefined ? {} : { meta: registro })}
            sugerida={leerSugerida(clave)}
            aMedias={aMedias}
            cabeOtra={!esNueva || (metas?.cabeOtra ?? true)}
            loQueSeElige={loQueSeElige}
            alGuardar={async (borrador) => {
              await guardar.mutateAsync({ ...borrador, marca });
              volver();
            }}
            alCancelar={volver}
            alIr={(clase) => alIrA(clase, null)}
          />
        )}
      </FormularioAbierto>
    );
  }

  if (vista.nombre !== 'lista' && metas !== null) {
    const contada = [...metas.enMarcha, ...metas.enPausa, ...metas.cumplidas].find(
      ({ meta }) => meta.id === vista.id,
    );
    if (contada !== undefined) {
      return (
        <UnaMeta
          // De una a otra, lo que estaba desplegado se vuelve a cerrar.
          key={vista.id}
          contada={contada}
          hoy={hoy}
          cabeOtra={metas.cabeOtra}
          recordando={vista.nombre === 'recordar'}
          alRecordar={() => abrir({ nombre: 'recordar', id: vista.id })}
          alDejarDeRecordar={() => ver(vista.id)}
          alTocar={setSinGuardar}
          alCambiar={() => abrir({ nombre: 'escribir', clave: vista.id })}
          alIr={alIrA}
          alVolver={aLaLista}
        />
      );
    }
  }

  return (
    <PantallaMetas
      metas={metas}
      hoy={hoy}
      sinCargar={sinCargar}
      fallo={hoySi.fallo}
      // También si la que se miraba se ha borrado en otro teléfono.
      yaNoEsta={vista.nombre !== 'lista'}
      sitio={sitio}
      alPoner={(clase) =>
        abrir({ nombre: 'escribir', clave: clase === null ? CLAVE_NUEVO : claveDeSugerida(clase) })
      }
      alAbrir={ver}
      alMarcarHoy={(contada) => hoySi.alternar(contada, hoy)}
      alSumar={(contada) => hoySi.sumar(contada, hoy)}
      {...(vista.nombre === 'lista' ? {} : { alVolver: aLaLista })}
    />
  );
}

/** Aparte porque lo que se hace con una, y su recuerdo, solo hacen falta con ella delante. */
function UnaMeta({
  contada,
  hoy,
  cabeOtra,
  recordando,
  alRecordar,
  alDejarDeRecordar,
  alTocar,
  alCambiar,
  alIr,
  alVolver,
}: {
  readonly contada: MetaContada;
  readonly hoy: string;
  readonly cabeOtra: boolean;
  readonly recordando: boolean;
  readonly alRecordar: () => void;
  readonly alDejarDeRecordar: () => void;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alCambiar: () => void;
  readonly alIr: PropsMetasContenedor['alIrA'];
  readonly alVolver: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { meta, cumplidaEl, estado } = contada;
  const { id } = meta;
  const apuntar = useApuntarEnMeta();
  const quitar = useQuitarMarca();
  const pausar = usePausarMeta();
  const retomar = useRetomarMeta();
  const cumplir = useCumplirMeta();
  const eliminar = useEliminarMeta();
  const anotar = useAnotarRecuerdo();
  const recuerdo = useRecuerdoDeMeta(estado === 'cumplida' ? meta.recuerdo : null);

  if (recordando) {
    return (
      <ProveedorTono tono="dorado">
        <MemorialContenedor
          borradorInicial={
            recuerdo ?? {
              metaId: id,
              titulo: frasesDeMeta(t, i18n.language, contada).entera,
              relato: meta.porque,
              personas: [],
              ocurrioEl: cumplidaEl,
            }
          }
          alTocar={alTocar}
          alRegresar={alDejarDeRecordar}
          alGuardado={async (recordado) => {
            // El recuerdo ya está a salvo. Si esto no se anota, lo peor es que se vuelva a
            // ofrecer guardarlo; decir que ha fallado haría guardarlo dos veces.
            await anotar.mutateAsync({ id, recuerdo: recordado }).catch(() => undefined);
          }}
        />
      </ProveedorTono>
    );
  }

  return (
    <ProveedorTono tono={ASPECTO_DE_META[meta.clase].tono}>
      <PantallaUnaMeta
        contada={contada}
        hoy={hoy}
        cabeOtra={cabeOtra}
        conRecuerdo={recuerdo !== null}
        trabajando={[apuntar, quitar, pausar, retomar, cumplir].some(({ isPending }) => isPending)}
        fallo={falloDeLoUltimo(
          [apuntar, 'errores.cambio'],
          [quitar, 'errores.cambio'],
          [pausar, 'errores.cambio'],
          [retomar, 'errores.cambio'],
          [cumplir, 'errores.cambio'],
        )}
        alApuntar={(dia) => apuntar.mutate(loQueSeApunta(contada, dia))}
        alQuitar={(marcaId) => quitar.mutate({ id, marcaId })}
        alCambiar={alCambiar}
        alPausar={() => pausar.mutate(id)}
        alRetomar={() => retomar.mutate(id)}
        alCumplir={() => cumplir.mutate({ id, dia: hoy })}
        alRecordar={alRecordar}
        alEliminar={async () => {
          await eliminar.mutateAsync(id);
          alVolver();
        }}
        alIr={alIr}
        alVolver={alVolver}
      />
    </ProveedorTono>
  );
}
