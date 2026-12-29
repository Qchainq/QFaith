// Cambiar el correo desde el Perfil. Pantalla pura.
//
// Son dos pasos separados por un correo que hay que ir a leer a otra aplicación. El
// segundo no necesita nada del primero: quien vuelve al rato lo encuentra donde lo
// dejó, aunque el teléfono haya cerrado la aplicación.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoContrasena } from '@shared/components/CampoContrasena';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { esErrorApp } from '@shared/errores/erroresApp';

import { Espera } from '../components/Espera';
import type { CodigoRecibido, EstadoDelCambio } from '../use-cases/cambiarCorreo';
import { CLAVE_NO_ES_LA_ACTUAL } from '../use-cases/relevoDeLlaves';
import {
  esquemaCodigo,
  esquemaCorreo,
  primerError,
  type Credenciales,
} from '../use-cases/validacion';

export interface AccionesDelCambioDeCorreo {
  readonly pedir: (datos: Credenciales) => Promise<EstadoDelCambio>;
  readonly pedirOtro: () => Promise<EstadoDelCambio>;
  readonly confirmar: (codigo: CodigoRecibido) => Promise<EstadoDelCambio>;
}

export interface PropsPantallaCambiarCorreo {
  /** Con el que se entra ahora. */
  readonly correo: string;
  /** El que se pidió la última vez y sigue esperando su código. */
  readonly porConfirmar: string | null;
  readonly acciones: AccionesDelCambioDeCorreo;
  readonly alVolver: () => void;
}

type Paso = 'escribir' | EstadoDelCambio['tipo'];
type Ocupado = 'pidiendo' | 'confirmando' | 'pidiendoOtro';

export function PantallaCambiarCorreo({
  correo: deAhora,
  porConfirmar,
  acciones,
  alVolver,
}: PropsPantallaCambiarCorreo) {
  const { t } = useTranslation();
  // Al terminar, el de ahora pasa a ser el nuevo, y aquí se sigue hablando del otro.
  const [correo] = useState(deAhora);
  const [paso, setPaso] = useState<Paso>(porConfirmar === null ? 'escribir' : 'porConfirmar');
  const [nuevo, setNuevo] = useState(porConfirmar ?? '');
  const [contrasena, setContrasena] = useState('');
  const [codigo, setCodigo] = useState('');
  const [tocado, setTocado] = useState<'nuevo' | 'codigo' | null>(null);
  const [ocupado, setOcupado] = useState<Ocupado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reenviado, setReenviado] = useState(false);

  const nuevoLeido = esquemaCorreo.safeParse(nuevo);
  const direccion = nuevoLeido.data ?? nuevo;
  const faltaEnElCorreo =
    nuevoLeido.data === correo ? 'autenticacion.cambiarCorreo.esElMismo' : primerError(nuevoLeido);
  const codigoLeido = esquemaCodigo.safeParse(codigo);
  const faltaEnElCodigo = primerError(codigoLeido);

  const intentar = async (que: Ocupado, accion: () => Promise<EstadoDelCambio>): Promise<void> => {
    setError(null);
    setReenviado(false);
    setOcupado(que);
    try {
      setPaso((await accion()).tipo);
      // Ya no hacen falta, y no tienen por qué seguir en memoria.
      setContrasena('');
      setCodigo('');
      setTocado(null);
      setReenviado(que === 'pidiendoOtro');
    } catch (causa) {
      setError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico');
    } finally {
      setOcupado(null);
    }
  };

  const pedir = (): void => {
    setTocado('nuevo');
    if (faltaEnElCorreo !== null) return;
    void intentar('pidiendo', () => acciones.pedir({ correo: direccion, contrasena }));
  };

  const confirmar = (): void => {
    setTocado('codigo');
    if (!codigoLeido.success) return;
    void intentar('confirmando', () =>
      acciones.confirmar({
        en: paso === 'faltaElOtro' ? 'actual' : 'nuevo',
        codigo: codigoLeido.data,
      }),
    );
  };

  if (paso === 'hecho' || paso === 'faltaTerminar') {
    return (
      <PantallaBase
        titulo={t('autenticacion.cambiarCorreo.titulo')}
        enHoja
        sinPestanas
        alVolver={alVolver}
      >
        <Desplazable separacion="md">
          <Aviso
            clase={paso === 'hecho' ? 'hecho' : 'informacion'}
            texto={t(`autenticacion.cambiarCorreo.${paso}`, { correo: direccion })}
          />
          <Texto nivel="texto" tono="secundario">
            {t('autenticacion.cambiarCorreo.enLosOtros')}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {t('autenticacion.cambiarCorreo.avisoDeContrasena')}
          </Texto>
          <Boton etiqueta={t('autenticacion.cambiar.listo')} onPress={alVolver} />
        </Desplazable>
      </PantallaBase>
    );
  }

  if (paso === 'escribir') {
    const noEsLaActual = error === CLAVE_NO_ES_LA_ACTUAL;
    return (
      <PantallaBase
        titulo={t('autenticacion.cambiarCorreo.titulo')}
        enHoja
        sinPestanas
        alVolver={alVolver}
        volverInactivo={ocupado !== null}
      >
        <Desplazable separacion="md">
          <Texto nivel="texto">{t('autenticacion.cambiarCorreo.ahora', { correo })}</Texto>
          <CampoTexto
            etiqueta={t('autenticacion.cambiarCorreo.nuevo')}
            value={nuevo}
            onChangeText={setNuevo}
            onBlur={() => setTocado('nuevo')}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            deshabilitado={ocupado !== null}
            {...(tocado === 'nuevo' && nuevo.length > 0 && faltaEnElCorreo !== null
              ? { error: t(faltaEnElCorreo) }
              : {})}
          />
          <CampoContrasena
            etiqueta={t('autenticacion.cambiar.actual')}
            value={contrasena}
            onChangeText={(texto) => {
              setContrasena(texto);
              if (noEsLaActual) setError(null);
            }}
            deshabilitado={ocupado !== null}
            {...(noEsLaActual ? { error: t(CLAVE_NO_ES_LA_ACTUAL) } : {})}
          />

          {error === null || noEsLaActual ? null : <Aviso clase="error" texto={t(error)} />}

          <Boton
            etiqueta={t('autenticacion.cambiarCorreo.enviar')}
            deshabilitado={nuevo.trim().length === 0 || contrasena.length === 0}
            cargando={ocupado !== null}
            onPress={pedir}
          />
          {ocupado === null ? null : <Espera clave="autenticacion.cambiarCorreo.preparando" />}

          <Aviso
            titulo={t('autenticacion.cambiarCorreo.comprobaremos')}
            texto={t('autenticacion.cambiarCorreo.quePasa')}
            icono="correo"
          />
          <Texto nivel="nota" tono="secundario">
            {t('autenticacion.cambiarCorreo.seCierra')}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {t('autenticacion.cambiar.noLaRecuerdas')}
          </Texto>
        </Desplazable>
      </PantallaBase>
    );
  }

  const elOtro = paso === 'faltaElOtro';
  return (
    <PantallaBase
      titulo={t('autenticacion.cambiarCorreo.titulo')}
      enHoja
      sinPestanas
      alVolver={alVolver}
      volverInactivo={ocupado !== null}
    >
      <Desplazable separacion="md">
        <Texto nivel="texto" tono="secundario">
          {elOtro
            ? t('autenticacion.cambiarCorreo.pideElOtro', { correo })
            : t('autenticacion.cambiarCorreo.pideCodigo', { correo: direccion })}
        </Texto>
        <CampoTexto
          // Otro correo, otro campo: el lector de pantalla lo lee como nuevo.
          key={paso}
          etiqueta={t('autenticacion.recuperar.codigo')}
          value={codigo}
          onChangeText={setCodigo}
          onBlur={() => setTocado('codigo')}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          autoCorrect={false}
          deshabilitado={ocupado !== null}
          {...(tocado === 'codigo' && codigo.length > 0 && faltaEnElCodigo !== null
            ? { error: t(faltaEnElCodigo) }
            : {})}
        />
        <Texto nivel="nota" tono="secundario">
          {t('autenticacion.cambiarCorreo.mientrasTanto')}
        </Texto>

        {error === null ? null : <Aviso clase="error" texto={t(error)} />}
        {reenviado ? <Aviso icono="correo" texto={t('autenticacion.recuperar.reenviado')} /> : null}

        <Boton
          etiqueta={t('autenticacion.cambiarCorreo.confirmar')}
          deshabilitado={codigo.trim().length === 0 || ocupado === 'pidiendoOtro'}
          cargando={ocupado === 'confirmando'}
          onPress={confirmar}
        />
        <Boton
          etiqueta={t('autenticacion.recuperar.otroCodigo')}
          variante="texto"
          deshabilitado={ocupado === 'confirmando'}
          cargando={ocupado === 'pidiendoOtro'}
          onPress={() => void intentar('pidiendoOtro', acciones.pedirOtro)}
        />
        <Boton
          etiqueta={t('autenticacion.cambiarCorreo.otraVez')}
          variante="texto"
          deshabilitado={ocupado !== null}
          onPress={() => {
            setPaso('escribir');
            setNuevo('');
            setCodigo('');
            setTocado(null);
            setError(null);
            setReenviado(false);
          }}
        />
      </Desplazable>
    </PantallaBase>
  );
}
