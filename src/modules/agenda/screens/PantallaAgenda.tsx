// La agenda: un día, siete, un mes, o lo que hay por hacer (Documento 10).
//
// Lo que es de cada día —un hábito diario, una oración de cada noche— sale en su día. En la
// semana y en los puntos del calendario no: siete veces lo mismo tapa la cita del jueves,
// que es lo que se ha venido a mirar.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Calendario } from '@shared/components/Calendario';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { EL_PRIMER_DIA, mesDe, moverDia, type Mes } from '@shared/i18n/calendario';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { NombreTinte } from '@shared/theme/tokens';

import { TINTE_DE, useParaCuando, useTituloDelDia } from '../components/aspecto';
import { LoDelDia } from '../components/LoDelDia';
import { Renglones } from '../components/RenglonDeAgenda';
import { TiraDeDias } from '../components/TiraDeDias';
import type { Renglon } from '../models/renglon';
import type { Tareas } from '../use-cases/reunirDias';

export const VISTAS = ['dia', 'semana', 'mes', 'tareas'] as const;
export type VistaDeAgenda = (typeof VISTAS)[number];

const ANOS_POR_DELANTE = 19;
export const DIAS_DE_LA_SEMANA = 7;

export interface PropsPantallaAgenda {
  readonly vista: VistaDeAgenda;
  /** El que se está mirando. */
  readonly dia: string;
  readonly hoy: string;
  /** Lo que cae cada día, en todo lo que se ve. */
  readonly dias: ReadonlyMap<string, readonly Renglon[]>;
  readonly tareas: Tareas;
  /** Los que hay y no se pueden abrir en este teléfono. */
  readonly ilegibles?: number;
  readonly cargando?: boolean;
  readonly sinEventos?: CargaFallida | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Lo que se acaba de quitar de algo que se repite: solo se puede deshacer ahora. */
  readonly recienQuitado?: {
    /** Ya traducido. */
    readonly texto: string;
    readonly deshaciendo: boolean;
    readonly alDeshacer: () => void;
  } | null;
  readonly sitio?: Sitio;
  readonly alCambiarVista: (vista: VistaDeAgenda) => void;
  readonly alElegirDia: (dia: string) => void;
  readonly alVerMes: (mes: Mes) => void;
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alMarcar: (renglon: Renglon) => void;
  readonly alApuntar: () => void;
  readonly alBuscar?: (() => void) | undefined;
  readonly alAbrirPersonas?: (() => void) | undefined;
  readonly alAbrirPredicaciones?: (() => void) | undefined;
}

const NADA: readonly Renglon[] = [];

export function PantallaAgenda(props: PropsPantallaAgenda) {
  const { vista, ilegibles = 0, cargando = false, sinEventos = null, fallo = null } = props;
  const { alCambiarVista, alBuscar, alAbrirPersonas, alAbrirPredicaciones, sitio } = props;
  const { recienQuitado = null } = props;
  const { t } = useTranslation();

  const cuerpos: Record<VistaDeAgenda, () => React.JSX.Element> = {
    dia: () => <UnDia {...props} />,
    semana: () => <LaSemana {...props} />,
    mes: () => <ElMes {...props} />,
    tareas: () => <LasTareas {...props} />,
  };

  return (
    <PantallaBase
      titulo={t('agenda.titulo')}
      fallo={fallo}
      {...(alBuscar === undefined
        ? {}
        : { botones: [{ icono: 'buscar', etiqueta: t('agenda.buscar'), alPulsar: alBuscar }] })}
      bajoElTitulo={
        <Segmentos
          nombre={t('agenda.vistas.titulo')}
          opciones={VISTAS.map((valor) => ({ valor, etiqueta: t(`agenda.vistas.${valor}`) }))}
          valor={vista}
          alElegir={alCambiarVista}
        />
      }
      {...(cargando ? { mensajeCargando: t('agenda.cargando') } : {})}
    >
      {cargando ? undefined : (
        // Cada vista empieza por arriba: el sitio de una no es el de otra.
        <Desplazable key={vista} separacion="ml" sitio={sitio}>
          {recienQuitado === null ? null : (
            <Aviso clase="hecho" texto={recienQuitado.texto}>
              <Boton
                compacto
                variante="texto"
                etiqueta={t('agenda.quitado.deshacer')}
                cargando={recienQuitado.deshaciendo}
                onPress={recienQuitado.alDeshacer}
              />
            </Aviso>
          )}
          {cuerpos[vista]()}
          {vista === 'tareas' ? null : (
            <AvisoDeCarga carga={sinEventos} texto={t('agenda.sinIglesia')} />
          )}
          {ilegibles === 0 ? null : <Aviso texto={t('agenda.ilegibles', { count: ilegibles })} />}
          {/* Lo que rodea a la agenda, al final: se viene a mirar el día. */}
          {alAbrirPersonas === undefined || alAbrirPredicaciones === undefined ? null : (
            <GrupoFilas>
              <Fila icono="persona" titulo={t('personas.titulo')} alPulsar={alAbrirPersonas} />
              <Fila
                icono="predicacion"
                titulo={t('predicaciones.titulo')}
                alPulsar={alAbrirPredicaciones}
              />
            </GrupoFilas>
          )}
        </Desplazable>
      )}
    </PantallaBase>
  );
}

/** Lo que distingue a un día de otro: de qué color es, y cuánto hay. */
function useLoDeCadaDia({ dias }: PropsPantallaAgenda) {
  const { t } = useTranslation();
  const senalados = useMemo(
    () =>
      new Map(
        [...dias].map(([dia, renglones]) => [dia, renglones.filter((uno) => !uno.deCadaDia)]),
      ),
    [dias],
  );
  return {
    senalados,
    tintes: (dia: string): readonly NombreTinte[] => [
      ...new Set((senalados.get(dia) ?? NADA).map(({ de }) => TINTE_DE[de])),
    ],
    decir: (escrito: string, dia: string): string => {
      const cuantas = senalados.get(dia)?.length ?? 0;
      return cuantas === 0 ? escrito : t('agenda.conAlgo', { cual: escrito, count: cuantas });
    },
  };
}

/** Lo que se ve donde todavía no hay nada, con la forma de poner algo. */
function SinNada({
  cual,
  icono = 'calendario',
  alApuntar,
}: {
  readonly cual: 'dia' | 'semana' | 'soloLoDeCadaDia' | 'tareas';
  readonly icono?: NombreIcono;
  /** Sin decirlo, ya se ofrece al lado. */
  readonly alApuntar?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <EstadoVacio
      loTuyo
      icono={icono}
      titulo={t(`agenda.vacio.${cual}.titulo`)}
      mensaje={t(`agenda.vacio.${cual}.texto`)}
    >
      {alApuntar === undefined ? null : (
        <Boton etiqueta={t('agenda.apuntar')} onPress={alApuntar} />
      )}
    </EstadoVacio>
  );
}

function ElDiaQueSeMira({
  dia,
  dias,
  hoy,
  alAbrir,
  alMarcar,
  alApuntar,
  siNada,
}: PropsPantallaAgenda & { readonly siNada: ReactNode }) {
  const { t } = useTranslation();
  const titulo = useTituloDelDia(hoy);
  const renglones = dias.get(dia) ?? NADA;
  return (
    <LoDelDia
      titulo={titulo(dia)}
      renglones={renglones}
      siNada={siNada}
      // En el día que se mira, de un toque: es lo que más se hace aquí.
      accion={{
        icono: 'anadir',
        etiqueta: t('agenda.apuntarAqui'),
        nombre: t('agenda.apuntarEn', { dia: titulo(dia) }),
        alPulsar: alApuntar,
      }}
      alAbrir={alAbrir}
      alMarcar={alMarcar}
    />
  );
}

function UnDia(props: PropsPantallaAgenda) {
  const { dia, hoy, alElegirDia } = props;
  const { tintes, decir } = useLoDeCadaDia(props);
  return (
    <>
      <TiraDeDias dia={dia} hoy={hoy} alElegir={alElegirDia} tintes={tintes} decir={decir} />
      <ElDiaQueSeMira {...props} siNada={<SinNada cual="dia" />} />
    </>
  );
}

function LaSemana(props: PropsPantallaAgenda) {
  const { dia, hoy, dias, alElegirDia, alAbrir, alMarcar, alApuntar } = props;
  const titulo = useTituloDelDia(hoy);
  const { senalados, tintes, decir } = useLoDeCadaDia(props);
  const siete = Array.from({ length: DIAS_DE_LA_SEMANA }, (_, i) => moverDia(dia, i));
  const conAlgo = siete.flatMap((cual) => {
    // Lo de hoy se enseña todo: es lo que se va a hacer.
    const suyos = (cual === hoy ? dias : senalados).get(cual) ?? NADA;
    return suyos.length === 0 ? [] : [{ cual, suyos }];
  });
  return (
    <>
      <TiraDeDias dia={dia} hoy={hoy} alElegir={alElegirDia} tintes={tintes} decir={decir} />
      {conAlgo.length === 0 ? (
        <SinNada
          cual={siete.some((cual) => dias.has(cual)) ? 'soloLoDeCadaDia' : 'semana'}
          alApuntar={alApuntar}
        />
      ) : (
        conAlgo.map(({ cual, suyos }) => (
          <Seccion key={cual} titulo={titulo(cual)}>
            <Renglones renglones={suyos} alAbrir={alAbrir} alMarcar={alMarcar} />
          </Seccion>
        ))
      )}
    </>
  );
}

function ElMes(props: PropsPantallaAgenda) {
  const { dia, hoy, alElegirDia, alVerMes } = props;
  const { t } = useTranslation();
  const { senalados, tintes, decir } = useLoDeCadaDia(props);
  const marcados = useMemo(
    () => [...senalados].flatMap(([cual, suyos]) => (suyos.length === 0 ? [] : [cual])),
    [senalados],
  );
  return (
    <>
      <Calendario
        elegidos={[dia]}
        empezarEn={dia}
        hoy={hoy}
        desde={EL_PRIMER_DIA}
        hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
        alElegir={alElegirDia}
        alVerMes={alVerMes}
        marcados={{ dias: marcados, decir }}
        tintes={tintes}
      />
      {/* Debajo del calendario un dibujo quedaría fuera de la vista. */}
      <ElDiaQueSeMira {...props} siNada={<CajaPunteada texto={t('agenda.vacio.dia.titulo')} />} />
    </>
  );
}

function LasTareas({ tareas, hoy, alAbrir, alMarcar, alApuntar }: PropsPantallaAgenda) {
  const { t } = useTranslation();
  const cuando = useParaCuando(hoy);
  const legible = useHoraLegible();
  const [verHechas, setVerHechas] = useState(false);
  const { encargadas, hechas } = tareas;
  // Debajo de «Para hoy» ya se sabe el día.
  const soloLaHora = ({ hora }: Renglon): string | null => (hora === null ? null : legible(hora));
  const grupos = (['deAntes', 'paraHoy', 'masAdelante', 'sinDia'] as const).filter(
    (grupo) => tareas[grupo].length > 0,
  );
  return (
    <>
      {grupos.length === 0 ? (
        <SinNada cual="tareas" icono="tarea" alApuntar={alApuntar} />
      ) : (
        grupos.map((grupo) => (
          <Seccion key={grupo} titulo={t(`agenda.tareas.${grupo}`)}>
            <Renglones
              renglones={tareas[grupo]}
              cuando={grupo === 'paraHoy' ? soloLaHora : cuando}
              alAbrir={alAbrir}
              alMarcar={alMarcar}
            />
          </Seccion>
        ))
      )}
      {encargadas.length === 0 ? null : (
        <Seccion titulo={t('agenda.tareas.encargadas')}>
          <Renglones renglones={encargadas} cuando={cuando} alAbrir={alAbrir} alMarcar={alMarcar} />
        </Seccion>
      )}
      {hechas.length === 0 ? null : verHechas ? (
        <Seccion titulo={t('agenda.tareas.hechas')}>
          <Renglones renglones={hechas} cuando={cuando} alAbrir={alAbrir} alMarcar={alMarcar} />
        </Seccion>
      ) : (
        <Boton
          variante="texto"
          etiqueta={t('agenda.tareas.verHechas', { count: hechas.length })}
          onPress={() => setVerHechas(true)}
        />
      )}
    </>
  );
}
