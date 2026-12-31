// Pantalla de inicio (Documento 3). Sin deslizar: el saludo, la semana en el cielo, el
// versículo del día y las metas. Debajo, la agenda, los hábitos, cómo está el corazón y las
// puertas a lo demás. Todo sin saturar.
//
// No conoce la navegación: recibe las acciones. Así se puede montar y probar
// sola, igual que las demás pantallas del proyecto.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Renglones } from '@modules/agenda/components/RenglonDeAgenda';
import type { Renglon } from '@modules/agenda/models/renglon';
import type { Pendiente } from '@modules/borradores/models/borrador';
import { SitioDelVersiculo, TarjetaDelDia } from '@modules/biblia/components/TarjetaDelDia';
import type { VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { QueTeGustariaCuidar } from '@modules/metas/components/QueTeGustariaCuidar';
import {
  SitioDePonerUna,
  SitioDeTusMetas,
  TusMetas,
  type PropsTusMetas,
} from '@modules/metas/components/TusMetas';
import type { ClaseDeMeta } from '@modules/metas/models/meta';
import type { MetaContada } from '@modules/metas/use-cases/avance';
import type { CosaDeLaSemana, Semana } from '@modules/progreso/models/semana';
import { ComoEstaTuCorazon } from '@modules/pulso/components/ComoEstaTuCorazon';
import type { EstadoPulso } from '@modules/pulso/models/pulso';
import { PermitirAvisos } from '@modules/notificaciones/components/PermitirAvisos';
import { Aviso } from '@shared/components/Aviso';
import { AvisoPorTraer } from '@shared/components/AvisoPorTraer';
import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { Seccion } from '@shared/components/Seccion';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { momentoDelDia } from '@shared/i18n/momentoDelDia';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { Accesos, type Acceso } from '../components/Accesos';
import { CabeceraDeInicio } from '../components/CabeceraDeInicio';
import { HabitosDeHoy } from '../components/HabitosDeHoy';
import { horaDelCielo } from '../use-cases/horaDelCielo';
import { cuantoFalta, loDeHoy } from '../use-cases/loSiguiente';

export interface PropsPantallaInicio {
  /** `null` si no lo ha puesto o este teléfono todavía no lo tiene. */
  readonly nombre?: string | null;
  /** Ya escrita como se lee: «domingo, 27 de diciembre». */
  readonly fecha: string;
  /** Solo el de hoy. Aquí no hay historial, ni debe haberlo. */
  readonly pulso?: EstadoPulso | null;
  /**
   * Todo lo de hoy: citas, tareas, hábitos, oraciones y eventos. `null` si todavía no se
   * sabe: «no hay nada» dicho antes de tiempo sería mentira.
   */
  readonly deHoy?: readonly Renglon[] | null;
  /**
   * Ya se sabe qué hábitos tocan y cuáles están hechos. Hasta entonces, o si no se han podido
   * leer, no se dice nada de ellos: «no te toca ninguno» sería mentira.
   */
  readonly conHabitos?: boolean;
  /** Lo de ayer, por si algo de anoche sigue en marcha. */
  readonly deAyer?: readonly Renglon[];
  /** Lo que más importa hoy, si se eligió al preparar el día. */
  readonly importantes?: readonly Renglon[];
  /** El día que es. */
  readonly hoy: string;
  /**
   * Los últimos siete días. `null` si aún no hay nada que contar o no se ha podido, y
   * `undefined` mientras se cuentan: se les guarda el sitio.
   */
  readonly semana: Semana | null | undefined;
  /** `null` si no se han podido leer, y `undefined` mientras se leen. */
  readonly metas: PropsTusMetas['metas'] | null | undefined;
  /**
   * «Tu lectura de hoy», ya hecha: la del plan lector. Va aquí, entre la agenda y los hábitos.
   */
  readonly lecturaDeHoy?: ReactNode;
  /** Algunas de las personas a las que se acompaña, ya pintadas. */
  readonly personas?: ReactNode;
  /** Alguien le acompaña: tiene por dónde entrar a su proceso. */
  readonly conMiProceso?: boolean;
  /** `null` si no hay texto que enseñar, y `undefined` mientras se busca. */
  readonly versiculo: VersiculoDelDia | null | undefined;
  /** Si está entre los favoritos. `null` si todavía no se sabe. */
  readonly versiculoGuardado?: boolean | null;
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
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alAbrirPerfil: () => void;
  readonly alAbrirPorDecidir: () => void;
  readonly alSeguir: (pendiente: Pendiente) => void;
  readonly alPermitirAvisos: () => void;
  /** Con la respuesta que se haya tocado, si se ha tocado una. */
  readonly alAbrirPulso: (elegido?: EstadoPulso) => void;
  readonly alBuscar: () => void;
  readonly alMarcar: (renglon: Renglon) => void;
  readonly alAbrirDelDia: (renglon: Renglon) => void;
  readonly alVerAgenda: () => void;
  readonly alLeer: (versiculo: VersiculoDelDia) => void;
  readonly alGuardarVersiculo: () => void;
  readonly alCompartirVersiculo: () => void;
  readonly alAbrir: (acceso: Acceso) => void;
  readonly alAbrirProgreso: () => void;
  /** Lo que hay detrás de una cifra de la semana. */
  readonly alAbrirCifra: (que: CosaDeLaSemana) => void;
  readonly alAbrirMeta: (contada: MetaContada) => void;
  /** Pone lo de hoy en una de las que se apuntan a mano, o lo quita. */
  readonly alMarcarMeta: (contada: MetaContada) => void;
  readonly alVerMetas: () => void;
  /** Con la sugerencia que se haya tocado, si se ha tocado una. */
  readonly alPonerMeta: (clase?: ClaseDeMeta) => void;
  /** Inyectable para que la prueba no dependa de la hora en que se ejecute. */
  readonly ahora?: Date;
}

/** Lo que lo primero se mete en el paisaje. */
const MONTADO = 72;
const MONTADO_JUSTO = 44;
const ALTO_JUSTO = 600;

export function PantallaInicio({
  nombre = null,
  fecha,
  pulso = null,
  deHoy = null,
  conHabitos = true,
  deAyer = [],
  importantes = [],
  hoy: dia,
  semana,
  metas,
  lecturaDeHoy = null,
  personas = null,
  conMiProceso = false,
  versiculo,
  versiculoGuardado = null,
  porDecidir = 0,
  esperanRespuesta = 0,
  aMedias = [],
  faltaPermiso = false,
  ofrecimiento = null,
  fallo = null,
  alAbrirPerfil,
  alAbrirPorDecidir,
  alSeguir,
  alPermitirAvisos,
  alAbrirPulso,
  alBuscar,
  alMarcar,
  alAbrirDelDia,
  alVerAgenda,
  alLeer,
  alGuardarVersiculo,
  alCompartirVersiculo,
  alAbrir,
  alAbrirProgreso,
  alAbrirCifra,
  alAbrirMeta,
  alMarcarMeta,
  alVerMetas,
  alPonerMeta,
  ahora = new Date(),
}: PropsPantallaInicio) {
  const { t } = useTranslation();
  const { escena, espaciado } = useTema();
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

  const hoy = deHoy === null ? null : loDeHoy(deHoy, ahora, deAyer, importantes);
  const siguiente = hoy?.siguiente ?? null;
  const legible = useHoraLegible();
  const sinMetasAun = metas?.vacia === true && semana === null;
  const algoPide =
    porDecidir > 0 || esperanRespuesta > 0 || faltaPermiso || aMedias.length > 0 || sinMetasAun;
  // Lo primero va sobre el paisaje, y ha de ser una tarjeta.
  const corazon = (
    <ComoEstaTuCorazon
      pulso={pulso}
      enTarjeta={versiculo === null}
      alResponder={(estado) => (estado === null ? alAbrirPulso() : alAbrirPulso(estado))}
      alVer={() => alAbrirPulso()}
    />
  );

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
            nombre={nombre}
            hora={hora}
            semana={semana}
            montado={montado}
            alBuscar={alBuscar}
            alAbrirPerfil={alAbrirPerfil}
            alAbrirSemana={alAbrirProgreso}
            alAbrirCifra={alAbrirCifra}
          />
        ),
      }}
    >
      <Desplazable separacion="lg">
        {versiculo === undefined ? (
          <SitioDelVersiculo />
        ) : versiculo === null ? (
          corazon
        ) : (
          <TarjetaDelDia
            versiculo={versiculo}
            guardado={versiculoGuardado}
            alPulsar={() => alLeer(versiculo)}
            alGuardar={alGuardarVersiculo}
            alCompartir={alCompartirVersiculo}
          />
        )}

        <AvisoPorTraer alAbrirPerfil={alAbrirPerfil} />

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

        {/* No dice nada de lo que hay escrito, solo dónde: Inicio es lo que se
            tiene abierto cuando hay alguien al lado. */}
        {aMedias.length === 0 ? null : (
          <Aviso icono="diario" texto={t('borradores.pendiente')}>
            {aMedias.map((pendiente) => (
              <Boton
                key={pendiente.tipo}
                compacto
                variante="texto"
                etiqueta={t(`borradores.seguir.${pendiente.tipo}`)}
                onPress={() => alSeguir(pendiente)}
              />
            ))}
          </Aviso>
        )}

        {algoPide ? null : ofrecimiento}

        {/* Sin metas aún no se sabe qué toca hasta contar la semana: si hay algo, una línea. */}
        {metas === null ? null : metas === undefined ? (
          <SitioDeTusMetas />
        ) : metas.vacia && semana === undefined ? (
          <SitioDePonerUna />
        ) : sinMetasAun ? (
          <QueTeGustariaCuidar alElegir={alPonerMeta} alElegirOtra={() => alPonerMeta()} />
        ) : (
          <TusMetas
            metas={metas}
            hoy={dia}
            alAbrir={alAbrirMeta}
            alMarcarHoy={alMarcarMeta}
            alVerTodas={alVerMetas}
            alPonerUna={() => alPonerMeta()}
          />
        )}

        {/* Sin nada apuntado no se dice: la agenda ya tiene su pestaña. */}
        {hoy === null ||
        (siguiente === null && hoy.importan.length === 0 && hoy.lista.length === 0) ? null : (
          <Seccion
            titulo={t('inicio.tuAgenda')}
            accion={{ etiqueta: t('inicio.verAgenda'), alPulsar: alVerAgenda }}
          >
            {siguiente === null ? null : (
              <TarjetaDestacada
                titulo={siguiente.renglon.titulo}
                detalle={[
                  cuantoFalta(t, siguiente, legible),
                  siguiente.renglon.lugar,
                  siguiente.renglon.porTratar === undefined
                    ? null
                    : t('agenda.porTratar', { count: siguiente.renglon.porTratar }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                alPulsar={() => alAbrirDelDia(siguiente.renglon)}
              />
            )}
            {hoy.importan.length === 0 ? null : (
              <>
                <Rotulo texto={t('agenda.ver.importa.hoy')} />
                <Renglones
                  renglones={hoy.importan}
                  // Con hora de acabar ya se dice entera.
                  cuando={({ hora, horaFin }) =>
                    hora === null || horaFin !== null ? null : legible(hora)
                  }
                  alAbrir={alAbrirDelDia}
                  alMarcar={alMarcar}
                />
              </>
            )}
            {hoy.lista.length === 0 ? null : (
              <Renglones renglones={hoy.lista} alAbrir={alAbrirDelDia} alMarcar={alMarcar} />
            )}
            {hoy.mas === 0 ? null : (
              // El aire que trae el botón ya separa: con el de la sección sobraría.
              <View style={{ marginTop: -espaciado.sm, marginBottom: -espaciado.md }}>
                <Boton
                  compacto
                  variante="texto"
                  etiqueta={t('inicio.yMas', { count: hoy.mas })}
                  onPress={alVerAgenda}
                />
              </View>
            )}
          </Seccion>
        )}

        {personas}

        {lecturaDeHoy}

        {hoy === null || !conHabitos ? null : (
          <HabitosDeHoy
            habitos={hoy.habitos}
            alMarcar={alMarcar}
            alVerTodos={() => alAbrir('habitos')}
          />
        )}

        {versiculo === null ? null : corazon}

        <Accesos conMiProceso={conMiProceso} alAbrir={alAbrir} />
      </Desplazable>
    </PantallaBase>
  );
}
