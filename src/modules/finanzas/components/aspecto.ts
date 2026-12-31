// El icono y el color de cada cosa del dinero.
//
// El color separa familias (la casa, el camino, los demás), no dice si algo está bien o mal: un
// gasto no es un error, y ninguno va en rojo.
import type { NombreIcono } from '@shared/components/Icono';
import {
  esCategoriaDeSerie,
  type CategoriaDeSerie,
  type ClaseDeDeuda,
  type ClaseDePago,
  type DestinoDeDar,
  type ParaQueSeAhorra,
  type TipoDeCuenta,
  type TipoDeMovimiento,
} from '@shared/services/contenido/finanzas';
import type { NombreTinte } from '@shared/theme/tokens';

import type { Movimiento } from '../models/finanzas';
import { categoriaDeGasto } from '../use-cases/periodo';

export interface Aspecto {
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}

const ASPECTO_DE_CATEGORIA: Readonly<Record<CategoriaDeSerie, Aspecto>> = {
  salario: { icono: 'trabajo', tinte: 'oliva' },
  negocio: { icono: 'tendencia', tinte: 'oliva' },
  comisiones: { icono: 'porciento', tinte: 'oliva' },
  ventas: { icono: 'etiqueta', tinte: 'oliva' },
  honorarios: { icono: 'documento', tinte: 'oliva' },
  arriendos: { icono: 'llave', tinte: 'oliva' },
  otrosIngresos: { icono: 'entra', tinte: 'oliva' },
  alimentacion: { icono: 'cubiertos', tinte: 'dorado' },
  vivienda: { icono: 'inicio', tinte: 'marino' },
  transporte: { icono: 'bus', tinte: 'azul' },
  servicios: { icono: 'electricidad', tinte: 'dorado' },
  educacion: { icono: 'birrete', tinte: 'azul' },
  salud: { icono: 'salud', tinte: 'arcilla' },
  familia: { icono: 'iglesia', tinte: 'arcilla' },
  iglesia: { icono: 'lugar', tinte: 'marino' },
  generosidad: { icono: 'servicio', tinte: 'arcilla' },
  entretenimiento: { icono: 'cine', tinte: 'azul' },
  compras: { icono: 'compras', tinte: 'dorado' },
  impuestos: { icono: 'documento', tinte: 'marino' },
  deudas: { icono: 'tarjeta', tinte: 'marino' },
  otros: { icono: 'paquete', tinte: 'neutro' },
};
const PROPIA: Aspecto = { icono: 'etiqueta', tinte: 'neutro' };

export const aspectoDeCategoria = (categoria: string | null): Aspecto =>
  categoria !== null && esCategoriaDeSerie(categoria) ? ASPECTO_DE_CATEGORIA[categoria] : PROPIA;

export const ASPECTO_DE_TIPO: Readonly<Record<TipoDeMovimiento, Aspecto>> = {
  ingreso: { icono: 'entra', tinte: 'oliva' },
  gasto: { icono: 'sale', tinte: 'azul' },
  traspaso: { icono: 'traspaso', tinte: 'marino' },
  aporte: { icono: 'brote', tinte: 'oliva' },
  retiro: { icono: 'brote', tinte: 'dorado' },
  pago: { icono: 'tarjeta', tinte: 'marino' },
  prestamo: { icono: 'entra', tinte: 'marino' },
  ajuste: { icono: 'comparar', tinte: 'neutro' },
};

/** De un gasto o un ingreso manda su categoría; de lo demás, lo que es. */
export const aspectoDeMovimiento = (movimiento: Movimiento): Aspecto =>
  movimiento.tipo === 'gasto' || movimiento.tipo === 'ingreso'
    ? aspectoDeCategoria(
        movimiento.tipo === 'gasto'
          ? categoriaDeGasto(movimiento)
          : (movimiento.categoria ?? 'otrosIngresos'),
      )
    : ASPECTO_DE_TIPO[movimiento.tipo];

export const ASPECTO_DE_CUENTA: Readonly<Record<TipoDeCuenta, Aspecto>> = {
  efectivo: { icono: 'billete', tinte: 'oliva' },
  banco: { icono: 'banco', tinte: 'marino' },
  ahorros: { icono: 'brote', tinte: 'oliva' },
  billetera: { icono: 'dispositivos', tinte: 'arcilla' },
  otra: { icono: 'finanzas', tinte: 'neutro' },
};

export const ASPECTO_DE_PAGO: Readonly<Record<ClaseDePago, Aspecto>> = {
  arriendo: { icono: 'inicio', tinte: 'marino' },
  servicios: { icono: 'electricidad', tinte: 'dorado' },
  internet: { icono: 'wifi', tinte: 'azul' },
  telefonia: { icono: 'dispositivos', tinte: 'azul' },
  credito: { icono: 'banco', tinte: 'marino' },
  tarjeta: { icono: 'tarjeta', tinte: 'marino' },
  seguro: { icono: 'seguridad', tinte: 'oliva' },
  matricula: { icono: 'birrete', tinte: 'azul' },
  impuestos: { icono: 'documento', tinte: 'marino' },
  suscripcion: { icono: 'repetir', tinte: 'arcilla' },
  otro: { icono: 'calendario', tinte: 'neutro' },
};

export const ASPECTO_DE_DEUDA: Readonly<Record<ClaseDeDeuda, Aspecto>> = {
  prestamo: { icono: 'banco', tinte: 'marino' },
  tarjeta: { icono: 'tarjeta', tinte: 'azul' },
  persona: { icono: 'persona', tinte: 'arcilla' },
  otra: { icono: 'documento', tinte: 'neutro' },
};

export const ASPECTO_DE_AHORRO: Readonly<Record<ParaQueSeAhorra, Aspecto>> = {
  emergencia: { icono: 'seguridad', tinte: 'oliva' },
  vivienda: { icono: 'inicio', tinte: 'marino' },
  vehiculo: { icono: 'bus', tinte: 'azul' },
  estudios: { icono: 'birrete', tinte: 'azul' },
  viaje: { icono: 'planes', tinte: 'arcilla' },
  emprender: { icono: 'tendencia', tinte: 'oliva' },
  hijos: { icono: 'iglesia', tinte: 'arcilla' },
  jubilacion: { icono: 'ocaso', tinte: 'dorado' },
  otro: { icono: 'brote', tinte: 'oliva' },
};

export const ASPECTO_DE_DAR: Readonly<Record<DestinoDeDar, Aspecto>> = {
  diezmo: { icono: 'servicio', tinte: 'arcilla' },
  ofrenda: { icono: 'oracion', tinte: 'arcilla' },
  necesidad: { icono: 'iglesia', tinte: 'arcilla' },
  donacion: { icono: 'paquete', tinte: 'dorado' },
  misiones: { icono: 'idioma', tinte: 'azul' },
  ministerio: { icono: 'predicacion', tinte: 'marino' },
  ayudaFamiliar: { icono: 'inicio', tinte: 'oliva' },
};
