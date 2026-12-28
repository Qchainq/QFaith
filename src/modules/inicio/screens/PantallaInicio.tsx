// Pantalla de inicio (Documento 3): saludo, estado de hoy, resumen del día y
// accesos. Todo sin saturar.
//
// No conoce la navegación: recibe las acciones. Así se puede montar y probar
// sola, igual que las demás pantallas del proyecto.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Pendiente } from '@modules/borradores/models/borrador';
import { TarjetaDelDia } from '@modules/biblia/components/TarjetaDelDia';
import type { VersiculoDelDia } from '@modules/biblia/hooks/useVersiculoDelDia';
import { ResumenDeLaSemana } from '@modules/progreso/components/ResumenDeLaSemana';
import type { Cuenta } from '@modules/progreso/models/progreso';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { Emblema } from '@shared/components/Emblema';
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

import { momentoDelDia } from '../use-cases/momentoDelDia';

export interface HabitoDeHoy {
  readonly id: string;
  readonly titulo: string;
  readonly hecho: boolean;
}

export type Acceso =
  'diario' | 'habitos' | 'memorial' | 'biblioteca' | 'planes' | 'sermones' | 'iglesia';

export interface PropsPantallaInicio {
  /** `null` si no lo ha puesto o este teléfono todavía no lo tiene. */
  readonly nombre?: string | null;
  /** Ya escrita como se lee: «domingo, 27 de diciembre». */
  readonly fecha: string;
  /** Solo el de hoy. Aquí no hay historial, ni debe haberlo. */
  readonly pulso?: EstadoPulso | null;
  readonly habitos?: readonly HabitoDeHoy[];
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
  readonly alAlternarHabito: (id: string) => void;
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
  { acceso: 'habitos', icono: 'habitos', tinte: 'oliva' },
  { acceso: 'memorial', icono: 'memorial', tinte: 'dorado' },
  { acceso: 'biblioteca', icono: 'biblioteca', tinte: 'neutro' },
  { acceso: 'planes', icono: 'planes', tinte: 'oliva' },
  { acceso: 'sermones', icono: 'sermones', tinte: 'acento' },
  { acceso: 'iglesia', icono: 'iglesia', tinte: 'dorado' },
];

export function PantallaInicio({
  nombre = null,
  fecha,
  pulso = null,
  habitos = [],
  versiculo = null,
  semana = [],
  porDecidir = 0,
  aMedias = [],
  fallo = null,
  alAbrirPorDecidir,
  alSeguir,
  alAbrirPulso,
  alBuscar,
  alAlternarHabito,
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

  const [primero, ...resto] = ACCESOS;
  const parejas = resto.flatMap((_, indice) =>
    indice % 2 === 0 ? [resto.slice(indice, indice + 2)] : [],
  );

  return (
    <PantallaBase titulo={saludo} descripcion={fecha} fallo={fallo}>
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

        {/* El pulso va primero: es la pregunta del día y lo demás puede esperar. */}
        {pulso === null ? (
          <Portada
            rotulo={t('pulso.titulo')}
            titulo={t('pulso.pregunta')}
            detalle={t('pulso.opcional')}
            invitacion={t('inicio.responder')}
            alPulsar={alAbrirPulso}
          />
        ) : (
          <Portada
            rotulo={t('inicio.hoyDijiste')}
            titulo={t(`pulso.estados.${pulso}`)}
            invitacion={t('inicio.verPreparado')}
            alPulsar={alAbrirPulso}
          />
        )}

        {versiculo === null ? null : (
          <TarjetaDelDia versiculo={versiculo} alPulsar={() => alLeer(versiculo)} />
        )}

        {/* Sin hábitos hoy no hay bloque: un hueco con su reproche sería peor. */}
        {habitos.length === 0 ? null : (
          <Seccion
            titulo={t('inicio.habitosDeHoy')}
            accion={{ etiqueta: t('inicio.verTodos'), alPulsar: () => alAbrir('habitos') }}
          >
            <GrupoFilas>
              {habitos.map((habito) => (
                <Casilla
                  key={habito.id}
                  etiqueta={habito.titulo}
                  marcada={habito.hecho}
                  alCambiar={() => alAlternarHabito(habito.id)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}

        <Seccion titulo={t('inicio.espacios')}>
          {primero === undefined ? null : (
            <Pulsable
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
          )}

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
