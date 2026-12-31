// Escribir lo que uno se lleva de una lectura, para quienes leen con él. Pantalla pura.
//
// Se envía o no se envía: si no sale, lo escrito se queda aquí y se dice. Por eso lleva
// borrador, como todo lo que se escribe.
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { LARGO_DEL_PENSAMIENTO } from '@shared/services/supabase/repositorioLecturaEnGrupo';

export const esquemaFormularioPensamiento = z.object({ texto: z.string() });
export type FormularioPensamiento = z.infer<typeof esquemaFormularioPensamiento>;

/** Cuando quedan pocas, se dice cuántas. Antes, contar letras distrae. */
const QUEDAN_POCAS = 40;

export interface PropsPantallaPensamientoDelGrupo {
  /** De cuál es, ya escrita: «Génesis 1–3». */
  readonly lectura: string;
  /** Lo que ya se había enviado, para cambiarlo. */
  readonly escrito: string;
  readonly aMedias?: AMedias<FormularioPensamiento>;
  readonly alEnviar: (texto: string) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaPensamientoDelGrupo({
  lectura,
  escrito,
  aMedias,
  alEnviar,
  alVolver,
}: PropsPantallaPensamientoDelGrupo) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioPensamiento>({
    partida: { texto: escrito },
    esNuevo: escrito === '',
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento();
  const texto = valores.texto.trim();
  const quedan = LARGO_DEL_PENSAMIENTO - valores.texto.length;

  return (
    <PantallaBase
      forma="formulario"
      titulo={t('planes.grupo.llevo.titulo')}
      descripcion={lectura}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('planes.grupo.llevo.enviar'),
        cargando: enMarcha,
        deshabilitado: texto === '' || !sinGuardar,
        alPulsar: () => {
          void intentar(async () => {
            await alEnviar(texto);
            await descartar();
          }, 'errores.guardar');
        },
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('planes.grupo.llevo.campo')}
          ayuda={t('planes.grupo.llevo.ayuda')}
          value={valores.texto}
          onChangeText={(nuevo) => cambiar({ texto: nuevo })}
          multiline
          lineas={5}
          maxLength={LARGO_DEL_PENSAMIENTO}
          autoCapitalize="sentences"
          autoFocus
        />
        {quedan > QUEDAN_POCAS ? null : (
          <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
            {t('planes.grupo.llevo.caben', { count: quedan })}
          </Texto>
        )}
        <NotaPrivada alineada="inicio" texto={t('planes.grupo.llevo.privado')} />
      </Desplazable>
    </PantallaBase>
  );
}
