// Puente entre las pantallas de «Organizar mi tiempo» y lo que se guarda de ellas: el horario,
// las semanas preparadas y lo que más importa de cada día.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import type { Lectura } from '@shared/services/contenido/repositorioCifrado';
import { generarUuidConClave } from '@shared/services/crypto/aleatoriedad';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import {
  esquemaFoto,
  HORARIO_SUPUESTO,
  MI_INICIO_SUPUESTO,
  SIN_RETRATO,
  type ContenidoDiaPreparado,
  type ContenidoHorario,
  type ContenidoMiInicio,
  type ContenidoOrganizacion,
  type ContenidoSemana,
} from '../models/organizacion';
import {
  crearRepositorioOrganizacion,
  type RepositorioOrganizacion,
} from '../repositories/repositorioOrganizacion';
import {
  deshacerTodo,
  guardarTodo,
  type LoGuardado,
  type PorGuardar,
} from '../use-cases/organizar/gestionOrganizar';
import type { Ahora, Donde } from '../use-cases/organizar/huecos';
import { reunirDias, type LoQueHay } from '../use-cases/reunirDias';
import { decirDeQueEs } from '../use-cases/ver/deQueEs';
import { EN_FILA, useRefrescarEncuentros } from './useEncuentros';
import { clavesDeAgenda, useRepositorioAgenda } from './useRepositorioAgenda';

export function useRepositorioOrganizacion(): RepositorioOrganizacion {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioOrganizacion({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('agenda'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export interface Organizado {
  /** El suyo, o el que vale mientras no diga otro. */
  readonly horario: ContenidoHorario;
  /** Ya ha dicho el suyo. */
  readonly conHorario: boolean;
  /** Las preparadas, y las que dijo que no, por su lunes. */
  readonly semanas: ReadonlyMap<string, ContenidoSemana>;
  /** Por su fecha. */
  readonly dias: ReadonlyMap<string, ContenidoDiaPreparado>;
  /** Cómo quiere que le acompañe Inicio, o lo que vale mientras no lo diga. */
  readonly inicio: ContenidoMiInicio;
  /** Su foto, en base64. `null` si no tiene, o mientras se abre. */
  readonly retrato: string | null;
  readonly ilegibles: number;
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
}

const NINGUNO: readonly never[] = [];

export function useOrganizado(): Organizado {
  const repositorio = useRepositorioOrganizacion();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeAgenda.organizacion(usuarioId);
  const lectura = useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoOrganizacion>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
  });
  const todos = lectura.data?.todos ?? NINGUNO;
  const suyo = useMemo(() => {
    const semanas = new Map<string, ContenidoSemana>();
    const dias = new Map<string, ContenidoDiaPreparado>();
    let horario: ContenidoHorario | null = null;
    let inicio: ContenidoMiInicio = MI_INICIO_SUPUESTO;
    let retrato: string | null = null;
    for (const uno of todos) {
      if (uno.clase === 'horario') horario = uno;
      else if (uno.clase === 'inicio') inicio = uno;
      else if (uno.clase === 'retrato') retrato = uno.foto;
      else if (uno.clase === 'semana') semanas.set(uno.lunes, uno);
      else dias.set(uno.dia, uno);
    }
    return {
      horario: horario ?? HORARIO_SUPUESTO,
      conHorario: horario !== null,
      semanas,
      dias,
      inicio,
      retrato,
    };
  }, [todos]);
  return {
    ...suyo,
    ilegibles: lectura.data?.ilegibles ?? 0,
    cargando: lectura.isPending,
    sinCargar: cargaFallida(lectura),
  };
}

function useRefresco(): () => Promise<void> {
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: clavesDeAgenda.organizacion(usuarioId) });
}

type SinClase<C> = Partial<Omit<C, 'clase'>>;

/** Cambia del horario solo lo que se diga. */
export function useGuardarHorario() {
  const repositorio = useRepositorioOrganizacion();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: (cambio: SinClase<ContenidoHorario>) =>
      repositorio.cambiar(HORARIO_SUPUESTO, (suyo) => ({ ...suyo, ...cambio })),
    onSuccess: refrescar,
  });
}

/** Cambia de «Mi Inicio» solo lo que se diga. */
export function useCambiarMiInicio() {
  const repositorio = useRepositorioOrganizacion();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: (cambio: SinClase<ContenidoMiInicio>) =>
      repositorio.cambiar(MI_INICIO_SUPUESTO, (suyo) => ({ ...suyo, ...cambio })),
    onSuccess: refrescar,
  });
}

/** Pone una foto, o la quita con `null`. La de antes no se guarda en ningún sitio. */
export function useGuardarRetrato() {
  const repositorio = useRepositorioOrganizacion();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: async (foto: string | null) =>
      repositorio.cambiar(SIN_RETRATO, (suyo) => ({
        ...suyo,
        // Una que no valga se leería como ninguna, y se llevaría por delante la que hay.
        foto: foto === null ? null : esquemaFoto.parse(foto),
      })),
    onSuccess: refrescar,
    gcTime: 0,
  });
}

const semanaDe = (lunes: string): ContenidoSemana => ({
  clase: 'semana',
  lunes,
  preparadaEl: null,
  apuntes: [],
});

/** Esta semana no: no se vuelve a ofrecer. Prepararla más tarde sigue siendo posible. */
export function useDejarLaSemana() {
  const repositorio = useRepositorioOrganizacion();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: (lunes: string) => repositorio.cambiar(semanaDe(lunes), (suya) => suya),
    onSuccess: refrescar,
  });
}

type LoDeUnDia = SinClase<Omit<ContenidoDiaPreparado, 'dia'>>;

export interface CambioDeDia {
  readonly dia: string;
  /** Con función, si depende de lo que haya: dos toques seguidos no se pisan. */
  readonly cambio: LoDeUnDia | ((suyo: ContenidoDiaPreparado) => LoDeUnDia);
}

/** Lo que más importa de un día, y si ya se preparó o se repasó. */
export function useCambiarDia() {
  const repositorio = useRepositorioOrganizacion();
  const refrescar = useRefresco();
  return useMutation({
    mutationFn: ({ dia, cambio }: CambioDeDia) =>
      repositorio.cambiar<ContenidoDiaPreparado>(
        { clase: 'dia', dia, importantes: [], preparado: false, repasado: false },
        (suyo) => ({ ...suyo, ...(typeof cambio === 'function' ? cambio(suyo) : cambio) }),
      ),
    onSuccess: refrescar,
  });
}

export interface DeUnaVez {
  /** Una por cada vez que se organiza: con ella, repetir lo que se cortó no repite nada. */
  readonly vez: string;
  readonly porGuardar: readonly PorGuardar[];
  /** El lunes de la semana que se prepara, si es eso lo que se hace. */
  readonly lunes?: string;
  readonly hoy: string;
}

/** Lo que se acaba de hacer. Con esto se deshace. */
export interface Hecho extends LoGuardado {
  /** De una semana, cómo estaba antes de prepararla. */
  readonly semana: { readonly lunes: string; readonly preparadaEl: string | null } | null;
}

/** Guarda muchas cosas en un toque. Si se corta, volver a pulsar termina lo que faltaba. */
export function useGuardarTodo() {
  const agenda = useRepositorioAgenda();
  const repositorio = useRepositorioOrganizacion();
  const refrescar = useRefrescarEncuentros();
  return useMutation({
    scope: EN_FILA,
    mutationFn: async ({ vez, porGuardar, lunes, hoy }: DeUnaVez): Promise<Hecho> => {
      const hecho = await guardarTodo(agenda, porGuardar, (clave) =>
        generarUuidConClave(clavesDerivadas().claveHash, `agenda/${vez}/${clave}`),
      );
      if (lunes === undefined) return { ...hecho, semana: null };
      let preparadaEl: string | null = null;
      await repositorio.cambiar(semanaDe(lunes), (suya) => {
        preparadaEl = suya.preparadaEl;
        const apuntes = [...new Set([...suya.apuntes, ...hecho.nuevos])];
        return { ...suya, preparadaEl: hoy, apuntes };
      });
      return { ...hecho, semana: { lunes, preparadaEl } };
    },
    // Se espera, también si falla a medias: se enseña lo que haya quedado.
    onSettled: refrescar,
  });
}

export function useDeshacerTodo() {
  const agenda = useRepositorioAgenda();
  const repositorio = useRepositorioOrganizacion();
  const refrescar = useRefrescarEncuentros();
  return useMutation({
    scope: EN_FILA,
    mutationFn: async ({ semana, ...hecho }: Hecho) => {
      await deshacerTodo(agenda, hecho);
      if (semana === null) return;
      await repositorio.cambiar(semanaDe(semana.lunes), (suya) => ({
        ...suya,
        preparadaEl: semana.preparadaEl,
        apuntes: suya.apuntes.filter((id) => !hecho.nuevos.includes(id)),
      }));
    },
    onSettled: refrescar,
  });
}

/** De qué parte de la vida es algo que no lo decía. */
export function useDecirDeQueEs() {
  const agenda = useRepositorioAgenda();
  const refrescar = useRefrescarEncuentros();
  return useMutation({
    scope: EN_FILA,
    mutationFn: (cual: Parameters<typeof decirDeQueEs>[1]) => decirDeQueEs(agenda, cual),
    onSettled: refrescar,
  });
}

/** Lo que hace falta para buscar sitio entre dos días, contando con lo que acabe de madrugada. */
export function useDonde(
  hay: LoQueHay,
  horario: ContenidoHorario,
  { hoy, ahora }: Ahora,
  { desde, hasta }: { readonly desde: string; readonly hasta: string },
): Donde {
  const dias = useMemo(
    () => reunirDias(hay, { desde: moverDia(desde, -1), hasta, hoy }),
    [hay, desde, hasta, hoy],
  );
  return useMemo(() => ({ dias, horario, cuando: { hoy, ahora } }), [dias, horario, hoy, ahora]);
}
