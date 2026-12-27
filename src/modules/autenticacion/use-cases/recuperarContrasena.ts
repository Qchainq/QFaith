// «Olvidé mi contraseña».
//
// Lo que se recupera es el acceso a la cuenta. El contenido va cerrado con la
// contraseña de antes, así que hay dos casos: en un teléfono que ya usaba QFaith
// está la clave, y se vuelve a cerrar con la nueva sin perder nada; en uno nuevo
// hará falta también la anterior. Después de cambiarla se entra por el camino de
// siempre, que es quien sabe qué toca en cada uno.
import {
  canjearCodigoDeRecuperacion,
  pedirCodigoDeRecuperacion,
  type RecuperacionAbierta,
} from '@shared/services/auth/servicioAutenticacion';
import { derivarDeContrasena } from '@shared/services/crypto/contrasena';

import { entrarConLlaves, type DependenciasAcceso, type SiguientePaso } from './accesoACuenta';

export interface ContrasenaNueva {
  readonly correo: string;
  readonly codigo: string;
  readonly contrasena: string;
}

/** `contrasenaCambiada`: se cambió, pero no se pudo entrar a continuación. */
export type PasoTrasContrasena = SiguientePaso | { readonly tipo: 'contrasenaCambiada' };

export interface RecuperacionDeContrasena {
  readonly pedirCodigo: (correo: string) => Promise<void>;
  readonly terminar: (datos: ContrasenaNueva) => Promise<PasoTrasContrasena>;
}

export function crearRecuperacionDeContrasena(
  dependencias: DependenciasAcceso,
): RecuperacionDeContrasena {
  // El código solo se puede canjear una vez. Si después el servidor rechaza la
  // contraseña —por común, por ejemplo—, el segundo intento tiene que seguir
  // desde ahí y no volver a pedir un código que ya se gastó.
  let canjeado: (RecuperacionAbierta & { readonly para: string }) | null = null;

  return {
    async pedirCodigo(correo) {
      canjeado = null;
      await pedirCodigoDeRecuperacion(correo);
    },

    async terminar({ correo, codigo, contrasena }) {
      const para = `${correo} ${codigo}`;
      if (canjeado?.para !== para) {
        canjeado = { para, ...(await canjearCodigoDeRecuperacion({ correo, codigo })) };
      }
      const llaves = await derivarDeContrasena({ correo, contrasena });
      await canjeado.cambiarContrasena(llaves.secretoDeAcceso);
      canjeado = null;

      try {
        return await entrarConLlaves(dependencias, correo, llaves);
      } catch {
        // Lo que se pidió está hecho. Enseñar un error aquí haría creer que no,
        // y repetirlo pediría un código que ya no vale.
        return { tipo: 'contrasenaCambiada' };
      }
    },
  };
}
