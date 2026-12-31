// Hacer el bosquejo: los bloques que se ven, cuáles están abiertos y todo lo que se les hace.
//
// Se guarda solo, como las demás paradas. Lo de aquí es lo que pasa mientras se escribe: qué
// se acaba de poner, qué se acaba de quitar, y que quien no ve la pantalla se entere.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import { useIntento } from '@shared/errores/fallos';
import { esLoMismo } from '@shared/services/contenido/juntar';
import type { Bloque, ClaseDeBloque } from '@shared/services/contenido/predicacion';
import type { Referencia } from '@shared/services/contenido/referencia';

import { nombresDeLosBloques, type NombreDelBloque } from '../components/aspectoDelBloque';
import type { AccionesDeLaLista, MandosDeLaLista } from '../components/ListaDeBloques';
import type { HojaDeBloque } from '../components/TarjetaDeBloque';
import type { Ilustracion, LoDeLaParte, Predicacion } from '../models/predicacion';
import {
  anadirBloque,
  bloqueNuevo,
  cabeOtroBloque,
  cambiarBloque,
  devolverBloque,
  duplicarBloque,
  moverBloque,
  quitarBloque,
  type Bloques,
} from '../use-cases/bloques';
import { repartirEntre } from '../use-cases/duracion';
import { conLoQueSigue } from '../use-cases/empezar';
import {
  CLAVE_DEL_PARTIDO,
  claveDelQuitado,
  losMismos,
  type Quitado,
} from '../use-cases/filasDelBosquejo';
import { bloqueDeIlustracion, llenarConIlustracion } from '../use-cases/ilustraciones';
import {
  juntarPartido,
  partirBloque,
  type BloquePartido,
  type Trozo,
} from '../use-cases/partirBloque';
import { bloquesDePlantilla, type Plantilla } from '../use-cases/plantillas';
import type { GuardadoSolo } from './useGuardadoSolo';
import { useParteDelTaller } from './useParteDelTaller';
import { useCrearPredicacion, useGuardarIlustracion } from './usePredicaciones';

/** Lo que hay abierto encima. */
export type HojaAbierta =
  /** Para añadir uno detrás de ese: `null`, el primero; `undefined`, el último. */
  | { readonly cual: 'anadir'; readonly tras: string | null | undefined }
  /** Para añadir una de las apuntadas. */
  | { readonly cual: 'unaMia'; readonly tras: string | null | undefined }
  | { readonly cual: HojaDeBloque; readonly id: string }
  /** `cursor`: por dónde se iba escribiendo, o `null` si no se ha tocado el texto. */
  | { readonly cual: 'partir'; readonly id: string; readonly cursor: number | null }
  | { readonly cual: 'tiempo' };

export interface Bosquejo {
  readonly guardado: GuardadoSolo<LoDeLaParte<'bosquejo'>>;
  readonly bloques: Bloques;
  readonly nombres: readonly NombreDelBloque[];
  readonly abiertos: ReadonlySet<string>;
  readonly quitados: readonly Quitado[];
  /** El último que se ha partido. */
  readonly partido: BloquePartido | null;
  /** La que se acaba de hacer con lo que ya no iba en esta. */
  readonly aparte: Predicacion | null;
  /** El que se acaba de poner. */
  readonly reciente: string | null;
  readonly cabeOtro: boolean;
  readonly hoja: HojaAbierta | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo: string | null;
  readonly acciones: AccionesDeLaLista;
  readonly abrirHoja: (hoja: HojaAbierta | null) => void;
  readonly abrirTodos: () => void;
  readonly plegarTodos: () => void;
  readonly anadir: (clase: ClaseDeBloque, tras: string | null | undefined) => void;
  readonly partir: (id: string, trozos: readonly Trozo[]) => void;
  /** Ese y los que lleva debajo, a otra predicación nueva. */
  readonly llevarAOtra: (id: string) => void;
  /** Una suelta, en un bloque nuevo o en uno que esperaba. */
  readonly traer: (
    ilustracion: Ilustracion,
    donde: { readonly tras: string | null | undefined } | { readonly id: string },
  ) => void;
  readonly arrancar: (plantilla: Plantilla, ultimoVersiculo: number | null) => void;
  /** Los quita todos, para elegir otra forma. Solo se ofrece si aún no hay nada escrito. */
  readonly vaciar: () => void;
  readonly ponerMinutos: (minutos: number | null) => void;
  readonly repartir: () => void;
}

export function useBosquejo(
  predicacion: Predicacion,
  {
    mandos,
    abiertos: alVolver,
    alLeer,
  }: {
    readonly mandos: RefObject<MandosDeLaLista | null>;
    /** Los que se dejaron abiertos, si ya se ha estado aquí. */
    readonly abiertos: ReadonlySet<string>;
    readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  },
): Bosquejo {
  const { t } = useTranslation();
  const guardado = useParteDelTaller(predicacion, 'bosquejo');
  const { valores, cambiar } = guardado;
  const guardarIlustracion = useGuardarIlustracion().mutateAsync;
  const crear = useCrearPredicacion().mutateAsync;
  const { error: fallo, intentar } = useIntento();

  const [bloques, setBloques] = useState<Bloques>(valores.bloques);
  // Mientras se pinta, y no después: enseñarlos un momento con los de antes los pintaría dos
  // veces.
  const quedan = losMismos(bloques, valores.bloques);
  if (quedan !== bloques) setBloques(quedan);

  const nombres = useMemo(() => nombresDeLosBloques(t, quedan), [t, quedan]);
  const [abiertos, setAbiertos] = useState(alVolver);
  const [quitados, setQuitados] = useState<readonly Quitado[]>([]);
  const [partido, setPartido] = useState<BloquePartido | null>(null);
  const [aparte, setAparte] = useState<Predicacion | null>(null);
  const [reciente, setReciente] = useState<string | null>(null);
  const [hoja, setHoja] = useState<HojaAbierta | null>(null);

  // Las acciones no cambian nunca, y tienen que saber cómo está todo cuando se pulsan.
  const ahora = useRef({ bloques: quedan, nombres, partido, alLeer });
  useEffect(() => {
    ahora.current = { bloques: quedan, nombres, partido, alLeer };
  });

  const nombreDe = useCallback((id: string): string => {
    const { bloques: suyos, nombres: suNombre } = ahora.current;
    return suNombre[suyos.findIndex((bloque) => bloque.id === id)]?.entero ?? '';
  }, []);

  const cambiarLista = useCallback(
    (cambio: (antes: Bloques) => Bloques): void =>
      cambiar(({ bloques: antes }) => ({ bloques: [...cambio(antes)] })),
    [cambiar],
  );

  const abrirUno = useCallback((id: string): void => {
    setAbiertos((antes) => new Set([...antes, id]));
  }, []);

  /** Uno nuevo: abierto, a la vista y con el cursor puesto. */
  const poner = useCallback(
    (nuevo: Bloque, tras: string | null | undefined): void => {
      cambiarLista((antes) => anadirBloque(antes, nuevo, tras));
      abrirUno(nuevo.id);
      setReciente(nuevo.texto === '' ? nuevo.id : null);
      mandos.current?.traer(nuevo.id, true);
    },
    [abrirUno, cambiarLista, mandos],
  );

  // De `alLeer` solo importa si está: la de ahora se mira al pulsar.
  const seLee = alLeer !== undefined;
  const acciones = useMemo(
    (): AccionesDeLaLista => ({
      cambiar: (id, cambio) => cambiarLista((antes) => cambiarBloque(antes, id, cambio)),
      mover: (id, hacia) => {
        const { bloques: antes } = ahora.current;
        const desde = antes.findIndex((bloque) => bloque.id === id);
        const vecino = antes[desde + hacia];
        if (desde === -1 || vecino === undefined) return;
        mandos.current?.pasarPor(vecino.id, hacia);
        cambiarLista((suyos) => moverBloque(suyos, id, hacia));
        AccessibilityInfo.announceForAccessibility(
          t('predicaciones.porBloques.movido', {
            bloque: nombreDe(id),
            puesto: desde + hacia + 1,
            total: antes.length,
          }),
        );
      },
      duplicar: (id) => {
        cambiarLista((antes) => duplicarBloque(antes, id));
        AccessibilityInfo.announceForAccessibility(t('predicaciones.porBloques.duplicado'));
      },
      quitar: (id) => {
        const { quitado } = quitarBloque(ahora.current.bloques, id);
        if (quitado === null) return;
        const nombre = nombreDe(id);
        setQuitados((antes) => [...antes, { ...quitado, nombre }]);
        cambiarLista((antes) => quitarBloque(antes, id).bloques);
        // Si era largo, donde empezaba ha quedado por encima de lo que se ve.
        mandos.current?.traer(claveDelQuitado(id), false);
        AccessibilityInfo.announceForAccessibility(
          t('predicaciones.porBloques.quitado', { bloque: nombre }),
        );
      },
      deshacer: (quitado) => {
        setQuitados((antes) => antes.filter((otro) => otro !== quitado));
        cambiarLista((antes) => devolverBloque(antes, quitado));
        AccessibilityInfo.announceForAccessibility(
          t('predicaciones.porBloques.devuelto', { bloque: quitado.nombre }),
        );
      },
      dejarQuitado: (quitado) => setQuitados((antes) => antes.filter((otro) => otro !== quitado)),
      partir: (id, cursor) => setHoja({ cual: 'partir', id, cursor }),
      juntar: () => {
        const { partido: ultimo } = ahora.current;
        if (ultimo === null) return;
        setPartido(null);
        cambiarLista((antes) => juntarPartido(antes, ultimo));
        AccessibilityInfo.announceForAccessibility(t('predicaciones.porBloques.partir.juntado'));
      },
      dejarPartido: () => setPartido(null),
      abrir: (id) => {
        setReciente(null);
        abrirUno(id);
        mandos.current?.traer(id, false);
      },
      plegar: (id) => setAbiertos((antes) => new Set([...antes].filter((otro) => otro !== id))),
      pedir: (cual, id) => setHoja({ cual, id }),
      anadirTras: (tras) => setHoja({ cual: 'anadir', tras }),
      guardarConLasMias: (id) => {
        const bloque = ahora.current.bloques.find((uno) => uno.id === id);
        if (bloque === undefined) return;
        const { titulo, texto, pasajes } = bloque;
        void intentar(async () => {
          const suelta = await guardarIlustracion({
            titulo,
            texto,
            pasajes: [...pasajes],
            marca: null,
          });
          cambiarLista((antes) => cambiarBloque(antes, id, { deIlustracion: suelta.id }));
          AccessibilityInfo.announceForAccessibility(
            t('predicaciones.porBloques.yaEstaConLasMias'),
          );
        }, 'errores.guardar');
      },
      leer: seLee ? (pasaje) => ahora.current.alLeer?.(pasaje) : undefined,
    }),
    [abrirUno, cambiarLista, guardarIlustracion, intentar, mandos, nombreDe, seLee, t],
  );

  return {
    guardado,
    bloques: quedan,
    nombres,
    abiertos,
    quitados,
    partido,
    aparte,
    reciente,
    cabeOtro: cabeOtroBloque(quedan),
    hoja,
    fallo,
    acciones,
    abrirHoja: setHoja,
    abrirTodos: () => {
      setReciente(null);
      setAbiertos(new Set(quedan.map(({ id }) => id)));
    },
    plegarTodos: () => setAbiertos(new Set()),
    anadir: (clase, tras) => poner(bloqueNuevo(clase), tras),
    partir: (id, trozos) => {
      const { partido: nuevo } = partirBloque(quedan, id, trozos);
      if (nuevo === null) return;
      const { partes } = nuevo;
      setPartido(nuevo);
      cambiarLista((antes) => antes.flatMap((bloque) => (bloque.id === id ? partes : [bloque])));
      // Plegados: lo que se quiere ver es en qué ha quedado.
      acciones.plegar(id);
      mandos.current?.traer(CLAVE_DEL_PARTIDO, false);
      AccessibilityInfo.announceForAccessibility(
        t('predicaciones.porBloques.partir.hecho', { count: partes.length }),
      );
    },
    llevarAOtra: (id) =>
      void intentar(async () => {
        const van = quedan.slice(quedan.findIndex((bloque) => bloque.id === id));
        // Primero la nueva: si algo se corta a la mitad, sobra una copia y no falta nada.
        const nueva = await crear(
          conLoQueSigue(t, { ...predicacion, minutos: valores.minutos }, van),
        );
        // Lo que se haya tocado mientras tanto se queda aquí.
        cambiarLista((antes) =>
          antes.filter((bloque) => !van.some((otro) => esLoMismo(otro, bloque))),
        );
        setAparte(nueva);
        AccessibilityInfo.announceForAccessibility(
          t('predicaciones.porBloques.partir.aparte', { titulo: nueva.titulo }),
        );
      }, 'errores.guardar'),
    traer: (ilustracion, donde) => {
      if ('id' in donde) {
        const { id } = donde;
        cambiarLista((antes) =>
          antes.map((bloque) =>
            bloque.id === id ? llenarConIlustracion(bloque, ilustracion) : bloque,
          ),
        );
      } else poner(bloqueDeIlustracion(ilustracion), donde.tras);
    },
    arrancar: (plantilla, ultimoVersiculo) => {
      setPartido(null);
      const nuevos = bloquesDePlantilla(plantilla, {
        minutos: valores.minutos,
        pasajes: predicacion.pasajes,
        ultimoVersiculo,
      });
      cambiarLista(() => nuevos);
      setQuitados([]);
      // El primero, abierto: se ve qué es un bloque sin tener que descubrirlo.
      setReciente(null);
      setAbiertos(new Set(nuevos.slice(0, 1).map(({ id }) => id)));
    },
    vaciar: () => {
      cambiarLista(() => []);
      setQuitados([]);
    },
    ponerMinutos: (minutos) => cambiar({ minutos }),
    repartir: () => {
      cambiar(({ bloques: antes, minutos }) => ({ bloques: [...repartirEntre(antes, minutos)] }));
      AccessibilityInfo.announceForAccessibility(t('predicaciones.porBloques.tiempo.repartidos'));
    },
  };
}
