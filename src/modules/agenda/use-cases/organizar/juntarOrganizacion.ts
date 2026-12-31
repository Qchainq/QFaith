// Juntar lo que dos teléfonos sin conexión hicieron con el mismo horario, semana, día o Inicio, o
// con la misma foto.
//
// Cambiar el sábado en uno y el aviso en el otro no es un desacuerdo. Si los dos cambiaron lo
// mismo y no igual, decide la persona (invariante 5).
import {
  juntarCampos,
  juntarLista,
  juntarValor,
  type Juntador,
} from '@shared/services/contenido/juntar';
import { juntarPorDecidir, type Versiones } from '@shared/services/contenido/juntarPorDecidir';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';

import {
  esquemaDiaPreparado,
  esquemaHorario,
  esquemaMiInicio,
  esquemaOrganizacion,
  esquemaRetrato,
  esquemaSemana,
  SIN_RETRATO,
  type ContenidoDiaPreparado,
  type ContenidoHorario,
  type ContenidoMiInicio,
  type ContenidoOrganizacion,
  type ContenidoRetrato,
  type ContenidoSemana,
} from '../../models/organizacion';
import {
  crearRepositorioOrganizacion,
  TIPO_ORGANIZACION,
} from '../../repositories/repositorioOrganizacion';

const textos = juntarLista<string>((uno) => uno);

const JUNTADORES = {
  horario: juntarCampos<ContenidoHorario>({
    // Cada día por su lado: siempre son siete, y en su sitio.
    jornadas: (antes, aqui, alli) => {
      const dias = juntarCampos<Record<number, ContenidoHorario['jornadas'][number]>>()(
        { ...antes },
        { ...aqui },
        { ...alli },
      );
      return { valor: Object.values(dias.valor), choca: dias.choca };
    },
    preparacion: juntarCampos<ContenidoHorario['preparacion']>(),
  }),
  semana: juntarCampos<ContenidoSemana>({
    apuntes: (antes, aqui, alli) => {
      const { valor, choca } = textos(antes, aqui, alli);
      return { valor: [...valor], choca };
    },
    // Se preparó en los dos: vale el último día.
    preparadaEl: (_antes, aqui, alli) => ({
      valor: (aqui ?? '') > (alli ?? '') ? aqui : alli,
      choca: false,
    }),
  }),
  dia: juntarCampos<ContenidoDiaPreparado>({
    importantes: (antes, aqui, alli) => {
      const { valor, choca } = textos(antes, aqui, alli);
      return { valor: [...valor], choca };
    },
    aSabiendas: (antes, aqui, alli) => {
      const { valor, choca } = textos(antes ?? [], aqui ?? [], alli ?? []);
      return { valor: [...valor], choca };
    },
    preparado: (_antes, aqui, alli) => ({ valor: aqui || alli, choca: false }),
    repasado: (_antes, aqui, alli) => ({ valor: aqui || alli, choca: false }),
  }),
  // Son ajustes, como el tema o el tamaño de la letra: de cada uno vale uno, y no hay nada
  // escrito que perder. Preguntar cuál sería dar más trabajo que volver a ponerlo.
  inicio: ((antes, aqui, alli) => ({
    valor: juntarCampos<ContenidoMiInicio>()(antes, aqui, alli).valor,
    choca: false,
  })) satisfies Juntador<ContenidoMiInicio>,
  retrato: juntarCampos<ContenidoRetrato>({
    foto: (antes, aqui, alli) => {
      const { valor, choca } = juntarValor(antes, aqui, alli);
      // Uno la quitó y el otro puso otra: se queda la que hay. Volver a quitarla es un toque. Con
      // dos fotos distintas se pregunta, y se ven las dos.
      return choca && (aqui === null || alli === null)
        ? { valor: aqui ?? alli, choca: false }
        : { valor, choca };
    },
  }),
} as const;

/** Las dos juntas, o `null` si tiene que decidir la persona. */
export function juntarOrganizacion({
  antes,
  aqui,
  alli,
}: Versiones<ContenidoOrganizacion>): ContenidoOrganizacion | null {
  // El identificador sale de lo que es: con otra clase no sería lo mismo.
  if (antes.clase !== aqui.clase || aqui.clase !== alli.clase) return null;
  const juntar = JUNTADORES[aqui.clase] as unknown as Juntador<ContenidoOrganizacion>;
  const { valor, choca } = juntar(antes, aqui, alli);
  return choca ? null : valor;
}

export function juntarOrganizacionDeOtroTelefono(
  dependencias: DependenciasDeSesion,
): Promise<number> {
  const repositorio = crearRepositorioOrganizacion(dependencias);
  return juntarPorDecidir<ContenidoOrganizacion>(dependencias, {
    tipo: TIPO_ORGANIZACION,
    esquema: {
      // Lo que se conoce es lo de todas.
      shape: {
        ...esquemaHorario.shape,
        ...esquemaSemana.shape,
        ...esquemaDiaPreparado.shape,
        ...esquemaMiInicio.shape,
        ...esquemaRetrato.shape,
      },
      safeParse: (valor) => esquemaOrganizacion.safeParse(valor),
    },
    juntar: juntarOrganizacion,
    // La misma foto puesta en los dos antes de verse no es un desacuerdo.
    deLaNada: ({ clase }) => (clase === 'retrato' ? SIN_RETRATO : null),
    porTurno: repositorio.porTurno,
    guardar: (id, contenido, marca) => repositorio.guardar({ id, contenido, marca }),
  });
}
