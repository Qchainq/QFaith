// Unas palabras de ánimo para quien participa. Una hoja sobre su pantalla.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { HojaInferior } from '@shared/components/HojaInferior';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { useIntento } from '@shared/errores/fallos';

import { useASabiendas } from '../../hooks/useDeDos';
import { LARGO_DE_UNAS_PALABRAS } from '../../models/registros';

export function EscribirPalabras({
  nombre,
  escritas,
  aMedias,
  alGuardar,
  alCerrar,
}: {
  readonly nombre: string;
  /** Las que hay puestas, o vacío. */
  readonly escritas: string;
  /** Lo que se dejó escrito al cerrar la hoja sin guardar. */
  readonly aMedias: string | null;
  readonly alGuardar: (texto: string, aSabiendas: boolean) => Promise<void>;
  /** Con lo que hubiera escrito, para seguir después. */
  readonly alCerrar: (escrito: string) => void;
}) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState(aMedias ?? escritas);
  const { error, enMarcha, intentar } = useIntento(useMemo(() => ({ texto }), [texto]));
  const enviar = useASabiendas();
  return (
    <HojaInferior
      titulo={t('acompanamiento.participar.palabras.titulo')}
      alCerrar={() => alCerrar(texto)}
    >
      <CampoTexto
        etiqueta={t('acompanamiento.participar.palabras.campo')}
        {...(escritas === '' ? {} : { ayuda: t('acompanamiento.participar.palabras.ayuda') })}
        value={texto}
        onChangeText={setTexto}
        multiline
        lineas={3}
        lineasComoMucho={6}
        maxLength={LARGO_DE_UNAS_PALABRAS}
        autoCapitalize="sentences"
        autoFocus
      />
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        etiqueta={t('comun.guardar')}
        cargando={enMarcha}
        deshabilitado={texto.trim() === '' || texto.trim() === escritas}
        onPress={() =>
          void intentar(
            () => enviar(texto, (aSabiendas) => alGuardar(texto, aSabiendas)),
            'errores.guardar',
          )
        }
      />
      <NotaPrivada texto={t('acompanamiento.participar.palabras.privado', { nombre })} />
    </HojaInferior>
  );
}
