// Si las personas salen en Inicio. Es de este teléfono: el de casa y el que se deja sobre la
// mesa pueden ir cada uno a lo suyo.
//
// Se guarda solo que no salen, y nunca quiénes son.
import type { AlmacenLocal } from '@shared/database/tipos';
import { cifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';

export const TIPO_FUERA_DE_INICIO = 'people_off_home';
const ID = 'personas';

export interface DependenciasEnInicio {
  readonly almacen: Pick<AlmacenLocal, 'obtenerDescarga' | 'guardarDescargas' | 'quitarDescargas'>;
  readonly usuarioId: string;
  readonly clave: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioEnInicio({
  almacen,
  usuarioId,
  clave,
  claveHash,
}: DependenciasEnInicio) {
  return {
    salen: async (): Promise<boolean> =>
      (await almacen.obtenerDescarga(TIPO_FUERA_DE_INICIO, ID)) === null,

    async cambiar(salen: boolean): Promise<void> {
      if (salen) {
        await almacen.quitarDescargas([{ tipo: TIPO_FUERA_DE_INICIO }]);
        return;
      }
      await almacen.guardarDescargas([
        {
          tipo: TIPO_FUERA_DE_INICIO,
          id: ID,
          // Que esté ya lo dice todo: el sobre va porque aquí nada se guarda sin él.
          sobre: cifrar({
            contenido: '{}',
            clave: clave(),
            claveHash: claveHash(),
            vinculo: { usuarioId, tipoEntidad: TIPO_FUERA_DE_INICIO, entidadId: ID },
          }),
          descargadoEn: '',
        },
      ]);
    },
  };
}
