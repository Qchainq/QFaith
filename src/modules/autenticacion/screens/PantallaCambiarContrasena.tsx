// Cambiar la contraseña desde el Perfil. Pantalla pura.
//
// Dice antes de pulsar qué va a pasar en los otros dispositivos, y después qué ha
// pasado de verdad, también cuando no se sabe: quien no lo tenga claro probará
// contraseñas a ciegas la próxima vez que se la pidan.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoContrasena } from '@shared/components/CampoContrasena';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { esErrorApp } from '@shared/errores/erroresApp';

import { CampoContrasenaNueva } from '../components/CampoContrasenaNueva';
import { Espera } from '../components/Espera';
import type { CambioDeContrasena, ResultadoDelCambio } from '../use-cases/cambiarContrasena';
import { CLAVE_NO_ES_LA_ACTUAL } from '../use-cases/relevoDeLlaves';
import { revisarContrasenaNueva } from '../use-cases/validacion';

export interface PropsPantallaCambiarContrasena {
  readonly correo: string;
  readonly alCambiar: (cambio: CambioDeContrasena) => Promise<ResultadoDelCambio>;
  readonly alVolver: () => void;
}

const RESULTADOS = {
  hecho: 'autenticacion.cambiar.hecho',
  faltaSubir: 'autenticacion.cambiar.faltaSubir',
  noSeSabe: 'autenticacion.cambiar.noSeSabe',
} as const satisfies Record<ResultadoDelCambio, string>;

export function PantallaCambiarContrasena({
  correo,
  alCambiar,
  alVolver,
}: PropsPantallaCambiarContrasena) {
  const { t } = useTranslation();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [nuevaTocada, setNuevaTocada] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoDelCambio | null>(null);

  // Se comparan como se derivan: hay teclados que mandan la «ñ» de dos maneras.
  const falta =
    nueva.normalize('NFKC') === actual.normalize('NFKC')
      ? 'autenticacion.cambiar.esLaMisma'
      : revisarContrasenaNueva(nueva, correo);

  const cambiar = async (): Promise<void> => {
    setNuevaTocada(true);
    if (falta !== null) return;
    setError(null);
    setOcupado(true);
    try {
      setResultado(await alCambiar({ actual, nueva }));
      // Ya no hacen falta, y no tienen por qué seguir en memoria.
      setActual('');
      setNueva('');
    } catch (causa) {
      setError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico');
    } finally {
      setOcupado(false);
    }
  };

  if (resultado !== null) {
    return (
      <PantallaBase
        titulo={t('autenticacion.cambiar.titulo')}
        enHoja
        sinPestanas
        alVolver={alVolver}
      >
        <Desplazable separacion="md">
          <Aviso
            clase={resultado === 'noSeSabe' ? 'informacion' : 'hecho'}
            texto={t(RESULTADOS[resultado])}
          />
          {resultado === 'noSeSabe' ? null : (
            <Texto nivel="texto" tono="secundario">
              {t('autenticacion.cambiar.enLosOtros')}
            </Texto>
          )}
          <Boton etiqueta={t('autenticacion.cambiar.listo')} onPress={alVolver} />
        </Desplazable>
      </PantallaBase>
    );
  }

  const noEsLaActual = error === CLAVE_NO_ES_LA_ACTUAL;
  return (
    <PantallaBase
      titulo={t('autenticacion.cambiar.titulo')}
      enHoja
      sinPestanas
      alVolver={alVolver}
      volverInactivo={ocupado}
    >
      <Desplazable separacion="md">
        <CampoContrasena
          etiqueta={t('autenticacion.cambiar.actual')}
          value={actual}
          onChangeText={(texto) => {
            setActual(texto);
            if (noEsLaActual) setError(null);
          }}
          deshabilitado={ocupado}
          {...(noEsLaActual ? { error: t(CLAVE_NO_ES_LA_ACTUAL) } : {})}
        />
        <CampoContrasenaNueva
          etiqueta={t('autenticacion.cambiar.nueva')}
          value={nueva}
          onChangeText={setNueva}
          onBlur={() => setNuevaTocada(true)}
          correo={correo}
          deshabilitado={ocupado}
          {...(nuevaTocada && nueva.length > 0 && falta !== null ? { error: t(falta) } : {})}
        />

        <Aviso
          titulo={t('autenticacion.nadieTitulo')}
          texto={t('autenticacion.nadieTexto')}
          tinte="dorado"
          icono="clave"
        />

        {error === null || noEsLaActual ? null : <Aviso clase="error" texto={t(error)} />}

        <Boton
          etiqueta={t('autenticacion.cambiar.cambiar')}
          deshabilitado={actual.length === 0 || nueva.length === 0}
          cargando={ocupado}
          onPress={() => void cambiar()}
        />
        {ocupado ? <Espera clave="autenticacion.cambiar.cambiando" /> : null}

        <Texto nivel="nota" tono="secundario">
          {t('autenticacion.cambiar.quePasa')}
        </Texto>
        <Texto nivel="nota" tono="secundario">
          {t('autenticacion.cambiar.noLaRecuerdas')}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}
