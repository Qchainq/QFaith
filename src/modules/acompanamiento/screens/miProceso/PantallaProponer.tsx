// Proponer un objetivo a quien acompaña. Pantalla pura.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { useAyudaAntes } from '../../components/AyudaAntes';
import { useASabiendas } from '../../hooks/useDeDos';
import { LARGO_DE_UN_OBJETIVO } from '../../models/registros';

export interface PropsPantallaProponer {
  readonly enPausa: boolean;
  readonly alProponer: (texto: string, aSabiendas: boolean) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaProponer({ enPausa, alProponer, alVolver }: PropsPantallaProponer) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState('');
  const { error, enMarcha, intentar } = useIntento(useMemo(() => ({ texto }), [texto]));
  const enviar = useASabiendas();
  const proponer = t('miProceso.proponer.si');
  const ayuda = useAyudaAntes(texto, proponer);
  const vacio = texto.trim() === '';
  return (
    <PantallaBase
      forma="formulario"
      titulo={t('miProceso.proponer.titulo')}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={!vacio}
      fallo={error}
      guardar={{
        etiqueta: proponer,
        alPulsar: () =>
          ayuda.antesDe(
            () =>
              void intentar(
                () => enviar(texto, (aSabiendas) => alProponer(texto, aSabiendas)),
                'errores.guardar',
              ),
            !enPausa,
          ),
        cargando: enMarcha,
        deshabilitado: vacio,
      }}
      pie={ayuda.hoja}
    >
      <Desplazable separacion="lg">
        {enPausa ? <Aviso icono="pausar" texto={t('miProceso.objetivos.enPausa')} /> : null}
        {ayuda.tarjeta}
        <CampoTexto
          etiqueta={t('miProceso.proponer.campo')}
          ayuda={t('miProceso.proponer.ayuda')}
          value={texto}
          onChangeText={setTexto}
          multiline
          lineas={3}
          maxLength={LARGO_DE_UN_OBJETIVO}
          autoCapitalize="sentences"
          autoFocus
        />
      </Desplazable>
    </PantallaBase>
  );
}
