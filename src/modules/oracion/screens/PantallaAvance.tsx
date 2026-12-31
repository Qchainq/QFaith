// Anotar algo que ha pasado con una petición. Solo eso, en una hoja en blanco.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import type { FormularioAvance } from '../models/peticion';

export interface PropsPantallaAvance {
  /** De qué petición es, o `null` si ya no está: se borró en otro teléfono, por ejemplo. */
  readonly titulo: string | null;
  readonly aMedias?: AMedias<FormularioAvance>;
  readonly alGuardar: (texto: string) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaAvance({ titulo, aMedias, alGuardar, alCancelar }: PropsPantallaAvance) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioAvance>({
    partida: { texto: '' },
    esNuevo: true,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);

  if (titulo === null) {
    // Guardado quedaría donde nadie lo iba a ver. Lo escrito se enseña, y decide su dueño.
    const { texto } = valores;
    return (
      <PantallaBase
        titulo={t('oracion.anotarAvance')}
        forma="formulario"
        enHoja
        alVolver={alCancelar}
      >
        <Desplazable>
          {texto.trim() === '' ? (
            <Aviso texto={t('notificaciones.apertura.noExiste')} />
          ) : (
            <Aviso texto={t('oracion.avanceSinPeticion')}>
              <Texto selectable>{texto}</Texto>
              <Boton
                variante="texto"
                destructivo
                etiqueta={t('borradores.descartar')}
                onPress={() => {
                  void descartar();
                  alCancelar();
                }}
              />
            </Aviso>
          )}
        </Desplazable>
      </PantallaBase>
    );
  }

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
        cargando: enMarcha,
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
          lineas={6}
          autoCapitalize="sentences"
        />
      </Desplazable>
    </PantallaBase>
  );
}
