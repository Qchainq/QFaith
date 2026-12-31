// Lo que comparten un tema y una lección: su cabecera, marcarlo como leído y seguir con otro.
//
// Lo marca la persona cuando quiere, y lo puede quitar. Haber llegado al final no es haber leído.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { useMarcarLeido } from '../../hooks/useFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

export interface PropsMarcoDeLectura {
  readonly id: string;
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly resumen: string;
  readonly siguiente: { readonly id: string; readonly titulo: string } | null;
  readonly children: ReactNode;
}

export function MarcoDeLectura({ id, titulo, resumen, siguiente, children }: PropsMarcoDeLectura) {
  const { t } = useTranslation();
  const { finanzas, volver, cambiarPor, sitioDe } = useEnFinanzas();
  const marcar = useMarcarLeido();
  const leido = finanzas.ajustes.leidos.includes(id);
  return (
    <PantallaBase
      cabeceraSeVa
      titulo={titulo}
      descripcion={resumen}
      alVolver={volver}
      fallo={falloDeLoUltimo([marcar, 'errores.cambio'])}
      {...(leido
        ? {
            menu: [
              {
                icono: 'cerrar' as const,
                etiqueta: t('finanzas.mayordomia.quitarMarca'),
                alPulsar: () => marcar.mutate({ tema: id, leido: false }),
              },
            ],
          }
        : {})}
      pie={
        !leido ? (
          <Boton
            etiqueta={t('finanzas.mayordomia.marcar')}
            cargando={marcar.isPending}
            onPress={() => marcar.mutate({ tema: id, leido: true })}
          />
        ) : siguiente === null ? null : (
          <Boton
            iconoFinal="seguir"
            etiqueta={t('finanzas.mayordomia.siguiente', { tema: siguiente.titulo })}
            onPress={() => cambiarPor({ nombre: 'tema', tema: siguiente.id })}
          />
        )
      }
    >
      <Desplazable separacion="lg" sitio={sitioDe('tema')}>
        {leido ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Insignia tinte="oliva" texto={t('finanzas.mayordomia.leido')} />
          </View>
        ) : null}
        {children}
        <Texto nivel="pie" tono="secundario" style={{ textAlign: 'center' }}>
          {t('finanzas.mayordomia.nota')}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}
