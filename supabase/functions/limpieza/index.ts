// Función Edge de limpieza. La llama una tarea programada, una vez al día.
//
// Borra de Storage los archivos de las cuentas eliminadas y los que cumplieron
// su plazo en la papelera. Las filas las borra la base de datos por su cuenta
// (migraciones 0021 y 0022): si esto
// fallara un día, lo único que queda es ruido cifrado sin la clave que lo
// abría, y al día siguiente se vuelve a intentar.
//
// Solo atiende a quien trae la clave de servicio, y lo comprueba ella: el
// filtro de la plataforma («Verify JWT») solo entiende las claves antiguas, así
// que se publica con él apagado. No hace falta ninguna variable de entorno: las
// pone Supabase.
//
// Deno, no Node: este archivo se ejecuta en el entorno de Supabase.
// @ts-nocheck — el proyecto compila con la configuración de React Native, que
// no conoce los tipos globales de Deno.
/* eslint-disable */
import { borrarArchivosSinCuenta } from '../_shared/archivosSinCuenta.ts';
import { clavesDeServicio, traeClaveDeServicio } from '../_shared/clavesDeServicio.ts';

function respuesta(cuerpo: unknown, estado: number): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

Deno.serve(async (peticion: Request) => {
  if (peticion.method !== 'POST') return respuesta({ error: 'metodo_no_permitido' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const claves = clavesDeServicio({
    deSiempre: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    nuevas: Deno.env.get('SUPABASE_SECRET_KEYS'),
  });
  const [claveServicio] = claves;
  if (!url || !claveServicio) return respuesta({ error: 'sin_configurar' }, 503);

  if (!traeClaveDeServicio(peticion.headers, claves)) {
    return respuesta({ error: 'sin_permiso' }, 403);
  }

  try {
    return respuesta({ borrados: await borrarArchivosSinCuenta({ url, claveServicio }) }, 200);
  } catch {
    // El motivo no se devuelve ni se registra: puede llevar rutas dentro.
    return respuesta({ error: 'limpieza_incompleta' }, 500);
  }
});
