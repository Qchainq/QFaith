// La navegación: cuatro pestañas y, colgando de Inicio, todo lo demás.
//
// También es quien da a cada módulo su color. Las pantallas no lo saben: piden el
// acento, y aquí se decide cuál es.
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
  type NavigationProp,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { Renglon } from '@modules/agenda/models/renglon';
import {
  CHARLA_NUEVA,
  claveDelAviso,
  claveDeEncuentro,
  claveDeOrganizar,
  VER_LAS_TAREAS,
} from '@modules/agenda/models/clave';
import { AgendaContenedor } from '@modules/agenda/screens/AgendaContenedor';
import { CLAVE_NUEVO, type Pendiente } from '@modules/borradores/models/borrador';
import type { Destino } from '@modules/busqueda/models/busqueda';
import { BusquedaContenedor } from '@modules/busqueda/screens/BusquedaContenedor';
import { claveDeLibro, claveDeLugar, claveSinTraduccion } from '@modules/biblia/models/biblia';
import { CaminoContenedor } from '@modules/camino/screens/CaminoContenedor';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { BibliotecaContenedor } from '@modules/biblioteca-vida/screens/BibliotecaContenedor';
import { claveDe, claveDeParte } from '@modules/finanzas/models/clave';
import { FinanzasContenedor } from '@modules/finanzas/screens/FinanzasContenedor';
import type { Afuera } from '@modules/finanzas/services/contextoFinanzas';
import { HabitosContenedor } from '@modules/habitos/screens/HabitosContenedor';
import { IaContenedor } from '@modules/ia/screens/IaContenedor';
import { IglesiaContenedor } from '@modules/iglesia/screens/IglesiaContenedor';
import { esAcceso, PESTANA_DE, type Acceso, type Modulo } from '@modules/inicio/models/modulos';
import { AccesosContenedor } from '@modules/inicio/screens/AccesosContenedor';
import { ExplorarContenedor } from '@modules/inicio/screens/ExplorarContenedor';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import { MiInicioContenedor } from '@modules/inicio/screens/MiInicioContenedor';
import type { AvisoPorAbrir } from '@modules/notificaciones/hooks/useAvisoTocado';
import { VariosAvisosContenedor } from '@modules/notificaciones/screens/VariosAvisosContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { MetasContenedor, type ClaseDeOtroSitio } from '@modules/metas/screens/MetasContenedor';
import { claveDeAvance } from '@modules/oracion/models/peticion';
import { PantallaOracion } from '@modules/oracion/screens/PantallaOracion';
import { AvisosDesdeFuera } from '@modules/perfil/screens/AvisosContenedor';
import {
  PerfilContenedor,
  type PropsPerfilContenedor,
} from '@modules/perfil/screens/PerfilContenedor';
import { MiProcesoContenedor } from '@modules/acompanamiento/screens/MiProcesoContenedor';
import { claveDeEnlazar, leerClaveDeAcompanar } from '@modules/acompanamiento/models/claves';
import { PersonasContenedor } from '@modules/personas/screens/PersonasContenedor';
import { LecturaDeUnGrupo } from '@modules/planes/components/LecturaDeUnGrupo';
import { claveDelGrupo } from '@modules/planes/models/clave';
import type { SitioDeLaAccion } from '@modules/planes/models/guia';
import { escribirDestino } from '@modules/planes/models/loDelGrupo';
import { PlanesContenedor } from '@modules/planes/screens/PlanesContenedor';
import { useSeguirEnElPulpito } from '@modules/predicaciones/hooks/useSeguirEnElPulpito';
import { claveDelPulpito, leerClaveDePaso } from '@modules/predicaciones/models/clave';
import { PredicacionesContenedor } from '@modules/predicaciones/screens/PredicacionesContenedor';
import type { CosaHecha } from '@modules/progreso/models/progreso';
import { LoVividoEstosDias } from '@modules/progreso/components/LoVividoEstosDias';
import { ProgresoContenedor } from '@modules/progreso/screens/ProgresoContenedor';
import { claveDeReflexion, leerClaveDeReflexion } from '@modules/reflexion/models/clave';
import { ReflexionContenedor } from '@modules/reflexion/screens/ReflexionContenedor';
import { claveDeAccion } from '@modules/sermones/models/sermon';
import { SermonesContenedor } from '@modules/sermones/screens/SermonesContenedor';
import { PorDecidirContenedor } from '@modules/sincronizacion/screens/PorDecidirContenedor';
import { useAnalitica } from '@modules/analitica/services/contextoAnalitica';
import { pantallaDeRuta } from '@modules/analitica/use-cases/pantallaDeRuta';
import type { AvisoTocado } from '@shared/services/notificaciones/aperturaDeNotificacion';
import { ProveedorIrAAvisos } from '@shared/navigation/irAAvisos';
import type { LoSenalado } from '@shared/services/notificaciones/puertoNotificaciones';
import { ProveedorVolver } from '@shared/navigation/volver';
import { BARRA_PESTANAS } from '@shared/theme/dimensiones';
import { ProveedorTono, useTema } from '@shared/theme/ProveedorTema';
import type { NombreTono } from '@shared/theme/tokens';
import type {
  InicioParamList,
  OtraPestana,
  ParametrosDeEscritura,
  PestanasParamList,
  PorSeguir,
} from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';
import type { DeQueEsLaReflexion } from '@shared/services/contenido/reflexionGuardada';

import { BarraDePestanas } from './BarraDePestanas';
import type { DelMenu } from './MenuCrear';
import { PestanaBiblia } from './PestanaBiblia';
import { PulsoConCamino } from './PulsoConCamino';
import { RescateDePantalla } from './Rescate';

const Pestanas = createBottomTabNavigator<PestanasParamList>();
const PilaInicio = createNativeStackNavigator<InicioParamList>();

/** Qué pantalla abre cada módulo que cuelga de Inicio. */
const RUTAS = {
  personas: 'Personas',
  miProceso: 'MiProceso',
  predicaciones: 'Predicaciones',
  diario: 'Diario',
  habitos: 'Habitos',
  memorial: 'Memorial',
  biblioteca: 'Biblioteca',
  planes: 'Planes',
  sermones: 'Sermones',
  iglesia: 'Iglesia',
  ia: 'Acompanante',
  pulso: 'Pulso',
  metas: 'Metas',
  progreso: 'Progreso',
  finanzas: 'Finanzas',
  mayordomia: 'Finanzas',
} as const satisfies Record<Acceso, keyof InicioParamList>;

/** A dónde lleva cada cosa del progreso: a una pantalla de esta pila, o a otra pestaña. */
const DONDE_SE_HACE = {
  habitos: 'Habitos',
  lecturas: 'Planes',
  capitulos: 'Biblia',
  planes: 'Planes',
  encuentros: 'Personas',
  tareas: 'Agenda',
  peticiones: 'Oracion',
  oraciones: 'Oracion',
  memoriales: 'Memorial',
  diario: 'Diario',
  sermones: 'Sermones',
  propositos: 'Sermones',
  metas: 'Metas',
} as const satisfies Record<CosaHecha, keyof InicioParamList | OtraPestana>;

/** Azul, lo que se escribe; oliva, lo que crece; arcilla, orar y los demás; dorado, lo guardado. */
const TONOS: Readonly<Record<keyof InicioParamList, NombreTono>> = {
  Portada: 'marino',
  Camino: 'marino',
  Reflexion: 'azul',
  Explorar: 'marino',
  MiInicio: 'marino',
  Accesos: 'marino',
  Busqueda: 'marino',
  Personas: 'arcilla',
  MiProceso: 'arcilla',
  Predicaciones: 'azul',
  Diario: 'azul',
  Habitos: 'oliva',
  Metas: 'oliva',
  Finanzas: 'oliva',
  Biblioteca: 'dorado',
  Memorial: 'dorado',
  Iglesia: 'arcilla',
  Sermones: 'azul',
  Pulso: 'marino',
  Planes: 'oliva',
  Acompanante: 'marino',
  PorDecidir: 'marino',
  Perfil: 'marino',
  Progreso: 'oliva',
  VariosAvisos: 'marino',
  Avisos: 'marino',
};

/** Las de la persona y su cuenta llevan una loma en la cabecera. */
const CON_OLA: ReadonlySet<keyof InicioParamList> = new Set([
  'MiInicio',
  'Accesos',
  'PorDecidir',
  'Perfil',
  'VariosAvisos',
  'Avisos',
]);

/** Las pestañas, desde algo que cuelga de Inicio. */
const pestanasDe = (navegacion: Pick<NativeStackNavigationProp<InicioParamList>, 'getParent'>) =>
  navegacion.getParent<NavigationProp<PestanasParamList>>();

/** Lleva a donde vive un registro, con él ya abierto. */
function abrirEnSuModulo(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  { tipo, clave }: Pendiente,
  como: Omit<PorSeguir, 'clave'> = {},
): void {
  const parametros = { porSeguir: { clave, ...como } };
  // Agenda, Oración y Biblia son pestañas, no cuelgan de Inicio.
  const pestanas = pestanasDe(navegacion);
  switch (tipo) {
    case 'agenda_items':
      pestanas?.navigate('Agenda', parametros);
      return;
    case 'agenda_plans':
      pestanas?.navigate('Agenda', { porSeguir: { clave: claveDeOrganizar(clave), ...como } });
      return;
    case 'encounters':
      pestanas?.navigate('Agenda', { porSeguir: { clave: claveDeEncuentro(clave), ...como } });
      return;
    case 'people':
      navegacion.navigate('Personas', parametros);
      return;
    case 'accompaniment_records':
      navegacion.navigate(
        leerClaveDeAcompanar(clave)?.que === 'mio' ? 'MiProceso' : 'Personas',
        parametros,
      );
      return;
    case 'teachings':
      navegacion.navigate('Predicaciones', parametros);
      return;
    case 'prayers':
      pestanas?.navigate('Oracion', parametros);
      return;
    case 'prayer_updates':
      pestanas?.navigate('Oracion', { porSeguir: { clave: claveDeAvance(clave), ...como } });
      return;
    case 'bible_notes':
      pestanas?.navigate('Biblia', parametros);
      return;
    case 'journal_entries':
      // Una reflexión a medias se sigue donde se empezó: con su pasaje y sus preguntas.
      navegacion.navigate(
        leerClaveDeReflexion(clave) === null ? 'Diario' : 'Reflexion',
        parametros,
      );
      return;
    case 'memorials':
      navegacion.navigate('Memorial', parametros);
      return;
    case 'sermon_notes':
      navegacion.navigate('Sermones', parametros);
      return;
    case 'reading_progress':
    case 'user_reading_plans':
      navegacion.navigate('Planes', parametros);
      return;
    case 'spiritual_pulses':
      navegacion.navigate('Pulso', parametros);
      return;
    case 'habits':
      navegacion.navigate('Habitos', parametros);
      return;
    case 'goals':
      navegacion.navigate('Metas', parametros);
      return;
    case 'finance_records':
      navegacion.navigate('Finanzas', parametros);
      return;
    case 'sermon_actions':
      navegacion.navigate('Sermones', parametros);
  }
}

/** Abre un módulo entero, desde Explorar o desde un acceso. */
function abrirModulo(navegacion: NativeStackNavigationProp<InicioParamList>, modulo: Modulo): void {
  if (modulo === 'mayordomia') {
    // Es una parte de las finanzas, con puerta propia. Al cerrarla se vuelve a donde se tocó.
    navegacion.navigate('Finanzas', {
      porSeguir: { clave: claveDeParte('mayordomia'), regresar: true },
    });
    return;
  }
  if (esAcceso(modulo)) {
    navegacion.navigate(RUTAS[modulo]);
    return;
  }
  const agenda = (clave: string, como: Omit<PorSeguir, 'clave'> = {}) =>
    pestanasDe(navegacion)?.navigate('Agenda', { porSeguir: { clave, ...como } });
  switch (modulo) {
    case 'semana':
    case 'horario':
      agenda(claveDeOrganizar(modulo), { regresar: true });
      return;
    case 'tareas':
      agenda(VER_LAS_TAREAS);
      return;
    default:
      pestanasDe(navegacion)?.navigate(PESTANA_DE[modulo]);
  }
}

/**
 * Abre lo que toca leer de un plan (`claveDeDia`) por ese capítulo. Sin él, en su plan. Debajo se
 * queda el camino: al dejar la Biblia se sigue por el paso en que se estaba.
 */
function leerDelPlan(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  clave: string,
  capitulo: Referencia | null,
): void {
  if (capitulo === null) navegacion.navigate('Planes', { porSeguir: { clave, regresar: true } });
  else leerPasaje(pestanasDe(navegacion), capitulo, { lectura: clave });
}

const reflexionarSobre = (
  navegacion: NativeStackNavigationProp<InicioParamList>,
  que: DeQueEsLaReflexion,
): void =>
  navegacion.navigate('Reflexion', {
    porSeguir: { clave: claveDeReflexion(que), regresar: true },
  });

/** Una entrada del diario, para verla. Al cerrarla se vuelve a donde se estaba. */
const abrirEntrada = (navegacion: NativeStackNavigationProp<InicioParamList>, clave: string) =>
  navegacion.navigate('Diario', { porSeguir: { clave, regresar: true } });

const abrirPersona = (navegacion: NativeStackNavigationProp<InicioParamList>, clave: string) =>
  navegacion.navigate('Personas', { porSeguir: { clave, regresar: true } });

const abrirMeta = (navegacion: NativeStackNavigationProp<InicioParamList>, clave: string) =>
  navegacion.navigate('Metas', { porSeguir: { clave, regresar: true } });

/** Una tarea para hoy, con lo que ya se sepa de ella. */
const apuntarTarea = (
  navegacion: NativeStackNavigationProp<InicioParamList>,
  tarea: string,
  mas: Pick<PorSeguir, 'notas' | 'accionDe'> = {},
) =>
  pestanasDe(navegacion)?.navigate('Agenda', {
    porSeguir: { ...mas, clave: CLAVE_NUEVO, tarea, regresar: true },
  });

/** Donde se hace la acción de un día de un plan. Al cerrarlo se vuelve al plan. */
function hacerLoDelPlan(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  sitio: SitioDeLaAccion,
): void {
  const deNuevo = { porSeguir: { clave: CLAVE_NUEVO, regresar: true as const } };
  switch (sitio) {
    case 'oracion':
      pestanasDe(navegacion)?.navigate('Oracion');
      return;
    case 'biblia':
      pestanasDe(navegacion)?.navigate('Biblia');
      return;
    case 'agenda':
      pestanasDe(navegacion)?.navigate('Agenda');
      return;
    case 'diario':
      navegacion.navigate('Diario', deNuevo);
      return;
    case 'memorial':
      navegacion.navigate('Memorial', deNuevo);
      return;
    case 'habitos':
      navegacion.navigate('Habitos', deNuevo);
      return;
    case 'personas':
      navegacion.navigate('Personas');
      return;
    case 'finanzas':
      navegacion.navigate('Finanzas');
      return;
    case 'predicaciones':
      navegacion.navigate('Predicaciones');
  }
}

/** Abre algo de otro módulo. Al cerrarlo se vuelve a donde se estaba, que sigue igual. */
function abrirDesdeAqui(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  destino: Destino,
): void {
  switch (destino.a) {
    case 'modulo':
      abrirModulo(navegacion, destino.modulo);
      return;
    case 'registro':
      abrirEnSuModulo(navegacion, destino, { regresar: true });
      return;
    case 'pasaje': {
      const { traduccionId, libro, capitulo, versiculo } = destino;
      abrirEnSuModulo(
        navegacion,
        {
          tipo: 'bible_notes',
          clave: claveDeLugar({ traduccionId, libro, capitulo }),
        },
        { regresar: true, ...(versiculo === null ? {} : { versiculo }) },
      );
      return;
    }
    case 'libro':
      abrirEnSuModulo(
        navegacion,
        { tipo: 'bible_notes', clave: claveDeLibro(destino) },
        { regresar: true },
      );
  }
}

/** Lleva a donde se hizo algo de lo que se cuenta en el progreso. */
function abrirLoHecho(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  que: CosaHecha,
): void {
  const donde = DONDE_SE_HACE[que];
  if (donde === 'Agenda' || donde === 'Biblia' || donde === 'Oracion') {
    pestanasDe(navegacion)?.navigate(donde);
  } else navegacion.navigate(donde);
}

/** Lee un pasaje que se cita fuera de la Biblia, en la traducción que se esté usando. */
function leerPasaje(
  pestanas: Pick<NavigationProp<PestanasParamList>, 'navigate'> | undefined,
  { libro, capitulo, versiculoInicio }: Referencia,
  {
    volverA,
    lectura,
  }: {
    readonly volverA?: OtraPestana;
    /** La del plan por la que se lee (`claveDeDia`): al acabar el capítulo se sigue con ella. */
    readonly lectura?: string | undefined;
  } = {},
): void {
  pestanas?.navigate('Biblia', {
    porSeguir: {
      clave: claveSinTraduccion({ libro, capitulo }),
      regresar: true,
      ...(versiculoInicio === null ? {} : { versiculo: versiculoInicio }),
      ...(lectura === undefined ? {} : { lectura }),
    },
    ...(volverA === undefined ? {} : { volverA }),
  });
}

/** Desde qué pestaña se abrió algo que vive en la de Inicio, si no fue desde ella. */
function deDondeVino(parametros: InicioParamList[keyof InicioParamList]): OtraPestana | undefined {
  return parametros !== undefined && 'volverA' in parametros ? parametros.volverA : undefined;
}

type EstadoDePestanas = ReturnType<NavigationProp<PestanasParamList>['getState']>;

/** Lo que Inicio tiene delante mientras se está en otra pestaña. */
const delanteEnInicio = (pestanas: EstadoDePestanas) =>
  pestanas.routes.find(({ name }) => name === 'Inicio')?.state?.routes.at(-1);

/** A dónde se vuelve al cerrar el plan que ha quedado debajo mientras se lee en la Biblia. */
function vueltaDePlanes(pestanas: EstadoDePestanas): {
  readonly regresar: true | undefined;
  readonly volverA: OtraPestana | undefined;
} {
  const delante = delanteEnInicio(pestanas);
  if (delante?.name !== 'Planes') return { regresar: true, volverA: undefined };
  const parametros = delante.params as InicioParamList['Planes'];
  return { regresar: parametros?.porSeguir?.regresar, volverA: parametros?.volverA };
}

/** Cierra lo que hay abierto encima de la portada, y vuelve a donde se estaba. */
function cerrar(
  navegacion: Pick<NativeStackNavigationProp<InicioParamList>, 'goBack' | 'getParent'>,
  parametros: InicioParamList[keyof InicioParamList],
): void {
  const pestana = deDondeVino(parametros);
  // Primero se cierra: Inicio queda como estaba.
  navegacion.goBack();
  if (pestana !== undefined) pestanasDe(navegacion)?.navigate(pestana, undefined);
}

/**
 * Lleva a donde se hace lo de una meta, que casi nunca es en ella. Al cerrarlo se vuelve a
 * la meta, que sigue abierta. Sin `id` se empieza algo nuevo.
 */
function irAHacerlo(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  clase: ClaseDeOtroSitio,
  id: string | null,
): void {
  const parametros = { porSeguir: { clave: id ?? CLAVE_NUEVO, regresar: true as const } };
  switch (clase) {
    case 'leer':
      pestanasDe(navegacion)?.navigate('Biblia');
      return;
    case 'personas':
      pestanasDe(navegacion)?.navigate('Agenda', parametros);
      return;
    case 'diario':
      navegacion.navigate('Diario', parametros);
      return;
    case 'habito':
      navegacion.navigate('Habitos', parametros);
      return;
    case 'predicacion':
      navegacion.navigate('Predicaciones', parametros);
      return;
    case 'plan':
      navegacion.navigate('Planes', parametros);
  }
}

/** Lo que se hace desde las finanzas en otro módulo. Al cerrarlo se vuelve a ellas. */
function salirDeFinanzas(
  navegacion: NativeStackNavigationProp<InicioParamList>,
  destino: Afuera,
): void {
  const pestanas = pestanasDe(navegacion);
  switch (destino.a) {
    case 'biblia':
      leerPasaje(pestanas, destino.pasaje);
      return;
    case 'reflexion':
      reflexionarSobre(navegacion, { de: 'pasaje', pasaje: destino.pasaje });
      return;
    case 'oracion':
      pestanas?.navigate('Oracion', { porSeguir: { clave: CLAVE_NUEVO, regresar: true } });
      return;
    case 'persona':
      abrirPersona(navegacion, destino.id);
      return;
    case 'agenda':
      pestanas?.navigate('Agenda');
      return;
    case 'buscar':
      navegacion.navigate('Busqueda');
  }
}

/** Abre algo del día en el sitio donde vive. Al cerrarlo se vuelve a la pestaña de antes. */
function abrirDelDia(
  navegar: NavigationProp<PestanasParamList>['navigate'],
  { de, id, dia }: Pick<Renglon, 'de' | 'id' | 'dia'>,
  desdeLaAgenda: boolean,
): void {
  const volverA = desdeLaAgenda ? { volverA: 'Agenda' as const } : {};
  const porSeguir = (clave: string) => ({ porSeguir: { clave, regresar: true as const } });
  switch (de) {
    case 'cita':
    case 'tarea':
      navegar('Agenda', porSeguir(id));
      return;
    case 'oracion':
      navegar('Oracion', { ...porSeguir(id), ...volverA });
      return;
    case 'habito':
      navegar('Inicio', {
        screen: 'Habitos',
        params: { ...porSeguir(id), ...volverA },
      });
      return;
    case 'lectura':
      navegar('Inicio', { screen: 'Planes', params: { ...porSeguir(id), ...volverA } });
      return;
    case 'sermon':
      navegar('Inicio', {
        screen: 'Sermones',
        params: { ...porSeguir(claveDeAccion(id)), ...volverA },
      });
      return;
    case 'cumple':
      navegar('Inicio', { screen: 'Personas', params: { ...porSeguir(id), ...volverA } });
      return;
    case 'predicacion':
    case 'ensenanza':
      navegar('Inicio', { screen: 'Predicaciones', params: { ...porSeguir(id), ...volverA } });
      return;
    case 'paso':
      navegar('Inicio', {
        screen: 'Predicaciones',
        params: { ...porSeguir(leerClaveDePaso(id)?.predicacionId ?? id), ...volverA },
      });
      return;
    case 'pago':
      navegar('Inicio', {
        screen: 'Finanzas',
        // Por la vez de ese día: el mismo arriendo está en todos los meses.
        params: { porSeguir: { ...porSeguir(id).porSeguir, dia }, ...volverA },
      });
      return;
    case 'iglesia':
      navegar('Inicio', { screen: 'Iglesia', params: { ...porSeguir(id), ...volverA } });
  }
}

/** Abre en blanco lo que se ha elegido en el «+» o en Inicio. Al cerrarlo se sigue donde se estaba. */
function crear(
  navegar: NavigationProp<PestanasParamList>['navigate'],
  que: DelMenu,
  desde: { readonly pestana: keyof PestanasParamList; readonly pantalla: string | undefined },
): void {
  const volverA = desde.pestana === 'Inicio' ? {} : { volverA: desde.pestana };
  const parametros = (destino: string, clave: string = CLAVE_NUEVO): ParametrosDeEscritura => ({
    // Desde su propia lista se vuelve a ella, que ya es lo que hace al cerrarse.
    porSeguir: {
      clave,
      ...(desde.pantalla === destino ? {} : { regresar: true as const }),
    },
    ...(desde.pestana === destino ? {} : volverA),
  });
  switch (que) {
    case 'agenda':
      navegar('Agenda', parametros('Agenda'));
      return;
    case 'peticion':
      navegar('Oracion', parametros('Oracion'));
      return;
    case 'persona':
      navegar('Inicio', { screen: 'Personas', params: parametros('Personas') });
      return;
    case 'predicacion':
      navegar('Inicio', { screen: 'Predicaciones', params: parametros('Predicaciones') });
      return;
    case 'diario':
      navegar('Inicio', { screen: 'Diario', params: parametros('Diario') });
      return;
    case 'habito':
      navegar('Inicio', { screen: 'Habitos', params: parametros('Habitos') });
      return;
    case 'meta':
      navegar('Inicio', { screen: 'Metas', params: parametros('Metas') });
      return;
    case 'plan':
      navegar('Inicio', { screen: 'Planes', params: parametros('Planes') });
      return;
    case 'finanzas':
      // El módulo, y no un formulario: por donde estuviera, o por sus primeros pasos.
      navegar('Inicio', { screen: 'Finanzas', params: volverA });
      return;
    case 'gasto':
    case 'ingreso':
      navegar('Inicio', {
        screen: 'Finanzas',
        params: parametros('Finanzas', claveDe('movimiento', { como: que })),
      });
      return;
    case 'recuerdo':
      navegar('Inicio', { screen: 'Memorial', params: parametros('Memorial') });
      return;
    case 'sermon':
      navegar('Inicio', { screen: 'Sermones', params: parametros('Sermones') });
  }
}

/**
 * Lleva a donde señalaba un aviso. Debajo queda la portada, para poder volver.
 *
 * Va encima de lo que hubiera abierto en Inicio, sin cerrarlo: puede haber algo a
 * medio escribir.
 */
function abrirAviso(
  navegar: NavigationProp<PestanasParamList>['navigate'],
  { junto, ...tocado }: AvisoTocado,
): void {
  if (junto === undefined) abrirLoSenalado(navegar, tocado);
  else navegar('Inicio', { screen: 'VariosAvisos', params: { junto } });
}

/** `como`: si al cerrarlo se vuelve a donde se estaba. */
function abrirLoSenalado(
  navegar: NavigationProp<PestanasParamList>['navigate'],
  { ruta, entidadId, dia }: LoSenalado,
  como: Pick<PorSeguir, 'regresar'> = {},
): void {
  switch (ruta) {
    case 'Inicio':
    case 'Biblia':
      navegar(ruta);
      return;
    case 'Oracion':
      navegar(ruta, { porSeguir: { clave: entidadId, ...como } });
      return;
    case 'Agenda':
      navegar(ruta, {
        porSeguir: {
          clave: claveDelAviso(entidadId),
          ...como,
          ...(dia === undefined ? {} : { dia }),
        },
      });
      return;
    case 'Finanzas':
      navegar('Inicio', {
        screen: ruta,
        params: {
          porSeguir: { clave: entidadId, ...como, ...(dia === undefined ? {} : { dia }) },
        },
      });
      return;
    case 'Habitos':
    case 'Iglesia':
    case 'Personas':
    case 'Planes':
    case 'Predicaciones':
      navegar('Inicio', { screen: ruta, params: { porSeguir: { clave: entidadId, ...como } } });
      return;
    case 'Sermones':
      navegar('Inicio', {
        screen: ruta,
        params: { porSeguir: { clave: claveDeAccion(entidadId), ...como } },
      });
      return;
    default:
      navegar('Inicio', { screen: ruta });
  }
}

/**
 * Pila de la pestaña Inicio. Los módulos secundarios cuelgan de aquí, nunca a
 * más de tres niveles de profundidad (Documento 10).
 */
function NavegacionInicio({
  perfil,
}: {
  readonly perfil: Pick<
    PropsPerfilContenedor,
    'alCerrarSesion' | 'alCambiarContrasena' | 'cambioDeCorreo'
  >;
}) {
  const { t } = useTranslation();
  return (
    <PilaInicio.Navigator
      // Todo lo que cuelga de la portada se puede cerrar (Documento 10: «nunca
      // dejar al usuario sin una forma clara de regresar»).
      screenLayout={({ children, route, navigation, options }) => {
        // Por dentro de las dos: con su color, y pudiendo volver.
        const pantalla = (
          <RescateDePantalla titulo={options.title} pedido={route.params}>
            {children}
          </RescateDePantalla>
        );
        return (
          <ProveedorTono tono={TONOS[route.name]} conOla={CON_OLA.has(route.name)}>
            {route.name === 'Portada' ? (
              pantalla
            ) : (
              <ProveedorVolver alVolver={() => cerrar(navigation, route.params)}>
                {pantalla}
              </ProveedorVolver>
            )}
          </ProveedorTono>
        );
      }}
      // Deslizar deja en la portada, y desde otra pestaña no se estaba en ella.
      screenOptions={({ route }) => ({ gestureEnabled: deDondeVino(route.params) === undefined })}
    >
      <PilaInicio.Screen name="Portada" options={{ headerShown: false }}>
        {({ navigation }) => (
          <InicioContenedor
            alAbrirDelDia={(renglon) => {
              const pestanas = pestanasDe(navigation);
              if (pestanas !== undefined) abrirDelDia(pestanas.navigate, renglon, false);
            }}
            alVerAgenda={() => pestanasDe(navigation)?.navigate('Agenda')}
            alAbrirPersona={(id) => abrirPersona(navigation, id)}
            alOrganizar={(clave) =>
              abrirEnSuModulo(navigation, { tipo: 'agenda_plans', clave }, { regresar: true })
            }
            alIrA={(pestana) => pestanasDe(navigation)?.navigate(pestana)}
            alAbrirProgreso={() => navigation.navigate('Progreso')}
            alAbrirMetas={(clave) =>
              clave === undefined ? navigation.navigate('Metas') : abrirMeta(navigation, clave)
            }
            alAbrirPerfil={() => navigation.navigate('Perfil')}
            alAbrirPorDecidir={() => navigation.navigate('PorDecidir')}
            alAbrirPulso={(elegido) =>
              navigation.navigate('Pulso', elegido === undefined ? undefined : { elegido })
            }
            alBuscar={() => navigation.navigate('Busqueda')}
            alAbrir={(modulo) => abrirModulo(navigation, modulo)}
            alExplorar={() => navigation.navigate('Explorar')}
            alPersonalizar={() => navigation.navigate('MiInicio')}
            alCambiarAccesos={() => navigation.navigate('Accesos')}
            alApuntar={(que) => {
              const pestanas = pestanasDe(navigation);
              if (pestanas === undefined) return;
              crear(pestanas.navigate, que, { pestana: 'Inicio', pantalla: 'Portada' });
            }}
            alComenzar={(desde) =>
              navigation.navigate('Camino', desde === undefined ? undefined : { desde })
            }
            alReflexionar={(que) => reflexionarSobre(navigation, que)}
            alSeguir={(pendiente) => abrirEnSuModulo(navigation, pendiente, { escribir: true })}
            alLeer={({ lugar, versiculo }) =>
              abrirDesdeAqui(navigation, { a: 'pasaje', ...lugar, versiculo })
            }
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Camino" options={{ title: t('camino.titulo'), headerShown: false }}>
        {({ route, navigation }) => (
          <CaminoContenedor
            {...route.params}
            alCerrar={() => navigation.goBack()}
            alLeerDelPlan={(clave, capitulo) => leerDelPlan(navigation, clave, capitulo)}
            alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
            alAbrirPersona={(id) => abrirPersona(navigation, id)}
            alAbrirPersonas={() => abrirModulo(navigation, 'personas')}
            alAbrirMeta={(id) => abrirMeta(navigation, id)}
            alAbrirDelDia={(renglon) => {
              const pestanas = pestanasDe(navigation);
              if (pestanas !== undefined) abrirDelDia(pestanas.navigate, renglon, false);
            }}
            alAbrirEntrada={(id) => abrirEntrada(navigation, id)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Reflexion"
        options={{ title: t('reflexion.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => {
          // La que no se entiende no llega aquí: se abre en el diario.
          const que = leerClaveDeReflexion(route.params.porSeguir.clave);
          return que === null ? null : (
            <ReflexionContenedor
              que={que}
              resumen={que.de === 'semana' ? <LoVividoEstosDias /> : undefined}
              alTerminar={() => cerrar(navigation, route.params)}
              alAbrirEntrada={(id) => abrirEntrada(navigation, id)}
            />
          );
        }}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Explorar"
        options={{ title: t('explorar.titulo'), headerShown: false }}
      >
        {({ navigation }) => (
          <ExplorarContenedor
            alAbrir={(modulo) => abrirModulo(navigation, modulo)}
            alBuscar={() => navigation.navigate('Busqueda')}
            alPersonalizar={() => navigation.navigate('MiInicio')}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="MiInicio"
        options={{ title: t('miInicio.titulo'), headerShown: false }}
      >
        {({ navigation }) => (
          <MiInicioContenedor alAbrirAccesos={() => navigation.navigate('Accesos')} />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Accesos"
        component={AccesosContenedor}
        options={{ title: t('inicio.accesos.titulo'), headerShown: false }}
      />
      <PilaInicio.Screen
        name="Busqueda"
        options={{ title: t('busqueda.titulo'), headerShown: false }}
      >
        {({ navigation, route }) => (
          <BusquedaContenedor
            {...(deDondeVino(route.params) === 'Biblia' ? { donde: 'notas' } : {})}
            alAbrir={(destino) => abrirDesdeAqui(navigation, destino)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Personas"
        options={{ title: t('personas.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => {
          const abrir = (pestana: 'Agenda' | 'Oracion', clave: string, con?: string) =>
            pestanasDe(navigation)?.navigate(pestana, {
              porSeguir: { clave, regresar: true, ...(con === undefined ? {} : { con }) },
            });
          return (
            <PersonasContenedor
              porSeguir={route.params?.porSeguir}
              alRegresar={() => cerrar(navigation, route.params)}
              alBuscar={() => navigation.navigate('Busqueda')}
              alAbrirDeLaAgenda={(clave) => abrir('Agenda', clave)}
              alAbrirOracion={(id) => abrir('Oracion', id)}
              alProponerCita={(nombre) => abrir('Agenda', CLAVE_NUEVO, nombre)}
              alAnotarCharla={(nombre) => abrir('Agenda', CHARLA_NUEVA, nombre)}
              alPedirOracion={(nombre) => abrir('Oracion', CLAVE_NUEVO, nombre)}
              alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
              alAbrirMiProceso={() => navigation.navigate('MiProceso')}
            />
          );
        }}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="MiProceso"
        options={{ title: t('miProceso.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <MiProcesoContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Predicaciones"
        options={{ title: t('predicaciones.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <PredicacionesContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alBuscar={() => navigation.navigate('Busqueda')}
            alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
            // Lo que nace de haberla dado. Al cerrarlo se vuelve a ella.
            alCitar={() =>
              pestanasDe(navigation)?.navigate('Agenda', {
                porSeguir: { clave: CLAVE_NUEVO, regresar: true },
              })
            }
            alAbrirCita={(clave) =>
              pestanasDe(navigation)?.navigate('Agenda', { porSeguir: { clave, regresar: true } })
            }
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Diario" options={{ title: t('diario.titulo'), headerShown: false }}>
        {({ route, navigation }) => (
          <DiarioContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alBuscar={() => navigation.navigate('Busqueda')}
            alAbrirSermon={(clave) =>
              navigation.navigate(
                'Sermones',
                clave === null ? undefined : { porSeguir: { clave, regresar: true } },
              )
            }
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Habitos"
        options={{ title: t('habitos.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <HabitosContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alAbrirBiblia={() => pestanasDe(navigation)?.navigate('Biblia')}
            alVerAgenda={() => pestanasDe(navigation)?.navigate('Agenda')}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Metas" options={{ title: t('metas.titulo'), headerShown: false }}>
        {({ route, navigation }) => (
          <MetasContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alIrA={(clase, id) => irAHacerlo(navigation, clase, id)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Finanzas"
        options={{ title: t('finanzas.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <FinanzasContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            afuera={(destino) => salirDeFinanzas(navigation, destino)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Biblioteca"
        options={{ title: t('biblioteca.titulo'), headerShown: false }}
      >
        {({ navigation }) => (
          <BibliotecaContenedor
            alAbrir={(original) => abrirEnSuModulo(navigation, original, { regresar: true })}
            alBuscar={() => navigation.navigate('Busqueda')}
            alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
            alEscribir={() =>
              navigation.navigate('Diario', {
                porSeguir: { clave: CLAVE_NUEVO, regresar: true },
              })
            }
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Memorial"
        options={{ title: t('memorial.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <MemorialContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Iglesia"
        // Un evento se abre encima de lo que hubiera: podría haber un grupo a medio escribir.
        getId={({ params }) => params?.porSeguir?.clave}
        options={{ title: t('iglesia.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <IglesiaContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alAbrirMiProceso={(id) =>
              navigation.navigate('MiProceso', { porSeguir: { clave: id, regresar: true } })
            }
            alLlevarSuProceso={(id) =>
              navigation.navigate('Personas', {
                porSeguir: { clave: claveDeEnlazar(id), regresar: true },
              })
            }
            lecturaDe={(grupoId, enSuTarjeta) => (
              <LecturaDeUnGrupo
                grupoId={grupoId}
                enSuTarjeta={enSuTarjeta}
                alAbrir={(destino) =>
                  navigation.navigate('Planes', {
                    porSeguir: { clave: claveDelGrupo(escribirDestino(destino)), regresar: true },
                  })
                }
              />
            )}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Sermones"
        options={{ title: t('sermones.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <SermonesContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alBuscar={() => navigation.navigate('Busqueda')}
            alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Pulso" options={{ title: t('pulso.titulo'), headerShown: false }}>
        {({ route, navigation }) => (
          <PulsoConCamino
            {...route.params}
            alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)}
            alApuntarPaso={(tarea) => apuntarTarea(navigation, tarea)}
            alEscribir={() => abrirEntrada(navigation, CLAVE_NUEVO)}
            alAbrirMiProceso={() => navigation.navigate('MiProceso')}
            alTerminar={() => cerrar(navigation, route.params)}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Planes" options={{ title: t('planes.titulo'), headerShown: false }}>
        {({ route, navigation }) => (
          <PlanesContenedor
            porSeguir={route.params?.porSeguir}
            alRegresar={() => cerrar(navigation, route.params)}
            alLeer={(pasaje, lectura?: string) =>
              leerPasaje(pestanasDe(navigation), pasaje, { lectura })
            }
            alIrALaIglesia={() => navigation.navigate('Iglesia')}
            alAbrirEnLaAgenda={(clave, dia) =>
              abrirEnSuModulo(navigation, { tipo: 'agenda_items', clave }, { dia, regresar: true })
            }
            alApuntar={({ accion, ...mas }) => apuntarTarea(navigation, accion, mas)}
            alAbrirSitio={(sitio) => hacerLoDelPlan(navigation, sitio)}
            alCrearHabito={(idea) =>
              navigation.navigate('Habitos', {
                porSeguir: { clave: CLAVE_NUEVO, idea, regresar: true },
              })
            }
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen name="Acompanante" options={{ title: t('ia.titulo'), headerShown: false }}>
        {({ navigation }) => (
          <IaContenedor alLeer={(pasaje) => leerPasaje(pestanasDe(navigation), pasaje)} />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="PorDecidir"
        component={PorDecidirContenedor}
        options={{ title: t('porDecidir.titulo'), headerShown: false }}
      />
      <PilaInicio.Screen name="Perfil" options={{ title: t('perfil.titulo'), headerShown: false }}>
        {({ navigation }) => (
          <PerfilContenedor
            {...perfil}
            alAbrirProgreso={() => navigation.navigate('Progreso')}
            alAbrirMiProceso={() => navigation.navigate('MiProceso')}
            alAbrirMiInicio={() => navigation.navigate('MiInicio')}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Progreso"
        options={{ title: t('progreso.titulo'), headerShown: false }}
      >
        {({ navigation }) => (
          <ProgresoContenedor
            alAbrir={(que) => abrirLoHecho(navigation, que)}
            alVerMetas={() => navigation.navigate('Metas')}
            alAbrirMeta={(id) => abrirMeta(navigation, id)}
            alPonerMeta={() => abrirMeta(navigation, CLAVE_NUEVO)}
            alLeerDelPlan={(clave, capitulo) => leerDelPlan(navigation, clave, capitulo)}
            alAbrirPersona={(id) => abrirPersona(navigation, id)}
            alApuntarPaso={() => apuntarTarea(navigation, '')}
            alReflexionar={() => reflexionarSobre(navigation, { de: 'semana' })}
            alAbrirEntrada={(id) => abrirEntrada(navigation, id)}
            alVolver={() => navigation.goBack()}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="VariosAvisos"
        options={{ title: t('variosAvisos.titulo'), headerShown: false }}
      >
        {({ route, navigation }) => (
          <VariosAvisosContenedor
            junto={route.params.junto}
            alAbrir={(uno) => {
              const pestanas = pestanasDe(navigation);
              if (pestanas !== undefined) {
                abrirLoSenalado(pestanas.navigate, uno, { regresar: true });
              }
            }}
          />
        )}
      </PilaInicio.Screen>
      <PilaInicio.Screen
        name="Avisos"
        component={AvisosDesdeFuera}
        options={{ title: t('perfil.ajustes.titulo'), headerShown: false }}
      />
    </PilaInicio.Navigator>
  );
}

export interface PropsNavegacionRaiz {
  /** Cerrar sesión vive en el arranque: es quien descarta las claves. */
  readonly alCerrarSesion?: PropsPerfilContenedor['alCerrarSesion'];
  readonly alCambiarContrasena: PropsPerfilContenedor['alCambiarContrasena'];
  readonly cambioDeCorreo: PropsPerfilContenedor['cambioDeCorreo'];
  /** El aviso que se ha tocado, cuando ya se puede abrir. */
  readonly avisoPorAbrir: AvisoPorAbrir;
}

export function NavegacionRaiz({
  alCerrarSesion,
  alCambiarContrasena,
  cambioDeCorreo,
  avisoPorAbrir: { tocado, alAbrirlo },
}: PropsNavegacionRaiz) {
  const tema = useTema();
  const { t } = useTranslation();
  const analitica = useAnalitica();
  const navegacion = useNavigationContainerRef<PestanasParamList>();
  const [montada, setMontada] = useState(false);

  useEffect(() => {
    if (tocado === null || !montada) return;
    alAbrirlo();
    abrirAviso(navegacion.navigate, tocado);
  }, [tocado, montada, alAbrirlo, navegacion]);

  // Lo que se estaba dando cuando se cerró la aplicación.
  useSeguirEnElPulpito(montada, (id) =>
    navegacion.navigate('Inicio', {
      screen: 'Predicaciones',
      params: { porSeguir: { clave: claveDelPulpito(id) } },
    }),
  );

  /**
   * Cuenta la pantalla abierta.
   *
   * Aquí y en ningún otro sitio: es el único punto por el que pasan todas las
   * navegaciones, y repartirlo por las pantallas acabaría con unas contadas y
   * otras no. Se manda **el nombre de la pantalla y nada más** —lo que el
   * Documento 14 llama «pantallas abiertas de forma agregada»—; una ruta que
   * no esté en la tabla no se cuenta, que es el valor seguro.
   */
  const contarPantalla = () => {
    const pantalla = pantallaDeRuta(navegacion.getCurrentRoute()?.name);
    if (pantalla === null || analitica === null) return;
    void analitica.registrar({ tipo: 'pantalla.abierta', pantalla });
  };

  /** Encima de lo que haya, sin cerrarlo: quien lo pide está escribiendo algo. */
  const irAAvisos = () => {
    const raiz = navegacion.getRootState();
    const pestana = raiz?.routes[raiz.index]?.name as keyof PestanasParamList | undefined;
    navegacion.navigate('Inicio', {
      screen: 'Avisos',
      params: pestana === undefined || pestana === 'Inicio' ? undefined : { volverA: pestana },
    });
  };

  const temaNavegacion = {
    ...(tema.esOscuro ? DarkTheme : DefaultTheme),
    colors: {
      ...(tema.esOscuro ? DarkTheme : DefaultTheme).colors,
      background: tema.colores.fondo,
      card: tema.colores.fondoElevado,
      text: tema.colores.textoPrincipal,
      primary: tema.colores.acento,
      border: tema.colores.separador,
    },
  };

  return (
    <NavigationContainer
      ref={navegacion}
      theme={temaNavegacion}
      onReady={() => setMontada(true)}
      onStateChange={contarPantalla}
    >
      <ProveedorIrAAvisos value={irAAvisos}>
        <Pestanas.Navigator
          tabBar={(props) => (
            <BarraDePestanas
              {...props}
              alCrear={(que, pestana) =>
                crear(navegacion.navigate, que, {
                  pestana,
                  pantalla: navegacion.getCurrentRoute()?.name,
                })
              }
            />
          )}
          screenOptions={{
            headerShown: false,
            // Lo que ocupa: la pantalla lo deja libre debajo.
            tabBarStyle: { height: BARRA_PESTANAS.alto },
          }}
          // Una pestaña que falla no se lleva las otras ni la barra.
          screenLayout={({ children, route, options }) => (
            <RescateDePantalla titulo={options.title} pedido={route.params}>
              {children}
            </RescateDePantalla>
          )}
        >
          <Pestanas.Screen name="Inicio" options={{ title: t('navegacion.inicio') }}>
            {() => (
              <NavegacionInicio
                perfil={{
                  alCambiarContrasena,
                  cambioDeCorreo,
                  ...(alCerrarSesion === undefined ? {} : { alCerrarSesion }),
                }}
              />
            )}
          </Pestanas.Screen>
          <Pestanas.Screen name="Agenda" options={{ title: t('navegacion.agenda') }}>
            {({ route, navigation }) => (
              <ProveedorTono tono="azul">
                <AgendaContenedor
                  porSeguir={route.params?.porSeguir}
                  alRegresar={() => navigation.navigate(route.params?.volverA ?? 'Inicio')}
                  alBuscar={() =>
                    navigation.navigate('Inicio', {
                      screen: 'Busqueda',
                      params: { volverA: 'Agenda' },
                    })
                  }
                  alAbrirFuera={(renglon) => abrirDelDia(navigation.navigate, renglon, true)}
                  alAbrirPersonas={() =>
                    navigation.navigate('Inicio', {
                      screen: 'Personas',
                      params: { volverA: 'Agenda' },
                    })
                  }
                  alAbrirPersona={(clave) =>
                    navigation.navigate('Inicio', {
                      screen: 'Personas',
                      params: { porSeguir: { clave, regresar: true }, volverA: 'Agenda' },
                    })
                  }
                  alAbrirPredicaciones={() =>
                    navigation.navigate('Inicio', {
                      screen: 'Predicaciones',
                      params: { volverA: 'Agenda' },
                    })
                  }
                />
              </ProveedorTono>
            )}
          </Pestanas.Screen>
          <Pestanas.Screen name="Biblia" options={{ title: t('navegacion.biblia') }}>
            {({ route, navigation }) => (
              <ProveedorTono tono="marino">
                <PestanaBiblia
                  porSeguir={route.params?.porSeguir}
                  alRegresar={() => navigation.navigate(route.params?.volverA ?? 'Inicio')}
                  alBuscar={() =>
                    navigation.navigate('Inicio', {
                      screen: 'Busqueda',
                      params: { volverA: 'Biblia' },
                    })
                  }
                  alAbrirPlan={(clave, deEl) => {
                    // Se leía por el camino de hoy: se sigue por él, y no por lo que viene del plan.
                    if (deEl && delanteEnInicio(navigation.getState())?.name === 'Camino') {
                      navigation.navigate('Inicio');
                      return;
                    }
                    const { regresar, volverA } = deEl
                      ? vueltaDePlanes(navigation.getState())
                      : { regresar: true as const, volverA: 'Biblia' as const };
                    navigation.navigate('Inicio', {
                      screen: 'Planes',
                      params: {
                        porSeguir: { clave, ...(regresar === undefined ? {} : { regresar }) },
                        ...(volverA === undefined ? {} : { volverA }),
                      },
                    });
                  }}
                />
              </ProveedorTono>
            )}
          </Pestanas.Screen>
          <Pestanas.Screen name="Oracion" options={{ title: t('navegacion.oracion') }}>
            {({ route, navigation }) => (
              <ProveedorTono tono="arcilla">
                <PantallaOracion
                  porSeguir={route.params?.porSeguir}
                  alRegresar={() => navigation.navigate(route.params?.volverA ?? 'Inicio')}
                  alLeer={(pasaje) => leerPasaje(navigation, pasaje, { volverA: 'Oracion' })}
                  alBuscar={() =>
                    navigation.navigate('Inicio', {
                      screen: 'Busqueda',
                      params: { volverA: 'Oracion' },
                    })
                  }
                  alVerMemorial={() =>
                    navigation.navigate('Inicio', {
                      screen: 'Memorial',
                      params: { volverA: 'Oracion' },
                    })
                  }
                />
              </ProveedorTono>
            )}
          </Pestanas.Screen>
        </Pestanas.Navigator>
      </ProveedorIrAAvisos>
    </NavigationContainer>
  );
}
