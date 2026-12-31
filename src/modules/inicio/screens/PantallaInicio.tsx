// Pantalla de inicio (Documento 3 y 10). No es un catálogo: acompaña el día. De arriba abajo, el
// encuentro con Dios, el camino de hoy, cómo está el corazón, el día en orden y la semana. No
// todo lo que existe sale aquí: lo demás está en Explorar.
//
// No conoce la navegación: recibe las acciones. Así se puede montar y probar
// sola, igual que las demás pantallas del proyecto.
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import type { Experiencia } from '@modules/agenda/models/organizacion';
import type { Pendiente } from '@modules/borradores/models/borrador';
import { SitioDelVersiculo, TarjetaDelDia } from '@modules/biblia/components/TarjetaDelDia';
import type { VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { TarjetaDelCamino } from '@modules/camino/components/TarjetaDelCamino';
import type { CaminoDeHoy } from '@modules/camino/models/camino';
import { QueTeGustariaCuidar } from '@modules/metas/components/QueTeGustariaCuidar';
import type { ClaseDeMeta } from '@modules/metas/models/meta';
import type { MetaContada } from '@modules/metas/use-cases/avance';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { TuSemana, type PropsTuSemana } from '@modules/progreso/components/TuSemana';
import type { CosaDeLaSemana, Semana } from '@modules/progreso/models/semana';
import { ComoEstaTuCorazon } from '@modules/pulso/components/ComoEstaTuCorazon';
import type { Despues, EstadoPulso } from '@modules/pulso/models/pulso';
import { PermitirAvisos } from '@modules/notificaciones/components/PermitirAvisos';
import { AvisoPorTraer } from '@shared/components/AvisoPorTraer';
import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { momentoDelDia } from '@shared/i18n/momentoDelDia';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { Accesos } from '../components/Accesos';
import { CabeceraDeInicio } from '../components/CabeceraDeInicio';
import { ElegirExperiencia } from '../components/ElegirExperiencia';
import { TuDia } from '../components/TuDia';
import type { Creable } from '../models/creables';
import type { Modulo } from '../models/modulos';
import { horaDelCielo } from '../use-cases/horaDelCielo';
import type { QueVaAntes } from '../use-cases/loQueCabe';
import { loDeHoy } from '../use-cases/loSiguiente';
import { proximaPredicacion } from '../use-cases/proximaPredicacion';

export interface PropsPantallaInicio {
  /** `null` si no lo ha puesto o este teléfono todavía no lo tiene. */
  readonly nombre?: string | null;
  /** La foto que se ha puesto. */
  readonly foto?: string | null;
  /** Ya escrita como se lee: «domingo, 27 de diciembre». */
  readonly fecha: string;
  /** El día que es. */
  readonly hoy: string;
  /** La elegida o, mientras no se elija, la que se parece a lo que hace. */
  readonly experiencia: Experiencia;
  /** Todavía no la ha elegido. `null` mientras no se sepa: no se pregunta lo ya contestado. */
  readonly porElegir?: boolean | null;
  /** `undefined` mientras se prepara: se le guarda el sitio. */
  readonly camino: CaminoDeHoy | undefined;
  /** Solo el de hoy. Aquí no hay historial, ni debe haberlo. */
  readonly pulso?: EstadoPulso | null;
  /** Cómo dijo que se sentía después. */
  readonly despues?: Despues | null;
  /**
   * Todo lo de hoy: citas, tareas, hábitos, oraciones y eventos. `null` si todavía no se
   * sabe: «no hay nada» dicho antes de tiempo sería mentira.
   */
  readonly deHoy?: readonly Renglon[] | null;
  /**
   * Ya se sabe qué hábitos tocan y cuáles están hechos. Hasta entonces, o si no se han podido
   * leer, no se dice nada de ellos.
   */
  readonly conHabitos?: boolean;
  /** Lo de ayer, por si algo de anoche sigue en marcha. */
  readonly deAyer?: readonly Renglon[];
  /** Lo que más importa hoy, si se eligió al preparar el día. */
  readonly importantes?: readonly Renglon[];
  /** Algunas de las personas a las que se acompaña. */
  readonly personas?: readonly EnInicio[];
  /** Lo que se prepara para predicar. Solo sale lo de esta semana, y a quien lidera. */
  readonly predicaciones?: readonly Predicacion[];
  /**
   * Los últimos siete días. `null` si aún no hay nada que contar o no se ha podido, y
   * `undefined` mientras se cuentan: se les guarda el sitio.
   */
  readonly semana: Semana | null | undefined;
  /** `null` si no se han podido leer, y `undefined` mientras se leen. */
  readonly metas: PropsTuSemana['metas'];
  /** Si ya escribió la reflexión de estos días. `null` si no se sabe. */
  readonly reflexionDeLaSemana?: PropsTuSemana['reflexion'];
  /** `null` si no hay texto que enseñar, y `undefined` mientras se busca. */
  readonly versiculo: VersiculoDelDia | null | undefined;
  /** Si está entre los favoritos. `null` si todavía no se sabe. */
  readonly versiculoGuardado?: boolean | null;
  /** Hoy ya escribió sobre él. */
  readonly reflexionado?: boolean;
  /** Cuántas cosas cambiaron en dos dispositivos y esperan a que elija. */
  readonly porDecidir?: number;
  /** Cuántas personas esperan respuesta de quien lleva una iglesia o un grupo. */
  readonly esperanRespuesta?: number;
  /** Lo que se dejó a medio escribir, uno por formulario. */
  readonly aMedias?: readonly Pendiente[];
  /** Hay recordatorios puestos, y al teléfono no se le ha preguntado si puede avisar. */
  readonly faltaPermiso?: boolean;
  /**
   * Preparar la semana, o el día, o repasar lo que quedó: ya hecho. Solo sale si no hay otra
   * cosa que pida algo: con dos tarjetas que piden, ninguna se lee.
   */
  readonly ofrecimiento?: ReactNode;
  readonly accesos: readonly Modulo[];
  /** Lo que apunta de un toque. */
  readonly rapidos?: readonly Creable[];
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alAbrirPerfil: () => void;
  readonly alAbrirPorDecidir: () => void;
  readonly alElegirExperiencia: (experiencia: Experiencia) => void;
  /** Empieza el camino, o lo sigue por el paso que se ha tocado. */
  readonly alComenzar: (desde?: number) => void;
  readonly alPersonalizar: () => void;
  readonly alSeguir: (pendiente: Pendiente) => void;
  readonly alPermitirAvisos: () => void;
  /** Con la respuesta que se haya tocado, si se ha tocado una. */
  readonly alAbrirPulso: (elegido?: EstadoPulso) => void;
  readonly alBuscar: () => void;
  readonly alMarcar: (renglon: Renglon) => void;
  readonly alAbrirDelDia: (renglon: Renglon) => void;
  readonly alAbrirPersona: (id: string) => void;
  readonly alVerAgenda: () => void;
  readonly alLeer: (versiculo: VersiculoDelDia) => void;
  readonly alReflexionar: () => void;
  readonly alGuardarVersiculo: () => void;
  readonly alCompartirVersiculo: () => void;
  readonly alAbrir: (modulo: Modulo) => void;
  readonly alExplorar: () => void;
  /** Abre en blanco lo que se quiere apuntar. */
  readonly alApuntar: (que: Creable) => void;
  readonly alCambiarAccesos: () => void;
  readonly alVerSemana: () => void;
  readonly alReflexionarSobreLaSemana: () => void;
  /** Lo que hay detrás de una cifra de la semana. */
  readonly alAbrirCifra: (que: CosaDeLaSemana) => void;
  readonly alAbrirMeta: (contada: MetaContada) => void;
  /** Pone lo de hoy en una de las que se apuntan a mano, o lo quita. */
  readonly alMarcarMeta: (contada: MetaContada) => void;
  /** Guarda la que se ha tocado de las que se proponen. */
  readonly alCuidar: (clase: ClaseDeMeta) => void;
  readonly alPonerMeta: () => void;
  /** Inyectable para que la prueba no dependa de la hora en que se ejecute. */
  readonly ahora?: Date;
}

/** Lo que lo primero se mete en el paisaje. */
const MONTADO = 60;
const MONTADO_JUSTO = 40;
const ALTO_JUSTO = 600;

type Seccion = 'corazon' | 'dia' | 'semana';

/**
 * Lo que cambia con cada experiencia, por lo que cada quien lleva encima. A quien viene a cuidar
 * su relación con Dios se le dice lo próximo y poco más. A quien acompaña a otros, antes las
 * personas que las tareas. Quien lidera abre para saber qué le espera: su día va lo primero.
 */
const COMO_SE_ORDENA: Readonly<
  Record<
    Experiencia,
    {
      readonly secciones: readonly Seccion[];
      /** Líneas de «Tu día en orden», entre todo. */
      readonly caben: number;
      readonly antes: QueVaAntes;
    }
  >
> = {
  espiritual: { secciones: ['corazon', 'dia', 'semana'], caben: 2, antes: 'agenda' },
  discipulado: { secciones: ['corazon', 'dia', 'semana'], caben: 3, antes: 'personas' },
  liderazgo: { secciones: ['dia', 'corazon', 'semana'], caben: 4, antes: 'agenda' },
};

/** Lo que el camino ya enseña, para no decirlo dos veces. */
function loDelCamino(camino: CaminoDeHoy | undefined) {
  const claves = new Set<string>();
  const metas = new Set<string>();
  const personas = new Set<string>();
  for (const paso of camino?.pasos ?? []) {
    if ('renglon' in paso) claves.add(claveDe(paso.renglon));
    if (paso.que === 'cuida' && paso.metaId !== null) metas.add(paso.metaId);
    if ('persona' in paso && paso.persona !== null) personas.add(paso.persona.id);
  }
  return { claves, metas, personas };
}

export function PantallaInicio({
  nombre = null,
  foto = null,
  fecha,
  hoy: dia,
  experiencia,
  porElegir = null,
  camino,
  pulso = null,
  despues = null,
  deHoy = null,
  conHabitos = true,
  deAyer = [],
  importantes = [],
  personas = [],
  predicaciones = [],
  semana,
  metas,
  reflexionDeLaSemana = null,
  versiculo,
  versiculoGuardado = null,
  reflexionado = false,
  porDecidir = 0,
  esperanRespuesta = 0,
  aMedias = [],
  faltaPermiso = false,
  ofrecimiento = null,
  accesos,
  rapidos = [],
  fallo = null,
  alAbrirPerfil,
  alAbrirPorDecidir,
  alElegirExperiencia,
  alComenzar,
  alPersonalizar,
  alSeguir,
  alPermitirAvisos,
  alAbrirPulso,
  alBuscar,
  alMarcar,
  alAbrirDelDia,
  alAbrirPersona,
  alVerAgenda,
  alLeer,
  alReflexionar,
  alGuardarVersiculo,
  alCompartirVersiculo,
  alAbrir,
  alExplorar,
  alApuntar,
  alCambiarAccesos,
  alVerSemana,
  alReflexionarSobreLaSemana,
  alAbrirCifra,
  alAbrirMeta,
  alMarcarMeta,
  alCuidar,
  alPonerMeta,
  ahora = new Date(),
}: PropsPantallaInicio) {
  const { t } = useTranslation();
  const { escena } = useTema();
  const { width, height } = useWindowDimensions();

  const momento = momentoDelDia(ahora);
  const saludo =
    nombre === null
      ? t(`inicio.saludo.${momento}`)
      : t(`inicio.saludoConNombre.${momento}`, { nombre });
  const hora = horaDelCielo(ahora);
  const { orientacion, tamano } = medidaDe(width, height);
  // Tumbado no se monta nada: va debajo, entero.
  const tumbado = orientacion === 'horizontal' && tamano !== 'amplio';
  const montado = tumbado ? 0 : height < ALTO_JUSTO ? MONTADO_JUSTO : MONTADO;

  const yaSalen = loDelCamino(camino);
  const { secciones, caben, antes } = COMO_SE_ORDENA[experiencia];
  const hoy =
    deHoy === null
      ? null
      : loDeHoy(deHoy, ahora, deAyer, {
          elegidas: importantes,
          yaEstan: yaSalen.claves,
          // Una más de las que caben: si es la única que falta, también sale.
          cuantas: caben + 1,
        });
  const lasDeHoy = personas.filter(
    ({ persona, dice }) =>
      // Con quien se ve hoy ya está su cita, en la agenda o en el camino.
      !yaSalen.personas.has(persona.id) && !(dice.que === 'seVen' && dice.dia === 'hoy'),
  );

  // Una sola pregunta cada vez, y dentro del camino: primero para qué lo quiere; después, qué
  // le gustaría cuidar.
  const sinMetasAun = metas?.vacia === true && semana === null;
  const invitacion =
    porElegir === true ? (
      <ElegirExperiencia
        alElegir={alElegirExperiencia}
        alDejarlo={() => alElegirExperiencia(experiencia)}
      />
    ) : porElegir === false && sinMetasAun ? (
      <QueTeGustariaCuidar alElegir={alCuidar} alElegirOtra={alPonerMeta} />
    ) : null;
  const algoPide =
    porDecidir > 0 ||
    esperanRespuesta > 0 ||
    faltaPermiso ||
    aMedias.length > 0 ||
    invitacion !== null;

  const porSecciones: Readonly<Record<Seccion, ReactNode>> = {
    corazon: (
      <ComoEstaTuCorazon
        pulso={pulso}
        despues={despues}
        alResponder={(estado) => (estado === null ? alAbrirPulso() : alAbrirPulso(estado))}
        alVer={() => alAbrirPulso()}
      />
    ),
    dia: (
      <>
        {hoy === null ? null : (
          <TuDia
            hoy={hoy}
            personas={lasDeHoy}
            predica={experiencia === 'liderazgo' ? proximaPredicacion(predicaciones, dia) : null}
            dia={dia}
            caben={caben}
            antes={antes}
            alAbrir={alAbrirDelDia}
            alMarcar={alMarcar}
            alAbrirPersona={alAbrirPersona}
            alVerAgenda={alVerAgenda}
          />
        )}
        {algoPide ? null : ofrecimiento}
      </>
    ),
    semana: (
      <TuSemana
        semana={semana}
        metas={metas}
        habitos={hoy === null || !conHabitos ? null : hoy.habitos}
        hoy={dia}
        enElCamino={yaSalen}
        reflexion={reflexionDeLaSemana}
        alMarcar={alMarcar}
        alMarcarMeta={alMarcarMeta}
        alAbrirMeta={alAbrirMeta}
        alAbrirCifra={alAbrirCifra}
        alVerSemana={alVerSemana}
        alReflexionar={alReflexionarSobreLaSemana}
        alPonerMeta={alPonerMeta}
      />
    ),
  };

  return (
    <PantallaBase
      titulo={saludo}
      fallo={fallo}
      montado={montado}
      propia={{
        color: escena.cielo[hora].colores[0],
        pintada: (
          <CabeceraDeInicio
            saludo={saludo}
            fecha={fecha}
            frase={t(`inicio.frase.${momento}`)}
            nombre={nombre}
            foto={foto}
            hora={hora}
            montado={montado}
            alBuscar={alBuscar}
            alAbrirPerfil={alAbrirPerfil}
          />
        ),
      }}
    >
      <Desplazable separacion="ml">
        {versiculo === undefined ? (
          <SitioDelVersiculo />
        ) : versiculo === null ? null : (
          <TarjetaDelDia
            versiculo={versiculo}
            guardado={versiculoGuardado}
            reflexionado={reflexionado}
            alPulsar={() => alLeer(versiculo)}
            alReflexionar={alReflexionar}
            alGuardar={alGuardarVersiculo}
            alCompartir={alCompartirVersiculo}
          />
        )}

        <AvisoPorTraer alAbrirPerfil={alAbrirPerfil} />

        <TarjetaDelCamino
          camino={camino}
          aMedias={aMedias}
          invitacion={invitacion}
          alComenzar={alComenzar}
          alPersonalizar={alPersonalizar}
          alSeguir={alSeguir}
        />

        {porDecidir > 0 ? (
          <AvisoPulsable
            icono="porDecidir"
            texto={t('porDecidir.breve', { count: porDecidir })}
            alPulsar={alAbrirPorDecidir}
          />
        ) : null}

        {/* Cuántas, y no quiénes: puede haber alguien al lado. */}
        {esperanRespuesta > 0 ? (
          <AvisoPulsable
            icono="iglesia"
            texto={t('inicio.esperanRespuesta', { count: esperanRespuesta })}
            alPulsar={() => alAbrir('iglesia')}
          />
        ) : null}

        {faltaPermiso ? <PermitirAvisos alPermitir={alPermitirAvisos} /> : null}

        {/* Detrás del camino, que es lo primero, y antes que lo demás: al final no serían rápidos. */}
        <Accesos
          accesos={accesos}
          rapidos={rapidos}
          alAbrir={alAbrir}
          alApuntar={alApuntar}
          alCambiar={alCambiarAccesos}
          alVerTodos={alExplorar}
        />

        {secciones.map((cual) => (
          <Fragment key={cual}>{porSecciones[cual]}</Fragment>
        ))}
      </Desplazable>
    </PantallaBase>
  );
}
