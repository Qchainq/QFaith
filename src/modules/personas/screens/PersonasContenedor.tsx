// Contenedor de las personas: la lista, y lo que hay abierto encima.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLosAcompanamientos } from '@modules/acompanamiento/hooks/useRegistros';
import { leerClaveDeAcompanar, leerClaveDeEnlazar } from '@modules/acompanamiento/models/claves';
import { vistaDe, type VistaDeAcompanar } from '@modules/acompanamiento/models/vistas';
import { AcompanarContenedor } from '@modules/acompanamiento/screens/AcompanarContenedor';
import { EnlazarContenedor } from '@modules/acompanamiento/screens/EnlazarContenedor';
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
import type { Referencia } from '@shared/services/contenido/referencia';

import { PorEnlazar } from '../components/PorEnlazar';
import { useBuscarle } from '../hooks/useBuscarle';
import { useLoSuyo } from '../hooks/useLoSuyo';
import { useNombresPropuestos } from '../hooks/useNombresPropuestos';
import { useBuscarPersona, useGuardarPersona } from '../hooks/usePersonas';
import { usePorEnlazar } from '../hooks/usePorEnlazar';
import { useSalenEnInicio } from '../hooks/useSalenEnInicio';
import { useSusAcompanamientos } from '../hooks/useSusAcompanamientos';
import { esquemaFormularioPersona } from '../models/persona';
import { TIPO_PERSONA } from '../repositories/repositorioPersonas';
import { paraAcompanar, type PorAcompanar } from '../use-cases/acompanar';
import { proximoAvisoDeCumple } from '../use-cases/avisoDeCumple';
import { DIAS_DE_PRONTO, enOrden } from '../use-cases/loQueViene';
import { loQueVeDeLaAgenda } from '../use-cases/loQueVe';
import { porDondeVan } from '../use-cases/porEtapa';
import { FichaContenedor } from './FichaContenedor';
import { PantallaEditarPersona } from './PantallaEditarPersona';
import { AL_ABRIRLA } from './PantallaFicha';
import { PantallaPersonas, type ComoSeVen } from './PantallaPersonas';
import { PrepararContenedor } from './PrepararContenedor';

/** Los más nombrados. Más ya no se miran. */
const SE_PROPONEN = 4;

const NADIE: readonly PorAcompanar[] = [];

/** Lo que se abre sobre la lista. Al cerrar una cosa se ve la de debajo. */
type Vista =
  | { readonly nombre: 'ver'; readonly id: string }
  | { readonly nombre: 'escribir'; readonly clave: string }
  /** Alguien que participa y no se sabe quién es de la lista. */
  | { readonly nombre: 'enlazar'; readonly acompanamientoId: string }
  /** Algo de su proceso. */
  | { readonly nombre: 'acompanar'; readonly id: string; readonly vista: VistaDeAcompanar }
  /** La próxima conversación, con algo ya elegido si se viene de ello. */
  | { readonly nombre: 'preparar'; readonly id: string; readonly elegido?: string | undefined };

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
  readonly alLeer: (pasaje: Referencia) => void;
  /** Lo que uno tiene con quien le acompaña a él. */
  readonly alAbrirMiProceso: () => void;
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
  alLeer,
  alAbrirMiProceso,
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
  const [comoSeVen, setComoSeVen] = useState<ComoSeVen>('todas');
  const [conTerminados, setConTerminados] = useState(false);
  const sitio = useRef(0);

  // De la ficha, que se cierra al abrir algo encima: qué se mira de ella y por dónde se iba.
  const [mira, setMira] = useState(AL_ABRIRLA);
  const enSuFicha = useRef(0);

  const { personas, apuntes, encuentros, reparto, ilegibles, cargando, sinCargar, faltaAlgo } =
    useLoSuyo();
  const enLaLista = useMemo(
    () => enOrden(personas, reparto, momento),
    [personas, reparto, momento],
  );
  const acompanamientos = useSusAcompanamientos();
  const { suyos } = acompanamientos;
  const porDonde = useMemo(() => porDondeVan(enLaLista, suyos), [enLaLista, suyos]);
  const buscar = useBuscarPersona();
  const guardar = useGuardarPersona();
  // Aparte de la del formulario: su fallo es de la lista.
  const anadir = useGuardarPersona();
  const { seProponen, dejarDeProponer, aQuienBuscar, dejarDeProponerAQuien } =
    useNombresPropuestos();
  // Sin haber podido abrir las citas, se propondría a quien ya la tiene.
  const conPropuestas = !cargando && faltaAlgo === null;
  const propuestas = useMemo(() => {
    if (!conPropuestas) return NADIE;
    const todas = paraAcompanar(personas, { reparto, acompanamientos: suyos }, momento, {
      hasta: moverDia(momento.hoy, DIAS_DE_PRONTO - 1),
      conLoApuntado: true,
    });
    // Lo que pide una persona no es una idea de la aplicación: no se oculta con ellas.
    return aQuienBuscar ? todas : todas.filter(({ porque }) => porque === 'pidioHablar');
  }, [conPropuestas, aQuienBuscar, personas, reparto, suyos, momento]);
  const { mios } = useLosAcompanamientos();
  const porEnlazar = usePorEnlazar({ personas, ilegibles, cargando });
  const enInicio = useSalenEnInicio();
  const buscarle = useBuscarle(hoy);
  const deQuien = vista !== undefined && 'id' in vista ? vista.id : null;
  const lo = useMemo(() => suyos.de(deQuien ?? ''), [suyos, deQuien]);
  const agenda = useMemo(
    () =>
      deQuien === null || faltaAlgo !== null
        ? null
        : loQueVeDeLaAgenda(reparto.de(deQuien), momento),
    [deQuien, faltaAlgo, reparto, momento],
  );
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  /** De otra persona no se sigue donde se dejó la anterior. */
  const desdeElPrincipio = (): void => {
    setMira(AL_ABRIRLA);
    enSuFicha.current = 0;
  };
  const abrir = (otra: Vista): void => {
    anadir.reset();
    if (otra.nombre === 'ver') desdeElPrincipio();
    setAbiertas((antes) => [...antes, otra]);
  };
  const volver = (): void => {
    olvidarFallo();
    setSinGuardar(false);
    setAbiertas((antes) => antes.slice(0, -1));
  };

  const abrirLoPedido = (clave: string, { escribir }: PorSeguir): void => {
    const acompanamientoId = leerClaveDeEnlazar(clave);
    if (acompanamientoId !== null) {
      setAbiertas([{ nombre: 'enlazar', acompanamientoId }]);
      return;
    }
    desdeElPrincipio();
    const lugar = leerClaveDeAcompanar(clave);
    if (lugar !== null) {
      const suya = vistaDe(lugar);
      // Debajo queda su ficha: al cerrarlo se ve de quién era.
      setAbiertas([
        { nombre: 'ver', id: lugar.de },
        ...(suya === null ? [] : [{ nombre: 'acompanar' as const, id: lugar.de, vista: suya }]),
      ]);
      return;
    }
    setAbiertas([
      clave === CLAVE_NUEVO || escribir === true
        ? { nombre: 'escribir', clave }
        : { nombre: 'ver', id: clave },
    ]);
  };
  const escribiendo = vista !== undefined && vista.nombre !== 'ver';
  usePorSeguir(porSeguir, abrirLoPedido, { abierto: escribiendo, sinGuardar });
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

  if (vista?.nombre === 'enlazar') {
    if (cargando) {
      return (
        <PantallaBase
          titulo={t('personas.titulo')}
          alVolver={volver}
          mensajeCargando={t('personas.cargando')}
        />
      );
    }
    return (
      <EnlazarContenedor
        acompanamientoId={vista.acompanamientoId}
        personas={personas}
        alCrear={async (nombre) => {
          const nueva = { nombre, cumple: null, avisoDeCumple: false, notas: '', marca: null };
          return (await anadir.mutateAsync(nueva)).id;
        }}
        alEnlazada={(id) => {
          desdeElPrincipio();
          setAbiertas([{ nombre: 'ver', id }]);
        }}
        alVolver={volver}
      />
    );
  }

  if (vista !== undefined) {
    const persona = personas.find(({ id }) => id === vista.id);
    // Mientras se abre no se sabe si está. Y puede haberse quitado en otro teléfono. También se
    // espera a su proceso: sin él parecería que no lo tiene.
    const abriendo = cargando || acompanamientos.cargando;
    if (abriendo || persona === undefined) {
      return (
        <PantallaBase
          titulo={t('personas.titulo')}
          alVolver={volver}
          {...(abriendo ? { mensajeCargando: t('personas.cargando') } : {})}
        >
          <NoEsta />
        </PantallaBase>
      );
    }
    const { id, nombre } = persona;
    if (vista.nombre === 'acompanar') {
      return (
        <AcompanarContenedor
          key={abiertas.length}
          vista={vista.vista}
          persona={{ id, nombre }}
          hoy={hoy}
          agenda={agenda}
          alAbrir={(otra) => abrir({ nombre: 'acompanar', id, vista: otra })}
          alVolver={volver}
          alLeer={alLeer}
          alTocar={setSinGuardar}
        />
      );
    }
    const suyas = {
      persona,
      suyo: reparto.de(id),
      lo,
      pide: suyos.pideHablar(id),
      enMarcha: acompanamientos.enMarcha,
      apuntes,
      momento,
      alProponerCita: () => alProponerCita(nombre),
      alAbrirDeLaAgenda,
      alAbrirOracion,
      alVolver: volver,
    };
    if (vista.nombre === 'preparar') {
      return (
        <PrepararContenedor
          {...suyas}
          encuentros={encuentros}
          elegido={vista.elegido}
          alLeer={alLeer}
          alTocar={setSinGuardar}
        />
      );
    }
    return (
      <FichaContenedor
        key={id}
        {...suyas}
        agenda={agenda}
        ahora={ahora}
        faltaAlgo={faltaAlgo}
        sinProceso={acompanamientos.sinCargar}
        mira={mira}
        sitio={enSuFicha}
        alMirar={(cambio) => {
          if (cambio.parte !== undefined) enSuFicha.current = 0;
          setMira((antes) => ({ ...antes, ...cambio }));
        }}
        alAnotarCharla={() => alAnotarCharla(nombre)}
        alPedirOracion={() => alPedirOracion(nombre)}
        alAbrir={(otra) => abrir({ nombre: 'acompanar', id, vista: otra })}
        alPreparar={(elegido) => abrir({ nombre: 'preparar', id, elegido })}
        alEditar={() => abrir({ nombre: 'escribir', clave: id })}
        alQuitada={() => {
          // Sus citas la siguen nombrando: proponerla enseguida sería llevar la contraria.
          dejarDeProponer();
          volver();
        }}
      />
    );
  }

  return (
    <PantallaPersonas
      personas={enLaLista}
      porDonde={porDonde}
      comoSeVen={comoSeVen}
      alVerlas={setComoSeVen}
      conTerminados={conTerminados}
      alAlternarTerminados={() => setConTerminados((antes) => !antes)}
      hoy={hoy}
      ilegibles={ilegibles}
      cargando={cargando || acompanamientos.cargando}
      faltaAlgo={faltaAlgo}
      sinProcesos={acompanamientos.sinCargar}
      fallo={falloDeLoUltimo([anadir, 'errores.guardar']) ?? buscarle.fallo ?? enInicio.fallo}
      porEnlazar={
        porEnlazar.length === 0 ? null : (
          <PorEnlazar
            quienes={porEnlazar}
            alAbrir={(acompanamientoId) => abrir({ nombre: 'enlazar', acompanamientoId })}
          />
        )
      }
      alPonerEnInicio={enInicio.salen === false ? () => enInicio.cambiar(true) : undefined}
      paraBuscar={{
        propuestas,
        recien: buscarle.recien,
        trabajando: buscarle.trabajando,
        alProponerCita,
        alApuntar: buscarle.apuntar,
        alDeshacer: buscarle.deshacer,
        alAbrirTarea: alAbrirDeLaAgenda,
        alOcultar: aQuienBuscar ? dejarDeProponerAQuien : undefined,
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
      alAbrirMiProceso={alAbrirMiProceso}
      conMiProceso={mios.some(({ fin }) => fin === null)}
    />
  );
}

function NoEsta() {
  const { t } = useTranslation();
  return (
    <EstadoVacio icono="persona" tinte="arcilla" mensaje={t('notificaciones.apertura.noExiste')} />
  );
}
