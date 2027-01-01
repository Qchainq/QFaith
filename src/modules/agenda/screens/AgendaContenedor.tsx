// Contenedor de la agenda: qué se mira, y qué hay abierto encima.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { claveDeAcompanar } from '@modules/acompanamiento/models/claves';
import { useNombrados } from '@modules/personas/hooks/useNombrados';
import { useNombresConocidos } from '@modules/personas/hooks/usePersonas';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { proximoAvisoDe } from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';
import { Cargando } from '@shared/components/Cargando';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import {
  inicioDeLaSemana,
  mesDe,
  moverDia,
  primerDiaDe,
  ultimoDiaDe,
  type Mes,
} from '@shared/i18n/calendario';
import { diaDeLaSemanaEnFrase } from '@shared/i18n/fechas';
import type { PorSeguir } from '@shared/navigation/tipos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import { useTituloDeEncuentro } from '../components/aspecto';
import { TarjetaDeLoQueToca } from '../components/organizar/TarjetaDeLoQueToca';
import { empiezaLaSemana } from '../components/TiraDeDias';
import {
  useAgenda,
  useAlternarTarea,
  useBuscarApunte,
  useGuardarApunte,
  usePasarA,
  usePonerDeNuevo,
  useQuitarApunte,
} from '../hooks/useAgenda';
import { elDiaDe, useAhora } from '../hooks/useAhora';
import { useQuitarEncuentro } from '../hooks/useEncuentros';
import { useLoQueToca } from '../hooks/useLoQueToca';
import { useMarcar } from '../hooks/useMarcar';
import { useCambiarDia, useDecirDeQueEs, useOrganizado } from '../hooks/useOrganizar';
import { useReunion, type DesdeLaReunion } from '../hooks/useReunion';
import { useVista } from '../hooks/useVista';
import { estaHecha, seRepite, serieDe, type Apunte, type Clase } from '../models/apunte';
import {
  claveDeFormulario,
  leerClaveDeEncuentro,
  leerClaveDeFormulario,
  leerClaveDeOrganizar,
  leerQueSeEscribe,
  type Herramienta,
  VER_LAS_TAREAS,
} from '../models/clave';
import type { Renglon } from '../models/renglon';
import { diasEnQueCae, proximaVez } from '../models/repeticion';
import {
  conSuId,
  loDeLaCita,
  loDeSiMismo,
  tieneEsaVez,
  type LoDeLaVez,
} from '../use-cases/encuentros';
import {
  esquemaFormularioApunte,
  formularioConEsto,
  formularioDe,
  formularioNuevo,
  type DatosDeApunte,
} from '../use-cases/formularioApunte';
import { sonTodas, type Alcance, type CualApunte, type Quitado } from '../use-cases/gestionAgenda';
import { dePredicacion, reunirDias, reunirTareas } from '../use-cases/reunirDias';
import { claveDeChoque, paraApuntarEn } from '../use-cases/ver/elDia';
import { EscribirDeEncuentro } from './EscribirDeEncuentro';
import { DIAS_DE_LA_SEMANA, PantallaAgenda, type VistaDeAgenda } from './PantallaAgenda';
import { PantallaApunte, type OtraTarea } from './PantallaApunte';
import { PantallaEncuentro } from './PantallaEncuentro';
import { OrganizarContenedor } from './organizar/OrganizarContenedor';
import { PantallaEscribir } from './PantallaEscribir';

/** Al cerrarlo se vuelve a lo que había debajo: de un acuerdo, a su reunión. */
interface Encima {
  readonly debajo?: Abierto | undefined;
}

type Abierto =
  | { readonly nombre: 'nada' }
  /**
   * Sin día, en su próxima vez: quien lo busca no dice cuál. Quien toca un aviso sí, y se
   * abre en esa aunque ya haya pasado.
   */
  | ({
      readonly nombre: 'apunte';
      readonly id: string;
      readonly dia: string | null;
      readonly delAviso?: string | undefined;
    } & Encima)
  | ({
      readonly nombre: 'formulario';
      readonly clave: string;
      readonly apunte?: Apunte;
      readonly partida: { readonly clase: Clase; readonly fecha: string };
      /** Con quién es, si ya se sabe. */
      readonly con?: string | undefined;
      /** Lo que trae puesto de otra pantalla: un hueco que se ha elegido, para qué es. */
      readonly yaSabido?: Partial<DatosDeApunte>;
      /** La acción de un día de un plan que es esta tarea (`PorSeguir.accionDe`). */
      readonly accionDe?: string | undefined;
      /** Lo que se estaba viendo, para volver a ello. */
      readonly desde?: CualApunte;
    } & Encima)
  /** Lo que se habló, por su identificador. Si su cita sigue en ese día, se ve en ella. */
  | ({ readonly nombre: 'encuentro'; readonly id: string } & Encima)
  /** Un formulario de una reunión: ver `leerQueSeEscribe`. */
  | ({
      readonly nombre: 'deEncuentro';
      readonly clave: string;
      readonly con?: string | undefined;
    } & Encima)
  /** Una de las herramientas de «Organizar mi tiempo». */
  | ({
      readonly nombre: 'organizar';
      readonly que: Herramienta;
      readonly cuando: string | null;
    } & Encima);

const NADA: Abierto = { nombre: 'nada' };

/** Lo que se acaba de quitar de algo que se repite, y cómo se dice. */
interface RecienQuitado {
  readonly quitado: Quitado;
  readonly titulo: string;
  readonly como: 'soloEste' | 'siguientes' | 'siguientesPasado' | 'entera';
}

export interface PropsAgendaContenedor {
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorioIglesia?: RepositorioIglesia;
  /** Lo que se quiere abrir al llegar: algo a medias, encontrado al buscar, o uno nuevo. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Lo que no es de la agenda se abre en su sitio: un hábito, una oración, un evento. */
  readonly alAbrirFuera: (renglon: Renglon) => void;
  readonly alAbrirPersonas?: () => void;
  /** La ficha de alguien, o algo de su proceso: ver `models/claves.ts` de acompañamiento. */
  readonly alAbrirPersona?: (clave: string) => void;
  readonly alAbrirPredicaciones?: () => void;
}

/** La del aviso, si sigue en su sitio; si no, la próxima, o la última que hubo. */
function suVez(apunte: Apunte, hoy: string, delAviso: string | undefined): string {
  const { fecha } = apunte;
  if (fecha === null) return '';
  if (!seRepite(apunte)) return fecha;
  const serie = serieDe(apunte);
  return delAviso !== undefined && diasEnQueCae(serie, delAviso, delAviso).length > 0
    ? delAviso
    : (proximaVez(serie, hoy) ?? diasEnQueCae(serie, fecha, hoy).at(-1) ?? fecha);
}

/** Un hueco, para qué es. De qué parte de la vida se mira no es algo que se haya elegido. */
const traeAlgoElegido = (yaSabido: Partial<DatosDeApunte> | undefined): boolean =>
  Object.keys(yaSabido ?? {}).some((campo) => campo !== 'ambito');

/**
 * Quien elige un hueco quiere ese, y no el café que dejó a medias ayer: con su propia clave no se
 * juntan, y lo de ayer sigue donde estaba. Si este también se deja a medias, se vuelve a él desde
 * Inicio, como a todo.
 */
function ConClavePropia({
  dia,
  children,
}: {
  readonly dia: string;
  readonly children: (clave: string) => ReactNode;
}) {
  const [clave] = useState(() => claveDeFormulario({ id: generarUuid(), dia }));
  return children(clave);
}

export function AgendaContenedor({
  repositorioIglesia,
  porSeguir,
  alRegresar,
  alBuscar,
  alAbrirFuera,
  alAbrirPersonas,
  alAbrirPersona,
  alAbrirPredicaciones,
}: PropsAgendaContenedor) {
  const { t, i18n } = useTranslation();
  const tituloDe = useTituloDeEncuentro();
  const ahora = useAhora();
  const hoy = elDiaDe(ahora);
  const cuando = { hoy, ahora: ahora.getHours() * 60 + ahora.getMinutes() };
  const sitio = useRef(0);
  const moviendo = useRef(false);

  const [vista, setVista] = useState<VistaDeAgenda>('dia');
  // Sin elegir ninguno es hoy, también cuando pasa la medianoche.
  const [elegido, setElegido] = useState<string | null>(null);
  const dia = elegido ?? hoy;
  const [mes, setMes] = useState<Mes | null>(null);
  const [abierto, setAbierto] = useState<Abierto>(NADA);
  // Hasta que se haga otra cosa.
  const [recienQuitado, setRecienQuitado] = useState<RecienQuitado | null>(null);

  const agenda = useAgenda(hoy, repositorioIglesia);
  const { hay, ilegibles, cargando, sinCargar, sinEventos } = agenda;
  const organizado = useOrganizado();
  const buscar = useBuscarApunte();
  const guardar = useGuardarApunte();
  const alternarTarea = useAlternarTarea();
  const { marcar, fallo, olvidarFallo } = useMarcar();
  const pasar = usePasarA();
  const quitar = useQuitarApunte();
  const deshacer = usePonerDeNuevo();
  const quitarEncuentro = useQuitarEncuentro();
  const reuniones = useReunion(hay.apuntes, hoy);
  const conocidos = useNombresConocidos();
  const nombrados = useNombrados();
  const { avisos, trasGuardar, olvidarFallo: olvidarFalloDeAvisos } = useAvisosDelFormulario();

  const irAlDia = (cual: string): void => {
    sitio.current = 0;
    setElegido(cual === hoy ? null : cual);
    setMes(null);
  };
  const debajo = 'debajo' in abierto ? abierto.debajo : undefined;
  const cerrar = (): void => setAbierto(debajo ?? NADA);
  const olvidarLoQuitado = (): void => {
    deshacer.reset();
    setRecienQuitado(null);
  };
  const abrir = (otro: Abierto): void => {
    olvidarFallo();
    alternarTarea.reset();
    pasar.reset();
    quitar.reset();
    olvidarLoQuitado();
    quitarEncuentro.reset();
    reuniones.olvidarFallo();
    setAbierto(otro);
  };
  const abrirApunte = ({ id, dia: suDia }: CualApunte): void =>
    abrir({ nombre: 'apunte', id, dia: suDia });
  // El día que se mira aquí solo cuenta desde aquí: quien viene de otro sitio no lo está viendo.
  const abrirNuevo = (deFuera = false, con?: string): Abierto => ({
    nombre: 'formulario',
    clave: CLAVE_NUEVO,
    partida:
      deFuera || con !== undefined
        ? { clase: 'cita', fecha: hoy }
        : vista === 'tareas'
          ? { clase: 'tarea', fecha: '' }
          : { clase: 'cita', fecha: dia },
    con,
  });

  const loPedido = (
    clave: string,
    { dia: delAviso, escribir, con, tarea, notas, accionDe, regresar }: PorSeguir,
  ): Abierto => {
    if (clave === VER_LAS_TAREAS) return NADA;
    const deEncuentro = leerClaveDeEncuentro(clave);
    if (deEncuentro !== null) {
      const suelto = leerQueSeEscribe(deEncuentro).que === 'charla';
      return suelto && deEncuentro !== CLAVE_NUEVO && escribir !== true
        ? { nombre: 'encuentro', id: deEncuentro }
        : { nombre: 'deEncuentro', clave: deEncuentro, con };
    }
    const deOrganizar = leerClaveDeOrganizar(clave);
    if (deOrganizar !== null) return { nombre: 'organizar', ...deOrganizar };
    if (clave === CLAVE_NUEVO && tarea !== undefined) {
      return {
        nombre: 'formulario',
        clave,
        partida: { clase: 'tarea', fecha: hoy },
        yaSabido: { titulo: tarea, ...(notas === undefined ? {} : { notas }) },
        accionDe,
      };
    }
    if (clave === CLAVE_NUEVO) return abrirNuevo(regresar === true, con);
    const deUnaVez = leerClaveDeFormulario(clave);
    return deUnaVez === null
      ? { nombre: 'apunte', id: clave, dia: null, delAviso }
      : { nombre: 'formulario', clave, partida: { clase: 'cita', fecha: deUnaVez.dia } };
  };
  usePorSeguir(
    porSeguir,
    (clave, pedido) => {
      setRecienQuitado(null);
      if (clave === VER_LAS_TAREAS) setVista('tareas');
      setAbierto(loPedido(clave, pedido));
    },
    {
      abierto:
        abierto.nombre === 'formulario' ||
        abierto.nombre === 'deEncuentro' ||
        // La semana que se está preparando también se escribe.
        (abierto.nombre === 'organizar' && abierto.que === 'semana'),
    },
  );
  const quedarseAqui = useRegresar(porSeguir, abierto.nombre === 'nada', alRegresar);

  // Un mes y la semana que se ve de él. Lo que se mira puede estar en otro mes.
  const entre = useMemo(() => {
    if (vista === 'mes') {
      const visible = mes ?? mesDe(dia);
      return { desde: primerDiaDe(visible), hasta: ultimoDiaDe(visible) };
    }
    const desde = empiezaLaSemana(dia, inicioDeLaSemana(i18n.language));
    return { desde, hasta: moverDia(dia, DIAS_DE_LA_SEMANA - 1) };
  }, [vista, mes, dia, i18n.language]);
  const dias = useMemo(() => {
    const juntos = new Map(reunirDias(hay, { ...entre, hoy }));
    const suyos = reunirDias(hay, { desde: dia, hasta: dia, hoy }).get(dia);
    if (suyos !== undefined) juntos.set(dia, suyos);
    return juntos;
  }, [hay, entre, dia, hoy]);
  const tareas = useMemo(() => reunirTareas(hay, hoy), [hay, hoy]);
  const ofrecido = useLoQueToca(organizado, cuando, tareas.deAntes.length);
  const loQueSeVe = useVista({ hay, organizado, cuando, vista, dia, dias, tareas });
  const decirDeQue = useDecirDeQueEs();
  const cambiarDia = useCambiarDia();

  if (abierto.nombre === 'formulario') {
    const { clave, partida, desde, yaSabido } = abierto;
    const cual = leerClaveDeFormulario(clave);
    const volver = (): void => {
      olvidarFalloDeAvisos();
      if (desde === undefined) cerrar();
      else setAbierto({ nombre: 'apunte', ...desde, debajo });
    };
    const formularioCon = (suClave: string) => (
      <FormularioAbierto
        tipo="agenda_items"
        clave={suClave}
        esquema={esquemaFormularioApunte}
        registro={abierto.apunte}
        {...(cual === null ? {} : { buscar: () => buscar(cual.id), idDe: () => cual.id })}
        titulo={t('agenda.titulo')}
        alVolver={volver}
        {...(cual === null
          ? {}
          : {
              siNoEsta: <EstadoVacio icono="calendario" mensaje={t('agenda.detalle.noExiste')} />,
            })}
      >
        {({ registro, aMedias, marca }) => (
          <PantallaEscribir
            partida={
              registro === undefined
                ? yaSabido === undefined
                  ? formularioNuevo(partida, abierto.con)
                  : formularioConEsto(partida, yaSabido, cuando, abierto.accionDe)
                : formularioDe(
                    registro,
                    seRepite(registro) ? partida.fecha : (registro.fecha ?? ''),
                  )
            }
            esNuevo={registro === undefined}
            esDeUnaSerie={registro !== undefined && seRepite(registro)}
            aMedias={aMedias}
            avisos={avisos}
            conocidos={conocidos}
            yaHay={{
              hay,
              horario: organizado.horario,
              conHorario: organizado.conHorario,
              id: registro?.id,
            }}
            leerLoDeAhora={async (alcance) => {
              if (cual === null) return null;
              const serie = await buscar(cual.id);
              // Cambiarla desde una de sus veces guarda otra, y el motor no compara con esta.
              return serie !== null && seRepite(serie) && !sonTodas(serie, cual.dia, alcance, hoy)
                ? formularioDe(serie, partida.fecha)
                : null;
            }}
            alGuardar={async (borrador, alcance) => {
              const nuevo = await guardar.mutateAsync({
                borrador: { ...borrador, marca },
                ...(registro === undefined || cual === null
                  ? {}
                  : { desde: { id: registro.id, dia: cual.dia, alcance } }),
              });
              await trasGuardar(proximoAvisoDe(nuevo, new Date()));
              olvidarFalloDeAvisos();
              const { id, fecha: primera } = nuevo;
              // Se vuelve a donde se vea lo que se acaba de guardar: una serie puede empezar en
              // una vez que ya se saltó.
              const fecha = primera === null ? '' : suVez(nuevo, primera, undefined);
              if (desde !== undefined) {
                setAbierto({ nombre: 'apunte', id, dia: fecha, debajo });
                return;
              }
              if (fecha === '') setVista('tareas');
              else if (vista !== 'tareas' || nuevo.clase === 'cita') {
                if (vista === 'tareas') setVista('dia');
                irAlDia(fecha);
              }
              cerrar();
            }}
            alCancelar={volver}
          />
        )}
      </FormularioAbierto>
    );
    return clave === CLAVE_NUEVO && traeAlgoElegido(yaSabido) ? (
      <ConClavePropia dia={partida.fecha}>{formularioCon}</ConClavePropia>
    ) : (
      formularioCon(clave)
    );
  }

  if (abierto.nombre === 'deEncuentro') {
    return (
      <EscribirDeEncuentro
        key={abierto.clave}
        clave={abierto.clave}
        con={abierto.con}
        hoy={hoy}
        conocidos={conocidos}
        alCancelar={cerrar}
        alGuardar={(charla) => {
          // Una charla no está en ningún día de la agenda: si no se vuelve a otro sitio, se
          // enseña, para que se vea que está.
          const seVuelve = debajo !== undefined || porSeguir?.regresar === true;
          if (charla === null || seVuelve) cerrar();
          else setAbierto({ nombre: 'encuentro', id: charla });
        }}
      />
    );
  }

  if (abierto.nombre === 'organizar') {
    return (
      <OrganizarContenedor
        que={abierto.que}
        pedida={abierto.cuando}
        agenda={agenda}
        organizado={organizado}
        cuando={cuando}
        conocidos={conocidos}
        alVolver={cerrar}
        alVerAgenda={(cual, como) => {
          irAlDia(cual);
          setVista(como);
          // Se va a ver lo que se acaba de apuntar: con una parte sola podría no salir.
          loQueSeVe.alFiltrar(null);
          setAbierto(NADA);
        }}
        alIr={(que) => abrir({ nombre: 'organizar', que, cuando: null, debajo: abierto })}
        alAbrir={(renglon) => {
          if (renglon.de === 'cita' || renglon.de === 'tarea') {
            abrir({ nombre: 'apunte', id: renglon.id, dia: renglon.dia, debajo: abierto });
          } else alAbrirFuera(renglon);
        }}
        alAbrirApunte={({ id, dia: suDia }) =>
          abrir({ nombre: 'apunte', id, dia: suDia, debajo: abierto })
        }
        alAbrirEncuentro={(id) => abrir({ nombre: 'encuentro', id, debajo: abierto })}
        alEscribir={(yaSabido) =>
          abrir({
            nombre: 'formulario',
            clave: CLAVE_NUEVO,
            partida: { clase: 'cita', fecha: hoy },
            yaSabido,
            debajo: abierto,
          })
        }
      />
    );
  }

  if (sinCargar !== null) {
    return <PantallaConError titulo={t('agenda.titulo')} carga={sinCargar} />;
  }

  const { encuentros } = reuniones;
  /** La cita de esa vez, si no se ha borrado ni ha dejado de tenerla. */
  const suCita = (lo: LoDeLaVez): Apunte | undefined =>
    hay.apuntes.find((uno) => uno.id === lo.apunteId && tieneEsaVez(uno, lo.dia));
  const alVerVez = (lo: LoDeLaVez): void =>
    abrir(
      suCita(lo) === undefined
        ? { nombre: 'encuentro', id: lo.ids[0], debajo: abierto }
        : { nombre: 'apunte', id: lo.apunteId, dia: lo.dia, debajo: abierto },
    );
  const desdeLaReunion: DesdeLaReunion = {
    alEscribir: (clave) => abrir({ nombre: 'deEncuentro', clave, debajo: abierto }),
    alVerVez,
    alAbrirAcuerdo: ({ apunte: { id }, dia: suDia }) =>
      abrir({ nombre: 'apunte', id, dia: suDia, debajo: abierto }),
    alMarcarAcuerdo: ({ apunte: { id }, dia: suDia }) => alternarTarea.mutate({ id, dia: suDia }),
  };
  /** Con quién es, y lo que se puede hacer desde ahí con quien está en Personas. */
  const deQuienes = (nombres: readonly string[], lo: LoDeLaVez | null) => ({
    quienes: nombrados(nombres),
    alAbrirPersona,
    alApuntarAvance:
      alAbrirPersona === undefined || lo === null || lo.notas === '' || lo.dia > hoy
        ? undefined
        : (de: string) => alAbrirPersona(claveDeAcompanar({ que: 'avance', de, id: null })),
  });
  const noEsta = (
    <PantallaBase titulo={t('agenda.titulo')} alVolver={cerrar}>
      {cargando || reuniones.cargando ? (
        <Cargando mensaje={t('agenda.cargando')} />
      ) : (
        <EstadoVacio icono="calendario" mensaje={t('agenda.detalle.noExiste')} />
      )}
    </PantallaBase>
  );

  let visto = abierto;
  if (abierto.nombre === 'encuentro') {
    if (reuniones.sinCargar !== null) {
      return (
        <PantallaConError
          titulo={t('agenda.titulo')}
          carga={reuniones.sinCargar}
          alVolver={cerrar}
        />
      );
    }
    const lo = conSuId(encuentros, abierto.id);
    if (lo === null || cargando) return noEsta;
    // De dos de la misma vez, al escribir se queda el primero: el otro dejaría de estar.
    if (lo.ids[0] !== abierto.id) setAbierto({ ...abierto, id: lo.ids[0] });
    const cita = suCita(lo);
    if (cita === undefined) {
      return (
        <PantallaEncuentro
          key={abierto.id}
          lo={lo}
          {...deQuienes(lo.personas, lo)}
          reunion={reuniones.lasDe(loDeSiMismo(lo), null, desdeLaReunion)}
          trabajando={quitarEncuentro.isPending}
          fallo={falloDeLoUltimo(
            [alternarTarea, 'errores.cambio'],
            [quitarEncuentro, 'errores.eliminar'],
            ...reuniones.intentadas,
          )}
          alVolver={cerrar}
          alEditar={lo.apunteId === '' ? () => desdeLaReunion.alEscribir(lo.ids[0]) : undefined}
          alBorrar={() => quitarEncuentro.mutate(lo, { onSuccess: cerrar })}
        />
      );
    }
    visto = { nombre: 'apunte', id: cita.id, dia: lo.dia, debajo };
  }

  if (visto.nombre === 'apunte') {
    // Otro teléfono ha podido moverla con ella abierta.
    const { apunteId: id, dia: suDia } = reuniones.dondeEsta({
      apunteId: visto.id,
      dia: visto.dia ?? '',
    });
    const apunte = hay.apuntes.find((uno) => uno.id === id);
    if (apunte === undefined) {
      return noEsta;
    }
    const cual = { id, dia: suDia === '' ? suVez(apunte, hoy, visto.delAviso) : suDia };
    const ocasion = { apunte, dia: cual.dia };
    const moverA = async (destino: string): Promise<void> => {
      // Dos toques mientras se guarda la moverían dos veces.
      if (moviendo.current) return;
      moviendo.current = true;
      // El botón no quita el cursor de donde esté: lo que se escribía en un punto aún no está.
      const aSalvo = await reuniones.asentar();
      moviendo.current = false;
      if (!aSalvo) return;
      pasar.mutate(
        { ...cual, a: destino },
        {
          onSuccess: (movido) => {
            if (movido !== null) {
              setAbierto({ nombre: 'apunte', id: movido.id, dia: destino, debajo });
            }
          },
        },
      );
    };
    const borrar = (alcance: Alcance): void =>
      quitar.mutate(
        { ...cual, alcance },
        {
          onSuccess: (quitado) => {
            if (quitado === null) {
              cerrar();
              return;
            }
            // Solo se puede deshacer ahora: se va a su día de la agenda, que es donde se dice.
            const como = alcance === 'siguientes' && cual.dia < hoy ? 'siguientesPasado' : alcance;
            setRecienQuitado({
              quitado,
              titulo: apunte.titulo,
              como: quitado.entera ? 'entera' : como,
            });
            quedarseAqui();
            sitio.current = 0;
            if (vista !== 'tareas' || apunte.clase === 'cita') {
              if (vista === 'tareas') setVista('dia');
              const ultimo = vista === 'semana' ? moverDia(dia, DIAS_DE_LA_SEMANA - 1) : dia;
              if (cual.dia < dia || cual.dia > ultimo) irAlDia(cual.dia);
            }
            setAbierto(NADA);
          },
        },
      );
    const sePuedeMover = cual.dia !== '' && cual.dia <= hoy && !estaHecha(ocasion);
    const una = loDeLaCita(apunte, cual.dia, encuentros);
    const comoOtraTarea = (una: Apunte): OtraTarea => ({
      id: una.id,
      titulo: una.titulo,
      hecha: una.completadaEn !== null,
      alAbrir: () => abrir({ nombre: 'apunte', id: una.id, dia: null, debajo: abierto }),
    });
    const esTarea = apunte.clase === 'tarea';
    const suPredicacion =
      apunte.bloque === null || apunte.preparaA === ''
        ? undefined
        : hay.predicaciones?.find((una) => una.id === apunte.preparaA);
    const deDonde = apunte.acuerdoDe === '' ? null : conSuId(encuentros, apunte.acuerdoDe);
    return (
      <PantallaApunte
        key={claveDeFormulario(cual)}
        ocasion={ocasion}
        {...deQuienes(apunte.personas, una.lo)}
        trabajando={
          alternarTarea.isPending || pasar.isPending || quitar.isPending || reuniones.trabajando
        }
        fallo={falloDeLoUltimo(
          [alternarTarea, 'errores.cambio'],
          [pasar, 'errores.guardar'],
          [quitar, 'errores.eliminar'],
          ...reuniones.intentadas,
        )}
        // Una tarea no se reúne con nadie, salvo que antes fuera una cita y tenga algo.
        reunion={
          !reuniones.cargando && (apunte.clase === 'cita' || una.lo !== null)
            ? reuniones.lasDe(una, apunte, desdeLaReunion)
            : undefined
        }
        salioDe={
          deDonde === null
            ? undefined
            : {
                titulo: tituloDe(deDonde),
                dia: deDonde.dia,
                alAbrir: () => alVerVez(deDonde),
              }
        }
        paraPreparar={
          suPredicacion === undefined
            ? undefined
            : {
                titulo: suPredicacion.titulo,
                dia: suPredicacion.fecha,
                alAbrir: () => alAbrirFuera(dePredicacion(suPredicacion)),
              }
        }
        vanAntes={
          esTarea
            ? hay.apuntes.filter((una) => apunte.esperaA.includes(una.id)).map(comoOtraTarea)
            : []
        }
        laEsperan={
          esTarea
            ? hay.apuntes
                .filter((una) => una.esperaA.includes(id) && una.completadaEn === null)
                .map(comoOtraTarea)
            : []
        }
        alVolver={cerrar}
        alEditar={() =>
          setAbierto({
            nombre: 'formulario',
            clave: claveDeFormulario(cual),
            apunte,
            partida: { clase: apunte.clase, fecha: cual.dia },
            desde: cual,
            debajo,
          })
        }
        alMarcar={() => alternarTarea.mutate(cual)}
        alPasarAHoy={sePuedeMover && cual.dia < hoy ? () => void moverA(hoy) : undefined}
        alPasarAManana={sePuedeMover ? () => void moverA(moverDia(hoy, 1)) : undefined}
        alBorrar={borrar}
      />
    );
  }

  // Lo que se apunta mirando solo una parte es de esa parte: si no, se guardaría y no se vería.
  const deEstaParte = loQueSeVe.filtro === null ? {} : { ambito: loQueSeVe.filtro };
  return (
    <PantallaAgenda
      vista={vista}
      dia={dia}
      hoy={hoy}
      loQueSeVe={loQueSeVe}
      ilegibles={ilegibles}
      cargando={cargando}
      sinEventos={sinEventos}
      // Lo último que se escribió en una reunión pudo no guardarse, ya con ella cerrada.
      fallo={
        fallo ??
        falloDeLoUltimo(
          [deshacer, 'errores.cambio'],
          [cambiarDia, 'errores.cambio'],
          [decirDeQue, 'errores.guardar'],
          ...reuniones.intentadas,
        )
      }
      recienQuitado={
        recienQuitado === null
          ? null
          : {
              texto: t(`agenda.quitado.${recienQuitado.como}`, {
                titulo: recienQuitado.titulo,
                dia: diaDeLaSemanaEnFrase(recienQuitado.quitado.dia, i18n.language),
              }),
              deshaciendo: deshacer.isPending,
              alDeshacer: () =>
                deshacer.mutate(recienQuitado.quitado, { onSuccess: olvidarLoQuitado }),
            }
      }
      loQueToca={
        ofrecido === null ? null : (
          <TarjetaDeLoQueToca
            toca={ofrecido.toca}
            alEmpezar={() => {
              const { toca } = ofrecido;
              abrir({
                nombre: 'organizar',
                que: toca.que,
                cuando: toca.que === 'semana' ? toca.lunes : null,
              });
            }}
            alDejar={ofrecido.alDejar}
          />
        )
      }
      alOrganizar={() => abrir({ nombre: 'organizar', que: 'indice', cuando: null })}
      sitio={sitio}
      alCambiarVista={(otra) => {
        sitio.current = 0;
        setMes(null);
        setVista(otra);
      }}
      alElegirDia={irAlDia}
      alVerMes={setMes}
      alAbrir={(renglon) => {
        if (renglon.de === 'cita' || renglon.de === 'tarea') abrirApunte(renglon);
        else alAbrirFuera(renglon);
      }}
      alMarcar={(renglon) => {
        reuniones.olvidarFallo();
        olvidarLoQuitado();
        loQueSeVe.alHacer(renglon);
        marcar(renglon);
      }}
      alApuntar={() => {
        olvidarLoQuitado();
        const nuevo = abrirNuevo();
        setAbierto(
          nuevo.nombre === 'formulario' && loQueSeVe.filtro !== null
            ? { ...nuevo, yaSabido: deEstaParte }
            : nuevo,
        );
      }}
      alApuntarEn={(hueco) => {
        const { hora, horaFin } = paraApuntarEn(hueco);
        abrir({
          nombre: 'formulario',
          clave: CLAVE_NUEVO,
          partida: { clase: 'cita', fecha: hueco.dia },
          yaSabido: { fecha: hueco.dia, hora, horaFin, ...deEstaParte },
        });
      }}
      alAbrirTarea={(id) => {
        loQueSeVe.alDejarYaPueden();
        abrir({ nombre: 'apunte', id, dia: null });
      }}
      alCambiar={(renglon) => {
        const apunte = hay.apuntes.find(({ id }) => id === renglon.id);
        if (apunte === undefined) {
          alAbrirFuera(renglon);
          return;
        }
        const cual = { id: renglon.id, dia: renglon.dia };
        abrir({
          nombre: 'formulario',
          clave: claveDeFormulario(cual),
          apunte,
          partida: { clase: apunte.clase, fecha: renglon.dia },
        });
      }}
      alDejarChoque={(choque) =>
        cambiarDia.mutate({
          dia,
          cambio: ({ aSabiendas = [] }) => ({
            aSabiendas: [...aSabiendas, claveDeChoque(choque)],
          }),
        })
      }
      alDecirDeQue={(ids, ambito) => decirDeQue.mutate({ ids, ambito })}
      falloAlDecir={falloDeLoUltimo([decirDeQue, 'errores.guardar'])}
      alRepasar={() => abrir({ nombre: 'organizar', que: 'repasar', cuando: null })}
      alSeguir={() => abrir({ nombre: 'organizar', que: 'compromisos', cuando: null })}
      alBuscar={alBuscar}
      alAbrirPersonas={alAbrirPersonas}
      alAbrirPredicaciones={alAbrirPredicaciones}
    />
  );
}
