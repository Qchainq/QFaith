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
import { Keyboard, Platform, StyleSheet, View } from 'react-native';

import type { ModoAcceso } from '@modules/autenticacion/screens/PantallaAcceso';
import { VigilanteBloqueo } from '@modules/autenticacion/services/VigilanteBloqueo';
import {
  bloquearSesion,
  confirmarCuenta,
  crearCuenta,
  entrarConCuenta,
  reabrirSesion,
  reanudarSesion,
  restaurarCuenta,
  salir,
  type DependenciasAcceso,
  type SiguientePaso,
} from '@modules/autenticacion/use-cases/accesoACuenta';
import {
  crearRecuperacionDeContrasena,
  type PasoTrasContrasena,
} from '@modules/autenticacion/use-cases/recuperarContrasena';
import {
  limpiarCuentasEliminadas,
  type DependenciasLimpieza,
} from '@modules/autenticacion/use-cases/limpiarCuentasEliminadas';
import { configuracion } from '@shared/constants/configuracion';
import { esErrorApp } from '@shared/errores/erroresApp';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { crearNotificacionesExpo } from '@shared/services/notificaciones/notificacionesExpo';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { eliminacionesCompletadas } from '@shared/services/supabase/eliminacionesCompletadas';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import i18n from '@shared/i18n';

import { ProveedorAnalitica } from '@modules/analitica/services/contextoAnalitica';
import { AvisosAlDia } from '@modules/notificaciones/services/AvisosAlDia';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { borrarContenidoLocal } from '@modules/sincronizacion/services/borrarContenidoLocal';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';

import { FlujoAutenticacion, type AccionesAutenticacion } from './FlujoAutenticacion';
import { NavegacionRaiz } from './NavegacionRaiz';

const DEPENDENCIAS: DependenciasAcceso = {
  plataforma: Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web',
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
  const irAOnboarding = useEstadoSesion((estado) => estado.irAOnboarding);
  const irASinSesion = useEstadoSesion((estado) => estado.irASinSesion);
  const olvidarContrasena = useEstadoSesion((estado) => estado.olvidarContrasena);
  const comenzarAltaDeCuenta = useEstadoSesion((estado) => estado.comenzarAltaDeCuenta);
  const comenzarRestauracion = useEstadoSesion((estado) => estado.comenzarRestauracion);
  const prepararFrase = useEstadoSesion((estado) => estado.prepararFrase);
  const olvidarSesion = useEstadoSesion((estado) => estado.cerrarSesion);
  const abrirSesion = useEstadoSesion((estado) => estado.abrirSesion);
  const taparContenido = useEstadoSesion((estado) => estado.bloquear);
  const arrancarBloqueada = useEstadoSesion((estado) => estado.arrancarBloqueada);
  const consultas = useQueryClient();

  const [modo, setModo] = useState<ModoAcceso>('registro');
  const [cargando, setCargando] = useState(false);
  // Claves de i18n. Las traduce quien las pinta.
  const [mensaje, setMensaje] = useState<Pick<AccionesAutenticacion, 'errorGeneral' | 'aviso'>>({});
  const [correoEscrito, setCorreoEscrito] = useState('');
  const [porConfirmar, setPorConfirmar] = useState(false);

  // El arranque se comprueba una sola vez. Sin esto, cualquier redibujado
  // durante la comprobación la lanzaría otra vez.
  const comprobando = useRef(false);

  const cerrarSesion = useCallback(async (): Promise<void> => {
    // El contenido desaparece ya, sin esperar a nadie. Mientras el servidor
    // contesta no se deja entrar otra vez: la salida, que llegaría después,
    // cerraría la sesión nueva.
    olvidarSesion();
    setCargando(true);
    try {
      // Cierra la sesión en el servidor y descarta las claves de memoria. Sin
      // esto, «cerrar sesión» solo cambiaba de pantalla: el token seguía
      // siendo válido y el contenido privado, descifrable.
      await salir({ notificaciones: avisos });
    } catch {
      // Si el servidor no responde, la salida local ya está hecha: dejar a
      // alguien dentro porque no hay red sería peor.
    } finally {
      // Lo que se leyó está descifrado en la caché, y ahí seguiría varios
      // minutos después de salir.
      consultas.clear();
      useEstadoSincronizacion.getState().reiniciar();
      setCargando(false);
    }
  }, [olvidarSesion, consultas]);

  // Una cuenta que se abrió con lo que había en el teléfono se comprueba con
  // el servidor en cuanto se puede: al entrar, cada vez que se desbloquea y
  // cada intervalo, hasta que conteste.
  useEffect(() => {
    if (fase !== 'lista' || !porConfirmar || usuario === null) return;

    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const intentar = async (): Promise<void> => {
      const resultado = await confirmarCuenta(DEPENDENCIAS, usuario);
      // Ha podido tardar medio minuto: si ya salió o entró otra persona, esta
      // respuesta no habla de ella.
      if (!vigente) return;
      if (resultado === 'sinRespuesta') {
        reloj = setTimeout(() => void intentar(), configuracion.sincronizacion.intervaloMs);
        return;
      }
      setPorConfirmar(false);
      if (resultado === 'cerrada') {
        await cerrarSesion();
        setModo('inicioSesion');
        setMensaje({ errorGeneral: 'errores.autenticacion' });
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
  }, [fase, porConfirmar, usuario, cerrarSesion]);

  const aplicarPaso = useCallback(
    (paso: SiguientePaso): void => {
      switch (paso.tipo) {
        case 'listo':
          abrirSesion(paso.usuario, paso.dispositivoId);
          setPorConfirmar(paso.porConfirmar === true);
          return;
        case 'mostrarFrase':
          // La sesión no se abre hasta que confirma que la anotó: es la única
          // vez que la frase existe fuera de su cabeza. Se hace en una sola
          // actualización para que la fase no pase por `lista` ni un instante.
          prepararFrase(paso.usuario, paso.frase, paso.dispositivoId);
          return;
        case 'restaurarConFrase':
          comenzarRestauracion();
          return;
        case 'bloqueada':
          arrancarBloqueada(paso.usuario);
          return;
        case 'confirmarCorreo':
          // Al volver ya tiene cuenta: lo que le toca es entrar.
          setModo('inicioSesion');
          setMensaje({ aviso: 'errores.cuenta.correoSinConfirmar' });
          irASinSesion();
          return;
        case 'sinSesion':
          irASinSesion();
      }
    },
    [abrirSesion, arrancarBloqueada, comenzarRestauracion, irASinSesion, prepararFrase],
  );

  const mostrarError = useCallback((causa: unknown): void => {
    // Nunca se muestra el error del proveedor tal cual: puede llevar dentro
    // el correo de la persona (invariante 2).
    setMensaje({ errorGeneral: esErrorApp(causa) ? causa.claveMensaje : 'errores.generico' });
  }, []);

  useEffect(() => {
    if (fase !== 'comprobando' || comprobando.current) {
      return;
    }
    comprobando.current = true;

    void (async () => {
      try {
        const paso = await reanudarSesion(DEPENDENCIAS);
        // Sin sesión guardada, primero se explica qué es la aplicación. Que
        // alguien vea el onboarding no revela nada de nadie.
        if (paso.tipo === 'sinSesion') {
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
  }, [fase, aplicarPaso, irAOnboarding]);

  const enviarCredenciales = useCallback(
    (credenciales: { correo: string; contrasena: string }): void => {
      setMensaje({});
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

  // Si falla, lo dice la propia pantalla de restaurar. Recogerlo aquí lo
  // guardaba para la de acceso, y quien escribía mal una palabra no veía nada.
  const restaurar = useCallback(
    async (frase: string): Promise<void> => {
      setMensaje({});
      const paso = await restaurarCuenta(DEPENDENCIAS, frase);
      if (paso.tipo === 'sinSesion') {
        setModo('inicioSesion');
        setMensaje({ errorGeneral: 'errores.autenticacion' });
      }
      aplicarPaso(paso);
    },
    [aplicarPaso],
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
    if (!identificado || actual === null) return false;

    const paso = await reabrirSesion(DEPENDENCIAS, actual.id);
    if (paso.tipo !== 'reabierta') {
      aplicarPaso(paso);
      return true;
    }
    abrirSesion(actual);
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
      correoEscrito,
      alOlvidarContrasena: (correo) => {
        setMensaje({});
        setCorreoEscrito(correo);
        olvidarContrasena();
      },
      crearRecuperacion: () => crearRecuperacionDeContrasena(DEPENDENCIAS),
      alRecuperarContrasena,
      alRestaurar: restaurar,
      alDesbloquear: desbloquear,
      alCerrarSesion: cerrarSesion,
    }),
    [
      modo,
      cargando,
      mensaje,
      correoEscrito,
      enviarCredenciales,
      olvidarContrasena,
      alRecuperarContrasena,
      restaurar,
      desbloquear,
      cerrarSesion,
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
        <ProveedorSincronizacion usuarioId={usuario.id} dispositivoId={dispositivoId}>
          {/*
            Los avisos van dentro de la sincronización porque salen de los
            hábitos, que viven en la base local. Y `AvisosAlDia` no pinta nada:
            solo mantiene programado lo que corresponde mientras la aplicación
            está abierta.
          */}
          <ProveedorNotificaciones servicio={avisos}>
            <AvisosAlDia />
            {/*
              La analítica va por dentro y no por fuera: sin consentimiento no
              envía nada, y el consentimiento vive en los ajustes, que necesitan
              la sesión abierta.
            */}
            <ProveedorAnalitica>
              <NavegacionRaiz alCerrarSesion={() => void cerrarSesion()} />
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
