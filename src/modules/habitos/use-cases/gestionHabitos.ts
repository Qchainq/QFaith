// Casos de uso de Hábitos.
//
// Aquí vive la regla que define el módulo: **lo que se cuenta es lo cumplido,
// nunca lo fallado** (invariante 12). No hay función que devuelva días
// perdidos ni rachas rotas, y no debe añadirse ninguna: el dato no existe en
// el esquema justamente para que no se pueda calcular por descuido.
import { ErrorApp } from '@shared/errores/erroresApp';
import { claveDeValidacion } from '@shared/errores/validacion';
import { esDia, moverDia } from '@shared/i18n/calendario';

import {
  cumplidosRecientes,
  esquemaBorradorHabito,
  fechaDeHoy,
  LARGO_DE_LA_NOTA,
  type BorradorHabito,
  type Habito,
} from '../models/habito';
import { estaTerminado } from './habitosDeHoy';
import type { LecturaHabitos, RepositorioHabitos } from '../repositories/repositorioHabitos';

function errorValidacion(claveMensaje: string): ErrorApp {
  return new ErrorApp({
    codigo: 'HABITO_INVALIDO',
    categoria: 'validacion',
    claveMensaje,
    puedeReintentarse: false,
  });
}

export async function listarHabitos(repositorio: RepositorioHabitos): Promise<LecturaHabitos> {
  return repositorio.listar();
}

export async function guardarHabito(
  repositorio: RepositorioHabitos,
  borrador: BorradorHabito,
): Promise<Habito> {
  // Al editar, lo que no se menciona se queda como estaba: rellenarlo aquí
  // movía la fecha de inicio a hoy cada vez que alguien corregía el título.
  const datos: BorradorHabito =
    borrador.id === undefined ? { fechaInicio: fechaDeHoy(), ...borrador } : borrador;

  const validado = esquemaBorradorHabito.safeParse(datos);
  if (!validado.success) {
    throw errorValidacion(claveDeValidacion(validado.error));
  }

  const { titulo, descripcion } = validado.data;
  return repositorio.guardar({ ...datos, titulo, descripcion });
}

/**
 * Alterna un día: si estaba cumplido lo retira, si no lo marca. Sin decir cuál, hoy.
 *
 * Los de antes también: quien lo hizo ayer y no lo apuntó no tiene por qué perderlo.
 */
export async function alternarDia(
  repositorio: RepositorioHabitos,
  parametros: { readonly habitoId: string; readonly fecha?: string; readonly hoy?: string },
): Promise<boolean> {
  const hoy = parametros.hoy ?? fechaDeHoy();
  const { habitoId, fecha = hoy } = parametros;
  if (!esDia(fecha) || fecha > hoy) throw errorValidacion('habitos.errores.fechaInvalida');
  const dias = await repositorio.diasCumplidos(habitoId);

  if (dias.includes(fecha)) {
    // Deshacer retira el registro. No queda constancia de un fallo, porque
    // nunca se registra lo que alguien no hizo.
    await repositorio.deshacerCumplido(habitoId, fecha);
    return false;
  }

  await repositorio.marcarCumplido({ habitoId, fecha });
  return true;
}

/**
 * Escribe cómo fue un día. Si no estaba anotado, queda anotado: nadie cuenta cómo le fue algo
 * que no hizo.
 */
export async function anotarComoFue(
  repositorio: RepositorioHabitos,
  parametros: {
    readonly habitoId: string;
    readonly fecha: string;
    readonly nota: string;
    readonly hoy?: string;
  },
): Promise<void> {
  const { habitoId, fecha, hoy = fechaDeHoy() } = parametros;
  const nota = parametros.nota.trim();
  if (!esDia(fecha) || fecha > hoy) throw errorValidacion('habitos.errores.fechaInvalida');
  if (nota.length > LARGO_DE_LA_NOTA) throw errorValidacion('habitos.errores.notaLarga');
  await repositorio.marcarCumplido({ habitoId, fecha, nota });
}

export interface ResumenHabito {
  readonly cumplidoHoy: boolean;
  /** Días cumplidos en la ventana. Nunca días perdidos. */
  readonly cumplidos: number;
  readonly ventana: number;
  /** Los días de esta última semana en que se hizo. */
  readonly ultimos: readonly string[];
}

/**
 * Resumen de un hábito, en positivo.
 *
 * «7 de los últimos 30» acompaña. «Llevas 23 días sin» culpabiliza, y el
 * Documento 13 lo prohíbe expresamente. La diferencia no es de redacción:
 * esta función no puede devolver lo segundo porque no lo calcula.
 */
export async function resumirHabito(
  repositorio: RepositorioHabitos,
  parametros: { readonly habitoId: string; readonly hoy?: string; readonly ventana?: number },
): Promise<ResumenHabito> {
  const hoy = parametros.hoy ?? fechaDeHoy();
  const ventana = parametros.ventana ?? 30;
  const dias = await repositorio.diasCumplidos(parametros.habitoId);

  return {
    cumplidoHoy: dias.includes(hoy),
    cumplidos: cumplidosRecientes(dias, hoy, ventana),
    ventana,
    ultimos: dias.filter((dia) => dia > moverDia(hoy, -7) && dia <= hoy),
  };
}

/**
 * Lo deja en pausa o lo retoma. En pausa no avisa ni sale en el día. El que llegó a su último
 * día se retoma sin fecha.
 *
 * Lo demás se queda como estaba, también la hora del aviso: retomarlo no es volver a
 * configurarlo.
 */
export async function pausarHabito(
  repositorio: RepositorioHabitos,
  { id, activo, fechaFin }: Pick<Habito, 'id' | 'activo' | 'fechaFin'>,
  hoy: string = fechaDeHoy(),
): Promise<Habito> {
  // Se vuelve a leer: el de la lista puede ser de antes de corregirlo en otro teléfono.
  const vigente = await repositorio.obtener(id);
  if (vigente === null) throw errorValidacion('notificaciones.apertura.noExiste');
  const { titulo, descripcion } = vigente;
  return repositorio.guardar({
    id,
    titulo,
    descripcion,
    ...(estaTerminado({ fechaFin }, hoy) ? { activo: true, fechaFin: null } : { activo: !activo }),
  });
}

export async function eliminarHabito(repositorio: RepositorioHabitos, id: string): Promise<void> {
  await repositorio.eliminar(id);
}
