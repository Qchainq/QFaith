// Contenedor de las personas: la lista, y lo que hay abierto encima.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import { horaDe } from '@shared/i18n/horas';
import type { PorSeguir } from '@shared/navigation/tipos';

import { useBuscarle } from '../hooks/useBuscarle';
import { useLoSuyo } from '../hooks/useLoSuyo';
import { useNombresPropuestos } from '../hooks/useNombresPropuestos';
import { useBuscarPersona, useEliminarPersona, useGuardarPersona } from '../hooks/usePersonas';
import { esquemaFormularioPersona } from '../models/persona';
import { TIPO_PERSONA } from '../repositories/repositorioPersonas';
import { paraAcompanar, type PorAcompanar } from '../use-cases/acompanar';
import { proximoAvisoDeCumple } from '../use-cases/avisoDeCumple';
import { DIAS_DE_PRONTO, enOrden } from '../use-cases/loQueViene';
import { PantallaEditarPersona } from './PantallaEditarPersona';
import { PantallaFicha } from './PantallaFicha';
import { PantallaPersonas } from './PantallaPersonas';

/** Los más nombrados. Más ya no se miran. */
const SE_PROPONEN = 4;

const NADIE: readonly PorAcompanar[] = [];

/** Lo que se abre sobre la lista. Al cerrar una cosa se ve la de debajo. */
type Vista =
  | { readonly nombre: 'ver'; readonly id: string }
  | { readonly nombre: 'escribir'; readonly clave: string };

/** Lo que se tiene con alguien vive en otros sitios, y se abre en ellos. */
export interface PropsPersonasContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, encontrado al buscar, o una nueva. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Una cita, o lo que se habló en ella: ver `models/clave.ts` de la agenda. */
  readonly alAbrirDeLaAgenda: (clave: string) => void;
  readonly alAbrirOracion: (id: string) => void;
  /** Con su nombre ya puesto. */
  readonly alProponerCita: (nombre: string) => void;
  readonly alAnotarCharla: (nombre: string) => void;
  readonly alPedirOracion: (nombre: string) => void;
}

export function PersonasContenedor({
  porSeguir,
  alRegresar,
  alBuscar,
  alAbrirDeLaAgenda,
  alAbrirOracion,
  alProponerCita,
  alAnotarCharla,
  alPedirOracion,
}: PropsPersonasContenedor) {
  const { t } = useTranslation();
  const ahora = useAhora();
  const hoy = elDiaDe(ahora);
  const hora = horaDe(ahora.toISOString());
  const momento = useMemo(() => ({ hoy, hora }), [hoy, hora]);

  const [abiertas, setAbiertas] = useState<readonly Vista[]>([]);
  const vista = abiertas.at(-1);
  const [sinGuardar, setSinGuardar] = useState(false);
  const [buscado, setBuscado] = useState('');
  const sitio = useRef(0);

  const { personas, reparto, ilegibles, cargando, sinCargar, faltaAlgo } = useLoSuyo();
  const enLaLista = useMemo(
    () => enOrden(personas, reparto, momento),
    [personas, reparto, momento],
  );
  const buscar = useBuscarPersona();
  const guardar = useGuardarPersona();
  // Aparte de la del formulario: su fallo es de la lista.
  const anadir = useGuardarPersona();
  const eliminar = useEliminarPersona();
  const { seProponen, dejarDeProponer, aQuienBuscar, dejarDeProponerAQuien } =
    useNombresPropuestos();
  // Sin haber podido abrir las citas, se propondría a quien ya la tiene.
  const conPropuestas = aQuienBuscar && !cargando && faltaAlgo === null;
  const propuestas = useMemo(
    () =>
      conPropuestas
        ? paraAcompanar(personas, reparto, momento, moverDia(momento.hoy, DIAS_DE_PRONTO - 1))
        : NADIE,
    [conPropuestas, personas, reparto, momento],
  );
  const buscarle = useBuscarle(hoy);
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  const abrir = (otra: Vista): void => {
    anadir.reset();
    setAbiertas((antes) => [...antes, otra]);
  };
  const volver = (): void => {
    olvidarFallo();
    setSinGuardar(false);
    setAbiertas((antes) => antes.slice(0, -1));
  };

  const abrirLoPedido = (clave: string, { escribir }: PorSeguir): void =>
    setAbiertas([
      clave === CLAVE_NUEVO || escribir === true
        ? { nombre: 'escribir', clave }
        : { nombre: 'ver', id: clave },
    ]);
  usePorSeguir(porSeguir, abrirLoPedido, { abierto: vista?.nombre === 'escribir', sinGuardar });
  useRegresar(porSeguir, vista === undefined, alRegresar);

  if (vista?.nombre === 'escribir') {
    const { clave } = vista;
    const esNueva = clave === CLAVE_NUEVO;
    return (
      <FormularioAbierto
        tipo={TIPO_PERSONA}
        clave={clave}
        esquema={esquemaFormularioPersona}
        {...(esNueva ? {} : { buscar, siNoEsta: <NoEsta /> })}
        titulo={t(esNueva ? 'personas.nueva' : 'personas.editar')}
        alVolver={volver}
        alTocar={setSinGuardar}
      >
        {({ registro: persona, aMedias, marca }) => (
          <PantallaEditarPersona
            {...(persona === undefined ? {} : { persona })}
            nombresDeOtras={personas
              .filter(({ id }) => id !== persona?.id)
              .map(({ nombre }) => nombre)}
            aMedias={aMedias}
            avisos={avisos}
            alGuardar={async (borrador) => {
              const guardada = await guardar.mutateAsync({ ...borrador, marca });
              await trasGuardar(proximoAvisoDeCumple(guardada, new Date()));
              volver();
            }}
            alCancelar={volver}
          />
        )}
      </FormularioAbierto>
    );
  }

  if (sinCargar !== null) {
    return (
      <PantallaConError
        titulo={t('personas.titulo')}
        carga={sinCargar}
        {...(vista === undefined ? {} : { alVolver: volver })}
      />
    );
  }

  if (vista !== undefined) {
    const persona = personas.find(({ id }) => id === vista.id);
    // Mientras se abre no se sabe si está. Y puede haberse quitado en otro teléfono.
    if (cargando || persona === undefined) {
      return (
        <PantallaBase
          titulo={t('personas.titulo')}
          alVolver={volver}
          {...(cargando ? { mensajeCargando: t('personas.cargando') } : {})}
        >
          <NoEsta />
        </PantallaBase>
      );
    }
    const { id, nombre } = persona;
    return (
      <PantallaFicha
        key={id}
        persona={persona}
        suyo={reparto.de(id)}
        momento={momento}
        faltaAlgo={faltaAlgo}
        alProponerCita={() => alProponerCita(nombre)}
        alAnotarCharla={() => alAnotarCharla(nombre)}
        alPedirOracion={() => alPedirOracion(nombre)}
        alAbrirDeLaAgenda={alAbrirDeLaAgenda}
        alAbrirOracion={alAbrirOracion}
        alEditar={() => abrir({ nombre: 'escribir', clave: id })}
        alEliminar={async () => {
          await eliminar.mutateAsync(id);
          // Sus citas la siguen nombrando: proponerla enseguida sería llevar la contraria.
          dejarDeProponer();
          volver();
        }}
        alVolver={volver}
      />
    );
  }

  return (
    <PantallaPersonas
      personas={enLaLista}
      hoy={hoy}
      ilegibles={ilegibles}
      cargando={cargando}
      faltaAlgo={faltaAlgo}
      fallo={falloDeLoUltimo([anadir, 'errores.guardar']) ?? buscarle.fallo}
      paraBuscar={{
        propuestas,
        recien: buscarle.recien,
        trabajando: buscarle.trabajando,
        alProponerCita,
        alApuntar: buscarle.apuntar,
        alDeshacer: buscarle.deshacer,
        alAbrirTarea: alAbrirDeLaAgenda,
        alOcultar: dejarDeProponerAQuien,
      }}
      seNombran={seProponen ? reparto.sinFicha.slice(0, SE_PROPONEN) : []}
      anadiendo={anadir.isPending}
      buscado={buscado}
      alBuscarNombre={(escrito) => {
        sitio.current = 0;
        setBuscado(escrito);
      }}
      sitio={sitio}
      alAbrir={(id) => abrir({ nombre: 'ver', id })}
      alCrear={() => abrir({ nombre: 'escribir', clave: CLAVE_NUEVO })}
      alAnadir={(nombre) =>
        anadir.mutate({ nombre, cumple: null, avisoDeCumple: false, notas: '', marca: null })
      }
      alOcultarNombres={dejarDeProponer}
      alBuscar={alBuscar}
    />
  );
}

function NoEsta() {
  const { t } = useTranslation();
  return (
    <EstadoVacio icono="persona" tinte="arcilla" mensaje={t('notificaciones.apertura.noExiste')} />
  );
}
