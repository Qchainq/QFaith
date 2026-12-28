// Subrayados y marcadores. Lo que alguien deja señalado en su Biblia.
//
// Van juntos en un repositorio y separados de las notas porque son otra cosa:
// una nota es un texto sobre un pasaje, y esto es una marca sobre el propio
// pasaje. Comparten la referencia y poco más.
//
// La frontera de privacidad conviene tenerla presente al leer este archivo:
// **la referencia va en claro y lo que se escribió al subrayar va cifrado.**
// El servidor puede ver que alguien marcó el Salmo 88 —el de la desolación— y
// no puede ver qué escribió al hacerlo. Es un compromiso consciente, el mismo
// que en `bible_notes`: sin la referencia en claro habría que descargar y
// descifrar todos los subrayados de una persona para pintar un capítulo, y en
// un teléfono con años de uso eso no se sostiene.
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import { obtenerVigente } from '@shared/database/lecturaVigente';
import { paginarDescifrando, type OpcionesPagina, type Pagina } from '@shared/database/paginacion';
import {
  abrirTextoOpcional,
  sobreQueConserva,
  type TextoOpcional,
} from '@shared/services/contenido/textoOpcional';
import { generarUuid, generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import { cifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';

import {
  claveDeLugar,
  esEstiloSubrayado,
  esquemaContenidoSubrayado,
  ordenarRango,
  type BorradorSubrayado,
  type CapituloFavorito,
  type CapituloSubrayado,
  type Lugar,
  type Marcador,
  type Subrayado,
} from '../models/biblia';

export const TIPO_SUBRAYADO = 'bible_highlights';
export const TIPO_MARCADOR = 'bible_bookmarks';

export interface DependenciasRepositorioMarcas {
  readonly motor: MotorSincronizacion;
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveNotas: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioMarcasBiblicas(dependencias: DependenciasRepositorioMarcas) {
  const { motor, almacen, usuarioId } = dependencias;

  const vinculo = (tipoEntidad: string, entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad,
    entidadId,
  });

  const notaDe = (registro: RegistroLocal): TextoOpcional =>
    abrirTextoOpcional({
      sobre: registro.sobre,
      clave: dependencias.claveNotas,
      vinculo: vinculo(TIPO_SUBRAYADO, registro.id),
      leer: (contenido) => esquemaContenidoSubrayado.parse(contenido).nota,
    });

  /** Qué pasaje marca. **Sin descifrar nada.** */
  function pasajeDe({ metadatos }: RegistroLocal) {
    const libro = metadatos.book_code;
    const capitulo = metadatos.chapter_number;
    const versiculoInicio = metadatos.verse_start;
    const versiculoFin = metadatos.verse_end;
    const traduccionId = metadatos.translation_id;

    if (
      typeof libro !== 'string' ||
      typeof capitulo !== 'number' ||
      typeof versiculoInicio !== 'number' ||
      typeof versiculoFin !== 'number' ||
      typeof traduccionId !== 'string'
    ) {
      return null;
    }
    return { traduccionId, libro, capitulo, versiculoInicio, versiculoFin };
  }

  function aSubrayado(registro: RegistroLocal): Subrayado | null {
    const { metadatos } = registro;
    const pasaje = pasajeDe(registro);
    if (pasaje === null) return null;

    // Un estilo que esta versión no conoce **no descarta el subrayado**.
    //
    // El caso es real: si una versión posterior añade un color y la persona lo
    // usa en su teléfono nuevo, el viejo recibiría ese subrayado al
    // sincronizar. Descartarlo haría desaparecer de la pantalla algo que la
    // persona marcó, sin aviso y sin forma de recuperarlo desde ahí. Se pinta
    // con el estilo neutro, que es feo pero honesto: la marca sigue estando.
    const estilo = esEstiloSubrayado(metadatos.highlight_style)
      ? metadatos.highlight_style
      : 'subrayado';

    // Una nota que no abre no invalida el subrayado: el pasaje sigue marcado y
    // eso es lo que la pantalla necesita para pintarlo. Perder el color por no
    // poder leer un texto opcional sería el peor de los dos males.
    const { texto: nota } = notaDe(registro);

    return {
      id: registro.id,
      ...pasaje,
      estilo,
      nota,
      creadoEn: registro.creadoEn,
    };
  }

  function aMarcador(registro: RegistroLocal): Marcador | null {
    const { metadatos } = registro;
    const libro = metadatos.book_code;
    const capitulo = metadatos.chapter_number;
    const traduccion = metadatos.translation_id;

    if (
      typeof libro !== 'string' ||
      typeof capitulo !== 'number' ||
      typeof traduccion !== 'string'
    ) {
      return null;
    }

    return {
      id: registro.id,
      traduccionId: traduccion,
      libro,
      capitulo,
      versiculo: typeof metadatos.verse_number === 'number' ? metadatos.verse_number : null,
      creadoEn: registro.creadoEn,
    };
  }

  /**
   * ¿Este registro es de este capítulo? **Sin descifrar nada.**
   *
   * Es la razón de que la referencia viaje en claro, explicada en la cabecera
   * de este archivo. Descartar aquí, mirando solo los metadatos, es lo que
   * evita pagar un descifrado por cada subrayado de la Biblia entera cada vez
   * que se abre un capítulo. La medida que lo motivó está en
   * `rendimiento.medicion.test.ts`: con tres mil subrayados repartidos por la
   * Biblia, descifrarlos todos costaba unos 375 ms **por capítulo abierto**, y
   * el presupuesto del Documento 14 para abrir contenido privado es 500 ms —
   * en un servidor, no en un teléfono.
   */
  function esDelCapitulo(
    registro: RegistroLocal,
    parametros: {
      readonly traduccionId: string;
      readonly libro: string;
      readonly capitulo: number;
    },
  ): boolean {
    const { metadatos } = registro;
    return (
      metadatos.translation_id === parametros.traduccionId &&
      metadatos.book_code === parametros.libro &&
      metadatos.chapter_number === parametros.capitulo
    );
  }

  const leerSubrayados = (registros: readonly RegistroLocal[]): readonly Subrayado[] =>
    registros.map(aSubrayado).filter((s): s is Subrayado => s !== null);

  /**
   * Lo último que se marcó, primero.
   *
   * Al estrenar teléfono llegan todos de golpe y pueden tener la misma hora. Entonces
   * manda el orden en que los recibió el servidor.
   */
  const loUltimoPrimero = (a: RegistroLocal, b: RegistroLocal): number =>
    b.creadoEn.localeCompare(a.creadoEn) || b.revisionRemota - a.revisionRemota;

  /**
   * Subrayados de un capítulo, del más antiguo al más reciente.
   *
   * En ese orden porque los solapados se pintan superpuestos y lo último que
   * marcó la persona debe quedar encima, igual que con dos rotuladores.
   *
   * Se filtra **antes** de descifrar, no después. Ver `esDelCapitulo`.
   */
  async function delCapitulo(parametros: {
    readonly traduccionId: string;
    readonly libro: string;
    readonly capitulo: number;
  }): Promise<readonly Subrayado[]> {
    const registros = (await almacen.listar(TIPO_SUBRAYADO)).filter((registro) =>
      esDelCapitulo(registro, parametros),
    );
    return [...leerSubrayados(registros)].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
  }

  /** ¿Hay algo que repasar? Sin descifrar nada: se pregunta cada vez que se entra. */
  async function haySubrayados(): Promise<boolean> {
    return (await almacen.listar(TIPO_SUBRAYADO)).some((registro) => pasajeDe(registro) !== null);
  }

  /**
   * Lo que se ha marcado, junto por capítulo. Primero, el último que se marcó.
   *
   * Se marca de versículo en versículo: tres seguidos son un pasaje, no tres. Se agrupa
   * por la referencia en claro, y solo se descifra la página que se pide.
   */
  async function reunir<T>(parametros: {
    readonly tipoEntidad: string;
    readonly situar: (registro: RegistroLocal) => Lugar | null;
    readonly leer: (lugar: Lugar, suyos: readonly RegistroLocal[]) => T;
    readonly opciones: OpcionesPagina | undefined;
  }): Promise<Pagina<T>> {
    const { tipoEntidad, situar, leer, opciones } = parametros;
    const capitulos = new Map<string, { readonly lugar: Lugar; readonly suyos: RegistroLocal[] }>();
    for (const registro of [...(await almacen.listar(tipoEntidad))].sort(loUltimoPrimero)) {
      const pasaje = situar(registro);
      if (pasaje === null) continue;
      const { traduccionId, libro, capitulo } = pasaje;
      const lugar = { traduccionId, libro, capitulo };
      const clave = claveDeLugar(lugar);
      const grupo = capitulos.get(clave);
      if (grupo === undefined) capitulos.set(clave, { lugar, suyos: [registro] });
      else grupo.suyos.push(registro);
    }

    return paginarDescifrando({
      registros: [...capitulos.values()],
      leer: ({ lugar, suyos }) => leer(lugar, suyos),
      ...(opciones === undefined ? {} : { opciones }),
    });
  }

  /** Los capítulos con algo subrayado, para repasarlo. */
  const porCapitulos = (opciones?: OpcionesPagina): Promise<Pagina<CapituloSubrayado>> =>
    reunir({
      tipoEntidad: TIPO_SUBRAYADO,
      situar: pasajeDe,
      leer: (lugar, suyos) => ({ ...lugar, subrayados: leerSubrayados(suyos) }),
      opciones,
    });

  /** El versículo que guarda, o `null` si lo que guarda es un capítulo. */
  const versiculoFavorito = (registro: RegistroLocal): number | null =>
    aMarcador(registro)?.versiculo ?? null;

  /** Los capítulos con algún versículo favorito. */
  const favoritos = (opciones?: OpcionesPagina): Promise<Pagina<CapituloFavorito>> =>
    reunir({
      tipoEntidad: TIPO_MARCADOR,
      situar: (registro) => (versiculoFavorito(registro) === null ? null : aMarcador(registro)),
      leer: (lugar, suyos) => ({
        ...lugar,
        versiculos: suyos
          .map(versiculoFavorito)
          .filter((numero): numero is number => numero !== null)
          .sort((a, b) => a - b),
      }),
      opciones,
    });

  /**
   * El identificador de una marca nueva, derivado de lo que marca.
   *
   * El servidor no admite dos iguales. Dos dispositivos sin conexión que
   * marquen lo mismo calculan el mismo, y lo suyo se combina en vez de
   * rechazarse. Si ese ya se usó y está en la papelera se deja donde está, con
   * lo que se escribiera en él, y la marca nueva empieza de cero.
   */
  async function identificadorPara(
    tipoEntidad: string,
    partes: readonly (string | number)[],
  ): Promise<string> {
    const estable = generarUuidDesde([tipoEntidad, usuarioId, ...partes].join('/'));
    return (await almacen.obtener(tipoEntidad, estable)) === null ? estable : generarUuid();
  }

  /**
   * Subraya un pasaje.
   *
   * Si ya existe uno igual —mismo pasaje, mismo color— se reutiliza en lugar
   * de crear otro: el esquema lo prohíbe con un índice único y sin esto el
   * segundo solo reventaría al sincronizar. Marcar dos veces lo mismo con el
   * mismo rotulador es marcarlo una vez.
   *
   * Los que se solapan **no** se funden. Marcar 3-5 y luego 4-6 deja dos
   * subrayados: fundirlos cambiaría en silencio lo que la persona marcó y se
   * llevaría por delante la nota de uno de los dos (invariante 5).
   */
  async function subrayar(borrador: BorradorSubrayado): Promise<Subrayado> {
    // Seleccionar de abajo arriba es tan normal como al revés.
    const rango = ordenarRango(borrador.versiculoInicio, borrador.versiculoFin);

    // Por el mismo motivo que en `delCapitulo`: se descarta por la referencia
    // en claro y solo se descifra lo que queda, que son los subrayados de ese
    // capítulo y no los de la Biblia entera.
    const existente = (await delCapitulo(borrador)).find(
      (subrayado) =>
        subrayado.versiculoInicio === rango.versiculoInicio &&
        subrayado.versiculoFin === rango.versiculoFin &&
        subrayado.estilo === borrador.estilo,
    );

    const id =
      existente?.id ??
      (await identificadorPara(TIPO_SUBRAYADO, [
        borrador.traduccionId,
        borrador.libro,
        borrador.capitulo,
        rango.versiculoInicio,
        rango.versiculoFin,
        borrador.estilo,
      ]));
    // Volver a subrayar lo mismo sin escribir nada no borra lo que ya había
    // escrito: sería una pérdida silenciosa por un gesto que la persona hace
    // sin pensar.
    const nota = borrador.nota ?? existente?.nota ?? '';
    const previo = await obtenerVigente(almacen, TIPO_SUBRAYADO, id);

    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_SUBRAYADO,
      sobre: sobreQueConserva({
        previo: previo === null ? null : { sobre: previo.sobre, ...notaDe(previo) },
        texto: nota,
        cifrar: () =>
          cifrar({
            contenido: JSON.stringify(esquemaContenidoSubrayado.parse({ nota })),
            clave: dependencias.claveNotas(),
            claveHash: dependencias.claveHash(),
            vinculo: vinculo(TIPO_SUBRAYADO, id),
          }),
      }),
      metadatos: {
        translation_id: borrador.traduccionId,
        book_code: borrador.libro,
        chapter_number: borrador.capitulo,
        verse_start: rango.versiculoInicio,
        verse_end: rango.versiculoFin,
        highlight_style: borrador.estilo,
      },
    });

    const subrayado = aSubrayado(registro);
    if (subrayado === null) throw new Error('El subrayado recién creado no se puede releer');
    return subrayado;
  }

  /** Quita el subrayado. A la papelera, no de verdad: puede llevar una nota. */
  async function quitarSubrayado(id: string): Promise<void> {
    await motor.registrarEliminacionLocal(TIPO_SUBRAYADO, id);
  }

  /** Marcadores, del más reciente al más antiguo: el último sitio va primero. */
  async function marcadores(): Promise<readonly Marcador[]> {
    return [...(await almacen.listar(TIPO_MARCADOR))]
      .sort(loUltimoPrimero)
      .map(aMarcador)
      .filter((m): m is Marcador => m !== null);
  }

  /**
   * Deja un marcador.
   *
   * Marcar dos veces el mismo sitio es marcarlo una: se devuelve el que ya
   * había. El capítulo entero y un versículo suyo son sitios distintos, y eso
   * es deliberado: «dejé de leer en Salmo 88» y «el 88:14 es de mis favoritos»
   * son dos cosas.
   */
  async function marcar(parametros: {
    readonly traduccionId: string;
    readonly libro: string;
    readonly capitulo: number;
    readonly versiculo?: number | null;
  }): Promise<Marcador> {
    const versiculo = parametros.versiculo ?? null;

    const existente = (await marcadores()).find(
      (marcador) =>
        marcador.traduccionId === parametros.traduccionId &&
        marcador.libro === parametros.libro &&
        marcador.capitulo === parametros.capitulo &&
        marcador.versiculo === versiculo,
    );
    if (existente !== undefined) return existente;

    const id = await identificadorPara(TIPO_MARCADOR, [
      parametros.traduccionId,
      parametros.libro,
      parametros.capitulo,
      versiculo ?? 'capitulo',
    ]);
    const registro = await motor.registrarCambioLocal({
      id,
      tipoEntidad: TIPO_MARCADOR,
      // Un marcador no tiene nada que cifrar: la persona no escribe nada. Se
      // cifra un objeto vacío para que el motor trate todas las filas igual y
      // no haya dos formas de leerlas.
      sobre: cifrar({
        contenido: '{}',
        clave: dependencias.claveNotas(),
        claveHash: dependencias.claveHash(),
        vinculo: vinculo(TIPO_MARCADOR, id),
      }),
      metadatos: {
        translation_id: parametros.traduccionId,
        book_code: parametros.libro,
        chapter_number: parametros.capitulo,
        verse_number: versiculo,
      },
    });

    const marcador = aMarcador(registro);
    if (marcador === null) throw new Error('El marcador recién creado no se puede releer');
    return marcador;
  }

  async function quitarMarcador(id: string): Promise<void> {
    await motor.registrarEliminacionLocal(TIPO_MARCADOR, id);
  }

  /** El subrayado, o `null` si ya no está o está en la papelera. */
  async function subrayado(id: string): Promise<Subrayado | null> {
    const registro = await obtenerVigente(almacen, TIPO_SUBRAYADO, id);
    return registro === null ? null : aSubrayado(registro);
  }

  return {
    delCapitulo,
    haySubrayados,
    porCapitulos,
    favoritos,
    subrayar,
    quitarSubrayado,
    subrayado,
    marcadores,
    marcar,
    quitarMarcador,
  };
}

export type RepositorioMarcasBiblicas = ReturnType<typeof crearRepositorioMarcasBiblicas>;
