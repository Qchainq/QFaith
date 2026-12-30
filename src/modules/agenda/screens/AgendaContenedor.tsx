// Contenedor de la agenda: qué se mira, y qué hay abierto encima.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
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
import type { PorSeguir } from '@shared/navigation/tipos';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import { empiezaLaSemana } from '../components/TiraDeDias';
import {
  useAgenda,
  useAlternarTarea,
  useBuscarApunte,
  useGuardarApunte,
  usePasarA,
  useQuitarApunte,
} from '../hooks/useAgenda';
import { elDiaDe, useAhora } from '../hooks/useAhora';
import { useMarcar } from '../hooks/useMarcar';
import { estaHecha, seRepite, serieDe, type Apunte, type Clase } from '../models/apunte';
import { claveDeFormulario, leerClaveDeFormulario } from '../models/clave';
import type { Renglon } from '../models/renglon';
import { diasEnQueCae, proximaVez } from '../models/repeticion';
import {
  esquemaFormularioApunte,
  formularioDe,
  formularioNuevo,
} from '../use-cases/formularioApunte';
import type { CualApunte } from '../use-cases/gestionAgenda';
import { reunirDias, reunirTareas } from '../use-cases/reunirDias';
import { DIAS_DE_LA_SEMANA, PantallaAgenda, type VistaDeAgenda } from './PantallaAgenda';
import { PantallaApunte } from './PantallaApunte';
import { PantallaEscribir } from './PantallaEscribir';

type Abierto =
  | { readonly nombre: 'nada' }
  /**
   * Sin día, en su próxima vez: quien lo busca no dice cuál. Quien toca un aviso sí, y se
   * abre en esa aunque ya haya pasado.
   */
  | {
      readonly nombre: 'apunte';
      readonly id: string;
      readonly dia: string | null;
      readonly delAviso?: string | undefined;
    }
  | {
      readonly nombre: 'formulario';
      readonly clave: string;
      readonly apunte?: Apunte;
      readonly partida: { readonly clase: Clase; readonly fecha: string };
      /** Lo que se estaba viendo, para volver a ello. */
      readonly desde?: CualApunte;
    };

const NADA: Abierto = { nombre: 'nada' };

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
}

/** La del aviso, si sigue en su sitio; si no, la próxima, o la última que hubo. */
function suVez(apunte: Apunte, hoy: string, delAviso: string | undefined): string {
  const { fecha } = apunte;
  if (fecha === null) return '';
  if (!seRepite(apunte)) return fecha;
  const serie = serieDe(apunte);
  return delAviso !== undefined && diasEnQueCae(serie, delAviso, delAviso).length > 0
    ? delAviso
    : (proximaVez(serie, hoy) ?? fecha);
}

export function AgendaContenedor({
  repositorioIglesia,
  porSeguir,
  alRegresar,
  alBuscar,
  alAbrirFuera,
}: PropsAgendaContenedor) {
  const { t, i18n } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const sitio = useRef(0);

  const [vista, setVista] = useState<VistaDeAgenda>('dia');
  // Sin elegir ninguno es hoy, también cuando pasa la medianoche.
  const [elegido, setElegido] = useState<string | null>(null);
  const dia = elegido ?? hoy;
  const [mes, setMes] = useState<Mes | null>(null);
  const [abierto, setAbierto] = useState<Abierto>(NADA);

  const { hay, ilegibles, cargando, sinCargar, sinEventos } = useAgenda(repositorioIglesia);
  const buscar = useBuscarApunte();
  const guardar = useGuardarApunte();
  const alternarTarea = useAlternarTarea();
  const { marcar, fallo, olvidarFallo } = useMarcar();
  const pasar = usePasarA();
  const quitar = useQuitarApunte();
  const { avisos, trasGuardar, olvidarFallo: olvidarFalloDeAvisos } = useAvisosDelFormulario();

  const irAlDia = (cual: string): void => {
    sitio.current = 0;
    setElegido(cual === hoy ? null : cual);
    setMes(null);
  };
  const cerrar = (): void => setAbierto(NADA);
  const abrirApunte = ({ id, dia: suDia }: CualApunte): void => {
    olvidarFallo();
    alternarTarea.reset();
    pasar.reset();
    quitar.reset();
    setAbierto({ nombre: 'apunte', id, dia: suDia });
  };
  const abrirNuevo = (): Abierto => ({
    nombre: 'formulario',
    clave: CLAVE_NUEVO,
    partida: vista === 'tareas' ? { clase: 'tarea', fecha: '' } : { clase: 'cita', fecha: dia },
  });

  usePorSeguir(porSeguir, (clave, { dia: delAviso }) => {
    // Con algo abierto no se cierra: se perdería.
    setAbierto((antes) => {
      if (antes.nombre === 'formulario') return antes;
      if (clave === CLAVE_NUEVO) return { ...abrirNuevo() };
      const deUnaVez = leerClaveDeFormulario(clave);
      return deUnaVez === null
        ? { nombre: 'apunte', id: clave, dia: null, delAviso }
        : { nombre: 'formulario', clave, partida: { clase: 'cita', fecha: deUnaVez.dia } };
    });
  });
  useRegresar(porSeguir, abierto.nombre === 'nada', alRegresar);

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

  if (abierto.nombre === 'formulario') {
    const { clave, partida, desde } = abierto;
    const cual = leerClaveDeFormulario(clave);
    const volver = (): void => {
      olvidarFalloDeAvisos();
      if (desde === undefined) cerrar();
      else setAbierto({ nombre: 'apunte', ...desde });
    };
    return (
      <FormularioAbierto
        tipo="agenda_items"
        clave={clave}
        esquema={esquemaFormularioApunte}
        registro={abierto.apunte}
        {...(cual === null ? {} : { buscar: () => buscar(cual.id) })}
        titulo={t('agenda.titulo')}
        alVolver={volver}
        {...(cual === null
          ? {}
          : {
              siNoEsta: <EstadoVacio icono="calendario" mensaje={t('agenda.detalle.noExiste')} />,
            })}
      >
        {({ registro, aMedias }) => (
          <PantallaEscribir
            partida={
              registro === undefined
                ? formularioNuevo(partida)
                : formularioDe(
                    registro,
                    seRepite(registro) ? partida.fecha : (registro.fecha ?? ''),
                  )
            }
            esNuevo={registro === undefined}
            esDeUnaSerie={registro !== undefined && seRepite(registro)}
            aMedias={aMedias}
            guardando={guardar.isPending}
            avisos={avisos}
            alGuardar={async (borrador, alcance) => {
              const nuevo = await guardar.mutateAsync({
                borrador,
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
                setAbierto({ nombre: 'apunte', id, dia: fecha });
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
  }

  if (sinCargar !== null) {
    return <PantallaConError titulo={t('agenda.titulo')} carga={sinCargar} />;
  }

  if (abierto.nombre === 'apunte') {
    const { id } = abierto;
    const apunte = hay.apuntes.find((uno) => uno.id === id);
    if (apunte === undefined) {
      return (
        <PantallaBase titulo={t('agenda.titulo')} alVolver={cerrar}>
          {cargando ? (
            <Cargando mensaje={t('agenda.cargando')} />
          ) : (
            <EstadoVacio icono="calendario" mensaje={t('agenda.detalle.noExiste')} />
          )}
        </PantallaBase>
      );
    }
    const cual = { id, dia: abierto.dia ?? suVez(apunte, hoy, abierto.delAviso) };
    const ocasion = { apunte, dia: cual.dia };
    const moverA = (destino: string) => (): void =>
      pasar.mutate(
        { ...cual, a: destino },
        {
          onSuccess: (movido) => {
            if (movido !== null) setAbierto({ nombre: 'apunte', id: movido.id, dia: destino });
          },
        },
      );
    const sePuedeMover = cual.dia !== '' && cual.dia <= hoy && !estaHecha(ocasion);
    return (
      <PantallaApunte
        ocasion={ocasion}
        trabajando={pasar.isPending || quitar.isPending}
        fallo={falloDeLoUltimo(
          [alternarTarea, 'errores.cambio'],
          [pasar, 'errores.guardar'],
          [quitar, 'errores.eliminar'],
        )}
        alVolver={cerrar}
        alEditar={() =>
          setAbierto({
            nombre: 'formulario',
            clave: claveDeFormulario(cual),
            apunte,
            partida: { clase: apunte.clase, fecha: cual.dia },
            desde: cual,
          })
        }
        alMarcar={() => alternarTarea.mutate(cual)}
        alPasarAHoy={sePuedeMover && cual.dia < hoy ? moverA(hoy) : undefined}
        alPasarAManana={sePuedeMover ? moverA(moverDia(hoy, 1)) : undefined}
        alBorrar={(alcance) => quitar.mutate({ ...cual, alcance }, { onSuccess: cerrar })}
      />
    );
  }

  return (
    <PantallaAgenda
      vista={vista}
      dia={dia}
      hoy={hoy}
      dias={dias}
      tareas={tareas}
      ilegibles={ilegibles}
      cargando={cargando}
      sinEventos={sinEventos}
      fallo={fallo}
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
      alMarcar={marcar}
      alApuntar={() => setAbierto(abrirNuevo())}
      alBuscar={alBuscar}
    />
  );
}
