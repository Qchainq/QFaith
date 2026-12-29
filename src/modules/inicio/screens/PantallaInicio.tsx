// Pantalla de inicio (Documento 3): saludo, estado de hoy, resumen del día y
// accesos. Todo sin saturar.
//
// No conoce la navegación: recibe las acciones. Así se puede montar y probar
// sola, igual que las demás pantallas del proyecto.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { aQueHoraYDonde } from '@modules/agenda/components/aspecto';
import { LoDelDia } from '@modules/agenda/components/LoDelDia';
import type { Origen, Renglon } from '@modules/agenda/models/renglon';
import type { Pendiente } from '@modules/borradores/models/borrador';
import { TarjetaDelDia } from '@modules/biblia/components/TarjetaDelDia';
import type { VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { ResumenDeLaSemana } from '@modules/progreso/components/ResumenDeLaSemana';
import type { Cuenta } from '@modules/progreso/models/progreso';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { EntradaDeBusqueda } from '@shared/components/EntradaDeBusqueda';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Portada } from '@shared/components/Portada';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';
import type { EstadoPulso } from '@modules/pulso/models/pulso';

import { cuantoFalta, siguienteDe } from '../use-cases/loSiguiente';
import { momentoDelDia } from '../use-cases/momentoDelDia';

export type Acceso =
  'diario' | 'ia' | 'habitos' | 'memorial' | 'biblioteca' | 'planes' | 'sermones' | 'iglesia';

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
  /** `null` si no hay texto que enseñar. */
  readonly versiculo?: VersiculoDelDia | null;
  /** Lo hecho en los últimos siete días. */
  readonly semana?: readonly Cuenta[];
  /** Cuántas cosas cambiaron en dos dispositivos y esperan a que elija. */
  readonly porDecidir?: number;
  /** Lo que se dejó a medio escribir, uno por formulario. */
  readonly aMedias?: readonly Pendiente[];
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly alAbrirPorDecidir: () => void;
  readonly alSeguir: (pendiente: Pendiente) => void;
  readonly alAbrirPulso: () => void;
  readonly alBuscar: () => void;
  readonly alMarcar: (renglon: Renglon) => void;
  readonly alAbrirDelDia: (renglon: Renglon) => void;
  readonly alVerAgenda: () => void;
  readonly alApuntar: () => void;
  readonly alLeer: (versiculo: VersiculoDelDia) => void;
  readonly alAbrir: (acceso: Acceso) => void;
  /** Inyectable para que la prueba no dependa de la hora en que se ejecute. */
  readonly ahora?: Date;
}

const ACCESOS: readonly {
  readonly acceso: Acceso;
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}[] = [
  { acceso: 'diario', icono: 'diario', tinte: 'acento' },
  { acceso: 'ia', icono: 'ia', tinte: 'marino' },
  { acceso: 'habitos', icono: 'habitos', tinte: 'oliva' },
  { acceso: 'memorial', icono: 'memorial', tinte: 'dorado' },
  { acceso: 'biblioteca', icono: 'biblioteca', tinte: 'neutro' },
  { acceso: 'planes', icono: 'planes', tinte: 'oliva' },
  { acceso: 'sermones', icono: 'sermones', tinte: 'acento' },
  { acceso: 'iglesia', icono: 'iglesia', tinte: 'dorado' },
];

const INVITACION: Partial<Readonly<Record<Origen, string>>> = {
  cita: 'inicio.verCita',
  tarea: 'inicio.verTarea',
};

/** Los primeros van a lo ancho; los demás, de dos en dos. */
const A_LO_ANCHO = 2;

export function PantallaInicio({
  nombre = null,
  fecha,
  pulso = null,
  deHoy = null,
  versiculo = null,
  semana = [],
  porDecidir = 0,
  aMedias = [],
  fallo = null,
  alAbrirPorDecidir,
  alSeguir,
  alAbrirPulso,
  alBuscar,
  alMarcar,
  alAbrirDelDia,
  alVerAgenda,
  alApuntar,
  alLeer,
  alAbrir,
  ahora = new Date(),
}: PropsPantallaInicio) {
  const { t } = useTranslation();
  const tema = useTema();

  const momento = momentoDelDia(ahora);
  const saludo =
    nombre === null
      ? t(`inicio.saludo.${momento}`)
      : t(`inicio.saludoConNombre.${momento}`, { nombre });

  const siguiente = deHoy === null ? null : siguienteDe(deHoy, ahora);
  const resto = ACCESOS.slice(A_LO_ANCHO);
  const parejas = resto.flatMap((_, indice) =>
    indice % 2 === 0 ? [resto.slice(indice, indice + 2)] : [],
  );

  return (
    <PantallaBase
      titulo={saludo}
      descripcion={fecha}
      fallo={fallo}
      accion={{ soloIcono: 'anadir', etiqueta: t('agenda.apuntar'), alPulsar: alApuntar }}
    >
      <Desplazable separacion="lg">
        <EntradaDeBusqueda
          nombre={t('inicio.buscar')}
          donde={t('inicio.buscarDonde')}
          alPulsar={alBuscar}
        />

        {porDecidir > 0 ? (
          <Aviso icono="porDecidir" texto={t('porDecidir.aviso', { count: porDecidir })}>
            <Boton
              variante="texto"
              etiqueta={t('porDecidir.revisar')}
              onPress={alAbrirPorDecidir}
            />
          </Aviso>
        ) : null}

        {/* No dice nada de lo que hay escrito, solo dónde: Inicio es lo que se
            tiene abierto cuando hay alguien al lado. */}
        {aMedias.length === 0 ? null : (
          <Aviso icono="diario" texto={t('borradores.pendiente')}>
            {aMedias.map((pendiente) => (
              <Boton
                key={pendiente.tipo}
                variante="texto"
                etiqueta={t(`borradores.seguir.${pendiente.tipo}`)}
                onPress={() => alSeguir(pendiente)}
              />
            ))}
          </Aviso>
        )}

        {/* Una sola tarjeta destacada: lo próximo que se tiene, y si no hay nada, la
            pregunta del día. */}
        {siguiente === null ? (
          <Portada
            rotulo={t(pulso === null ? 'pulso.titulo' : 'inicio.hoyDijiste')}
            titulo={t(pulso === null ? 'pulso.pregunta' : `pulso.estados.${pulso}`)}
            {...(pulso === null ? { detalle: t('pulso.opcional') } : {})}
            invitacion={t(pulso === null ? 'inicio.responder' : 'inicio.verPreparado')}
            alPulsar={alAbrirPulso}
          />
        ) : (
          <Portada
            rotulo={t('inicio.loSiguiente', { cuando: cuantoFalta(t, siguiente) })}
            titulo={siguiente.renglon.titulo}
            detalle={aQueHoraYDonde(t, siguiente.renglon)}
            invitacion={t(INVITACION[siguiente.renglon.de] ?? 'inicio.verSuyo')}
            alPulsar={() => alAbrirDelDia(siguiente.renglon)}
          />
        )}

        {deHoy === null ? null : (
          <LoDelDia
            titulo={t('inicio.tuDia')}
            accion={{ etiqueta: t('inicio.verAgenda'), alPulsar: alVerAgenda }}
            renglones={deHoy}
            siNada={
              <Superficie relleno="md">
                <Texto nivel="nota" tono="secundario">
                  {t('inicio.diaSinNada')}
                </Texto>
              </Superficie>
            }
            alAbrir={alAbrirDelDia}
            alMarcar={alMarcar}
          />
        )}

        {siguiente === null ? null : (
          <GrupoFilas>
            <Fila
              icono="pulso"
              titulo={t(pulso === null ? 'pulso.pregunta' : `pulso.estados.${pulso}`)}
              detalle={t(pulso === null ? 'pulso.opcional' : 'inicio.verPreparado')}
              alPulsar={alAbrirPulso}
            />
          </GrupoFilas>
        )}

        {versiculo === null ? null : (
          <TarjetaDelDia versiculo={versiculo} alPulsar={() => alLeer(versiculo)} />
        )}

        <Seccion titulo={t('inicio.espacios')}>
          {ACCESOS.slice(0, A_LO_ANCHO).map((primero) => (
            <Pulsable
              key={primero.acceso}
              onPress={() => alAbrir(primero.acceso)}
              accessibilityLabel={t(`${primero.acceso}.titulo`)}
              accessibilityHint={t(`inicio.accesos.${primero.acceso}`)}
            >
              <Superficie relleno="md">
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.md }}
                >
                  <Emblema icono={primero.icono} tinte={primero.tinte} />
                  <View style={{ flex: 1 }}>
                    <Texto nivel="subtitulo">{t(`${primero.acceso}.titulo`)}</Texto>
                    <Texto nivel="nota" tono="secundario">
                      {t(`inicio.accesos.${primero.acceso}`)}
                    </Texto>
                  </View>
                  <Icono nombre="seguir" color={tema.colores.textoTenue} tamano={20} />
                </View>
              </Superficie>
            </Pulsable>
          ))}

          {parejas.map((pareja) => (
            <View
              key={pareja[0]?.acceso}
              style={{ flexDirection: 'row', gap: tema.espaciado.sm + tema.espaciado.xs }}
            >
              {pareja.map(({ acceso, icono, tinte }) => (
                <Pulsable
                  key={acceso}
                  onPress={() => alAbrir(acceso)}
                  accessibilityLabel={t(`${acceso}.titulo`)}
                  accessibilityHint={t(`inicio.accesos.${acceso}`)}
                  estilo={{ flex: 1 }}
                  estiloInterior={{ flexGrow: 1 }}
                >
                  <Superficie relleno="md" separacion="sm" estilo={{ flexGrow: 1 }}>
                    <Emblema icono={icono} tinte={tinte} />
                    <View style={{ marginTop: tema.espaciado.xs }}>
                      <Texto nivel="subtitulo">{t(`${acceso}.titulo`)}</Texto>
                      <Texto nivel="nota" tono="secundario">
                        {t(`inicio.accesos.${acceso}`)}
                      </Texto>
                    </View>
                  </Superficie>
                </Pulsable>
              ))}
            </View>
          ))}
        </Seccion>

        {/* Al final: nadie abre la aplicación para esto, y no puede parecer una nota. */}
        <ResumenDeLaSemana cuentas={semana} />
      </Desplazable>
    </PantallaBase>
  );
}
