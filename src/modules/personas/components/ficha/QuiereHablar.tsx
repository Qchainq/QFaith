// Ha pedido hablar: se dice en su ficha y al preparar la conversación, igual en los dos sitios.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { PideHablar } from '@modules/acompanamiento/use-cases/loQuePide';
import { Aviso } from '@shared/components/Aviso';
import { diaEnFrase } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsQuiereHablar {
  readonly nombre: string;
  readonly pide: PideHablar;
  readonly hoy: string;
  readonly children?: ReactNode;
}

export function QuiereHablar({ nombre, pide, hoy, children }: PropsQuiereHablar) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const cuando = diaEnFrase(pide.dia, i18n.language, hoy);
  return (
    <Aviso
      titulo={t('personas.ficha.pideHablar.titulo', { nombre })}
      texto={
        cuando.cual === 'otro'
          ? t('personas.ficha.pideHablar.otro', { dia: cuando.escrito })
          : // Mañana solo puede salir de un reloj que se cambió.
            t(`personas.ficha.pideHablar.${cuando.cual === 'ayer' ? 'ayer' : 'hoy'}`)
      }
      tinte="arcilla"
      icono="conversacion"
    >
      {children === undefined ? null : <View style={{ paddingTop: espaciado.sm }}>{children}</View>}
    </Aviso>
  );
}
