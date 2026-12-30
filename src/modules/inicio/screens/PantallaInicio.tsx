// Pantalla de inicio (Documento 3): saludo, versículo del día, lo que hay en la agenda,
// cómo está el corazón, los hábitos y las puertas a lo demás. Todo sin saturar.
//
// No conoce la navegación: recibe las acciones. Así se puede montar y probar
// sola, igual que las demás pantallas del proyecto.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions } from 'react-native';

import { Renglones } from '@modules/agenda/components/RenglonDeAgenda';
import type { Renglon } from '@modules/agenda/models/renglon';
import type { Pendiente } from '@modules/borradores/models/borrador';
import { TarjetaDelDia } from '@modules/biblia/components/TarjetaDelDia';
import type { VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { ComoEstaTuCorazon } from '@modules/pulso/components/ComoEstaTuCorazon';
import type { EstadoPulso } from '@modules/pulso/models/pulso';
import { PermitirAvisos } from '@modules/notificaciones/components/PermitirAvisos';
import { Aviso } from '@shared/components/Aviso';
import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { Accesos, type Acceso } from '../components/Accesos';
import { CabeceraDeInicio } from '../components/CabeceraDeInicio';
import { HabitosDeHoy } from '../components/HabitosDeHoy';
import { horaDelCielo } from '../use-cases/horaDelCielo';
import { cuantoFalta, loDeHoy } from '../use-cases/loSiguiente';
import { momentoDelDia } from '../use-cases/momentoDelDia';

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
  /** Lo de ayer, por si algo de anoche sigue en marcha. */
  readonly deAyer?: readonly Renglon[];
  /** `null` si no hay texto que enseñar. */
  readonly versiculo?: VersiculoDelDia | null;
  /** Si está entre los favoritos. `null` si todavía no se sabe. */
  readonly versiculoGuardado?: boolean | null;
  /** Cuántas cosas cambiaron en dos dispositivos y esperan a que elija. */
  readonly porDecidir?: number;
  /** Lo que se dejó a medio escribir, uno por formulario. */
  readonly aMedias?: readonly Pendiente[];
  /** Hay recordatorios puestos, y al teléfono no se le ha preguntado si puede avisar. */
  readonly faltaPermiso?: boolean;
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
  /** Inyectable para que la prueba no dependa de la hora en que se ejecute. */
  readonly ahora?: Date;
}

/** Lo que lo primero se mete en el paisaje. Tumbado, menos: no sobra alto. */
const MONTADO = 106;
const MONTADO_JUSTO = 44;
const ALTO_JUSTO = 560;

export function PantallaInicio({
  nombre = null,
  fecha,
  pulso = null,
  deHoy = null,
  deAyer = [],
  versiculo = null,
  versiculoGuardado = null,
  porDecidir = 0,
  aMedias = [],
  faltaPermiso = false,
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
  ahora = new Date(),
}: PropsPantallaInicio) {
  const { t } = useTranslation();
  const { escena } = useTema();
  const { height } = useWindowDimensions();

  const momento = momentoDelDia(ahora);
  const saludo =
    nombre === null
      ? t(`inicio.saludo.${momento}`)
      : t(`inicio.saludoConNombre.${momento}`, { nombre });
  const hora = horaDelCielo(ahora);
  const montado = height < ALTO_JUSTO ? MONTADO_JUSTO : MONTADO;

  const hoy = deHoy === null ? null : loDeHoy(deHoy, ahora, deAyer);
  const siguiente = hoy?.siguiente ?? null;
  const legible = useHoraLegible();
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
            montado={montado}
            alBuscar={alBuscar}
            alAbrirPerfil={alAbrirPerfil}
          />
        ),
      }}
    >
      <Desplazable separacion="lg">
        {versiculo === null ? (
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

        {porDecidir > 0 ? (
          <AvisoPulsable
            icono="porDecidir"
            texto={t('porDecidir.breve', { count: porDecidir })}
            alPulsar={alAbrirPorDecidir}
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

        {/* Sin nada apuntado no se dice: la agenda ya tiene su pestaña. */}
        {hoy === null || (siguiente === null && hoy.lista.length === 0) ? null : (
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
            {hoy.lista.length === 0 ? null : (
              <Renglones renglones={hoy.lista} alAbrir={alAbrirDelDia} alMarcar={alMarcar} />
            )}
          </Seccion>
        )}

        {versiculo === null ? null : corazon}

        {hoy === null ? null : (
          <HabitosDeHoy
            habitos={hoy.habitos}
            alMarcar={alMarcar}
            alVerTodos={() => alAbrir('habitos')}
          />
        )}

        <Accesos alAbrir={alAbrir} />
      </Desplazable>
    </PantallaBase>
  );
}
