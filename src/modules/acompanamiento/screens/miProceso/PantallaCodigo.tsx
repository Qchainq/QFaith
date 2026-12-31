// «Tengo un código»: dice de quién es, y no une a nadie. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { codigoEscrito } from '../../use-cases/participar';

/** Lo que ocupa el mensaje entero de la invitación, y de sobra. */
const LARGO = 500;

export interface PropsPantallaCodigo {
  readonly mirando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly alMirar: (codigo: string) => void;
  readonly alVolver: () => void;
}

export function PantallaCodigo({ mirando, fallo, alMirar, alVolver }: PropsPantallaCodigo) {
  const { t } = useTranslation();
  const [escrito, setEscrito] = useState('');
  const [noEsUno, setNoEsUno] = useState(false);
  const mirar = (): void => {
    const codigo = codigoEscrito(escrito);
    setNoEsUno(codigo === null);
    if (codigo !== null && !mirando) alMirar(codigo);
  };
  return (
    <PantallaBase
      forma="clara"
      titulo={t('miProceso.tengoCodigo')}
      seCierra
      alVolver={alVolver}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        <CampoTexto
          etiqueta={t('miProceso.codigo.campo')}
          ayuda={t('miProceso.codigo.ayuda')}
          value={escrito}
          onChangeText={(texto) => {
            setEscrito(texto);
            setNoEsUno(false);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          autoFocus
          maxLength={LARGO}
          returnKeyType="search"
          onSubmitEditing={mirar}
          {...(noEsUno ? { error: t('miProceso.codigo.noEsUno') } : {})}
        />
        <Boton
          etiqueta={t('miProceso.codigo.mirar')}
          deshabilitado={escrito.trim() === ''}
          cargando={mirando}
          onPress={mirar}
        />
      </Desplazable>
    </PantallaBase>
  );
}
