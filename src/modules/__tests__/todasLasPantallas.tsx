// Las pantallas de la aplicación, para las pruebas que las recorren todas.
//
// En un solo sitio: con una lista en cada prueba, la que se olvida de una
// pantalla nueva sigue en verde sin haberla mirado.
import { screen, waitFor } from '@testing-library/react-native';
import { ActivityIndicator } from 'react-native';

import { PANTALLAS_DE_CUIDAR } from '@modules/acompanamiento/__tests__/pantallasDeCuidar';
import { PANTALLAS_DE_PARTICIPAR } from '@modules/acompanamiento/__tests__/pantallasDeParticipar';
import { PANTALLAS_DEL_PROCESO } from '@modules/acompanamiento/__tests__/proceso/pantallasDelProceso';
import { PANTALLAS_DE_MANANA } from '@modules/agenda/__tests__/organizar/pantallasDeManana';
import { PANTALLAS_DE_SEMANA } from '@modules/agenda/__tests__/organizar/pantallasDeSemana';
import { PANTALLAS_DE_ESCRIBIR } from '@modules/agenda/__tests__/pantallasDeEscribir';
import { PANTALLAS_DE_VER } from '@modules/agenda/__tests__/ver/pantallasDeVer';
import { AgendaContenedor } from '@modules/agenda/screens/AgendaContenedor';
import { PantallaCharla } from '@modules/agenda/screens/PantallaCharla';
import { PantallaEncuentro } from '@modules/agenda/screens/PantallaEncuentro';
import { CambiarCorreoContenedor } from '@modules/autenticacion/screens/CambiarCorreoContenedor';
import { PantallaAcceso, type ModoAcceso } from '@modules/autenticacion/screens/PantallaAcceso';
import { PantallaCambiarContrasena } from '@modules/autenticacion/screens/PantallaCambiarContrasena';
import { PantallaConfirmarCorreo } from '@modules/autenticacion/screens/PantallaConfirmarCorreo';
import { PantallaContrasenaOlvidada } from '@modules/autenticacion/screens/PantallaContrasenaOlvidada';
import { PantallaDesbloqueo } from '@modules/autenticacion/screens/PantallaDesbloqueo';
import { PantallaElegirContrasena } from '@modules/autenticacion/screens/PantallaElegirContrasena';
import { PantallaEscribirContrasena } from '@modules/autenticacion/screens/PantallaEscribirContrasena';
import { PantallaOnboarding } from '@modules/autenticacion/screens/PantallaOnboarding';
import { PantallaRestaurar } from '@modules/autenticacion/screens/PantallaRestaurar';
import { AyudaContenedor } from '@modules/ayuda/screens/AyudaContenedor';
import { BibliaContenedor } from '@modules/biblia/screens/BibliaContenedor';
import { PantallaCapitulo } from '@modules/biblia/screens/PantallaCapitulo';
import { BibliotecaContenedor } from '@modules/biblioteca-vida/screens/BibliotecaContenedor';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { BusquedaContenedor } from '@modules/busqueda/screens/BusquedaContenedor';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import { ExportarContenedor } from '@modules/exportacion/screens/ExportarContenedor';
import { HabitosContenedor } from '@modules/habitos/screens/HabitosContenedor';
import type { Mensaje } from '@modules/ia/models/conversacion';
import { IaContenedor } from '@modules/ia/screens/IaContenedor';
import { PantallaConversacionesDeAntes } from '@modules/ia/screens/PantallaConversacionesDeAntes';
import { PANTALLAS_DE_LA_IGLESIA } from '@modules/iglesia/__tests__/pantallasDeLaIglesia';
import { CompartirContenedor } from '@modules/iglesia/screens/CompartirContenedor';
import { IglesiaContenedor } from '@modules/iglesia/screens/IglesiaContenedor';
import { InicioContenedor } from '@modules/inicio/screens/InicioContenedor';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { loQueHay, marcasDe, metaDePrueba } from '@modules/metas/__tests__/metaDePrueba';
import { claveDeSugerida } from '@modules/metas/models/clave';
import { MetasContenedor } from '@modules/metas/screens/MetasContenedor';
import { PantallaUnaMeta } from '@modules/metas/screens/PantallaUnaMeta';
import { contarMeta } from '@modules/metas/use-cases/avance';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { PapeleraContenedor } from '@modules/papelera/screens/PapeleraContenedor';
import { PerfilContenedor } from '@modules/perfil/screens/PerfilContenedor';
import { charla, cita } from '@modules/personas/__tests__/deEjemplo';
import { PANTALLAS_DE_LA_FICHA } from '@modules/personas/__tests__/pantallasDeLaFicha';
import { PANTALLAS_DE_PERSONAS } from '@modules/personas/__tests__/pantallasDePersonas';
import { PersonasContenedor } from '@modules/personas/screens/PersonasContenedor';
import { PANTALLAS_DEL_GRUPO } from '@modules/planes/__tests__/pantallasDelGrupo';
import { PANTALLAS_DE_UN_PLAN } from '@modules/planes/__tests__/pantallasDelPlan';
import { PANTALLAS_GUIADAS } from '@modules/planes/__tests__/pantallasGuiadas';
import { AlAcabarElCapitulo } from '@modules/planes/components/AlAcabarElCapitulo';
import { PlanesContenedor } from '@modules/planes/screens/PlanesContenedor';
import { PANTALLAS_DEL_TALLER } from '@modules/predicaciones/__tests__/pantallasDelTaller';
import { tallerVacio } from '@modules/predicaciones/models/predicacion';
import { PantallaTaller } from '@modules/predicaciones/screens/PantallaTaller';
import { PredicacionesContenedor } from '@modules/predicaciones/screens/PredicacionesContenedor';
import { AccesosContenedor } from '@modules/inicio/screens/AccesosContenedor';
import { ExplorarContenedor } from '@modules/inicio/screens/ExplorarContenedor';
import { MiInicioContenedor } from '@modules/inicio/screens/MiInicioContenedor';
import { CaminoContenedor } from '@modules/camino/screens/CaminoContenedor';
import { ReflexionContenedor } from '@modules/reflexion/screens/ReflexionContenedor';
import { ProgresoContenedor } from '@modules/progreso/screens/ProgresoContenedor';
import { PulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { SermonesContenedor } from '@modules/sermones/screens/SermonesContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { PorDecidirContenedor } from '@modules/sincronizacion/screens/PorDecidirContenedor';
import { SuscripcionContenedor } from '@modules/suscripcion/screens/SuscripcionContenedor';
import { configuracion } from '@shared/constants/configuracion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { ACCIONES_DEL_PERFIL } from '@shared/testing/accionesDelPerfil';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { renderizar } from '@shared/testing/renderizar';

const nada = (): undefined => undefined;
const nadaPronto = async (): Promise<void> => undefined;

// Sin direcciones no salen los enlaces a lo legal, y nadie los miraría.
jest.replaceProperty(configuracion, 'legal', {
  condiciones: 'https://ejemplo.invalid/uso',
  privacidad: 'https://ejemplo.invalid/privacidad',
  edadMinima: 16,
});

/** Con todo lo que puede llegar a haber en pantalla. */
const unaIglesia = crearIglesiaEnMemoria();
unaIglesia.entra('usuario-1', 'Marta', 'leader');
unaIglesia.entra('usuario-2', 'Ana');
unaIglesia.grupo('g1', 'Jóvenes', 'usuario-1', 'usuario-2');
unaIglesia.datos.mentorias.push({
  id: 'm1',
  church_id: 'iglesia-1',
  mentor_user_id: 'usuario-1',
  mentee_user_id: 'usuario-2',
  status: 'pending',
});
const enUnaIglesia = () => {
  const { iglesia, comparticion, organizar } = unaIglesia.para('usuario-1');
  return { repositorio: iglesia, comparticion, organizar };
};

/** Lo que se habló con alguien, con sus puntos y lo que se acordó. */
const reunion = {
  ...charla('2026-12-29', ['Marta']),
  ids: ['e1'] as const,
  puntos: [
    { id: 'p1', texto: 'El retiro de febrero', hecho: false },
    { id: 'p2', texto: 'Quién prepara la música', hecho: true },
  ],
  notas: 'Falta reservar el salón.',
};
const acuerdo = cita('Llamar al salón', [], { clase: 'tarea', encargadaA: 'Marta' });

const unMensaje = (id: string, lo: Partial<Mensaje>): Mensaje => ({
  id,
  conversacionId: 'c1',
  rol: 'asistente',
  texto: 'El Salmo 23 habla del descanso.',
  categoriaSeguridad: null,
  cortada: false,
  creadoEn: reunion.creadoEn,
  ...lo,
});
/** Lo que se habló con el Acompañante, apagado: la lista, o una abierta. */
const deAntes = (conversacionId: string | null) => (
  <PantallaConversacionesDeAntes
    conversaciones={[
      {
        id: 'c1',
        titulo: 'Hablemos del descanso',
        tipo: 'general',
        creadaEn: reunion.creadoEn,
        actualizadaEn: reunion.creadoEn,
      },
    ]}
    conversacionId={conversacionId}
    mensajes={[
      unMensaje('m1', { rol: 'usuario', texto: '¿Qué dice la Biblia del suicidio?' }),
      unMensaje('m2', { cortada: true }),
      unMensaje('m3', { categoriaSeguridad: 'crisis' }),
    ]}
    alAbrirConversacion={nada}
    alReintentarCarga={nada}
    alPedirBorrado={nada}
    alConfirmarBorrado={nada}
    alCancelarBorrado={nada}
  />
);

const conCuenta = { puerta: 'google', correo: 'ana@ejemplo.invalid' } as const;
const acceso = (modo: ModoAcceso) => (
  <PantallaAcceso
    modo={modo}
    puertas={['google', 'apple']}
    alEnviar={nada}
    alCambiarModo={nada}
    alVolver={nada}
    alOlvidarContrasena={nada}
    alEntrarPorPuerta={nada}
  />
);

/** Todas las que una persona puede abrir. */
/** Con todo a la vista: lo que lleva, lo apuntado y por qué se quiere. */
const unaMeta = (cambio: Parameters<typeof metaDePrueba>[0]) => (
  <PantallaUnaMeta
    contada={contarMeta(
      metaDePrueba({ porque: 'Para pensar con calma', ...cambio }),
      loQueHay({ hoy: '2026-08-15' }),
    )}
    hoy="2026-08-15"
    cabeOtra
    alApuntar={nada}
    alQuitar={nada}
    alCambiar={nada}
    alPausar={nada}
    alRetomar={nada}
    alCumplir={nada}
    alRecordar={nada}
    alEliminar={nadaPronto}
    alIr={nada}
    alVolver={nada}
  />
);

/** El primer capítulo de una lectura de dos: debajo del texto, darlo por leído y seguir. */
const porUnPlan = () => {
  const paradas = [1, 2].map((capitulo) => ({
    libro: 'RUT',
    capitulo,
    versiculo: null,
    claves: [`RUT ${capitulo}`],
  }));
  const [parada] = paradas;
  if (parada === undefined) return <></>;
  return (
    <PantallaCapitulo
      titulo="Rut 1"
      versiculos={[{ libro: 'RUT', capitulo: 1, numero: 1, texto: 'Un texto de ejemplo.' }]}
      notas={[]}
      leidoEn={[]}
      anterior={null}
      siguiente={{ nombre: 'Rut 2', alIr: nada }}
      alAcabar={{
        rotulo: 'Lectura de hoy · 1 de 2',
        pie: (
          <AlAcabarElCapitulo
            lectura={{
              inscripcionId: 'i1',
              numero: 1,
              paradas,
              parada,
              cual: 1,
              deHoy: true,
              leida: false,
              guiada: false,
            }}
            hoy="2026-12-29"
            alDarPorLeido={nadaPronto}
            alSeguir={nada}
            alAcabar={nada}
          />
        ),
      }}
      alCambiarLetra={nada}
      alSubrayar={nada}
      alAlternarFavorito={nada}
      alAnotar={nada}
      alAbrirNota={nada}
      alMarcarLeido={nada}
      alQuitarLeido={nada}
      alVerCapitulos={nada}
      alVerTraducciones={nada}
      alVolver={nada}
    />
  );
};

export const PANTALLAS = [
  [
    'Inicio',
    () => (
      <InicioContenedor
        alAbrir={nada}
        alAbrirPulso={nada}
        alBuscar={nada}
        alAbrirPorDecidir={nada}
        alAbrirDelDia={nada}
        alVerAgenda={nada}
        alAbrirPersona={nada}
        alOrganizar={nada}
        alSeguir={nada}
        alLeer={nada}
        alAbrirPerfil={nada}
        alIrA={nada}
        alAbrirProgreso={nada}
        alAbrirMetas={nada}
        alExplorar={nada}
        alApuntar={nada}
        alCambiarAccesos={nada}
        alPersonalizar={nada}
        alComenzar={nada}
        alReflexionar={nada}
      />
    ),
  ],
  [
    'Tu camino de hoy',
    () => (
      <CaminoContenedor
        alCerrar={nada}
        alLeerDelPlan={nada}
        alLeer={nada}
        alAbrirPersona={nada}
        alAbrirPersonas={nada}
        alAbrirMeta={nada}
        alAbrirDelDia={nada}
        alAbrirEntrada={nada}
      />
    ),
  ],
  [
    'Reflexionar sobre un pasaje',
    () => (
      <ReflexionContenedor
        que={{
          de: 'pasaje',
          pasaje: { libro: 'PSA', capitulo: 91, versiculoInicio: 1, versiculoFin: 1 },
        }}
        alTerminar={nada}
      />
    ),
  ],
  [
    'Reflexionar sobre la semana',
    () => <ReflexionContenedor que={{ de: 'semana' }} alTerminar={nada} />,
  ],
  ['Explorar', () => <ExplorarContenedor alAbrir={nada} alBuscar={nada} alPersonalizar={nada} />],
  ['Mi Inicio', () => <MiInicioContenedor alAbrirAccesos={nada} />],
  ['Accesos rápidos', () => <AccesosContenedor />],
  [
    'Agenda',
    () => <AgendaContenedor porSeguir={undefined} alRegresar={nada} alAbrirFuera={nada} />,
  ],
  ...PANTALLAS_DE_ESCRIBIR,
  ...PANTALLAS_DE_MANANA,
  ...PANTALLAS_DE_SEMANA,
  ...PANTALLAS_DE_VER,
  [
    'Personas',
    () => (
      <PersonasContenedor
        alAbrirDeLaAgenda={nada}
        alAbrirOracion={nada}
        alProponerCita={nada}
        alAnotarCharla={nada}
        alPedirOracion={nada}
        alLeer={nada}
        alAbrirMiProceso={nada}
      />
    ),
  ],
  ...PANTALLAS_DE_PERSONAS,
  ...PANTALLAS_DE_CUIDAR,
  ...PANTALLAS_DE_PARTICIPAR,
  ...PANTALLAS_DEL_PROCESO,
  ...PANTALLAS_DE_LA_FICHA,
  [
    'Lo que se habló',
    () => (
      <PantallaEncuentro
        lo={reunion}
        quienes={[
          { nombre: 'Marta', id: 'marta', camina: true },
          { nombre: 'Julián', id: null, camina: false },
        ]}
        alAbrirPersona={nada}
        alApuntarAvance={nada}
        reunion={{
          cual: 'e1',
          lo: reunion,
          hoy: '2026-12-29',
          acuerdos: [{ apunte: acuerdo, dia: '2026-12-30' }],
          anterior: { dia: '2026-12-22', quedan: 2 },
          alGuardarPuntos: async () => undefined,
          alTraer: nada,
          alVerAnterior: nada,
          alEscribirNotas: nada,
          alAcordar: nada,
          alAbrirAcuerdo: nada,
          alMarcarAcuerdo: nada,
        }}
        alVolver={nada}
        alEditar={nada}
        alBorrar={nada}
      />
    ),
  ],
  [
    'Una charla',
    () => (
      <PantallaCharla
        partida={{ dia: '2026-12-29', personas: 'Marta', notas: '' }}
        esNueva
        conocidos={['Marta', 'Julián']}
        alGuardar={async () => undefined}
        alCancelar={nada}
      />
    ),
  ],
  ['Predicaciones', PredicacionesContenedor],
  [
    'Preparar una predicación',
    () => (
      <PantallaTaller
        predicacion={{
          id: 'r1',
          titulo: 'La esperanza',
          clase: 'predicacion',
          fecha: '2027-01-03',
          hora: '11:00',
          lugar: 'En el templo',
          pasajes: [],
          idea: 'Esperar no es quedarse quieto.',
          bosquejo: 'Primero, lo que ya pasó.',
          pasos: reunion.puntos,
          aviso: null,
          ...tallerVacio(),
          creadoEn: reunion.creadoEn,
          actualizadoEn: reunion.creadoEn,
        }}
        ahora={new Date('2026-12-29T09:41:00.000Z')}
        alIr={nada}
        alCambiarDatos={nada}
        alVerPasos={nada}
        alVerSerie={nada}
        alPredicar={nada}
        alLeerSeguido={nada}
        alContar={nada}
        alUsarOtraVez={async () => undefined}
        alEliminar={async () => undefined}
        alVolver={nada}
      />
    ),
  ],
  ...PANTALLAS_DEL_TALLER,
  ['Búsqueda', () => <BusquedaContenedor alAbrir={nada} />],
  ['Diario', DiarioContenedor],
  ['Oración', OracionContenedor],
  ['Hábitos', HabitosContenedor],
  ['Biblia', BibliaContenedor],
  ['Un capítulo de la lectura de un plan', porUnPlan],
  ['Biblioteca de vida', BibliotecaContenedor],
  ['Memorial', MemorialContenedor],
  ['Tus metas, sin ninguna', () => <MetasContenedor alIrA={nada} />],
  [
    'Nueva meta',
    () => <MetasContenedor alIrA={nada} porSeguir={{ clave: claveDeSugerida('propia') }} />,
  ],
  ['Una meta, por días', () => unaMeta({ marcas: marcasDe('2026-08-13', '2026-08-15') })],
  [
    'Una meta de estar con personas',
    () => unaMeta({ clase: 'personas', ventana: 'mes', marcas: marcasDe('2026-08-13') }),
  ],
  [
    'Una meta cumplida',
    () =>
      unaMeta({
        ventana: 'total',
        cuanto: 2,
        marcas: marcasDe('2026-08-13', '2026-08-15'),
        cumplida: '2026-08-15',
      }),
  ],
  ['Acompañante', IaContenedor],
  ['Lo que se habló con el Acompañante', () => deAntes(null)],
  ['Una conversación de antes', () => deAntes('c1')],
  ['Iglesia, dentro', () => <IglesiaContenedor {...enUnaIglesia()} />],
  [
    'Compartir',
    () => (
      <CompartirContenedor
        peticion={{ id: 'p1', titulo: 'Por el viaje', detalle: 'De Ana.', personas: ['Ana'] }}
        alVolver={nada}
        {...enUnaIglesia()}
      />
    ),
  ],
  ['Iglesia', IglesiaContenedor],
  ...PANTALLAS_DE_LA_IGLESIA,
  ['Sermones', SermonesContenedor],
  ['Pulso', () => <PulsoContenedor alLeer={nada} />],
  ['Planes', PlanesContenedor],
  ['Crear mi plan', () => <PlanesContenedor porSeguir={{ clave: CLAVE_NUEVO }} />],
  ...PANTALLAS_DE_UN_PLAN,
  ...PANTALLAS_GUIADAS,
  ...PANTALLAS_DEL_GRUPO,
  ['Perfil', () => <PerfilContenedor {...ACCIONES_DEL_PERFIL} />],
  [
    'Cambiar la contraseña',
    () => (
      <PantallaCambiarContrasena
        correo="ana@ejemplo.invalid"
        alCambiar={async () => 'hecho'}
        alVolver={nada}
      />
    ),
  ],
  [
    'Cambiar el correo',
    () => <CambiarCorreoContenedor acciones={ACCIONES_DEL_PERFIL.cambioDeCorreo} alVolver={nada} />,
  ],
  ['Por decidir', () => <PorDecidirContenedor alVolver={nada} />],
  ['Papelera', () => <PapeleraContenedor alVolver={nada} />],
  ['Exportar', () => <ExportarContenedor alVolver={nada} />],
  [
    'Progreso',
    () => (
      <ProgresoContenedor
        alAbrir={nada}
        alVerMetas={nada}
        alAbrirMeta={nada}
        alPonerMeta={nada}
        alLeerDelPlan={nada}
        alAbrirPersona={nada}
        alApuntarPaso={nada}
        alReflexionar={nada}
        alAbrirEntrada={nada}
        alVolver={nada}
      />
    ),
  ],
  ['Suscripción', () => <SuscripcionContenedor alVolver={nada} />],
  ['Ayuda', () => <AyudaContenedor correo="ayuda@ejemplo.invalid" alVolver={nada} />],
  // Antes de entrar.
  ['Bienvenida', () => <PantallaOnboarding paso={0} alCambiarPaso={nada} alTerminar={nada} />],
  ['Crear la cuenta', () => acceso('registro')],
  ['Entrar', () => acceso('inicioSesion')],
  [
    'Confirmar el correo',
    () => (
      <PantallaConfirmarCorreo
        correo="ana@ejemplo.invalid"
        enviado
        alConfirmar={nadaPronto}
        alDecirQueYaEsta={nadaPronto}
        alPedirOtro={nadaPronto}
        alOlvidarContrasena={nada}
        alCorregirCorreo={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Olvidé mi contraseña',
    () => (
      <PantallaContrasenaOlvidada
        crearRecuperacion={() => ({
          pedirCodigo: nadaPronto,
          terminar: async () => ({ tipo: 'contrasenaCambiada' }),
        })}
        alTerminar={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Elegir la contraseña',
    () => <PantallaElegirContrasena {...conCuenta} alElegir={nadaPronto} alDejarlo={nada} />,
  ],
  [
    'Escribir la contraseña',
    () => (
      <PantallaEscribirContrasena
        {...conCuenta}
        alAbrir={nadaPronto}
        alNoRecordarla={nada}
        alDejarlo={nada}
      />
    ),
  ],
  [
    'Abrir lo de antes',
    () => (
      <PantallaRestaurar alAbrir={nadaPronto} alEmpezarDeNuevo={nadaPronto} alCancelar={nada} />
    ),
  ],
  [
    'Desbloquear',
    () => <PantallaDesbloqueo alDesbloquear={async () => true} alCerrarSesion={nada} />,
  ],
] as const;

const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);

export type UnaPantalla = (typeof PANTALLAS)[number][1];

/** Lo que dice dónde se está. En Buscar no hay más título que el propio campo. */
export const titulos = () => [
  ...screen.queryAllByRole('header'),
  ...screen.queryAllByRole('search'),
];

/** La monta y espera a que enseñe algo: hasta entonces no hay nada que mirar. */
export async function montarPantalla(Componente: UnaPantalla) {
  const sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: 'usuario-1',
    remoto: crearServidorEnMemoria(),
  });
  const montada = renderizar(
    <ProveedorSincronizacion
      usuarioId="usuario-1"
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={avisos}>
        <Componente />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
  await waitFor(() => {
    expect(titulos()).not.toHaveLength(0);
    // Mientras carga ya hay título, y nada más que mirar.
    expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
  });
  return montada;
}
