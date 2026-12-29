// Anotar algo que ha pasado con una petición. Solo eso, en una hoja en blanco.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import type { FormularioAvance } from '../models/peticion';

export interface PropsPantallaAvance {
  /** De qué petición es. */
  readonly titulo: string;
  readonly aMedias?: AMedias<FormularioAvance>;
  readonly guardando?: boolean;
  readonly alGuardar: (texto: string) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaAvance({
  titulo,
  aMedias,
  guardando = false,
  alGuardar,
  alCancelar,
}: PropsPantallaAvance) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioAvance>({
    partida: { texto: '' },
    esNuevo: true,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, intentar } = useIntento();
  return (
    <PantallaBase
      titulo={t('oracion.anotarAvance')}
      forma="formulario"
      enHoja
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        cargando: guardando,
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar(valores.texto);
            await descartar();
          }, 'errores.guardar'),
      }}
    >
      <Desplazable>
        <AvisoDeBorrador formulario={formulario} />
        <Texto nivel="etiqueta" tono="acento">
          {titulo}
        </Texto>
        <CampoTexto
          etiqueta={t('oracion.campoAvance')}
          placeholder={t('oracion.campoAvance')}
          enLaHoja="texto"
          value={valores.texto}
          onChangeText={(texto) => cambiar({ texto })}
          autoFocus
          multiline
          numberOfLines={6}
          autoCapitalize="sentences"
        />
      </Desplazable>
    </PantallaBase>
  );
}
