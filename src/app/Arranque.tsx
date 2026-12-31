// Arranque de la aplicación: decide si mostrar el flujo de autenticación o
// las pestañas.
//
// El contenido privado no se monta hasta que la sesión está lista: antes no
// existe siquiera en el árbol de componentes, así que no puede filtrarse por
// descuido. Una vez abierta, bloquear lo oculta y borra las claves, pero no lo
// desmonta; el motivo está en `VigilanteBloqueo`.
//
// Aquí no hay lógica de negocio: solo se traduce el paso que devuelve el caso
// de uso a una fase de la sesión. Quien decide qué hacer con una cuenta es
// `accesoACuenta` (invariante 10).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';

import type { ModoAcceso } from '@modules/autenticacion/screens/PantallaAcceso';
import { VigilanteBloqueo } from '@modules/autenticacion/services/VigilanteBloqueo';
import {
  bloquearSesion,
  comprobarQueNoHaceFaltaLaClave,
  confirmarCuenta,
  crearCuenta,
  entrarConCuenta,
  reabrirSesion,
  reanudarSesion,
  olvidarEsteDispositivo,
  salir,
  type Bloqueada,
  type ConfirmarCorreo,
  type ContrasenaAnterior,
  type DependenciasAcceso,
  type ElegirContrasena,
  type EscribirContrasena,
  type SiguientePaso,
} from '@modules/autenticacion/use-cases/accesoACuenta';
import {
  cambiarContrasena,
  type CambioDeContrasena,
  type ResultadoDelCambio,
} from '@modules/autenticacion/use-cases/cambiarContrasena';
import {
  confirmarCambioDeCorreo,
  pedirCambioDeCorreo,
  pedirOtroCodigo,
  terminarCambioDeCorreo,
  type EstadoDelCambio,
} from '@modules/autenticacion/use-cases/cambiarCorreo';
import {
  crearRecuperacionDeContrasena,
  type PasoTrasContrasena,
} from '@modules/autenticacion/use-cases/recuperarContrasena';
import { usePuertas } from '@modules/autenticacion/hooks/usePuertas';
import {
  entrarPorPuerta,
  retomarGoogle,
  type Puerta,
} from '@modules/autenticacion/use-cases/entrarPorPuerta';
import type { AccionesDelCambioDeCorreo } from '@modules/autenticacion/screens/PantallaCambiarCorreo';
import type { Credenciales } from '@modules/autenticacion/use-cases/validacion';
import {
  limpiarCuentasEliminadas,
  type DependenciasLimpieza,
} from '@modules/autenticacion/use-cases/limpiarCuentasEliminadas';
import { configuracion } from '@shared/constants/configuracion';
import { mensajeDeFallo } from '@shared/errores/fallos';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { crearNotificacionesExpo } from '@shared/services/notificaciones/notificacionesExpo';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { modeloDelAparato } from '@shared/services/supabase/modeloDelAparato';
import { borrarTemporales } from '@shared/services/storage/temporales';
import { eliminacionesCompletadas } from '@shared/services/supabase/preguntasSinSesion';
import { useEstadoSesion, type UsuarioSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import i18n from '@shared/i18n';

import { ProveedorAnalitica } from '@modules/analitica/services/contextoAnalitica';
import { usePreferenciasPuestas } from '@modules/perfil/hooks/usePerfil';
import { aplicarPreferenciasGuardadas } from '@modules/perfil/use-cases/aplicarPreferencias';
import { useAvisoTocado } from '@modules/notificaciones/hooks/useAvisoTocado';
import { AvisosAlDia } from '@modules/notificaciones/services/AvisosAlDia';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { BibliaAlDia } from '@modules/biblia/services/BibliaAlDia';
import { ClaveDeCompartirAlDia } from '@modules/iglesia/services/ClaveDeCompartirAlDia';
import { AcompanamientosAlDia } from '@modules/personas/services/AcompanamientosAlDia';
import { PlanesAlDia } from '@modules/planes/services/PlanesAlDia';
import { borrarContenidoLocal } from '@modules/sincronizacion/services/borrarContenidoLocal';
import {
  ProveedorSincronizacion,
  type ControlDeSincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';

import { FlujoAutenticacion, type AccionesAutenticacion } from './FlujoAutenticacion';
import { NavegacionRaiz } from './NavegacionRaiz';
import { PantallaDeEspera } from './PantallaDeEspera';

const DEPENDENCIAS: DependenciasAcceso = {
  plataforma: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
  modelo: modeloDelAparato(),
};

const LIMPIEZA: DependenciasLimpieza = {
  completadas: eliminacionesCompletadas,
  borrarContenido: borrarContenidoLocal,
};

// Uno para toda la vida de la aplicación: lo usan las pantallas para programar
// y la salida para retirarlo todo, y tiene que ser el mismo para que una cosa
// espere a la otra.
const avisos = crearServicioNotificaciones(crearNotificacionesExpo((clave) => i18n.t(clave)));

export function Arranque() {
  const fase = useEstadoSesion((estado) => estado.fase);
  const usuario = useEstadoSesion((estado) => estado.usuario);
  const dispositivoId = useEstadoSesion((estado) => estado.dispositivoId);
  const pasarAOnboarding = useEstadoSesion((estado) => estado.irAOnboarding);
  const pasarASinSesion = useEstadoSesion((estado) => estado.irASinSesion);
  const olvidarContrasena = useEstadoSesion((estado) => estado.olvidarContrasena);
  const comenzarAltaDeCuenta = useEstadoSesion((estado) => estado.comenzarAltaDeCuenta);
  const confirmarCorreo = useEstadoSesion((estado) => estado.confirmarCorreo);
  const comenzarRestauracion = useEstadoSesion((estado) => estado.comenzarRestauracion);
  const elegirContrasena = useEstadoSesion((estado) => estado.elegirContrasena);
  const escribirContrasena = useEstadoSesion((estado) => estado.escribirContrasena);
  const olvidarSesion = useEstadoSesion((estado) => estado.cerrarSesion);
  const abrirSesion = useEstadoSesion((estado) => estado.abrirSesion);
  const taparContenido = useEstadoSesion((estado) => estado.bloquear);
  const arrancarBloqueada = useEstadoSesion((estado) => estado.arrancarBloqueada);
  const ponerCorreo = useEstadoSesion((estado) => estado.cambiarCorreo);
  const consultas = useQueryClient();
  const { t } = useTranslation();
  usePreferenciasPuestas(usuario?.id ?? null);
  const avisoPorAbrir = useAvisoTocado(avisos);
  // Desde la bienvenida, para que ya estén cuando se llegue a la pantalla de la cuenta.
  const puertas = usePuertas(fase === 'onboarding' || fase === 'sinSesion');

  const [modo, setModo] = useState<ModoAcceso>('registro');
  const [cargando, setCargando] = useState(false);
  // Claves de i18n. Las traduce quien las pinta.
  const [mensaje, setMensaje] = useState<Pick<AccionesAutenticacion, 'errorGeneral' | 'aviso'>>({});
  const [correoEscrito, setCorreoEscrito] = useState('');
  const [porConfirmar, setPorConfirmar] = useState(false);
  // Lleva dentro la llave de la contraseña nueva: no va al estado global, y se
  // suelta en cuanto se sale de la pantalla que la usa.
  const contrasenaAnterior = useRef<ContrasenaAnterior | null>(null);
  /** La cuenta está creada, y falta el código. También lleva dentro las llaves. */
  const [sinConfirmar, setSinConfirmar] = useState<ConfirmarCorreo | null>(null);
  // Estaba entrando, y antes de abrir nada tiene que identificarse.
  const entrandoBloqueada = useRef<Bloqueada | null>(null);
  const [entrandoPor, setEntrandoPor] = useState<Puerta | null>(null);
  /** Google o Apple han dicho quién es, y falta la contraseña. */
  const [identificado, setIdentificado] = useState<ElegirContrasena | EscribirContrasena | null>(
    null,
  );

  // Al fallar la raíz se quita esto y se monta otro (ver `RescateDeRaiz`). Lo que siguiera en
  // marcha ya no puede decir en qué fase se está: el paso que la acompaña se ha ido con él, y
  // el de ahora no sabría qué enseñar.
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  const irAOnboarding = useCallback((): void => {
    if (montado.current) pasarAOnboarding();
  }, [pasarAOnboarding]);
  const irASinSesion = useCallback((): void => {
    if (montado.current) pasarASinSesion();
  }, [pasarASinSesion]);

  // El código que confirma el correo abre una sesión que solo vive en ese paso. Si se sale sin
  // haberlo terminado, por donde sea, se cierra.
  useEffect(() => () => void sinConfirmar?.dejarlo(), [sinConfirmar]);

  // El arranque se comprueba una sola vez. Sin esto, cualquier redibujado
  // durante la comprobación la lanzaría otra vez.
  const comprobando = useRef(false);

  // Lo que se leyó está descifrado en la caché, y ahí seguiría varios minutos después de
  // que ya no haya nadie dentro.
  const olvidarLoLeido = useCallback((): void => {
    consultas.clear();
    useEstadoSincronizacion.getState().reiniciar();
  }, [consultas]);

  const cerrarSesion = useCallback(
    async (como = salir, ultimaRonda?: Promise<void>): Promise<void> => {
      // El contenido desaparece ya, sin esperar a nadie. Hasta que termine no se deja
      // entrar otra vez: la salida borra lo que hay guardado en el teléfono, y no puede
      // coincidir con alguien que esté entrando.
      olvidarSesion();
      entrandoBloqueada.current = null;
      // Quien sale ya tiene cuenta. Ofrecerle crear otra parecería que la ha perdido.
      setModo('inicioSesion');
      setCargando(true);
      try {
        // Cierra la sesión en el servidor y descarta las claves de memoria. Sin
        // esto, «cerrar sesión» solo cambiaba de pantalla: el token seguía
        // siendo válido y el contenido privado, descifrable.
        await como({
          notificaciones: avisos,
          ...(ultimaRonda === undefined ? {} : { ultimaRonda }),
        });
      } catch {
        // Si el servidor no responde, la salida local ya está hecha: dejar a
        // alguien dentro porque no hay red sería peor.
      } finally {
        olvidarLoLeido();
        setCargando(false);
      }
    },
    [olvidarSesion, olvidarLoLeido],
  );

  // Nadie ha cerrado sesión, pero ya no hay con qué abrirla. Lo que quedara de quien
  // estaba no puede esperar a que vuelva: puede que la siguiente sea otra persona.
  const quedarseSinNadie = useCallback((): void => {
    if (!montado.current) return;
    olvidarSesion();
    olvidarLoLeido();
    // Si vuelve a entrar se programan otra vez. Y si falla, que no impida nada.
    void avisos.olvidarTodo().catch(() => undefined);
  }, [olvidarSesion, olvidarLoLeido]);

  // Cuando lo pide la persona. Se empieza a subir lo que falte antes de quitar nada: al
  // quitarlo, la sincronización se para. Si la sesión se cerró en otro sitio no hay con
  // qué subir.
  const sincronizacion = useRef<ControlDeSincronizacion>(null);
  const cerrarLaSuya = useCallback(
    () => cerrarSesion(salir, sincronizacion.current?.ultimaRonda()),
    [cerrarSesion],
  );
  // En un teléfono prestado. Antes de cerrar nada se mira que se pueda: si no, se dice y sigue
  // dentro, que es la única forma de que lo termine.
  const cerrarSinDejarLaClave = useCallback(async (): Promise<void> => {
    if (usuario === null) return;
    await comprobarQueNoHaceFaltaLaClave(usuario.id);
    await cerrarSesion(
      (salida) => olvidarEsteDispositivo(usuario.id, salida),
      sincronizacion.current?.ultimaRonda(),
    );
  }, [cerrarSesion, usuario]);

  // Una cuenta que se abrió con lo que había en el teléfono se comprueba con
  // el servidor en cuanto se puede: al entrar y cada vez que se desbloquea. Si
  // no contesta, cada intervalo hasta que lo haga.
  useEffect(() => {
    if (fase !== 'lista' || !porConfirmar || usuario === null) return;

    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const intentar = async (): Promise<void> => {
      const { correo } = await terminarCambioDeCorreo(usuario);
      if (!vigente) return;
      if (correo !== usuario.correo) {
        // Se vuelve a empezar, ya con el nuevo.
        ponerCorreo(correo);
        return;
      }
      const resultado = await confirmarCuenta(DEPENDENCIAS, usuario);
      // Ha podido tardar medio minuto: si ya salió o entró otra persona, esta
      // respuesta no habla de ella.
      if (!vigente) return;
      if (resultado === 'sinRespuesta') {
        reloj = setTimeout(() => void intentar(), configuracion.sincronizacion.intervaloMs);
        return;
      }
      setPorConfirmar(false);
      if (resultado !== 'alDia') {
        const retirada = resultado === 'retirada';
        await cerrarSesion(
          retirada ? (salida) => olvidarEsteDispositivo(usuario.id, salida) : salir,
        );
        setMensaje({
          errorGeneral: retirada ? 'errores.cuenta.dispositivoRetirado' : 'errores.autenticacion',
        });
        // O no la cerró nadie: se cumplió el plazo de una eliminación.
        if ((await limpiarCuentasEliminadas(LIMPIEZA)).includes(usuario.id)) {
          setModo('registro');
          setMensaje({ aviso: 'perfil.eliminar.completada' });
        }
      }
    };
    void intentar();

    return () => {
      vigente = false;
      clearTimeout(reloj);
    };
  }, [fase, porConfirmar, usuario, cerrarSesion, ponerCorreo]);

  // El servidor ya no admite esta sesión. Puede ser cualquier cosa, y averiguar
  // cuál es lo que hace `confirmarCuenta`.
  const sesionEnDuda = useEstadoSincronizacion(
    ({ claveError }) => claveError === 'errores.autenticacion',
  );
  useEffect(() => {
    if (sesionEnDuda) setPorConfirmar(true);
  }, [sesionEnDuda]);

  const aplicarPaso = useCallback(
    (paso: SiguientePaso): void => {
      if (!montado.current) return;
      contrasenaAnterior.current = paso.tipo === 'contrasenaAnterior' ? paso : null;
      entrandoBloqueada.current = paso.tipo === 'bloqueada' ? paso : null;
      setIdentificado('conContrasena' in paso ? paso : null);
      setSinConfirmar(paso.tipo === 'confirmarCorreo' ? paso : null);
      switch (paso.tipo) {
        case 'listo':
          abrirSesion(paso.usuario, paso.dispositivoId);
          setPorConfirmar(paso.porConfirmar === true);
          return;
        case 'contrasenaAnterior':
          comenzarRestauracion();
          return;
        case 'elegirContrasena':
          elegirContrasena();
          return;
        case 'escribirContrasena':
          escribirContrasena();
          return;
        case 'bloqueada':
          arrancarBloqueada(paso.usuario);
          return;
        case 'confirmarCorreo':
          setCorreoEscrito(paso.correo);
          confirmarCorreo();
          return;
        case 'volverAEntrar':
          setModo('inicioSesion');
          setCorreoEscrito(paso.correo);
          setMensaje({
            aviso:
              paso.porPuerta === true
                ? 'autenticacion.volverAEntrarPorPuerta'
                : 'autenticacion.volverAEntrar',
          });
          quedarseSinNadie();
          return;
        case 'sinSesion':
          quedarseSinNadie();
      }
    },
    [
      abrirSesion,
      arrancarBloqueada,
      comenzarRestauracion,
      confirmarCorreo,
      elegirContrasena,
      escribirContrasena,
      quedarseSinNadie,
    ],
  );

  const mostrarError = useCallback((causa: unknown): void => {
    // Nunca se muestra el error del proveedor tal cual: puede llevar dentro
    // el correo de la persona (invariante 2).
    setMensaje({ errorGeneral: mensajeDeFallo(causa) });
  }, []);

  // Si el teléfono cerró la aplicación mientras se elegía una foto o se grababa, su copia
  // sin cifrar sigue ahí.
  useEffect(borrarTemporales, []);

  useEffect(() => {
    if (fase !== 'comprobando' || comprobando.current) {
      return;
    }
    comprobando.current = true;

    void (async () => {
      try {
        const paso = await reanudarSesion();
        if (paso.tipo === 'sinSesion' || paso.tipo === 'volverAEntrar') {
          // Puede que la haya abierto Google al volver: Android la cierra a veces mientras
          // se está en el navegador.
          try {
            const seguido = await retomarGoogle(DEPENDENCIAS);
            if (seguido !== null) {
              aplicarPaso(seguido);
              return;
            }
          } catch (causa) {
            setModo('inicioSesion');
            mostrarError(causa);
            irASinSesion();
            return;
          }
        }
        if ('usuario' in paso) await aplicarPreferenciasGuardadas(paso.usuario.id);
        // Sin sesión guardada, primero se explica qué es la aplicación. Que
        // alguien vea el onboarding no revela nada de nadie.
        if (paso.tipo === 'sinSesion') {
          quedarseSinNadie();
          irAOnboarding();
          // Quien cerró sesión con la eliminación en marcha también espera que
          // aquí no quede nada. Por detrás: no hay nadie esperando.
          void limpiarCuentasEliminadas(LIMPIEZA);
          return;
        }
        aplicarPaso(paso);
      } catch {
        // Si la comprobación falla —sin red, por ejemplo— se entra por el
        // camino normal en lugar de dejar al usuario mirando una pantalla de
        // carga eterna.
        irAOnboarding();
      }
    })();
  }, [fase, aplicarPaso, irAOnboarding, irASinSesion, mostrarError, quedarseSinNadie]);

  const enviarCredenciales = useCallback(
    (credenciales: Credenciales): void => {
      setMensaje({});
      setCorreoEscrito(credenciales.correo);
      setCargando(true);
      if (modo === 'registro') {
        comenzarAltaDeCuenta();
      }

      void (async () => {
        try {
          const paso =
            modo === 'registro'
              ? await crearCuenta(DEPENDENCIAS, credenciales)
              : await entrarConCuenta(DEPENDENCIAS, credenciales);
          aplicarPaso(paso);
        } catch (causa) {
          mostrarError(causa);
          irASinSesion();
        } finally {
          setCargando(false);
        }
      })();
    },
    [modo, aplicarPaso, comenzarAltaDeCuenta, irASinSesion, mostrarError],
  );

  const entrarPor = useCallback(
    (puerta: Puerta): void => {
      setMensaje({});
      setEntrandoPor(puerta);
      void (async () => {
        try {
          const paso = await entrarPorPuerta(DEPENDENCIAS, puerta);
          // Quien lo deja a medias sigue donde estaba. No es un fallo ni hay que decir nada.
          if (paso !== null) aplicarPaso(paso);
        } catch (causa) {
          mostrarError(causa);
        } finally {
          setEntrandoPor(null);
        }
      })();
    },
    [aplicarPaso, mostrarError],
  );

  // Si falla, lo dice la propia pantalla: recogerlo aquí lo guardaría para la de
  // acceso, y quien escribió mal la contraseña no vería nada.
  const seguirDesde = useCallback(
    async (que: (paso: ContrasenaAnterior) => Promise<SiguientePaso>): Promise<void> => {
      if (contrasenaAnterior.current === null) irASinSesion();
      else aplicarPaso(await que(contrasenaAnterior.current));
    },
    [aplicarPaso, irASinSesion],
  );

  const alRecuperarContrasena = useCallback(
    (paso: PasoTrasContrasena): void => {
      if (paso.tipo !== 'contrasenaCambiada') {
        aplicarPaso(paso);
        return;
      }
      setMensaje({ aviso: 'autenticacion.recuperar.cambiada' });
      irASinSesion();
    },
    [aplicarPaso, irASinSesion],
  );

  const alCambiarContrasena = useCallback(
    async (cambio: CambioDeContrasena): Promise<ResultadoDelCambio> => {
      if (usuario === null) throw new Error('Nadie dentro');
      const resultado = await cambiarContrasena(DEPENDENCIAS, usuario, cambio);
      // Lo que falte lo termina la misma comprobación que se hace al abrir.
      if (resultado !== 'hecho') setPorConfirmar(true);
      return resultado;
    },
    [usuario],
  );

  const cambioDeCorreo = useMemo((): AccionesDelCambioDeCorreo => {
    const seguir = async (
      accion: (quien: UsuarioSesion) => Promise<EstadoDelCambio>,
    ): Promise<EstadoDelCambio> => {
      if (usuario === null) throw new Error('Nadie dentro');
      const estado = await accion(usuario);
      if (estado.tipo === 'hecho') ponerCorreo(estado.usuario.correo);
      // El sobre lo sube la misma comprobación que se hace al abrir.
      if (estado.tipo === 'hecho' || estado.tipo === 'faltaTerminar') setPorConfirmar(true);
      return estado;
    };
    return {
      pedir: (datos) => seguir((quien) => pedirCambioDeCorreo(DEPENDENCIAS, quien, datos)),
      pedirOtro: () => seguir(pedirOtroCodigo),
      confirmar: (codigo) => seguir((quien) => confirmarCambioDeCorreo(quien, codigo)),
    };
  }, [usuario, ponerCorreo]);

  const bloquear = useCallback((): void => {
    // Primero se tapa y después se borran las claves: al revés, una pantalla
    // que se redibujara entre medias intentaría descifrar sin ellas.
    taparContenido();
    bloquearSesion();
    Keyboard.dismiss();
  }, [taparContenido]);

  const desbloquear = useCallback(async (): Promise<boolean> => {
    const actual = useEstadoSesion.getState().usuario;
    const identificado = await pedirDesbloqueoBiometrico(i18n.t('seguridad.desbloquearMotivo'));
    // Sin saber de quién es la sesión no se abre nada, aunque la huella valga.
    if (!identificado || actual === null || !montado.current) return false;

    // Quien estaba entrando sigue por donde iba. Si falla se queda aquí, y se puede repetir.
    const seguir = entrandoBloqueada.current?.seguir;
    const paso = seguir === undefined ? await reabrirSesion(actual.id) : await seguir();
    if (paso.tipo !== 'reabierta') {
      aplicarPaso(paso);
      return true;
    }
    if (!montado.current) return false;
    abrirSesion(actual);
    // Puede llevar horas sin abrirse, y entretanto haberse retirado desde otro.
    setPorConfirmar(true);
    // Una lectura que coincidiera con el bloqueo se quedó sin claves y contó
    // lo que no pudo abrir como ilegible. Se relee todo para que nadie vea un
    // aviso de contenido perdido que no lo está.
    void consultas.invalidateQueries();
    return true;
  }, [abrirSesion, aplicarPaso, consultas]);

  const acciones = useMemo<AccionesAutenticacion>(
    () => ({
      modo,
      cargando,
      ...mensaje,
      alEnviarCredenciales: enviarCredenciales,
      alCambiarModo: () => {
        setMensaje({});
        setModo(modo === 'registro' ? 'inicioSesion' : 'registro');
      },
      alElegirModo: (elegido) => {
        setMensaje({});
        setModo(elegido);
      },
      correoEscrito,
      alOlvidarContrasena: (correo) => {
        setMensaje({});
        setCorreoEscrito(correo);
        setSinConfirmar(null);
        // La cuenta ya existe: al volver, o si después no se puede entrar, no toca crearla.
        setModo('inicioSesion');
        olvidarContrasena();
      },
      crearRecuperacion: () => crearRecuperacionDeContrasena(DEPENDENCIAS),
      alRecuperarContrasena,
      puertas,
      entrandoPor,
      alEntrarPorPuerta: entrarPor,
      correoSinConfirmar: sinConfirmar,
      alConfirmarCorreo: async (codigo) => {
        if (sinConfirmar !== null) aplicarPaso(await sinConfirmar.conCodigo(codigo));
      },
      alDecirQueYaEstaConfirmado: async () => {
        if (sinConfirmar !== null) aplicarPaso(await sinConfirmar.yaConfirmado());
      },
      alPedirOtroCodigo: async () => sinConfirmar?.pedirOtro(),
      alDejarDeConfirmar: (elegido) => {
        setSinConfirmar(null);
        setModo(elegido);
        irASinSesion();
      },
      identificado,
      alDarContrasena: async (contrasena) => {
        if (identificado !== null) aplicarPaso(await identificado.conContrasena(contrasena));
      },
      alAbrirConAnterior: (contrasena) => seguirDesde((paso) => paso.conAnterior(contrasena)),
      alEmpezarDeNuevo: () => seguirDesde((paso) => paso.empezarDeNuevo()),
      alDejarDeRestaurar: () => aplicarPaso({ tipo: 'sinSesion' }),
      alDesbloquear: desbloquear,
      alCerrarSesion: cerrarLaSuya,
    }),
    [
      modo,
      cargando,
      mensaje,
      correoEscrito,
      enviarCredenciales,
      olvidarContrasena,
      alRecuperarContrasena,
      puertas,
      entrandoPor,
      entrarPor,
      sinConfirmar,
      irASinSesion,
      identificado,
      seguirDesde,
      aplicarPaso,
      desbloquear,
      cerrarLaSuya,
    ],
  );

  // Sin usuario o sin dispositivo dado de alta no se puede sincronizar, y
  // montar el contenido igualmente escribiría en una base que nadie sube. Al
  // arrancar bloqueada tampoco hay dispositivo: todavía no hay nada que montar.
  const bloqueada = fase === 'bloqueada';
  if (usuario === null || dispositivoId === null || (fase !== 'lista' && !bloqueada)) {
    return <FlujoAutenticacion acciones={acciones} />;
  }

  return (
    <View style={styles.lleno}>
      <VigilanteBloqueo usuarioId={usuario.id} bloqueada={bloqueada} alBloquear={bloquear}>
        <ProveedorSincronizacion
          ref={sincronizacion}
          usuarioId={usuario.id}
          dispositivoId={dispositivoId}
          mientrasCarga={<PantallaDeEspera mensaje={t('comun.cargando')} />}
          alCerrarSesion={() => void cerrarLaSuya()}
        >
          {/*
            Los avisos van dentro de la sincronización porque salen de los
            hábitos, que viven en la base local. Y `AvisosAlDia` no pinta nada:
            solo mantiene programado lo que corresponde mientras la aplicación
            está abierta.
          */}
          <PlanesAlDia />
          <AcompanamientosAlDia />
          <BibliaAlDia />
          <ClaveDeCompartirAlDia />
          <ProveedorNotificaciones servicio={avisos}>
            <AvisosAlDia />
            {/*
              La analítica va por dentro y no por fuera: sin consentimiento no
              envía nada, y el consentimiento vive en los ajustes, que necesitan
              la sesión abierta.
            */}
            <ProveedorAnalitica>
              <NavegacionRaiz
                alCerrarSesion={(quitarLaClave) =>
                  quitarLaClave ? cerrarSinDejarLaClave() : cerrarLaSuya()
                }
                alCambiarContrasena={alCambiarContrasena}
                cambioDeCorreo={cambioDeCorreo}
                avisoPorAbrir={avisoPorAbrir}
              />
            </ProveedorAnalitica>
          </ProveedorNotificaciones>
        </ProveedorSincronizacion>
      </VigilanteBloqueo>

      {bloqueada ? <FlujoAutenticacion acciones={acciones} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lleno: { flex: 1 },
});
