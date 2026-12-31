// Preparar la próxima conversación con alguien: en un minuto, lo que quedó, lo que va y lo que se
// quiere hablar. Lo que se elige pasa a los puntos por tratar de su cita. Pantalla pura.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { PideHablar } from '@modules/acompanamiento/use-cases/loQuePide';
import { CampoParaAnadir } from '@modules/agenda/components/semana/CampoParaAnadir';
import type { Ocasion } from '@modules/agenda/models/apunte';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { useIntento } from '@shared/errores/fallos';
import type { Paso } from '@shared/services/contenido/lider';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import { useCuando } from '../components/aspecto';
import { QuiereHablar } from '../components/ficha/QuiereHablar';
import { LaUltimaVez } from '../components/preparar/LaUltimaVez';
import { ParaTratar } from '../components/preparar/ParaTratar';
import { useDeQueHablar, type Cosa } from '../components/preparar/useDeQueHablar';
import { Primeras } from '../components/Primeras';
import type { Persona } from '../models/persona';
import { fueConElla } from '../use-cases/compromisosCon';
import type { Momento } from '../use-cases/loQueViene';
import {
  citasParaHablar,
  comoPunto,
  preparar,
  yaLleva,
  type ParaPreparar,
} from '../use-cases/preparar';

export interface PropsPantallaPreparar extends Omit<ParaPreparar, 'momento'> {
  readonly persona: Persona;
  readonly encuentros: readonly Encuentro[];
  readonly pide: PideHablar | null;
  readonly momento: Momento;
  /** Lo que ya se quería hablar al abrirla. */
  readonly elegido?: string | undefined;
  readonly alLlevar: (cita: Ocasion, puntos: readonly Paso[]) => Promise<void>;
  readonly alProponerCita: () => void;
  readonly alAbrirDeLaAgenda: (clave: string) => void;
  readonly alAbrirOracion: (id: string) => void;
  readonly alLeer: (pasaje: Referencia) => void;
  /** Dice si hay algo elegido que se perdería al salir. */
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}

const claveDeCita = ({ apunte, dia }: Ocasion): string => `${apunte.id} ${dia}`;

export function PantallaPreparar({
  persona: { nombre },
  encuentros,
  pide,
  momento,
  elegido,
  alLlevar,
  alProponerCita,
  alAbrirDeLaAgenda,
  alAbrirOracion,
  alLeer,
  alTocar,
  alVolver,
  ...deDonde
}: PropsPantallaPreparar) {
  const { t } = useTranslation();
  const { hoy } = momento;
  const cuando = useCuando(hoy);
  const { suyo, proceso, hoja, apuntes } = deDonde;
  const hay = useMemo(
    () => preparar({ suyo, proceso, hoja, apuntes, momento }),
    [suyo, proceso, hoja, apuntes, momento],
  );
  const citas = useMemo(() => citasParaHablar(suyo, momento), [suyo, momento]);

  const [elegidos, setElegidos] = useState<readonly string[]>(
    elegido === undefined ? [] : [elegido],
  );
  const [propios, setPropios] = useState<readonly Cosa[]>([]);
  const [escrito, setEscrito] = useState('');
  const [cual, setCual] = useState<string | null>(null);
  const [eligiendoCita, setEligiendoCita] = useState(false);
  const [llevado, setLlevado] = useState<Ocasion | null>(null);
  // Con lo que ya venía elegido no hay nada que perder al salir.
  const [tocado, setTocado] = useState(false);
  const { error, enMarcha, intentar } = useIntento();

  const cita = citas.find((una) => claveDeCita(una) === cual) ?? citas[0] ?? null;
  const enLaCita = useMemo(
    () => (cita === null ? new Set<string>() : yaLleva(encuentros, cita)),
    [encuentros, cita],
  );

  const grupos = useDeQueHablar(hay, nombre, hoy);
  const todas: readonly Cosa[] = [
    ...hay.pendientes,
    ...grupos.flatMap(({ cosas }) => cosas),
    ...propios,
  ];
  // Lo elegido puede desaparecer: un compromiso que se marca, un objetivo que se quita.
  const porLlevar = todas.filter(({ id }) => elegidos.includes(id) && !enLaCita.has(id));
  const aMedias = escrito.trim();
  const cuantos = porLlevar.length + (aMedias === '' ? 0 : 1);

  /** Hay algo elegido o escrito que todavía no está en ningún sitio. */
  const tocar = (algo: boolean): void => {
    setTocado(algo);
    setLlevado(null);
    alTocar(algo);
  };
  const alternar = (id: string): void => {
    const otros = elegidos.filter((otro) => otro !== id);
    const ahora = otros.length === elegidos.length ? [...elegidos, id] : otros;
    setElegidos(ahora);
    tocar(ahora.length > 0 || aMedias !== '');
  };
  const anadir = (): Cosa => {
    const cosa = { id: generarUuid(), texto: aMedias };
    setPropios((antes) => [...antes, cosa]);
    setElegidos((antes) => [...antes, cosa.id]);
    setEscrito('');
    return cosa;
  };
  const escribir = (texto: string): void => {
    setEscrito(texto);
    tocar(elegidos.length > 0 || texto.trim() !== '');
  };
  const llevar = (a: Ocasion): void => {
    // Lo que se estaba escribiendo también: nadie lo escribe para que se quede fuera.
    const todo = aMedias === '' ? porLlevar : [...porLlevar, anadir()];
    void intentar(async () => {
      await alLlevar(
        a,
        todo.map(({ id, texto }) => comoPunto(id, texto)),
      );
      setElegidos([]);
      tocar(false);
      setLlevado(a);
    }, 'errores.guardar');
  };

  const pintar = ({ id, texto, detalle }: Cosa): React.JSX.Element => (
    <ParaTratar
      key={id}
      texto={texto}
      detalle={detalle}
      como={enLaCita.has(id) ? 'enLaCita' : elegidos.includes(id) ? 'elegido' : 'sinElegir'}
      alPulsar={() => alternar(id)}
    />
  );
  const decirCita = (una: Ocasion): string => {
    const dicho = cuando(una.dia, una.apunte.hora);
    return fueConElla(una.apunte) ? dicho : t('personas.preparar.conMasGente', { cuando: dicho });
  };

  return (
    <PantallaBase
      titulo={t('personas.preparar.titulo')}
      descripcion={t('personas.preparar.descripcion', { nombre })}
      cabeceraSeVa
      alVolver={alVolver}
      sinGuardar={tocado && cuantos > 0}
      fallo={error}
      pie={
        cuantos > 0 && cita !== null ? (
          <Boton
            etiqueta={
              enMarcha
                ? t('personas.preparar.llevando')
                : t('personas.preparar.llevarTodo', { count: cuantos })
            }
            deshabilitado={enMarcha}
            onPress={() => llevar(cita)}
          />
        ) : cuantos > 0 ? (
          <Boton etiqueta={t('personas.ficha.proxima.poner')} onPress={alProponerCita} />
        ) : llevado !== null ? (
          <Aviso clase="hecho" texto={t('personas.preparar.llevado')}>
            <Boton
              compacto
              variante="secundario"
              etiqueta={t('personas.preparar.verCita')}
              onPress={() => alAbrirDeLaAgenda(llevado.apunte.id)}
            />
          </Aviso>
        ) : undefined
      }
    >
      <Desplazable separacion="lg">
        {pide === null ? null : <QuiereHablar nombre={nombre} pide={pide} hoy={hoy} />}
        <GrupoFilas>
          {cita === null ? (
            <Fila
              icono="calendario"
              tinte="azul"
              titulo={t('personas.ficha.proxima.poner')}
              detalle={t('personas.preparar.sinCita')}
              alPulsar={alProponerCita}
            />
          ) : citas.length === 1 ? (
            <Fila
              icono="calendario"
              tinte="azul"
              titulo={cita.apunte.titulo}
              detalle={decirCita(cita)}
            />
          ) : (
            <FilaDesplegable
              icono="calendario"
              nombre={t('personas.preparar.cita')}
              valor={cita.apunte.titulo}
              detalle={decirCita(cita)}
              abierta={eligiendoCita}
              alAlternar={() => setEligiendoCita((antes) => !antes)}
            >
              <Opciones
                titulo={t('personas.preparar.cita')}
                opciones={citas.map((una) => ({
                  valor: claveDeCita(una),
                  etiqueta: `${una.apunte.titulo} · ${decirCita(una)}`,
                }))}
                valor={claveDeCita(cita)}
                alElegir={(otra) => {
                  setCual(otra);
                  setLlevado(null);
                  setEligiendoCita(false);
                }}
              />
            </FilaDesplegable>
          )}
        </GrupoFilas>

        {hay.ultima === null ? null : (
          <LaUltimaVez ultima={hay.ultima} hoy={hoy} alAbrir={alAbrirDeLaAgenda}>
            {hay.pendientes.map(pintar)}
          </LaUltimaVez>
        )}
        {grupos.map(({ titulo, cosas }) => (
          <Primeras key={titulo} titulo={titulo} todas={cosas} pintar={pintar} />
        ))}
        <Seccion titulo={t('personas.preparar.propio.titulo')}>
          {propios.length === 0 ? null : <GrupoFilas>{propios.map(pintar)}</GrupoFilas>}
          <CampoParaAnadir
            etiqueta={t('personas.preparar.propio.etiqueta')}
            ejemplo={t('personas.preparar.propio.ejemplo')}
            anadir={t('personas.preparar.propio.anadir')}
            escrito={escrito}
            alEscribir={escribir}
            alAnadir={anadir}
          />
        </Seccion>
        <Primeras
          titulo={t('personas.preparar.leer')}
          todas={hay.pasajes}
          pintar={(pasaje) => (
            <Fila
              key={claveDeReferencia(pasaje)}
              icono="lectura"
              tinte="marino"
              titulo={referenciaLegible(t, pasaje)}
              alPulsar={() => alLeer(pasaje)}
            />
          )}
        />
        <Primeras
          titulo={t('personas.preparar.orar')}
          todas={hay.oraciones}
          pintar={({ id, titulo }) => (
            <Fila
              key={id}
              icono="oracion"
              tinte="arcilla"
              titulo={titulo}
              alPulsar={() => alAbrirOracion(id)}
            />
          )}
        />
      </Desplazable>
    </PantallaBase>
  );
}
