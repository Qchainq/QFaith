// El camino de hoy por dentro: un paso cada vez, a pantalla completa.
//
// Los pasos se fijan al entrar. Si mientras se ora acaba una cita, lo que se está recorriendo no
// cambia debajo; de cada uno solo se vuelve a mirar si ya está hecho.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAgenda } from '@modules/agenda/hooks/useAgenda';
import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useOrganizado } from '@modules/agenda/hooks/useOrganizar';
import type { Renglon } from '@modules/agenda/models/renglon';
import { loSiguiente, reunirDias } from '@modules/agenda/use-cases/reunirDias';
import { loQueMasImporta } from '@modules/agenda/use-cases/ver/elDia';
import { useMiExperiencia } from '@modules/inicio/hooks/useMiExperiencia';
import { useMetas } from '@modules/metas/hooks/useMetas';
import { usePeticiones } from '@modules/oracion/hooks/useOracion';
import { useQuienesEnInicio } from '@modules/personas/hooks/useQuienesEnInicio';
import { useLecturaDeHoy } from '@modules/planes/hooks/useLecturaDeHoy';
import { useHechosRecientes } from '@modules/progreso/hooks/useHechosRecientes';
import { usePulsoDeHoy } from '@modules/pulso/hooks/usePulso';
import { fechaDeHoy } from '@modules/pulso/models/pulso';
import { ReflexionContenedor } from '@modules/reflexion/screens/ReflexionContenedor';
import { horaDe } from '@shared/i18n/horas';
import type { Referencia } from '@shared/services/contenido/referencia';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

import { DeNoche, Frase, type EnElRecorrido } from '@shared/components/DeNoche';
import { useAndar } from '../hooks/useAndar';
import { useCaminoDeHoy } from '../hooks/useCaminoDeHoy';
import { estaPendiente, porCualSeSigue, type CaminoDeHoy } from '../models/camino';
import { pasosAlDia } from '../use-cases/pasosAlDia';
import { peticionesDeHoy } from '../use-cases/peticionesDeHoy';
import { FinalDelCamino } from './FinalDelCamino';
import { PasoAtiende } from './PasoAtiende';
import { PasoCuida } from './PasoCuida';
import { PasoLeeDelPlan } from './PasoLeeDelPlan';
import { PasoLeePasaje } from './PasoLeePasaje';
import { PasoOra } from './PasoOra';

interface HaciaFuera {
  readonly alCerrar: () => void;
  /** Abre lo que toca de un plan (`claveDeDia`) por ese capítulo. Sin él, en su plan. */
  readonly alLeerDelPlan: (clave: string, capitulo: Referencia | null) => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer: (pasaje: Referencia) => void;
  readonly alAbrirPersona: (id: string) => void;
  /** Todas a las que acompaña. */
  readonly alAbrirPersonas: () => void;
  readonly alAbrirMeta: (id: string) => void;
  readonly alAbrirDelDia: (renglon: Renglon) => void;
  /** Una reflexión ya escrita, en el diario. */
  readonly alAbrirEntrada: (id: string) => void;
}

export interface PropsCaminoContenedor extends HaciaFuera {
  /** El paso que se tocó, empezando en cero. Sin decirlo, por el que toque. */
  readonly desde?: number;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorioIglesia?: RepositorioIglesia;
}

export function CaminoContenedor({
  desde,
  ahora: elegida,
  repositorioIglesia,
  ...haciaFuera
}: PropsCaminoContenedor) {
  const { t } = useTranslation();
  const reloj = useAhora();
  const ahora = elegida ?? reloj;
  // El día en que se abrió: a medianoche no se cambia de camino a quien está orando.
  const [hoy] = useState(() => fechaDeHoy(ahora));

  const { hay, cargando, sinCargar } = useAgenda(hoy, repositorioIglesia);
  const elegidas = useOrganizado().dias.get(hoy)?.importantes;
  const { deHoy, importantes } = useMemo(() => {
    const dias = reunirDias(hay, { desde: hoy, hasta: hoy, hoy });
    return {
      deHoy: dias.get(hoy) ?? [],
      importantes: loQueMasImporta(dias, hoy, elegidas ?? []),
    };
  }, [hay, hoy, elegidas]);
  const lectura = useLecturaDeHoy(hoy);
  const pulso = usePulsoDeHoy(hoy);
  const { experiencia, inicio } = useMiExperiencia();
  const deMetas = useMetas(useHechosRecientes(ahora), ahora);
  const enInicio = useQuienesEnInicio({ hoy, hora: horaDe(ahora.toISOString()) });
  const camino = useCaminoDeHoy({
    hoy,
    ahora,
    deMetas,
    enInicio,
    // Igual que en Inicio: el paso que se tocó allí tiene que ser el mismo aquí.
    deHoy: cargando || sinCargar !== null ? null : deHoy,
    importantes,
    lectura,
    estado: pulso.data?.estado ?? null,
    experiencia,
    inicio,
  });

  if (camino === undefined) {
    return (
      <DeNoche clave="llegando" alAtras={null} alCerrar={haciaFuera.alCerrar}>
        <Frase titulo={t('camino.titulo')} />
      </DeNoche>
    );
  }
  return (
    <Recorrido
      {...haciaFuera}
      camino={camino}
      desde={desde}
      hoy={hoy}
      deHoy={deHoy}
      siguiente={loSiguiente(deHoy, horaDe(ahora.toISOString()))}
    />
  );
}

interface PropsRecorrido extends HaciaFuera {
  readonly camino: CaminoDeHoy;
  readonly desde: number | undefined;
  readonly hoy: string;
  readonly deHoy: readonly Renglon[];
  readonly siguiente: Renglon | null;
}

function Recorrido({ camino, desde, hoy, deHoy, siguiente, ...haciaFuera }: PropsRecorrido) {
  const [alEntrar] = useState(camino.pasos);
  const [andados, setAndados] = useState<ReadonlyMap<string, 'pasado' | 'saltado'>>(new Map());
  const pasos = pasosAlDia(alEntrar, { pasos: camino.pasos, deHoy, andados });
  const { pasar, saltar, acabar } = useAndar(hoy);
  const todas = usePeticiones().data?.peticiones;
  const peticiones = useMemo(() => peticionesDeHoy(todas ?? [], hoy), [todas, hoy]);

  // Por donde se ha ido pasando: atrás lleva a lo que se acaba de ver, y no a un paso que se saltó
  // porque ya estaba hecho.
  const [vistos, setVistos] = useState<readonly number[]>(() => [
    desde !== undefined && desde in alEntrar ? desde : porCualSeSigue(alEntrar),
  ]);
  const cual = vistos.at(-1) ?? 0;
  const paso = pasos[cual];

  const irA = (otro: number): void => setVistos([...vistos, otro]);
  /** El que falta más adelante. A lo de antes no se le devuelve: lo eligió así. */
  const alSiguiente = (): void => {
    const falta = pasos.findIndex((uno, i) => i > cual && estaPendiente(uno));
    irA(falta >= 0 ? falta : pasos.length);
  };
  const alAtras = vistos.length > 1 ? () => setVistos(vistos.slice(0, -1)) : null;

  const porVer = pasos.findIndex(estaPendiente);
  const acabado = paso === undefined && porVer < 0 && pasos.length > 0;
  useEffect(() => {
    if (acabado) acabar();
  }, [acabado, acabar]);

  if (paso === undefined) {
    const queda = pasos[porVer];
    return (
      <FinalDelCamino
        hoy={hoy}
        pasos={pasos}
        siguiente={siguiente}
        alAbrirDelDia={haciaFuera.alAbrirDelDia}
        queda={queda === undefined ? null : { paso: queda, alIr: () => irA(porVer) }}
        alAtras={alAtras}
        alCerrar={haciaFuera.alCerrar}
      />
    );
  }

  const enElRecorrido: EnElRecorrido = {
    numero: cual + 1,
    total: pasos.length,
    alAtras,
    alCerrar: haciaFuera.alCerrar,
  };
  const alSeguir = (): void => {
    pasar(paso.clave);
    setAndados(new Map(andados).set(paso.clave, 'pasado'));
    alSiguiente();
  };
  const alSaltar = (): void => {
    saltar(paso.clave);
    setAndados(new Map(andados).set(paso.clave, 'saltado'));
    alSiguiente();
  };
  const comun = { ...enElRecorrido, alSeguir, alSaltar };

  switch (paso.que) {
    case 'lee':
      return paso.origen === 'plan' ? (
        <PasoLeeDelPlan
          key={paso.clave}
          {...comun}
          paso={paso}
          alLeerDelPlan={haciaFuera.alLeerDelPlan}
        />
      ) : (
        <PasoLeePasaje key={paso.clave} {...comun} paso={paso} alLeer={haciaFuera.alLeer} />
      );
    case 'ora':
      return <PasoOra key={paso.clave} {...comun} paso={paso} peticiones={peticiones} />;
    case 'reflexiona':
      return (
        <ReflexionContenedor
          que={{ de: 'pasaje', pasaje: paso.pasaje }}
          paso={{ numero: cual + 1, total: pasos.length }}
          soloUna={paso.soloUna}
          hoy={hoy}
          alTerminar={(entradaId) => (entradaId === null ? alSaltar() : alSeguir())}
          alVolver={alAtras ?? haciaFuera.alCerrar}
          alAbrirEntrada={haciaFuera.alAbrirEntrada}
        />
      );
    case 'acompana':
    case 'atiende':
      return (
        <PasoAtiende
          key={paso.clave}
          {...comun}
          paso={paso}
          alAbrirPersona={haciaFuera.alAbrirPersona}
          alAbrirDelDia={haciaFuera.alAbrirDelDia}
        />
      );
    case 'cuida':
      return (
        <PasoCuida
          key={paso.clave}
          {...comun}
          paso={paso}
          alAbrirPersona={haciaFuera.alAbrirPersona}
          alAbrirPersonas={haciaFuera.alAbrirPersonas}
          alAbrirMeta={haciaFuera.alAbrirMeta}
        />
      );
  }
}
