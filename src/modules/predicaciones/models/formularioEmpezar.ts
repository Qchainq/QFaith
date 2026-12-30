// Lo que hay en «¿De qué vas a hablar?» mientras se escribe.
import { z } from 'zod';

import { esquemaAntelacion } from '@shared/services/contenido/agenda';
import { CLASES_DE_PREDICACION } from '@shared/services/contenido/lider';

import { esquemaFormularioDeAntes, type FormularioDeAntes } from './formularioDeAntes';

const esquemaDeAhora = z.object({
  /** «Juan 10», o un tema. */
  sobre: z.string(),
  /** Vacío mientras valga el que se pone solo. */
  titulo: z.string(),
  /** «Apuntar solo la idea»: lo demás no se ve. */
  soloLaIdea: z.boolean(),
  clase: z.enum(CLASES_DE_PREDICACION),
  fecha: z.string(),
  hora: z.string(),
  aviso: esquemaAntelacion.nullable(),
  lugar: z.string(),
  minutos: z.number().nullable(),
  serie: z.string(),
  /** Lo que se escribió en el formulario de antes y aquí ya no tiene campo. */
  deAntes: esquemaFormularioDeAntes
    .pick({ pasajes: true, pasaje: true, idea: true, bosquejo: true, pasos: true })
    .nullable(),
});
export type FormularioEmpezar = Readonly<z.infer<typeof esquemaDeAhora>>;

const enSuPrimeraLinea = (texto: string): string => texto.trim().split('\n', 1)[0]?.trim() ?? '';

function desdeElDeAntes(viejo: FormularioDeAntes): z.infer<typeof esquemaDeAhora> {
  const { titulo, clase, fecha, hora, aviso, lugar, ...deAntes } = viejo;
  return {
    sobre:
      titulo.trim() ||
      deAntes.pasaje.trim() ||
      enSuPrimeraLinea(deAntes.idea) ||
      enSuPrimeraLinea(deAntes.bosquejo),
    titulo: '',
    soloLaIdea: false,
    ...{ clase, fecha, hora, aviso, lugar },
    minutos: null,
    serie: '',
    deAntes: { ...deAntes, pasajes: [...deAntes.pasajes], pasos: [...deAntes.pasos] },
  };
}

/** El de ahora, y también lo que se dejara a medias en el de antes. */
export const esquemaFormularioEmpezar = z.union([
  esquemaDeAhora,
  esquemaFormularioDeAntes.transform(desdeElDeAntes),
]);

export const empezarVacio = (dia = ''): FormularioEmpezar => ({
  sobre: '',
  titulo: '',
  soloLaIdea: false,
  clase: 'predicacion',
  fecha: dia,
  hora: '',
  aviso: null,
  lugar: '',
  minutos: null,
  serie: '',
  deAntes: null,
});
