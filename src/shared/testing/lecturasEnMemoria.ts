// Las lecturas en grupo del servidor, sin red. Para las pruebas.
//
// Hace lo justo de lo que hacen las migraciones 0038, 0044, 0049 y 0050, que tienen las suyas en SQL:
// quién ve qué, con qué motivo se dice que no, y que repetir no cambia nada.
import { ErrorApp } from '@shared/errores/erroresApp';
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import type { CopiaSellada, Motivo } from '@shared/services/supabase/repositorioComparticion';
import {
  MAXIMO_DE_DESCANSOS,
  MAXIMO_DE_LECTURAS_ORGANIZADAS,
  MAXIMO_SIN_IGLESIA,
  type Animo,
  type FichaDeLectura,
  type RepositorioLecturaEnGrupo,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';

import { errorDeRed, LIDERAN, type crearIglesiaEnMemoria } from './iglesiaEnMemoria';

type Iglesia = ReturnType<typeof crearIglesiaEnMemoria>;
type Editable<T> = { -readonly [K in keyof T]: T[K] };

type Fila = Editable<
  Omit<FichaDeLectura, 'personas' | 'participo' | 'comparto' | 'puedoRetirarla' | 'objetivos'>
>;

interface Copia extends Editable<Omit<CopiaSellada, 'destinatarioId'>> {
  readonly id: string;
  readonly lecturaId: string;
  readonly numero: number;
  readonly de: string;
  readonly para: string;
  enviadoEn: string;
}

/** Como lo dice PostgREST: un estado, y en el contexto el código que puso la función. */
const dice = (codigoPostgrest: string): ErrorApp =>
  new ErrorApp({
    codigo: codigoPostgrest === 'PGRST202' ? 'REST_404' : 'REST_400',
    categoria: 'servidor',
    claveMensaje: 'errores.servidor',
    puedeReintentarse: false,
    contexto: { codigoPostgrest },
  });

/** `fn_semanas_de_lectura`, que es la misma cuenta que la de la aplicación. */
const cuantasSemanas = (lecturas: number, deCuantas: number): number =>
  Math.max(1, Math.round(lecturas / deCuantas));

/** Cuántas le tocan al grupo hasta ese día, contándolo. */
function lecturasHasta({ empieza, dias, descansos }: Fila, hasta: string): number {
  let cuantas = 0;
  for (let dia = empieza; dia <= hasta; dia = moverDia(dia, 1)) {
    const descansan = descansos.some((uno) => uno.desde <= dia && dia <= uno.hasta);
    if (dias.includes(diaDeLaSemanaDe(dia)) && !descansan) cuantas += 1;
  }
  return cuantas;
}

export function crearLecturasEnMemoria(memoria: Iglesia) {
  let cuenta = 0;
  const datos = {
    lecturas: [] as Fila[],
    /** Quién está en cuál, y si comparte. En el orden en que se unió. */
    personas: [] as {
      lecturaId: string;
      usuarioId: string;
      comparto: boolean;
      desde: string;
      /** El que ha elegido, en las que no son de una iglesia. */
      nombre: string | null;
    }[],
    marcas: [] as {
      lecturaId: string;
      usuarioId: string;
      numero: number;
      leida: string;
      animo: Animo | null;
    }[],
    copias: [] as Copia[],
    quitadas: new Set<string>(),
    objetivos: [] as { id: string; lecturaId: string; semana: number; texto: string; de: string }[],
    cumplidos: [] as { lecturaId: string; usuarioId: string; semana: number }[],
    avisos: [] as { readonly de: string; readonly sobre: string; readonly motivo: Motivo }[],
    /**
     * Cómo está la conexión, y si el servidor ya sabe de esto. `sinObjetivos`: sin la 0049.
     * `soloDeIglesia`: sin la 0050.
     */
    red: 'bien' as 'bien' | 'cortada' | 'sinMigracion' | 'sinObjetivos' | 'soloDeIglesia',
  };

  const miembro = (yo: string, iglesiaId: string | null) =>
    memoria.datos.membresias.find(
      (una) =>
        una.user_id === yo && una.church_id === iglesiaId && una.membership_status === 'active',
    );
  const lidera = (yo: string, iglesiaId: string | null): boolean =>
    LIDERAN.includes(miembro(yo, iglesiaId)?.role ?? '');
  const enGrupo = (yo: string, grupoId: string): boolean =>
    memoria.datos.deGrupo.some(
      (una) => una.user_id === yo && una.group_id === grupoId && una.status === 'active',
    );
  const sinRecibir = (yo: string, otra: string): boolean =>
    memoria.datos.bloqueos.some((uno) => uno.de === yo && uno.a === otra);
  const dentro = (yo: string, lecturaId: string) =>
    datos.personas.find((una) => una.usuarioId === yo && una.lecturaId === lecturaId);
  const quita = <T>(lista: T[], sobra: (uno: T) => boolean): T[] =>
    lista.filter((uno) => !sobra(uno));

  /** Lo que se borra al salir y al dejar de compartir. */
  const olvidarLoLeido = (yo: string, lecturaId: string): void => {
    const suyo = (una: { readonly usuarioId: string; readonly lecturaId: string }): boolean =>
      una.usuarioId === yo && una.lecturaId === lecturaId;
    datos.marcas = quita(datos.marcas, suyo);
    datos.cumplidos = quita(datos.cumplidos, suyo);
  };

  const cerrar = (fila: Fila): void => {
    fila.cerrada = true;
    fila.terminadaEn = new Date().toISOString();
  };

  /** Quien ya la organiza, si puede; si no, a quien le toque. En una de la iglesia, quien lidera. */
  const pasarLaOrganizacion = (fila: Fila): void => {
    const quedan = datos.personas.filter((una) => una.lecturaId === fila.id);
    const pueden = quedan.filter(
      ({ usuarioId }) => fila.alcance !== 'church' || lidera(usuarioId, fila.iglesiaId),
    );
    if (pueden.some(({ usuarioId }) => usuarioId === fila.organizadorId)) return;
    fila.organizadorId = pueden[0]?.usuarioId ?? null;
    if (quedan.length === 0) cerrar(fila);
  };

  const para = (yo: string): RepositorioLecturaEnGrupo => {
    /** Toda función empieza por aquí. */
    const pasa = (): void => {
      if (datos.red === 'cortada') throw errorDeRed();
      if (datos.red === 'sinMigracion') throw dice('PGRST202');
    };
    /** Las que llegaron con la 0049. */
    const pasaConObjetivos = (): void => {
      pasa();
      if (datos.red === 'sinObjetivos') throw dice('PGRST202');
    };
    /** Las que llegaron con la 0050. */
    const pasaSinIglesia = (): void => {
      pasaConObjetivos();
      if (datos.red === 'soloDeIglesia') throw dice('PGRST202');
    };
    const conNombre = (nombre: string | undefined): string => {
      const limpio = nombre?.trim() ?? '';
      if (limpio === '') throw dice('22023');
      return limpio;
    };
    /** Quien la organiza, por el nombre que ha elegido. Solo donde no hay iglesia que lo diga. */
    const organiza = (fila: Fila): string | null =>
      fila.iglesiaId === null ? (dentro(fila.organizadorId ?? '', fila.id)?.nombre ?? null) : null;
    const esDeSusSemanas = (fila: Fila, semana: number): void => {
      const de = cuantasSemanas(fila.lecturas.length, fila.guia === null ? fila.dias.length : 7);
      if (semana < 1 || semana > de) throw dice('22023');
    };
    const ficha = (fila: Fila): FichaDeLectura => ({
      ...fila,
      codigo: dentro(yo, fila.id) === undefined ? null : fila.codigo,
      personas: datos.personas.filter(({ lecturaId }) => lecturaId === fila.id).length,
      participo: dentro(yo, fila.id) !== undefined,
      comparto: dentro(yo, fila.id)?.comparto ?? false,
      puedoRetirarla: fila.organizadorId === yo || lidera(yo, fila.iglesiaId),
      objetivos:
        datos.red === 'sinObjetivos'
          ? null
          : datos.objetivos
              .filter(({ lecturaId }) => lecturaId === fila.id && dentro(yo, fila.id) !== undefined)
              .map(({ id, semana, texto }) => ({ id, semana, texto }))
              .sort((a, b) => a.semana - b.semana),
    });
    const esta = (id: string): Fila => {
      const fila = datos.lecturas.find((una) => una.id === id);
      if (fila === undefined) throw dice('PT404');
      return fila;
    };
    const participo = (id: string) => {
      const suyo = dentro(yo, id);
      if (suyo === undefined) throw dice('PT404');
      return suyo;
    };
    const organizo = (id: string): Fila => {
      participo(id);
      const fila = esta(id);
      const puede = fila.alcance !== 'church' || lidera(yo, fila.iglesiaId);
      if (fila.organizadorId !== yo || !puede) throw dice('42501');
      return fila;
    };
    const puedoCompartir = (): void => {
      if (memoria.datos.suspendidas.has(yo)) throw dice('PT403');
    };
    const dejarDeRecibir = (otra: string): void => {
      memoria.datos.bloqueos.unshift({ de: yo, a: otra });
      datos.copias = quita(datos.copias, (una) => una.de === yo && una.para === otra);
    };

    return {
      lecturas: async () => {
        pasa();
        return datos.lecturas
          .filter(
            (una) =>
              miembro(yo, una.iglesiaId) !== undefined &&
              (dentro(yo, una.id) !== undefined ||
                (!una.cerrada &&
                  (lidera(yo, una.iglesiaId) ||
                    (una.alcance !== 'invited' &&
                      (una.grupoId === null || enGrupo(yo, una.grupoId)) &&
                      !sinRecibir(yo, una.organizadorId ?? ''))))),
          )
          .map(ficha)
          .sort((a, b) => Number(b.participo) - Number(a.participo));
      },
      lecturasSinIglesia: async () => {
        pasaSinIglesia();
        return datos.lecturas
          .filter((una) => una.iglesiaId === null && dentro(yo, una.id) !== undefined)
          .map((una) => ({ ficha: ficha(una), organiza: organiza(una) }));
      },
      porCodigo: async (escrito) => {
        pasa();
        const codigo = escrito.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        const fila = datos.lecturas.find((una) => una.codigo === codigo);
        if (fila === undefined) return { clase: 'noExiste' };
        if (fila.iglesiaId === null) {
          return {
            clase: 'encontrada',
            iglesia: null,
            organiza: organiza(fila),
            ficha: ficha(fila),
          };
        }
        const iglesia = memoria.datos.iglesias.find(({ id }) => id === fila.iglesiaId);
        return miembro(yo, fila.iglesiaId) === undefined
          ? {
              clase: 'otraIglesia',
              iglesia: iglesia?.name ?? '',
              codigoDeIglesia: iglesia?.slug ?? '',
            }
          : {
              clase: 'encontrada',
              iglesia: iglesia?.name ?? '',
              organiza: null,
              ficha: ficha(fila),
            };
      },
      crear: async ({ id, donde, titulo, lecturas, empieza, dias, comparto, guia = null }) => {
        if ('nombre' in donde) pasaSinIglesia();
        else if (guia === null) pasa();
        else pasaConObjetivos();
        const ya = datos.lecturas.find((una) => una.id === id);
        if (ya !== undefined) return { codigo: ya.codigo };
        puedoCompartir();
        const grupoId = donde.alcance === 'group' ? donde.grupoId : null;
        const iglesiaId =
          donde.alcance === 'group'
            ? (memoria.datos.grupos.find((uno) => uno.id === donde.grupoId)?.church_id ?? '')
            : donde.iglesiaId;
        const puede =
          'nombre' in donde ||
          (miembro(yo, iglesiaId) !== undefined &&
            (grupoId === null || enGrupo(yo, grupoId)) &&
            (donde.alcance !== 'church' || lidera(yo, iglesiaId)));
        if (!puede) throw dice('42501');
        const nombre = 'nombre' in donde ? conNombre(donde.nombre) : null;
        const mias = datos.lecturas.filter((una) => una.organizadorId === yo && !una.cerrada);
        if (mias.length >= MAXIMO_DE_LECTURAS_ORGANIZADAS) throw dice('PT429');
        const codigo = donde.alcance === 'invited' ? `ABCDEFG${2 + mias.length}` : null;
        datos.lecturas.push({
          id,
          iglesiaId,
          grupoId,
          alcance: donde.alcance,
          organizadorId: yo,
          titulo,
          lecturas,
          empieza,
          dias,
          descansos: [],
          cerrada: false,
          terminadaEn: null,
          creadaEn: new Date().toISOString(),
          codigo,
          guia,
        });
        datos.personas.push({
          lecturaId: id,
          usuarioId: yo,
          comparto,
          desde: `${(cuenta += 1)}`,
          nombre,
        });
        return { codigo };
      },
      unirse: async ({ lecturaId, codigo, comparto, nombre }) => {
        if (nombre === undefined) pasa();
        else pasaSinIglesia();
        const fila = esta(lecturaId);
        const ya = dentro(yo, lecturaId);
        if (ya === undefined) {
          const llega =
            (fila.iglesiaId === null || miembro(yo, fila.iglesiaId) !== undefined) &&
            (fila.grupoId === null || enGrupo(yo, fila.grupoId)) &&
            (fila.alcance !== 'invited' || fila.codigo === codigo);
          if (!llega) throw dice('PT404');
          if (fila.cerrada) throw dice('PT410');
          if (fila.iglesiaId === null) {
            puedoCompartir();
            const hay = datos.personas.filter((una) => una.lecturaId === lecturaId).length;
            if (hay >= MAXIMO_SIN_IGLESIA) throw dice('PT409');
          }
          datos.personas.push({
            lecturaId,
            usuarioId: yo,
            comparto,
            desde: `${(cuenta += 1)}`,
            nombre: fila.iglesiaId === null ? conNombre(nombre) : null,
          });
        } else ya.comparto = comparto;
        if (fila.organizadorId === null) pasarLaOrganizacion(fila);
      },
      salir: async (lecturaId) => {
        pasa();
        datos.personas = quita(
          datos.personas,
          (una) => una.usuarioId === yo && una.lecturaId === lecturaId,
        );
        olvidarLoLeido(yo, lecturaId);
        datos.copias = quita(datos.copias, (una) => una.de === yo && una.lecturaId === lecturaId);
        const fila = datos.lecturas.find((una) => una.id === lecturaId);
        if (fila !== undefined) pasarLaOrganizacion(fila);
      },
      ponermeNombre: async ({ lecturaId, nombre }) => {
        pasaSinIglesia();
        const suyo = participo(lecturaId);
        if (esta(lecturaId).iglesiaId !== null) throw dice('PT404');
        puedoCompartir();
        suyo.nombre = conNombre(nombre);
      },
      sacar: async ({ lecturaId, personaId }) => {
        pasaSinIglesia();
        const fila = organizo(lecturaId);
        if (fila.alcance !== 'invited' || personaId === yo) throw dice('42501');
        if (dentro(personaId, lecturaId) === undefined) return;
        datos.personas = quita(
          datos.personas,
          (una) => una.usuarioId === personaId && una.lecturaId === lecturaId,
        );
        olvidarLoLeido(personaId, lecturaId);
        datos.copias = quita(
          datos.copias,
          (una) => una.lecturaId === lecturaId && (una.de === personaId || una.para === personaId),
        );
        fila.codigo = `OTR${(cuenta += 1)}`.padEnd(8, 'X');
      },
      participantes: async (lecturaId, conSuNombre = false) => {
        if (conSuNombre) pasaSinIglesia();
        else pasa();
        if (dentro(yo, lecturaId) === undefined) return [];
        return datos.personas
          .filter((una) => una.lecturaId === lecturaId)
          .map(({ usuarioId, desde, nombre }) => ({
            usuarioId,
            desde,
            nombre: conSuNombre ? nombre : null,
          }));
      },
      compartirAvance: async ({ lecturaId, comparto }) => {
        pasa();
        participo(lecturaId).comparto = comparto;
        if (!comparto) olvidarLoLeido(yo, lecturaId);
      },
      quienHaLeido: async ({ lecturaId, numero }) => {
        pasa();
        if (dentro(yo, lecturaId) === undefined) return [];
        return datos.marcas
          .filter(
            (una) =>
              una.lecturaId === lecturaId &&
              una.numero === numero &&
              !sinRecibir(yo, una.usuarioId),
          )
          .map(({ usuarioId, leida, animo }) => ({ usuarioId, numero, leida, animo }));
      },
      misMarcas: async ({ lecturaId, usuarioId }) => {
        pasa();
        return datos.marcas
          .filter((una) => una.lecturaId === lecturaId && una.usuarioId === usuarioId)
          .map(({ numero, leida, animo }) => ({ usuarioId, numero, leida, animo }));
      },
      marcar: async ({ lecturaId, marcas }) => {
        pasa();
        if (!participo(lecturaId).comparto) throw dice('PT412');
        for (const { numero, leida, animo } of marcas) {
          let suya = datos.marcas.find(
            (una) => una.lecturaId === lecturaId && una.usuarioId === yo && una.numero === numero,
          );
          if (suya === undefined) {
            suya = { lecturaId, usuarioId: yo, numero, leida, animo: null };
            datos.marcas.push(suya);
          }
          if (animo !== undefined) suya.animo = animo;
        }
      },
      desmarcar: async ({ lecturaId, numero }) => {
        pasa();
        datos.marcas = quita(
          datos.marcas,
          (una) => una.lecturaId === lecturaId && una.usuarioId === yo && una.numero === numero,
        );
      },
      ponerObjetivo: async ({ lecturaId, semana, texto }) => {
        pasaConObjetivos();
        const fila = organizo(lecturaId);
        esDeSusSemanas(fila, semana);
        const suyo = datos.objetivos.find(
          (uno) => uno.lecturaId === lecturaId && uno.semana === semana,
        );
        const escrito = texto?.trim() ?? '';
        if (escrito === '') {
          datos.objetivos = quita(datos.objetivos, (uno) => uno === suyo);
          return;
        }
        puedoCompartir();
        if (fila.cerrada) throw dice('PT410');
        if (suyo === undefined) {
          const id = `objetivo-${(cuenta += 1)}`;
          datos.objetivos.push({ id, lecturaId, semana, texto: escrito, de: yo });
        } else Object.assign(suyo, { texto: escrito, de: yo });
      },
      quienHaCumplido: async ({ lecturaId, semana }) => {
        pasaConObjetivos();
        if (dentro(yo, lecturaId) === undefined) return [];
        return datos.cumplidos
          .filter(
            (una) =>
              una.lecturaId === lecturaId &&
              una.semana === semana &&
              !sinRecibir(yo, una.usuarioId),
          )
          .map(({ usuarioId }) => usuarioId);
      },
      misObjetivos: async ({ lecturaId, usuarioId }) => {
        pasaConObjetivos();
        return datos.cumplidos
          .filter((una) => una.lecturaId === lecturaId && una.usuarioId === usuarioId)
          .map(({ semana }) => semana);
      },
      marcarObjetivos: async ({ lecturaId, semanas }) => {
        pasaConObjetivos();
        if (!participo(lecturaId).comparto) throw dice('PT412');
        for (const semana of semanas) {
          esDeSusSemanas(esta(lecturaId), semana);
          const ya = datos.cumplidos.some(
            (una) => una.lecturaId === lecturaId && una.usuarioId === yo && una.semana === semana,
          );
          if (!ya) datos.cumplidos.push({ lecturaId, usuarioId: yo, semana });
        }
      },
      desmarcarObjetivo: async ({ lecturaId, semana }) => {
        pasaConObjetivos();
        datos.cumplidos = quita(
          datos.cumplidos,
          (una) => una.lecturaId === lecturaId && una.usuarioId === yo && una.semana === semana,
        );
      },
      avisarDeObjetivo: async ({ objetivoId, motivo }) => {
        pasaConObjetivos();
        const suyo = datos.objetivos.find(({ id }) => id === objetivoId);
        if (suyo === undefined || suyo.de === yo || dentro(yo, suyo.lecturaId) === undefined) {
          throw dice('PT404');
        }
        datos.avisos.push({ de: yo, sobre: suyo.de, motivo });
      },
      ponerDescanso: async ({ lecturaId, desde, hasta }) => {
        pasa();
        const fila = organizo(lecturaId);
        if (fila.cerrada) throw dice('PT410');
        if (hasta < desde || hasta < fila.empieza) throw dice('22023');
        if (fila.descansos.length >= MAXIMO_DE_DESCANSOS) throw dice('PT409');
        fila.descansos = [...fila.descansos, { desde, hasta }].sort((a, b) =>
          a.desde.localeCompare(b.desde),
        );
      },
      quitarDescanso: async ({ lecturaId, desde }) => {
        pasa();
        const fila = organizo(lecturaId);
        fila.descansos = fila.descansos.filter((uno) => uno.desde !== desde);
      },
      renombrar: async ({ lecturaId, titulo }) => {
        pasa();
        const fila = organizo(lecturaId);
        puedoCompartir();
        fila.titulo = titulo.trim();
      },
      terminar: async (lecturaId) => {
        pasa();
        cerrar(organizo(lecturaId));
      },
      retirar: async (lecturaId) => {
        pasa();
        if (!ficha(esta(lecturaId)).puedoRetirarla) throw dice('PT404');
        datos.lecturas = quita(datos.lecturas, (una) => una.id === lecturaId);
        datos.personas = quita(datos.personas, (una) => una.lecturaId === lecturaId);
      },
      pensamientos: async ({ lecturaId, numero }) => {
        pasa();
        return datos.copias
          .filter(
            (una) =>
              una.lecturaId === lecturaId &&
              una.numero === numero &&
              una.para === yo &&
              !sinRecibir(yo, una.de) &&
              !datos.quitadas.has(una.id),
          )
          .map(({ id, de, cargaCifrada, efimeraPublica, nonce, enviadoEn }) => ({
            id,
            autorId: de,
            copia: { cargaCifrada, efimeraPublica, nonce },
            enviadoEn,
          }));
      },
      destinatarios: async (lecturaId) => {
        pasa();
        puedoCompartir();
        participo(lecturaId);
        return datos.personas
          .filter((una) => una.lecturaId === lecturaId && !sinRecibir(yo, una.usuarioId))
          .map(({ usuarioId }) => ({
            usuarioId,
            publicaBase64: memoria.datos.claves.get(usuarioId) ?? null,
          }));
      },
      enviarPensamiento: async ({ lecturaId, numero, copias }) => {
        pasa();
        puedoCompartir();
        participo(lecturaId);
        // Dos semanas por delante, y un día por los husos.
        const llegaran = lecturasHasta(
          esta(lecturaId),
          moverDia(diaDe(new Date().toISOString()), 15),
        );
        if (numero > llegaran) throw dice('PT425');
        const llegan = copias.filter((una) => dentro(una.destinatarioId, lecturaId) !== undefined);
        const antes = datos.copias.filter(
          (una) => una.de === yo && una.lecturaId === lecturaId && una.numero === numero,
        );
        datos.copias = quita(datos.copias, (una) => antes.includes(una));
        for (const { destinatarioId, ...sellada } of llegan) {
          datos.copias.push({
            ...sellada,
            id:
              antes.find((una) => una.para === destinatarioId)?.id ??
              `pensamiento-${(cuenta += 1)}`,
            lecturaId,
            numero,
            de: yo,
            para: destinatarioId,
            enviadoEn: new Date().toISOString(),
          });
        }
        return llegan.length;
      },
      retirarPensamiento: async ({ lecturaId, numero }) => {
        pasa();
        datos.copias = quita(
          datos.copias,
          (una) => una.de === yo && una.lecturaId === lecturaId && una.numero === numero,
        );
      },
      quitarPensamientoDeMiLista: async (id) => {
        pasa();
        datos.quitadas.add(id);
      },
      dejarDeRecibirDe: async ({ lecturaId, personaId }) => {
        pasa();
        participo(lecturaId);
        dejarDeRecibir(personaId);
      },
      avisar: async ({ lecturaId, pensamientoId, motivo, dejarDeRecibir: tambien }) => {
        pasa();
        if (pensamientoId === null && tambien) throw dice('22023');
        const de =
          pensamientoId === null
            ? esta(lecturaId).organizadorId
            : datos.copias.find((una) => una.id === pensamientoId && una.para === yo)?.de;
        if (!de || de === yo) throw dice('PT404');
        datos.avisos.push({ de: yo, sobre: de, motivo });
        if (pensamientoId !== null) datos.quitadas.add(pensamientoId);
        if (tambien) dejarDeRecibir(de);
      },
    };
  };

  return {
    datos,
    para,
    /** Alguien que ya la ha leído y lo comparte. */
    lee: (usuarioId: string, lecturaId: string, numero: number, animo: Animo | null = null) => {
      const suyo = dentro(usuarioId, lecturaId);
      if (suyo !== undefined) suyo.comparto = true;
      datos.marcas.push({
        lecturaId,
        usuarioId,
        numero,
        leida: diaDe(new Date().toISOString()),
        animo,
      });
    },
    /** Alguien que ya ha dicho que cumplió el objetivo de esa semana. */
    cumple: (usuarioId: string, lecturaId: string, semana: number) => {
      const suyo = dentro(usuarioId, lecturaId);
      if (suyo !== undefined) suyo.comparto = true;
      datos.cumplidos.push({ lecturaId, usuarioId, semana });
    },
  };
}
