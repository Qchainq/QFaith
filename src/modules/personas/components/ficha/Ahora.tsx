// Lo que hace falta saber antes de ver a alguien. De lo que no hay nada no se dice nada.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FilaDeObjetivo } from '@modules/acompanamiento/components/FilaDeObjetivo';
import type { HojaDeQuienEsAcompanado } from '@modules/acompanamiento/models/hojas';
import { estaEnPie, type Propuesto } from '@modules/acompanamiento/models/registros';
import type { VistaDeAcompanar } from '@modules/acompanamiento/models/vistas';
import type { PideHablar } from '@modules/acompanamiento/use-cases/loQuePide';
import { pideAtencion, type LoDeUnaPersona } from '@modules/acompanamiento/use-cases/reunir';
import type { Peticion } from '@modules/oracion/models/peticion';
import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Boton } from '@shared/components/Boton';
import { Casilla } from '@shared/components/Casilla';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Pareja } from '@shared/components/Pareja';
import { Seccion } from '@shared/components/Seccion';
import type { CargaFallida } from '@shared/errores/fallos';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';

import type { Persona } from '../../models/persona';
import {
  claveDelCompromiso,
  type CompromisoCon,
  type CompromisosCon,
  fueConElla,
} from '../../use-cases/compromisosCon';
import { citasDe, type Momento } from '../../use-cases/loQueViene';
import { sinAcoger } from '../../use-cases/preparar';
import type { LoSuyo } from '../../use-cases/repartir';
import { useCuando } from '../aspecto';
import { Primeras } from '../Primeras';
import { Acciones } from './Acciones';
import { QuiereHablar } from './QuiereHablar';
import { TarjetaDelCamino } from './TarjetaDelCamino';

/** Las que siguen vivas, delante. */
const TURNO: Readonly<Record<Peticion['estado'], number>> = { active: 0, answered: 1, archived: 2 };

/** Más juntos ya no se miran de una vez. */
const COMPROMISOS_DE_ENTRADA = 5;

export interface LoQueSeHaceAhora {
  readonly alProponerCita: () => void;
  readonly alAnotarCharla: () => void;
  readonly alPedirOracion: () => void;
  readonly alAbrirDeLaAgenda: (clave: string) => void;
  readonly alAbrirOracion: (id: string) => void;
  /** Algo de su camino, en su pantalla. */
  readonly alAbrir: (vista: VistaDeAcompanar) => void;
  /** Con algo ya elegido para hablarlo, si se dice qué. */
  readonly alPreparar: (elegido?: string) => void;
  readonly alMarcar: (compromiso: CompromisoCon) => void;
  readonly alAcoger: (propuesto: Propuesto) => void;
  readonly alDarPorHablado: (pide: PideHablar) => void;
}

export interface PropsAhora extends LoQueSeHaceAhora {
  readonly persona: Persona;
  readonly suyo: LoSuyo;
  readonly lo: LoDeUnaPersona;
  /** Lo que ella enseña, si participa. */
  readonly hoja: HojaDeQuienEsAcompanado | null;
  /** Que quiere hablar, y todavía no se ha hablado. */
  readonly pide: PideHablar | null;
  /** Ha contado algo que todavía no se ha visto. */
  readonly haContado: boolean;
  /** Ha compartido una oración, y todavía no se está orando por ella. */
  readonly pideOracion: boolean;
  /** Desde su aplicación. */
  readonly participa: boolean;
  readonly compromisos: CompromisosCon;
  readonly momento: Momento;
  readonly faltaAlgo: CargaFallida | null;
  /** No se ha podido abrir su camino: no se puede decir ni que lo tiene ni que no. */
  readonly sinProceso: CargaFallida | null;
  readonly trabajando: boolean;
}

export function Ahora(props: PropsAhora) {
  const { persona, suyo, lo, compromisos, faltaAlgo, sinProceso, momento } = props;
  const { t, i18n } = useTranslation();
  const { nombre } = persona;
  const { hoy } = momento;
  return (
    <>
      <LoQuePideAhora {...props} />
      <Acciones
        acciones={[
          {
            icono: 'calendario',
            tinte: 'azul',
            etiqueta: t('personas.ficha.hacer.cita'),
            nombre: t('personas.ficha.proponerCita'),
            alPulsar: props.alProponerCita,
          },
          {
            icono: 'reunion',
            tinte: 'azul',
            etiqueta: t('personas.ficha.hacer.charla'),
            nombre: t('personas.ficha.anotarCharla'),
            alPulsar: props.alAnotarCharla,
          },
          {
            icono: 'oracion',
            tinte: 'arcilla',
            etiqueta: t('personas.ficha.hacer.oracion'),
            nombre: t('personas.ficha.pedir', { nombre }),
            alPulsar: props.alPedirOracion,
          },
          {
            icono: 'diario',
            tinte: 'oliva',
            etiqueta: t('personas.ficha.hacer.avance'),
            nombre: t('personas.ficha.apuntarAvance'),
            alPulsar: () => props.alAbrir({ que: 'avance', id: null }),
          },
        ]}
      />
      {sinProceso === null ? (
        <TarjetaDelCamino
          nombre={nombre}
          proceso={lo.proceso}
          terminado={lo.terminados[0] ?? null}
          participa={props.participa}
          hoy={hoy}
          alAbrir={props.alAbrir}
        />
      ) : (
        <AvisoDeCarga carga={sinProceso} texto={t('personas.lista.sinProcesos')} />
      )}
      <LaProxima {...props} />
      <LosObjetivos {...props} />
      <LosTemas {...props} />
      <LosCompromisos {...props} compromisos={compromisos} />
      <LasOraciones {...props} />

      <AvisoDeCarga carga={faltaAlgo} texto={t('personas.faltaAlgo')} />
      {(['dudosos', 'compartidos'] as const).map((cuales) =>
        suyo[cuales].length === 0 ? null : (
          <Aviso
            key={cuales}
            texto={t(`personas.ficha.${cuales}`, {
              nombres: enumerar(
                suyo[cuales].map((escrito) => t('personas.ficha.escrito', { nombre: escrito })),
                i18n.language,
              ),
            })}
          />
        ),
      )}
    </>
  );
}

/** Solo si toca: que quiere hablar, que necesita más cuidado, que pide oración o que ha contado algo. */
function LoQuePideAhora({
  persona: { nombre },
  lo: { atencion },
  haContado,
  pideOracion,
  pide,
  momento: { hoy },
  trabajando,
  alProponerCita,
  alDarPorHablado,
  alAbrir,
}: PropsAhora) {
  const { t } = useTranslation();
  return (
    <>
      {pide === null ? null : (
        <QuiereHablar nombre={nombre} pide={pide} hoy={hoy}>
          <Pareja>
            <Boton
              compacto
              etiqueta={t('personas.ficha.pideHablar.ponerCita')}
              onPress={alProponerCita}
            />
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('personas.ficha.pideHablar.hablado')}
              deshabilitado={trabajando}
              onPress={() => alDarPorHablado(pide)}
            />
          </Pareja>
        </QuiereHablar>
      )}
      {atencion === null || !pideAtencion(atencion, hoy) ? null : (
        <Aviso
          titulo={t('personas.ficha.atencion.titulo')}
          texto={
            atencion.motivo.trim() === ''
              ? t('personas.ficha.atencion.sinMotivo')
              : atencion.motivo.trim()
          }
          tinte="dorado"
          icono="luz"
        >
          <View style={{ alignItems: 'flex-start' }}>
            <Boton
              compacto
              variante="texto"
              color="dorado"
              etiqueta={t('personas.ficha.atencion.cambiar')}
              onPress={() => alAbrir({ que: 'atencion' })}
            />
          </View>
        </Aviso>
      )}
      {pideOracion ? (
        <AvisoPulsable
          icono="oracion"
          tinte="arcilla"
          texto={t('personas.ficha.pideOracion', { nombre })}
          alPulsar={() => alAbrir({ que: 'participar' })}
        />
      ) : null}
      {haContado ? (
        <AvisoPulsable
          icono="diario"
          tinte="oliva"
          texto={t('personas.ficha.haContado', { nombre })}
          alPulsar={() => alAbrir({ que: 'participar' })}
        />
      ) : null}
    </>
  );
}

/** El próximo seguimiento es la próxima cita que ya hay: no se apunta en otro sitio. */
function LaProxima({ suyo, momento, alProponerCita, alAbrirDeLaAgenda, alPreparar }: PropsAhora) {
  const { t } = useTranslation();
  const cuando = useCuando(momento.hoy);
  const { proximas } = useMemo(() => citasDe(suyo, momento), [suyo, momento]);
  const [todas, setTodas] = useState(false);
  // Si antes viene una de muchos, la de los dos también: es en la que se habla.
  const deLosDos = proximas.find(({ apunte }) => fueConElla(apunte));
  const aLaVista = todas
    ? proximas
    : proximas.filter((una, posicion) => posicion === 0 || una === deLosDos);
  const otras = proximas.length - aLaVista.length;
  return (
    <Seccion
      titulo={t('personas.ficha.proxima.titulo')}
      {...(otras === 0
        ? {}
        : {
            accion: {
              etiqueta: t('personas.ficha.proxima.mas', { count: otras }),
              alPulsar: () => setTodas(true),
            },
          })}
    >
      <GrupoFilas>
        {aLaVista.length === 0 ? (
          <Fila
            icono="calendario"
            tinte="azul"
            titulo={t('personas.ficha.proxima.poner')}
            detalle={t('personas.ficha.proxima.ponerDetalle')}
            alPulsar={alProponerCita}
          />
        ) : (
          aLaVista.map(({ apunte, dia }) => (
            <Fila
              key={apunte.id}
              icono="calendario"
              tinte="azul"
              titulo={apunte.titulo}
              detalle={cuando(dia, apunte.hora)}
              alPulsar={() => alAbrirDeLaAgenda(apunte.id)}
            />
          ))
        )}
        <Fila
          icono="indice"
          tinte="dorado"
          titulo={t('personas.ficha.proxima.preparar')}
          detalle={t('personas.ficha.proxima.prepararDetalle')}
          alPulsar={() => alPreparar()}
        />
      </GrupoFilas>
    </Seccion>
  );
}

function LosObjetivos({
  persona: { nombre },
  lo: { proceso },
  hoja,
  momento: { hoy },
  trabajando,
  alAbrir,
  alAcoger,
  alPreparar,
}: PropsAhora) {
  const { t } = useTranslation();
  const propuestos = sinAcoger(proceso, hoja);
  const enPie = (proceso?.objetivos ?? []).filter(estaEnPie);
  // Sin camino no hay dónde ponerlos, y la invitación a empezarlo está justo arriba.
  if (proceso === null && propuestos.length === 0) return null;
  const anadir = (): void => alAbrir({ que: 'objetivo', id: null });
  return (
    <Seccion
      titulo={t('personas.ficha.objetivos.titulo')}
      {...(proceso === null || enPie.length + propuestos.length === 0
        ? {}
        : {
            accion: {
              icono: 'anadir',
              etiqueta: t('personas.ficha.objetivos.anadir'),
              nombre: t('personas.ficha.objetivos.anadirNombre'),
              alPulsar: anadir,
            },
          })}
    >
      <GrupoFilas>
        {[
          ...propuestos.map((propuesto) => (
            <FilaDeObjetivo
              key={propuesto.id}
              objetivo={{ ...propuesto, estado: 'propuesto', revisar: null }}
              textoDeEstado={t('personas.ficha.objetivos.loPropone', { nombre })}
              hoy={hoy}
            >
              {proceso === null ? (
                <Boton
                  compacto
                  variante="secundario"
                  etiqueta={t('personas.ficha.objetivos.hablarlo')}
                  accessibilityLabel={t('personas.ficha.objetivos.hablarloNombre', {
                    texto: propuesto.texto,
                  })}
                  onPress={() => alPreparar(propuesto.id)}
                />
              ) : (
                <Pareja>
                  <Boton
                    compacto
                    variante="secundario"
                    etiqueta={t('personas.ficha.objetivos.acoger')}
                    accessibilityLabel={t('personas.ficha.objetivos.acogerNombre', {
                      texto: propuesto.texto,
                    })}
                    deshabilitado={trabajando}
                    onPress={() => alAcoger(propuesto)}
                  />
                  <Boton
                    compacto
                    variante="texto"
                    etiqueta={t('personas.ficha.objetivos.hablarlo')}
                    accessibilityLabel={t('personas.ficha.objetivos.hablarloNombre', {
                      texto: propuesto.texto,
                    })}
                    onPress={() => alPreparar(propuesto.id)}
                  />
                </Pareja>
              )}
            </FilaDeObjetivo>
          )),
          ...enPie.map((objetivo) => (
            <FilaDeObjetivo
              key={objetivo.id}
              objetivo={objetivo}
              hoy={hoy}
              quien={
                objetivo.deElla ? t('acompanamiento.proceso.fila.loPropuso', { nombre }) : undefined
              }
              alPulsar={() => alAbrir({ que: 'objetivo', id: objetivo.id })}
            />
          )),
          ...(enPie.length + propuestos.length > 0
            ? []
            : [
                <Fila
                  key="primero"
                  icono="metas"
                  tinte="arcilla"
                  titulo={t('personas.ficha.objetivos.primero')}
                  detalle={t('personas.ficha.objetivos.primeroDetalle', { nombre })}
                  alPulsar={anadir}
                />,
              ]),
        ]}
      </GrupoFilas>
    </Seccion>
  );
}

function LosTemas({ lo: { proceso }, alAbrir }: PropsAhora) {
  const { t } = useTranslation();
  if (proceso === null) return null;
  const abiertos = proceso.temas.filter(({ hasta }) => hasta === null);
  const cambiar = (): void => alAbrir({ que: 'temas' });
  return (
    <Seccion
      titulo={t('personas.ficha.temas.titulo')}
      {...(abiertos.length === 0
        ? {}
        : {
            accion: {
              etiqueta: t('personas.ficha.temas.cambiar'),
              nombre: t('personas.ficha.temas.cambiarNombre'),
              alPulsar: cambiar,
            },
          })}
    >
      {abiertos.length === 0 ? (
        <GrupoFilas>
          <Fila
            icono="reunion"
            tinte="arcilla"
            titulo={t('personas.ficha.temas.elegir')}
            alPulsar={cambiar}
          />
        </GrupoFilas>
      ) : (
        <Fichas>
          {abiertos.map(({ id, texto }) => (
            <Ficha key={id} etiqueta={texto} tinte="arcilla" alPulsar={cambiar} />
          ))}
        </Fichas>
      )}
    </Seccion>
  );
}

/** Las mismas tareas de la agenda. Marcarla aquí es marcarla allí. */
function LosCompromisos({
  persona: { nombre },
  compromisos: { suyos, deTuParte },
  momento: { hoy },
  alMarcar,
  alAbrirDeLaAgenda,
}: PropsAhora) {
  const { t } = useTranslation();
  const cuando = useCuando(hoy);
  const todos = [
    ...suyos.map((cual) => ({ cual, quien: nombre })),
    ...deTuParte.map((cual) => ({ cual, quien: t('agenda.encuentro.tu') })),
  ];
  return (
    <Primeras
      titulo={t('personas.ficha.compromisos.titulo')}
      todas={todos}
      deEntrada={COMPROMISOS_DE_ENTRADA}
      pintar={({ cual, quien }) => (
        <Casilla
          key={claveDelCompromiso(cual)}
          etiqueta={cual.titulo}
          detalle={
            cual.diceQueYa
              ? t('personas.ficha.compromisos.diceQueYa', { nombre })
              : [quien, ...(cual.dia === '' ? [] : [cuando(cual.dia, cual.hora)])].join(' · ')
          }
          marcada={cual.hecho}
          alCambiar={() => alMarcar(cual)}
          alAbrir={() => alAbrirDeLaAgenda(cual.id)}
        />
      )}
    />
  );
}

function LasOraciones({ persona: { nombre }, suyo, momento: { hoy }, alAbrirOracion }: PropsAhora) {
  const { t, i18n } = useTranslation();
  const peticiones = useMemo(
    () => [...suyo.peticiones].sort((una, otra) => TURNO[una.estado] - TURNO[otra.estado]),
    [suyo.peticiones],
  );
  const comoVa = ({ estado, respondidaEn }: Peticion): string | null => {
    if (estado === 'active') return null;
    return estado === 'answered' && respondidaEn !== null
      ? t('oracion.respondidaEl', { fecha: fechaBreve(diaDe(respondidaEn), i18n.language, hoy) })
      : t(`oracion.estados.${estado}`);
  };
  return (
    <Primeras
      titulo={t('personas.ficha.oraciones', { count: peticiones.length, nombre })}
      todas={peticiones}
      pintar={(peticion) => {
        const detalle = comoVa(peticion);
        return (
          <Fila
            key={peticion.id}
            icono="oracion"
            tinte="arcilla"
            titulo={peticion.titulo}
            {...(detalle === null ? {} : { detalle })}
            alPulsar={() => alAbrirOracion(peticion.id)}
          />
        );
      }}
    />
  );
}
