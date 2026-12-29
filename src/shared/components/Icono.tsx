// Iconos del Design System: lineales y todos de la misma familia (Documento 3).
//
// Se piden por lo que significan, no por cómo se llaman en la biblioteca: así
// una pantalla no puede traer uno de otro estilo, y cambiar de biblioteca es
// cambiar esta tabla.
import Feather from '@expo/vector-icons/Feather';
import type { ColorValue } from 'react-native';

const DIBUJOS = {
  // Las cinco pestañas.
  inicio: 'home',
  biblia: 'book-open',
  oracion: 'heart',
  ia: 'message-circle',
  perfil: 'user',
  // Los módulos.
  diario: 'feather',
  habitos: 'check-circle',
  biblioteca: 'archive',
  memorial: 'bookmark',
  iglesia: 'users',
  sermones: 'mic',
  planes: 'map',
  pulso: 'sun',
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
  idioma: 'globe',
  nube: 'cloud',
  wifi: 'wifi',
  medir: 'bar-chart-2',
  progreso: 'list',
  // Acciones y señales.
  anadir: 'plus',
  enviar: 'send',
  buscar: 'search',
  volver: 'chevron-left',
  seguir: 'chevron-right',
  desplegar: 'chevron-down',
  plegar: 'chevron-up',
  hecho: 'check',
  porDecidir: 'git-merge',
  aviso: 'info',
  sinConexion: 'cloud-off',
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
  subrayado: 'underline',
  copiar: 'copy',
  compartir: 'share-2',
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
  documento: 'file-text',
  ayuda: 'help-circle',
  idea: 'edit',
} as const;

export type NombreIcono = keyof typeof DIBUJOS;

export interface PropsIcono {
  readonly nombre: NombreIcono;
  readonly color: ColorValue;
  readonly tamano: number;
}

export function Icono({ nombre, color, tamano }: PropsIcono) {
  return (
    <Feather
      name={DIBUJOS[nombre]}
      color={color}
      size={tamano}
      // Siempre acompaña a un texto, que es lo que lee el lector de pantalla.
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
