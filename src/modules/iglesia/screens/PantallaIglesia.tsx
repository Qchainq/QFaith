// Una iglesia por dentro: lo que piden, los grupos y lo que hay anunciado. Pantalla pura.
//
// **Solo ve lo que se comparte** va bajo su nombre y siempre a la vista. Lo que no verá
// nunca está dicho entero al unirse y en «Cómo te ven».
//
// Lo principal es lo próximo que hay, y debajo, lo que se comparte. Lo que espera respuesta y
// lo de organizar son renglones: están a mano, pero no se viene a eso cada vez.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { ALTO_DE_TEMPLO, Templo } from '@shared/components/dibujos/Templo';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { enumerar } from '@shared/i18n/enumerar';
import { MOTIVOS } from '@shared/services/supabase/repositorioComparticion';

import {
  Acompanamiento,
  type EleccionDeAcompanante,
  type PorDondeSigue,
} from '../components/Acompanamiento';
import { EventosDeIglesia } from '../components/EventosDeIglesia';
import { GruposDeIglesia, type PropsGruposDeIglesia } from '../components/GruposDeIglesia';
import { OpcionesDeLoRecibido } from '../components/OpcionesDeLoRecibido';
import { PeticionesRecibidas } from '../components/PeticionesRecibidas';
import { SuSituacion } from '../components/SuSituacion';
import { TarjetaDeEvento, type PropsTarjetaDeEvento } from '../components/TarjetaDeEvento';
import type { AccionSobreLoRecibido, Recibida, Recibidas, SinRecibir } from '../models/compartir';
import type { Evento, Grupo, Mentoria, Persona, Solicitud } from '../models/iglesia';
import type { AccionDeIglesia, IglesiaConRol } from '../use-cases/gestionIglesia';
import { LIBRE_JUNTO_AL_TEMPLO } from './medidas';
import { PantallaAvisarDeAbuso } from './PantallaAvisarDeAbuso';
import { PantallaComoTeVen } from './PantallaComoTeVen';
import { PantallaSinRecibirDe } from './PantallaSinRecibirDe';
import { PantallaSolicitudes } from './PantallaSolicitudes';

export const PARTES = ['peticiones', 'grupos', 'eventos'] as const;
export type Parte = (typeof PARTES)[number];

/** Lo que se mete el próximo evento en la cabecera. */
const MONTADO = 58;
/** Cuántos nombres caben en una línea sin convertirla en una lista. */
const MAXIMO_DE_NOMBRES = 3;
/** Y lo que se levanta el dibujo para que no lo tape. */
const ALZA = 21;

export interface PropsPantallaIglesia
  extends
    IglesiaConRol,
    Pick<PropsTarjetaDeEvento, 'avisoDe'>,
    Pick<PropsGruposDeIglesia, 'lecturaDe'>,
    PorDondeSigue {
  /** Por dónde iba, al volver de lo que se abre desde aquí. */
  readonly sitio?: Sitio;
  /** Las demás a las que se pertenece. */
  readonly otras: readonly IglesiaConRol[];
  readonly parte: Parte;
  readonly solicitudes: readonly Solicitud[];
  /** Faltan mientras no se hayan podido traer. */
  readonly recibidas?: Recibidas | undefined;
  /** Por cuáles de ellas se está orando. */
  readonly orando: readonly string[];
  /** De quién se ha dejado de recibir. */
  readonly sinRecibir: readonly SinRecibir[];
  readonly grupos: readonly Grupo[];
  /** Los que no han pasado, del más cercano al más lejano. */
  readonly eventos: readonly Evento[];
  /** De quien más puede a quien menos. Falta mientras no se haya podido traer. */
  readonly laLlevan?: readonly Persona[] | undefined;
  readonly mentorias: readonly Mentoria[];
  readonly eleccion: EleccionDeAcompanante | null;
  readonly usuarioId: string;
  /** Clave de i18n de lo último que se ha hecho y hay que confirmar. */
  readonly hecho?: string | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Lo que no se ha podido traer. El resto sigue sirviendo. */
  readonly sinCargar?: CargaFallida | null;
  readonly trabajando?: boolean;
  readonly alElegirParte: (parte: Parte) => void;
  readonly alCambiarDeIglesia: (iglesiaId: string) => void;
  readonly alUnirseAOtra: () => void;
  readonly alAbrirEvento: (eventoId: string) => void;
  /** Quién la lleva, dónde está y su código. */
  readonly alSaberDeElla: () => void;
  readonly alAvisarDelGrupo: (grupoId: string) => void;
  /** Solo para quien tiene algo que organizar en ella. */
  readonly alOrganizar?: (() => void) | undefined;
  /** No lleva la iglesia: lleva algún grupo. */
  readonly soloSusGrupos?: boolean;
  /** Le acaban de aceptar, con esto delante. */
  readonly recienDentro?: boolean;
  readonly alOrar: (peticion: Recibida) => void;
  readonly alHacer: (accion: AccionDeIglesia, alSalirBien?: () => void) => void;
  readonly alHacerConLoRecibido: (accion: AccionSobreLoRecibido, alSalirBien?: () => void) => void;
}

/** Lo que se abre desde aquí y tapa la pantalla, o sube desde abajo. */
type Abierto =
  | { readonly que: 'comoTeVen' | 'sinRecibir' | 'solicitudes' | 'salir' }
  | { readonly que: 'grupo'; readonly grupo: Grupo }
  | { readonly que: 'opciones' | 'avisar'; readonly peticion: Recibida };

export function PantallaIglesia({
  iglesia,
  membresia,
  sitio,
  otras,
  parte,
  solicitudes,
  recibidas,
  orando,
  sinRecibir,
  grupos,
  eventos,
  laLlevan,
  mentorias,
  eleccion,
  usuarioId,
  hecho = null,
  fallo = null,
  sinCargar = null,
  trabajando = false,
  alElegirParte,
  alCambiarDeIglesia,
  alUnirseAOtra,
  alAbrirEvento,
  alSaberDeElla,
  alAvisarDelGrupo,
  alOrganizar,
  soloSusGrupos = false,
  recienDentro = false,
  alOrar,
  alHacer,
  alHacerConLoRecibido,
  avisoDe,
  lecturaDe,
  alAbrirMiProceso,
  alLlevarSuProceso,
}: PropsPantallaIglesia) {
  const { t, i18n } = useTranslation();
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const cerrar = (): void => setAbierto(null);
  const comun = { trabajando, fallo, alCerrar: cerrar };
  // Contestada la última, no queda a qué volver ahí dentro.
  if (abierto?.que === 'solicitudes' && solicitudes.length === 0) cerrar();

  // Se cierran cuando ya está hecho: si falla, lo escrito sigue ahí.
  if (abierto?.que === 'comoTeVen') {
    return (
      <PantallaComoTeVen
        {...comun}
        nombre={membresia.nombre}
        alGuardar={(nombre) =>
          alHacer({ hacer: 'cambiarNombre', membresiaId: membresia.id, nombre }, cerrar)
        }
      />
    );
  }
  if (abierto?.que === 'avisar') {
    return (
      <PantallaAvisarDeAbuso
        motivos={MOTIVOS}
        {...comun}
        deAlguien
        nota={t('compartir.recibidas.avisarNota')}
        alEnviar={(motivo, dejarDeRecibir) =>
          alHacerConLoRecibido(
            { hacer: 'avisar', peticion: abierto.peticion, motivo, dejarDeRecibir },
            cerrar,
          )
        }
      />
    );
  }
  if (abierto?.que === 'sinRecibir') {
    return (
      <PantallaSinRecibirDe
        {...comun}
        personas={sinRecibir}
        alVolverARecibir={(personaId) =>
          alHacerConLoRecibido({ hacer: 'volverARecibir', personaId })
        }
      />
    );
  }

  if (abierto?.que === 'solicitudes') {
    return (
      <PantallaSolicitudes
        nombre={iglesia.nombre}
        solicitudes={solicitudes}
        sinCargar={sinCargar}
        fallo={fallo}
        trabajando={trabajando}
        alHacer={alHacer}
        alVolver={cerrar}
      />
    );
  }

  const dentro = membresia.estado === 'active';
  const salir = (): void => alHacer({ hacer: 'salir', membresiaId: membresia.id }, cerrar);
  const [siguiente, ...despues] = dentro ? eventos : [];
  const acciones = { trabajando, alHacer };

  const quienes = (laLlevan ?? []).flatMap(({ nombre }) => (nombre === null ? [] : [nombre]));
  const quienLaLleva =
    laLlevan === undefined
      ? t('iglesia.sobre.detalle')
      : laLlevan.some(({ rol }) => rol === 'administrator')
        ? quienes.length === 0
          ? t('iglesia.sobre.detalle')
          : t('iglesia.sobre.quien', {
              count: quienes.length,
              nombres: enumerar(quienes.slice(0, MAXIMO_DE_NOMBRES), i18n.language),
            })
        : t('iglesia.sobre.sinNadie');

  const [primera, ...lasDemas] = solicitudes;
  const quienEspera =
    primera !== undefined && lasDemas.length === 0
      ? [
          primera.nombre ?? t('iglesia.sinNombre'),
          t(`iglesia.solicitudes.pide.${primera.clase}`, { donde: primera.donde }),
        ].join(' · ')
      : enumerar(
          solicitudes
            .slice(0, MAXIMO_DE_NOMBRES)
            .map(({ nombre }) => nombre ?? t('iglesia.sinNombre')),
          i18n.language,
        );

  const menu: AccionDeMenu[] = [
    ...(dentro
      ? [
          {
            icono: 'iglesia' as const,
            etiqueta: t('iglesia.sobre.titulo'),
            alPulsar: alSaberDeElla,
          },
        ]
      : []),
    ...(membresia.estado === 'inactive'
      ? []
      : [
          {
            icono: 'perfil' as const,
            etiqueta: t('iglesia.comoTeVen'),
            alPulsar: () => setAbierto({ que: 'comoTeVen' }),
          },
        ]),
    ...(sinRecibir.length === 0
      ? []
      : [
          {
            icono: 'ocultar' as const,
            etiqueta: t('compartir.sinRecibir.titulo'),
            alPulsar: () => setAbierto({ que: 'sinRecibir' }),
          },
        ]),
    ...(dentro
      ? [
          {
            icono: 'salir' as const,
            etiqueta: t('iglesia.abandonar'),
            destructivo: true,
            alPulsar: () => setAbierto({ que: 'salir' }),
          },
        ]
      : []),
  ];

  const pie =
    abierto?.que === 'opciones' ? (
      <OpcionesDeLoRecibido
        peticion={abierto.peticion}
        trabajando={trabajando}
        alHacer={alHacerConLoRecibido}
        alAvisar={() => setAbierto({ que: 'avisar', peticion: abierto.peticion })}
        alCerrar={cerrar}
      />
    ) : abierto?.que === 'grupo' ? (
      <HojaInferior titulo={abierto.grupo.nombre} alCerrar={cerrar}>
        <Fila
          icono="bandera"
          tinte="error"
          tono="error"
          titulo={t('iglesia.avisar.titulo')}
          detalle={t('iglesia.avisar.detalle')}
          alPulsar={() => alAvisarDelGrupo(abierto.grupo.id)}
        />
      </HojaInferior>
    ) : abierto?.que === 'salir' ? (
      <HojaInferior titulo={t('iglesia.abandonar')} alCerrar={cerrar}>
        <Texto>{t('iglesia.abandonarQuePasa')}</Texto>
        <Boton
          destructivo
          etiqueta={t('iglesia.abandonarSi')}
          onPress={salir}
          cargando={trabajando}
        />
      </HojaInferior>
    ) : hecho === null ? undefined : (
      // Fuera de lo que se desplaza: al irse una petición, lo de debajo sube y se
      // lleva consigo lo que se dijera en su sitio.
      <Aviso clase="hecho" texto={t(hecho)} />
    );

  return (
    <PantallaBase
      titulo={iglesia.nombre}
      descripcion={t('iglesia.soloLoQueCompartes')}
      conCandado
      dibujo={{
        alto: ALTO_DE_TEMPLO + (siguiente === undefined ? 0 : ALZA),
        pintado: <Templo alza={siguiente === undefined ? 0 : ALZA} />,
        libre: LIBRE_JUNTO_AL_TEMPLO,
      }}
      montado={siguiente === undefined ? 0 : MONTADO}
      fallo={fallo}
      menu={menu}
      sinPestanas={abierto !== null}
      pie={pie}
    >
      <Desplazable {...(sitio === undefined ? {} : { sitio })}>
        {siguiente === undefined ? null : (
          <TarjetaDeEvento
            evento={siguiente}
            conQuienLoVe
            {...acciones}
            alAbrir={alAbrirEvento}
            avisoDe={avisoDe}
          />
        )}
        {recienDentro ? <Aviso clase="hecho" texto={t('iglesia.yaDentro')} /> : null}
        {dentro ? null : (
          <SuSituacion membresia={membresia} trabajando={trabajando} alRetirar={salir} />
        )}

        {solicitudes.length === 0 && alOrganizar === undefined ? null : (
          <GrupoFilas>
            {solicitudes.length === 0 ? null : (
              <Fila
                icono="hecho"
                tinte="oliva"
                titulo={t('iglesia.solicitudes.titulo')}
                detalle={quienEspera}
                {...(solicitudes.length === 1 ? {} : { valor: String(solicitudes.length) })}
                alPulsar={() => setAbierto({ que: 'solicitudes' })}
              />
            )}
            {alOrganizar === undefined ? null : (
              <Fila
                icono="organizar"
                tinte="azul"
                titulo={t('iglesia.organizar.titulo')}
                detalle={t(
                  soloSusGrupos ? 'iglesia.organizar.detalleDeGrupo' : 'iglesia.organizar.detalle',
                )}
                alPulsar={alOrganizar}
              />
            )}
          </GrupoFilas>
        )}

        {sinCargar === null ? null : (
          <Seccion titulo={t('iglesia.sinTraer')}>
            <AvisoDeCarga carga={sinCargar} />
          </Seccion>
        )}

        {dentro ? (
          <Segmentos
            nombre={t('iglesia.partes.nombre')}
            opciones={PARTES.map((valor) => ({ valor, etiqueta: t(`iglesia.partes.${valor}`) }))}
            valor={parte}
            alElegir={alElegirParte}
          />
        ) : null}

        {!dentro || parte !== 'peticiones' ? null : recibidas !== undefined ? (
          <PeticionesRecibidas
            {...recibidas}
            orando={orando}
            trabajando={trabajando}
            alOrar={alOrar}
            alAbrirOpciones={(peticion) => setAbierto({ que: 'opciones', peticion })}
          />
        ) : sinCargar === null ? (
          <Texto nivel="nota" tono="secundario">
            {t('comun.cargando')}
          </Texto>
        ) : null}

        {dentro && parte === 'grupos' && (grupos.length > 0 || sinCargar === null) ? (
          <GruposDeIglesia
            grupos={grupos}
            {...acciones}
            lecturaDe={lecturaDe}
            alAbrirOpciones={(grupo) => setAbierto({ que: 'grupo', grupo })}
          />
        ) : null}

        {/* Un acompañamiento de antes sigue a la vista aunque ya no se esté en la
            iglesia: tiene que poder terminarse. */}
        {dentro ? (
          parte === 'grupos' && (mentorias.length > 0 || sinCargar === null) ? (
            <Acompanamiento
              mentorias={mentorias}
              usuarioId={usuarioId}
              eleccion={eleccion}
              alAbrirMiProceso={alAbrirMiProceso}
              alLlevarSuProceso={alLlevarSuProceso}
              {...acciones}
            />
          ) : null
        ) : mentorias.length === 0 ? null : (
          <Acompanamiento
            mentorias={mentorias}
            usuarioId={usuarioId}
            eleccion={null}
            alAbrirMiProceso={alAbrirMiProceso}
            alLlevarSuProceso={alLlevarSuProceso}
            {...acciones}
          />
        )}

        {dentro && parte === 'eventos' && (eventos.length > 0 || sinCargar === null) ? (
          <EventosDeIglesia
            hayMas={siguiente !== undefined}
            eventos={despues}
            {...acciones}
            alAbrir={alAbrirEvento}
            avisoDe={avisoDe}
          />
        ) : null}

        <GrupoFilas>
          {dentro ? (
            <Fila
              icono="iglesia"
              tinte="arcilla"
              titulo={t('iglesia.sobre.titulo')}
              detalle={quienLaLleva}
              alPulsar={alSaberDeElla}
            />
          ) : null}
          {dentro && parte !== 'grupos'
            ? null
            : [
                ...otras.map(({ iglesia: otra, membresia: { estado } }) => (
                  <Fila
                    key={otra.id}
                    icono="iglesia"
                    tinte="arcilla"
                    titulo={otra.nombre}
                    detalle={t(
                      estado === 'pending' ? 'iglesia.esperando' : `iglesia.estados.${estado}`,
                    )}
                    alPulsar={() => alCambiarDeIglesia(otra.id)}
                  />
                )),
                <Fila
                  key="otra"
                  icono="clave"
                  tinte="dorado"
                  titulo={t('iglesia.otra.titulo')}
                  detalle={t('iglesia.otra.puedes')}
                  alPulsar={alUnirseAOtra}
                />,
              ]}
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}
