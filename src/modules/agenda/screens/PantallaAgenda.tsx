// La agenda: un día, siete, un mes, o lo que hay por hacer (Documento 10).
//
// Lo que es de cada día —un hábito diario, una oración de cada noche— sale en su día. En la
// semana y en los puntos del calendario no: siete veces lo mismo tapa la cita del jueves,
// que es lo que se ha venido a mirar.
//
// Lo de organizarse sale donde se mira y solo si dice algo: ver por partes, si se ha dicho de qué es
// algo, y en un botón de arriba hasta que se pide; los ratos libres, si hay algo a esas horas; lo que se junta, si se junta. Quien solo apunta
// sus citas ve la agenda de siempre.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import type { BotonDeCabecera } from '@shared/components/BotonesDeCabecera';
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
import type { Ambito } from '@shared/services/contenido/agenda';
import { esLetraGrande } from '@shared/theme/dimensiones';
import type { NombreTinte } from '@shared/theme/tokens';

import { useTituloDelDia } from '../components/aspecto';
import { LoDelDia } from '../components/LoDelDia';
import { tinteDelRenglon } from '../components/organizar/aspecto';
import { Renglones } from '../components/RenglonDeAgenda';
import { TiraDeDias } from '../components/TiraDeDias';
import { DecirDeQue } from '../components/ver/DecirDeQue';
import { LoQueNoSeVe, QueVer } from '../components/ver/Filtro';
import { LasTareas } from '../components/ver/LasTareas';
import { Libres } from '../components/ver/Libres';
import { LineaDeChoques, LosChoques } from '../components/ver/LoQueSeJunta';
import { YaPuedes } from '../components/ver/YaPuedes';
import type { Vista } from '../hooks/useVista';
import type { Renglon } from '../models/renglon';
import type { Hueco } from '../use-cases/organizar/huecos';
import type { Choque } from '../use-cases/organizar/choques';
import { elRestoDelDia } from '../use-cases/ver/elDia';

export const VISTAS = ['dia', 'semana', 'mes', 'tareas'] as const;
export type VistaDeAgenda = (typeof VISTAS)[number];

const ANOS_POR_DELANTE = 19;
export const DIAS_DE_LA_SEMANA = 7;

export interface PropsPantallaAgenda {
  readonly vista: VistaDeAgenda;
  /** El que se está mirando. */
  readonly dia: string;
  readonly hoy: string;
  /** Lo que cae cada día y lo que hay por hacer, ya con lo que se haya elegido ver. */
  readonly loQueSeVe: Vista;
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
  /** Lo que se ofrece organizar ahora, encima del día. */
  readonly loQueToca?: ReactNode;
  readonly alOrganizar?: (() => void) | undefined;
  readonly sitio?: Sitio;
  readonly alCambiarVista: (vista: VistaDeAgenda) => void;
  readonly alElegirDia: (dia: string) => void;
  readonly alVerMes: (mes: Mes) => void;
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alMarcar: (renglon: Renglon) => void;
  readonly alApuntar: () => void;
  /** Apunta algo en un rato libre. */
  readonly alApuntarEn: (hueco: Hueco) => void;
  readonly alAbrirTarea: (id: string) => void;
  /** Abre lo que se junta con otra cosa donde se cambia. */
  readonly alCambiar: (renglon: Renglon) => void;
  readonly alDejarChoque: (choque: Choque) => void;
  readonly alDecirDeQue: (ids: readonly string[], ambito: Ambito) => void;
  /** Clave de i18n de la última que no se pudo decir. */
  readonly falloAlDecir?: string | null;
  readonly alRepasar?: (() => void) | undefined;
  readonly alSeguir?: (() => void) | undefined;
  readonly alBuscar?: (() => void) | undefined;
  readonly alAbrirPersonas?: (() => void) | undefined;
  readonly alAbrirPredicaciones?: (() => void) | undefined;
}

const NADA: readonly Renglon[] = [];

export function PantallaAgenda(props: PropsPantallaAgenda) {
  const { vista, ilegibles = 0, cargando = false, sinEventos = null, fallo = null } = props;
  const { alCambiarVista, alBuscar, alAbrirPersonas, alAbrirPredicaciones, sitio } = props;
  const { recienQuitado = null, loQueToca = null, alOrganizar, loQueSeVe, hoy } = props;
  const { t } = useTranslation();
  const apretada = esLetraGrande(useWindowDimensions().fontScale);
  const [hoja, setHoja] = useState<'choques' | 'deQue' | null>(null);
  const [conPartes, setConPartes] = useState(false);
  const cerrar = (): void => setHoja(null);
  const { filtro, entreCuales, alFiltrar, deOtras, porDecir, yaPueden, elDia } = loQueSeVe;

  // Con una puesta no se esconden: hay que ver que lo está, y poder quitarla.
  const seElige = conPartes || filtro !== null;
  const botones: readonly BotonDeCabecera[] = [
    ...(entreCuales.length === 0 && filtro === null
      ? []
      : [
          {
            icono: 'etiqueta',
            etiqueta: t('agenda.ver.filtro.abrir'),
            texto: filtro === null ? t('agenda.ver.filtro.todo') : t(`agenda.ambitos.${filtro}`),
            puesto: seElige,
            alPulsar: () => {
              setConPartes(!seElige);
              if (seElige) alFiltrar(null);
            },
          } as const,
        ]),
    ...(alBuscar === undefined
      ? []
      : [{ icono: 'buscar', etiqueta: t('agenda.buscar'), alPulsar: alBuscar } as const]),
  ];

  // Lo que se cambia puede quitar el último choque con la hoja abierta: entonces no hay hoja.
  const encima =
    hoja === 'deQue'
      ? {
          titulo: t('agenda.ver.deQue.titulo'),
          comoHoja: true,
          alCerrar: cerrar,
          contenido: (
            <DecirDeQue
              porDecir={porDecir}
              hoy={hoy}
              fallo={props.falloAlDecir ?? null}
              alDecir={props.alDecirDeQue}
              alAcabar={cerrar}
            />
          ),
        }
      : hoja === 'choques' && elDia.choques.length > 0
        ? {
            titulo: t('agenda.ver.choque.titulo'),
            comoHoja: true,
            alCerrar: cerrar,
            contenido: (
              <LosChoques
                choques={elDia.choques}
                alCambiar={(renglon) => {
                  cerrar();
                  props.alCambiar(renglon);
                }}
                alDejar={props.alDejarChoque}
              />
            ),
          }
        : null;

  const cuerpos: Record<VistaDeAgenda, () => React.JSX.Element> = {
    dia: () => <UnDia {...props} alVerChoques={() => setHoja('choques')} />,
    semana: () => <LaSemana {...props} />,
    mes: () => <ElMes {...props} />,
    tareas: () => <PorHacer {...props} />,
  };

  return (
    <PantallaBase
      titulo={t('agenda.titulo')}
      // Con la letra grande se llevaría medio teléfono, y el día se queda sin sitio.
      {...(apretada ? {} : { descripcion: t('explorar.paraQue.agenda') })}
      fallo={fallo}
      botones={botones}
      bajoElTitulo={
        <Segmentos
          nombre={t('agenda.vistas.titulo')}
          opciones={VISTAS.map((valor) => ({ valor, etiqueta: t(`agenda.vistas.${valor}`) }))}
          valor={vista}
          alElegir={alCambiarVista}
        />
      }
      {...(cargando ? { mensajeCargando: t('agenda.cargando') } : {})}
      encima={encima}
      {...(yaPueden.length === 0
        ? {}
        : {
            pie: (
              <YaPuedes
                tareas={yaPueden}
                alAbrir={props.alAbrirTarea}
                alCerrar={loQueSeVe.alDejarYaPueden}
              />
            ),
          })}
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
          {vista === 'dia' ? loQueToca : null}
          {seElige ? (
            <QueVer entreCuales={entreCuales} filtro={filtro} alFiltrar={alFiltrar} />
          ) : null}
          {cuerpos[vista]()}
          {filtro === null ? null : (
            <LoQueNoSeVe
              filtro={filtro}
              deOtras={deOtras}
              sinDecir={porDecir.length}
              alVerTodo={() => alFiltrar(null)}
              alDecirDeQue={() => setHoja('deQue')}
            />
          )}
          {vista === 'tareas' ? null : (
            <AvisoDeCarga carga={sinEventos} texto={t('agenda.sinIglesia')} />
          )}
          {ilegibles === 0 ? null : <Aviso texto={t('agenda.ilegibles', { count: ilegibles })} />}
          {/* Lo que rodea a la agenda, al final: se viene a mirar el día. */}
          {alAbrirPersonas === undefined || alAbrirPredicaciones === undefined ? null : (
            <GrupoFilas>
              {alOrganizar === undefined ? null : (
                <Fila
                  icono="organizar"
                  titulo={t('agenda.organizar.indice.titulo')}
                  detalle={t('agenda.organizar.indice.detalle')}
                  alPulsar={alOrganizar}
                />
              )}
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
function useLoDeCadaDia({ loQueSeVe: { dias } }: PropsPantallaAgenda) {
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
      ...new Set((senalados.get(dia) ?? NADA).map(tinteDelRenglon)),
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

/** Con un filtro puesto, un día sin nada suyo puede estar lleno de lo demás. */
function SinNadaDe({ filtro, children }: Pick<Vista, 'filtro'> & { readonly children: ReactNode }) {
  const { t } = useTranslation();
  if (filtro === null) return children;
  return (
    <CajaPunteada texto={t('agenda.ver.filtro.nada', { que: t(`agenda.ambitos.${filtro}`) })} />
  );
}

function ElDiaQueSeMira({
  siNada,
  arriba = NADA,
  children,
  ...props
}: PropsPantallaAgenda & {
  readonly siNada: ReactNode;
  /** Lo que ya se ha puesto encima. */
  readonly arriba?: readonly Renglon[];
  readonly children?: ReactNode;
}) {
  const { dia, hoy, loQueSeVe, alAbrir, alMarcar, alApuntar } = props;
  const { t } = useTranslation();
  const titulo = useTituloDelDia(hoy);
  const renglones = elRestoDelDia(loQueSeVe.dias.get(dia) ?? NADA, arriba);
  return (
    <LoDelDia
      titulo={titulo(dia)}
      renglones={renglones}
      // Si todo lo del día está arriba, no es que no haya nada.
      siNada={arriba.length > 0 ? null : <SinNadaDe filtro={loQueSeVe.filtro}>{siNada}</SinNadaDe>}
      // En el día que se mira, de un toque: es lo que más se hace aquí.
      accion={{
        icono: 'anadir',
        etiqueta: t('agenda.apuntarAqui'),
        nombre: t('agenda.apuntarEn', { dia: titulo(dia) }),
        alPulsar: alApuntar,
      }}
      salidas={loQueSeVe.elDia.salidas}
      alAbrir={alAbrir}
      alMarcar={alMarcar}
    >
      {children}
    </LoDelDia>
  );
}

function UnDia({
  alVerChoques,
  ...props
}: PropsPantallaAgenda & { readonly alVerChoques: () => void }) {
  const { dia, hoy, loQueSeVe, alElegirDia, alAbrir, alMarcar, alApuntarEn } = props;
  const { importantes, elDia } = loQueSeVe;
  const { t } = useTranslation();
  const legible = useHoraLegible();
  const { tintes, decir } = useLoDeCadaDia(props);
  return (
    <>
      <TiraDeDias dia={dia} hoy={hoy} alElegir={alElegirDia} tintes={tintes} decir={decir} />
      {importantes.length === 0 ? null : (
        <Seccion titulo={t(`agenda.ver.importa.${dia === hoy ? 'hoy' : 'manana'}`)}>
          <Renglones
            renglones={importantes}
            // Con hora de acabar ya se dice entera.
            cuando={({ hora, horaFin }) =>
              hora === null || horaFin !== null ? null : legible(hora)
            }
            alAbrir={alAbrir}
            alMarcar={alMarcar}
          />
        </Seccion>
      )}
      <ElDiaQueSeMira {...props} arriba={importantes} siNada={<SinNada cual="dia" />}>
        <LineaDeChoques choques={elDia.choques} alAbrir={alVerChoques} />
        <Libres huecos={elDia.huecos} alApuntarEn={alApuntarEn} />
      </ElDiaQueSeMira>
    </>
  );
}

function LaSemana(props: PropsPantallaAgenda) {
  const { dia, hoy, loQueSeVe, alElegirDia, alAbrir, alMarcar, alApuntar } = props;
  const { dias } = loQueSeVe;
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
        <SinNadaDe filtro={loQueSeVe.filtro}>
          <SinNada
            cual={siete.some((cual) => dias.has(cual)) ? 'soloLoDeCadaDia' : 'semana'}
            alApuntar={alApuntar}
          />
        </SinNadaDe>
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

function PorHacer(props: PropsPantallaAgenda) {
  const { loQueSeVe, hoy, alAbrir, alMarcar, alApuntar, alRepasar, alSeguir } = props;
  return (
    <LasTareas
      tareas={loQueSeVe.tareas}
      hoy={hoy}
      siNada={
        <SinNadaDe filtro={loQueSeVe.filtro}>
          <SinNada cual="tareas" icono="tarea" alApuntar={alApuntar} />
        </SinNadaDe>
      }
      alAbrir={alAbrir}
      alMarcar={alMarcar}
      alRepasar={alRepasar}
      alSeguir={alSeguir}
    />
  );
}
