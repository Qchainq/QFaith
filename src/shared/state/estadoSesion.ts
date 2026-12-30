// Estado global de sesión. Zustand se reserva para lo que de verdad es
// global (Documento 2): quién ha entrado, si el contenido privado está
// desbloqueado y en qué punto del alta estamos.
//
// Aquí nunca se guarda material de clave ni contenido descifrado: las claves
// viven en el servicio de claves y los datos en React Query o en la base
// local.
import { create } from 'zustand';

/**
 * Fases por las que pasa el arranque de la aplicación.
 *
 * `bloqueada` es distinto de `sinSesion`: hay cuenta y claves en este
 * dispositivo, pero el contenido privado sigue cifrado hasta que el usuario
 * se identifique.
 */
export type FaseSesion =
  | 'comprobando'
  | 'onboarding'
  | 'sinSesion'
  | 'contrasenaOlvidada'
  | 'preparandoCuenta'
  | 'confirmandoCorreo'
  | 'eligiendoContrasena'
  | 'escribiendoContrasena'
  | 'restaurando'
  | 'bloqueada'
  | 'lista';

export interface UsuarioSesion {
  readonly id: string;
  readonly correo: string;
}

interface EstadoSesion {
  readonly fase: FaseSesion;
  readonly usuario: UsuarioSesion | null;
  /**
   * UUID que el servidor asignó a este dispositivo.
   *
   * Vive aquí porque lo necesita la sincronización para atribuir cada cambio,
   * y no se puede inventar en el cliente: la columna que lo guarda es una
   * clave ajena a `devices`.
   */
  readonly dispositivoId: string | null;

  irAOnboarding(): void;
  irASinSesion(): void;
  olvidarContrasena(): void;
  comenzarAltaDeCuenta(): void;
  /** La cuenta está creada, y falta el código que ha llegado a su correo. */
  confirmarCorreo(): void;
  /** Google o Apple han dicho quién es, y a la cuenta le falta la contraseña. */
  elegirContrasena(): void;
  /** Lo mismo, pero ya la tiene: hace falta para abrir lo escrito en este teléfono. */
  escribirContrasena(): void;
  /** Entró, pero el contenido sigue cerrado con la contraseña de antes. */
  comenzarRestauracion(): void;
  abrirSesion(usuario: UsuarioSesion, dispositivoId?: string | null): void;
  /** Tapa el contenido de una sesión abierta. Fuera de `lista` no hace nada. */
  bloquear(): void;
  /**
   * Arranca ya bloqueada: hay cuenta, pero todavía no se han abierto claves.
   *
   * Sin dispositivo a propósito: es lo que distingue este caso del bloqueo de
   * una sesión en marcha, donde sí hay contenido montado que conservar.
   */
  arrancarBloqueada(usuario: UsuarioSesion): void;
  /** El de quien está dentro. No abre ni cierra nada. */
  cambiarCorreo(correo: string): void;
  cerrarSesion(): void;
}

export const useEstadoSesion = create<EstadoSesion>((set) => ({
  fase: 'comprobando',
  usuario: null,
  dispositivoId: null,

  irAOnboarding: () => set({ fase: 'onboarding' }),
  irASinSesion: () => set({ fase: 'sinSesion' }),
  olvidarContrasena: () => set({ fase: 'contrasenaOlvidada' }),
  comenzarAltaDeCuenta: () => set({ fase: 'preparandoCuenta' }),
  confirmarCorreo: () => set({ fase: 'confirmandoCorreo' }),
  elegirContrasena: () => set({ fase: 'eligiendoContrasena' }),
  escribirContrasena: () => set({ fase: 'escribiendoContrasena' }),
  comenzarRestauracion: () => set({ fase: 'restaurando' }),
  abrirSesion: (usuario, dispositivoId) =>
    set((estado) => ({
      fase: 'lista',
      usuario,
      // El desbloqueo biométrico reabre la sesión sin volver a dar de alta el
      // dispositivo: ahí se conserva el que ya había.
      dispositivoId: dispositivoId === undefined ? estado.dispositivoId : dispositivoId,
    })),
  bloquear: () => set((estado) => (estado.fase === 'lista' ? { fase: 'bloqueada' } : estado)),
  arrancarBloqueada: (usuario) => set({ fase: 'bloqueada', usuario, dispositivoId: null }),

  cambiarCorreo: (correo) =>
    set(({ usuario }) => (usuario === null ? {} : { usuario: { ...usuario, correo } })),

  cerrarSesion: () =>
    set({
      fase: 'sinSesion',
      usuario: null,
      dispositivoId: null,
    }),
}));
