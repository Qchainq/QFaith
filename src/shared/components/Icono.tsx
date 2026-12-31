// Iconos del Design System: lineales y todos de la misma familia (Documento 3).
//
// Se piden por lo que significan, no por cómo se llaman en la biblioteca: así
// una pantalla no puede traer uno de otro estilo, y cambiar de biblioteca es
// cambiar esta tabla.
import Feather from '@expo/vector-icons/Feather';
import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const DIBUJOS = {
  // Las pestañas.
  inicio: 'home',
  biblia: 'book-open',
  oracion: 'heart',
  ia: 'message-circle',
  perfil: 'user',
  // Los módulos.
  diario: 'feather',
  habitos: 'check-circle',
  metas: 'target',
  iglesia: 'users',
  sermones: 'mic',
  servicio: 'gift',
  trabajo: 'briefcase',
  planes: 'map',
  pulso: 'sun',
  persona: 'user',
  reunion: 'message-square',
  // La cuenta.
  configuracion: 'settings',
  dispositivos: 'smartphone',
  papelera: 'trash-2',
  suscripcion: 'star',
  favorito: 'star',
  exportar: 'download',
  salir: 'log-out',
  eliminarCuenta: 'user-x',
  privacidad: 'lock',
  seguridad: 'shield',
  notificaciones: 'bell',
  apariencia: 'moon',
  silencio: 'moon',
  idioma: 'globe',
  nube: 'cloud',
  wifi: 'wifi',
  medir: 'bar-chart-2',
  duracion: 'watch',
  progreso: 'bar-chart-2',
  // Acciones y señales.
  anadir: 'plus',
  restar: 'minus',
  enviar: 'arrow-up',
  buscar: 'search',
  volver: 'chevron-left',
  seguir: 'chevron-right',
  desplegar: 'chevron-down',
  plegar: 'chevron-up',
  hecho: 'check',
  porDecidir: 'copy',
  aviso: 'info',
  sinConexion: 'cloud-off',
  sinCifrar: 'unlock',
  llamar: 'phone',
  organizar: 'layers',
  calendario: 'calendar',
  tarea: 'check-square',
  repetir: 'repeat',
  lugar: 'map-pin',
  notas: 'align-left',
  etiqueta: 'tag',
  lectura: 'book-open',
  reflexion: 'coffee',
  accion: 'compass',
  subrayar: 'edit-3',
  editar: 'edit-2',
  mas: 'more-horizontal',
  accesos: 'grid',
  indice: 'list',
  guardado: 'bookmark',
  archivar: 'archive',
  tableta: 'tablet',
  subrayado: 'underline',
  copiar: 'copy',
  compartir: 'share',
  comparar: 'columns',
  historial: 'clock',
  correo: 'mail',
  clave: 'key',
  ver: 'eye',
  ocultar: 'eye-off',
  cerrar: 'x',
  foto: 'image',
  camara: 'camera',
  adjuntar: 'paperclip',
  audio: 'headphones',
  grabar: 'mic',
  reproducir: 'play',
  pausar: 'pause',
  atrasar: 'rotate-ccw',
  adelantar: 'rotate-cw',
  saltar: 'skip-forward',
  documento: 'file-text',
  ayuda: 'help-circle',
  idea: 'edit',
  subir: 'arrow-up',
  bajar: 'arrow-down',
  ordenar: 'move',
  partir: 'scissors',
  // Las partes de lo que se predica.
  amanecer: 'sunrise',
  ocaso: 'sunset',
  bandera: 'flag',
  pasoA: 'corner-down-right',
  // El dinero.
  entra: 'arrow-down-left',
  sale: 'arrow-up-right',
  traspaso: 'shuffle',
  tarjeta: 'credit-card',
  presupuesto: 'pie-chart',
  tendencia: 'trending-up',
  porciento: 'percent',
  compras: 'shopping-bag',
  electricidad: 'zap',
  reparar: 'tool',
  salud: 'activity',
  cine: 'film',
  alegria: 'smile',
  paquete: 'package',
  llave: 'key',
} as const;

interface Trazo {
  readonly d: string;
  /** Relleno, y no solo el contorno. */
  readonly lleno?: true;
  /** Relleno sin contorno, y lo que encierra dentro se queda sin pintar. */
  readonly hueco?: true;
}

/**
 * Los que la biblioteca no tiene, dibujados en su misma cuadrícula de 24 y con su mismo
 * trazo. Los `…Lleno` son los de la pestaña en la que se está.
 */
const PROPIOS = {
  // Piedras apiladas: «para que esto sea señal entre vosotros» (Josué 4).
  memorial: [
    { d: 'M9.6 4.2h4.6a2 2 0 0 1 0 4H9.8a2 2 0 0 1-.2-4z' },
    { d: 'M7.6 9.8h8.6a2.3 2.3 0 0 1 0 4.6H7.8a2.3 2.3 0 0 1-.2-4.6z' },
    { d: 'M5.6 15.8h12.8a2.5 2.5 0 0 1 0 5H5.6a2.5 2.5 0 0 1 0-5z' },
  ],
  // Un atril con la hoja encima: desde donde se habla.
  predicacion: [
    { d: 'M4.6 4.2h14.8l-1.9 7.6H6.5z' },
    { d: 'M9.4 8h5.2' },
    { d: 'M12 11.8v8.4' },
    { d: 'M7.6 20.4h8.8' },
  ],
  // Una billetera.
  finanzas: [
    {
      d: 'M17 7.6V5.4a1.6 1.6 0 0 0-1.6-1.6H5a2 2 0 0 0 0 3.8h13.6a2 2 0 0 1 2 2v8.6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5.7',
    },
    { d: 'M20.6 11.7h-4.2a2.1 2.1 0 0 0 0 4.2h4.2' },
  ],
  banco: [
    { d: 'M3 9.4L12 4l9 5.4z' },
    { d: 'M5.6 9.6v7.6' },
    { d: 'M10 9.6v7.6' },
    { d: 'M14 9.6v7.6' },
    { d: 'M18.4 9.6v7.6' },
    { d: 'M3 20.2h18' },
  ],
  billete: [
    { d: 'M2.6 6.4h18.8v11.2H2.6z' },
    { d: 'M14.6 12a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0z' },
    { d: 'M5.9 12h.01' },
    { d: 'M18.1 12h.01' },
  ],
  cubiertos: [
    { d: 'M7 3.2v17.6' },
    { d: 'M4.4 3.2v4.4a2.6 2.6 0 0 0 5.2 0V3.2' },
    { d: 'M17.2 20.8v-6.2h-2.8V7.4c0-2.4 1.2-3.9 2.8-4.2v11.4' },
  ],
  bus: [
    { d: 'M5.2 4.2h13.6a1.8 1.8 0 0 1 1.8 1.8v11.2H3.4V6a1.8 1.8 0 0 1 1.8-1.8z' },
    { d: 'M3.4 11.4h17.2' },
    { d: 'M7 17.4v2.4' },
    { d: 'M17 17.4v2.4' },
    { d: 'M7.4 14.4h.01' },
    { d: 'M16.6 14.4h.01' },
  ],
  birrete: [
    { d: 'M2.2 9.2L12 4.4l9.8 4.8L12 14z' },
    { d: 'M6.4 11.6v4.8c3 2.4 8.2 2.4 11.2 0v-4.8' },
    { d: 'M21.8 9.2v5.6' },
  ],
  // Lo que se siembra y crece.
  brote: [
    { d: 'M12 21v-8.4' },
    { d: 'M12 13.4C11.8 9.2 9.4 7 5 6.8c0 4.4 2.4 6.8 7 6.6z' },
    { d: 'M12 10.8c.2-3.8 2.6-6 7-6.2 0 4.2-2.6 6.4-7 6.2z' },
  ],
  // Una bombilla: por donde entra la idea.
  luz: [
    {
      d: 'M12 2.8a6.4 6.4 0 0 0-3.9 11.5c.8.7 1.3 1.5 1.3 2.4h5.2c0-.9.5-1.7 1.3-2.4A6.4 6.4 0 0 0 12 2.8z',
    },
    { d: 'M9.6 19.2h4.8' },
    { d: 'M10.8 21.4h2.4' },
  ],
  biblioteca: [
    { d: 'M4 4h3.4v16H4z' },
    { d: 'M7.4 4h3.8v16H7.4z' },
    { d: 'M13.2 5.1l3.6-1 4.1 15-3.6 1z' },
    { d: 'M7.4 8.2h3.8' },
  ],
  // Las tablas de la Ley, por el Antiguo Testamento, y la cruz, por el Nuevo. Distinguen uno
  // de otro, a su tamaño: no están para adornar.
  tablas: [
    { d: 'M3 20.4V8.1a4.5 4.5 0 0 1 9 0v12.3z' },
    { d: 'M12 20.4V8.1a4.5 4.5 0 0 1 9 0v12.3z' },
    { d: 'M6.2 11.6h2.6' },
    { d: 'M6.2 15.4h2.6' },
    { d: 'M15.2 11.6h2.6' },
    { d: 'M15.2 15.4h2.6' },
  ],
  cruz: [{ d: 'M12 2.4v19.2' }, { d: 'M5.4 8.6h13.2' }],
  hoja: [
    { d: 'M20 4c.6 8.4-2.7 14-9.2 14A5.8 5.8 0 0 1 5 12.2C5 6.6 11.2 4.3 20 4z' },
    { d: 'M4 20.5c1.8-4 4.7-7 8.7-9' },
  ],
  novedades: [
    { d: 'M4 10v4h3.2l8.8 4.5V5.5L7.2 10z' },
    { d: 'M7.2 14v4.8h2.8V15.4' },
    { d: 'M19.4 9.6a3.4 3.4 0 0 1 0 4.8' },
  ],
  identificarse: [
    { d: 'M3.5 8V5.5a2 2 0 0 1 2-2H8' },
    { d: 'M16 3.5h2.5a2 2 0 0 1 2 2V8' },
    { d: 'M20.5 16v2.5a2 2 0 0 1-2 2H16' },
    { d: 'M8 20.5H5.5a2 2 0 0 1-2-2V16' },
    { d: 'M9 9v1.2' },
    { d: 'M15 9v1.2' },
    { d: 'M12 9v3.4h-1' },
    { d: 'M9 15.2c1.7 1.4 4.3 1.4 6 0' },
  ],
  cita: [
    { d: 'M5 11.5h4.5V17H5v-6c0-2.7 1.3-4.3 3.7-4.9', lleno: true },
    { d: 'M14 11.5h4.5V17H14v-6c0-2.7 1.3-4.3 3.7-4.9', lleno: true },
  ],
  letra: [
    { d: 'M3 18l5-12h.6l5 12' },
    { d: 'M4.9 13.8h6.9' },
    { d: 'M21 11.5V18' },
    { d: 'M21 14.8a2.9 2.9 0 1 1-5.8 0 2.9 2.9 0 0 1 5.8 0z' },
  ],
  inicioLleno: [
    {
      d: 'M12 2.3L3 9.3V20a1.8 1.8 0 0 0 1.8 1.8h4.4v-6.6a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1v6.6h4.4A1.8 1.8 0 0 0 21 20V9.3z',
      lleno: true,
    },
  ],
  agendaLleno: [
    { d: 'M5 4h14a2 2 0 0 1 2 2v2.5H3V6a2 2 0 0 1 2-2z', lleno: true },
    { d: 'M3 11h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', lleno: true },
    { d: 'M8 2v4' },
    { d: 'M16 2v4' },
  ],
  bibliaLleno: [
    { d: 'M2 3.5h6a3.5 3.5 0 0 1 3.3 2.4V20A4 4 0 0 0 8.5 18.7H2z', lleno: true },
    { d: 'M22 3.5h-6a3.5 3.5 0 0 0-3.3 2.4V20a4 4 0 0 1 2.8-1.3H22z', lleno: true },
  ],
  oracionLleno: [
    {
      d: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
      lleno: true,
    },
  ],
  // El globo con lo que se dice dentro, para verlo en grande.
  conversacion: [
    {
      d: 'M12 3.2c5.6 0 10 3.5 10 8.1s-4.4 8.1-10 8.1c-1.3 0-2.6-.2-3.7-.5L4 21.4l.7-4.4C3 15.5 2 13.5 2 11.3c0-4.6 4.4-8.1 10-8.1zM8.3 8.6a.9.9 0 0 0 0 1.8h7.4a.9.9 0 0 0 0-1.8zM8.3 12.3a.9.9 0 0 0 0 1.8h5a.9.9 0 0 0 0-1.8z',
      hueco: true,
    },
  ],
  guardadoLleno: [{ d: 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z', lleno: true }],
  favoritoLleno: [
    {
      d: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z',
      lleno: true,
    },
  ],
} as const satisfies Readonly<Record<string, readonly Trazo[]>>;

export type NombreIcono = keyof typeof DIBUJOS | keyof typeof PROPIOS;

const esPropio = (nombre: NombreIcono): nombre is keyof typeof PROPIOS => nombre in PROPIOS;

/** Siempre acompaña a un texto, que es lo que lee el lector de pantalla. */
const CALLADO = { accessibilityElementsHidden: true, importantForAccessibility: 'no' } as const;

export interface PropsIcono {
  readonly nombre: NombreIcono;
  readonly color: ColorValue;
  readonly tamano: number;
  /** El de alrededor de los llenos, si no es el mismo: una estrella dorada sobre blanco. */
  readonly contorno?: ColorValue;
}

export function Icono({ nombre, color, tamano, contorno = color }: PropsIcono) {
  if (!esPropio(nombre)) {
    return <Feather name={DIBUJOS[nombre]} color={color} size={tamano} {...CALLADO} />;
  }
  const trazos: readonly Trazo[] = PROPIOS[nombre];
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" {...CALLADO}>
      {trazos.map(({ d, lleno, hueco }) => (
        <Path
          key={d}
          d={d}
          stroke={hueco === true ? 'none' : contorno}
          strokeWidth={lleno === true && contorno === color ? 1 : 2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={lleno === true || hueco === true ? color : 'none'}
          fillRule="evenodd"
        />
      ))}
    </Svg>
  );
}
