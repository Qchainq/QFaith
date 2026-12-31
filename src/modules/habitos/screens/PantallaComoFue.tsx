// Contar cómo fue un día. Solo eso, en una hoja en blanco.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { LARGO_DE_LA_NOTA, type FormularioComoFue } from '../models/habito';

export interface PropsPantallaComoFue {
  /** De qué hábito es. */
  readonly titulo: string;
  readonly fecha: string;
  readonly hoy: string;
  /** Lo que ya se escribió de ese día, o vacío. */
  readonly nota: string;
  readonly aMedias?: AMedias<FormularioComoFue>;
  readonly alGuardar: (nota: string) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaComoFue({
  titulo,
  fecha,
  hoy,
  nota,
  aMedias,
  alGuardar,
  alCancelar,
}: PropsPantallaComoFue) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const formulario = useFormulario<FormularioComoFue>({
    partida: { nota },
    esNuevo: nota === '',
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);

  return (
    <PantallaBase
      titulo={t(fecha === hoy ? 'habitos.comoFue.hoy' : 'habitos.comoFue.titulo')}
      forma="formulario"
      enHoja
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        cargando: enMarcha,
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar(valores.nota);
            await descartar();
          }, 'errores.guardar'),
      }}
    >
      <Desplazable>
        <AvisoDeBorrador formulario={formulario} />
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="etiqueta" tono="acento">
            {titulo}
          </Texto>
          {fecha === hoy ? null : (
            // En el título no cabe: se metería debajo de «Guardar».
            <Texto nivel="nota" tono="secundario">
              {legible(fecha)}
            </Texto>
          )}
        </View>
        <CampoTexto
          etiqueta={t('habitos.comoFue.campo')}
          placeholder={t('habitos.comoFue.campo')}
          enLaHoja="texto"
          value={valores.nota}
          onChangeText={(escrito) => cambiar({ nota: escrito })}
          maxLength={LARGO_DE_LA_NOTA}
          autoFocus
          multiline
          lineas={6}
          autoCapitalize="sentences"
        />
        <NotaPrivada texto={t('habitos.comoFue.privacidad')} />
      </Desplazable>
    </PantallaBase>
  );
}
