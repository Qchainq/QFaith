// «Olvidé mi contraseña»: pedir un código por correo y elegir otra.
//
// Nunca dice si existe una cuenta con ese correo. Quien la prueba podría no ser
// su dueño, y que alguien use QFaith ya dice algo de esa persona.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { esErrorApp } from '@shared/errores/erroresApp';
import { useTema } from '@shared/theme/ProveedorTema';

import type {
  PasoTrasContrasena,
  RecuperacionDeContrasena,
} from '../use-cases/recuperarContrasena';
import {
  esquemaCodigo,
  esquemaContrasena,
  esquemaCorreo,
  primerError,
} from '../use-cases/validacion';

export interface PropsPantallaContrasenaOlvidada {
  /** El que ya hubiera escrito al intentar entrar. */
  readonly correoInicial?: string;
  /**
   * Se crea una por visita. Guarda la sesión que abre el código, y al salir de
   * la pantalla no debe quedar nadie que la tenga.
   */
  readonly crearRecuperacion: () => RecuperacionDeContrasena;
  readonly alTerminar: (paso: PasoTrasContrasena) => void;
  readonly alVolver: () => void;
}

type Campo = 'correo' | 'codigo' | 'contrasena';

export function PantallaContrasenaOlvidada({
  correoInicial = '',
  crearRecuperacion,
  alTerminar,
  alVolver,
}: PropsPantallaContrasenaOlvidada) {
  const { t } = useTranslation();
  const tema = useTema();
  const [recuperacion] = useState(crearRecuperacion);

  const [paso, setPaso] = useState<'correo' | 'codigo'>('correo');
  const [correo, setCorreo] = useState(correoInicial);
  const [codigo, setCodigo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [tocados, setTocados] = useState<readonly Campo[]>([]);
  const [ocupado, setOcupado] = useState<'pidiendo' | 'cambiando' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reenviado, setReenviado] = useState(false);

  const correoLeido = esquemaCorreo.safeParse(correo);
  const codigoLeido = esquemaCodigo.safeParse(codigo);
  const contrasenaLeida = esquemaContrasena.safeParse(contrasena);

  const tocar = (campo: Campo) => () => setTocados((previos) => [...previos, campo]);
  const errorDe = (campo: Campo, leido: Parameters<typeof primerError>[0]) => {
    const clave = tocados.includes(campo) ? primerError(leido) : null;
    return clave === null ? {} : { error: t(clave) };
  };

  const intentar = async (
    que: 'pidiendo' | 'cambiando',
    accion: () => Promise<void>,
  ): Promise<void> => {
    setError(null);
    setOcupado(que);
    try {
      await accion();
    } catch (causa) {
      setError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico');
    } finally {
      setOcupado(null);
    }
  };

  const pedir = (otraVez: boolean) =>
    intentar('pidiendo', async () => {
      if (!correoLeido.success) return;
      await recuperacion.pedirCodigo(correoLeido.data);
      setPaso('codigo');
      setReenviado(otraVez);
    });

  const cambiar = () =>
    intentar('cambiando', async () => {
      if (!correoLeido.success || !codigoLeido.success || !contrasenaLeida.success) return;
      alTerminar(
        await recuperacion.terminar({
          correo: correoLeido.data,
          codigo: codigoLeido.data,
          contrasena: contrasenaLeida.data,
        }),
      );
    });

  const aviso =
    error !== null ? (
      <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
        {t(error)}
      </Texto>
    ) : reenviado ? (
      <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
        {t('autenticacion.recuperar.reenviado')}
      </Texto>
    ) : null;

  return (
    <PantallaBase titulo={t('autenticacion.recuperar.titulo')}>
      <ScrollView
        contentContainerStyle={{ gap: tema.espaciado.md }}
        keyboardShouldPersistTaps="handled"
      >
        {paso === 'correo' ? (
          <>
            <Texto nivel="texto" tono="secundario">
              {t('autenticacion.recuperar.pideCorreo')}
            </Texto>

            <CampoTexto
              etiqueta={t('autenticacion.correo')}
              value={correo}
              onChangeText={setCorreo}
              onBlur={tocar('correo')}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              deshabilitado={ocupado !== null}
              {...errorDe('correo', correoLeido)}
            />

            {aviso}

            <Boton
              etiqueta={t('autenticacion.recuperar.enviar')}
              deshabilitado={!correoLeido.success}
              cargando={ocupado === 'pidiendo'}
              onPress={() => void pedir(false)}
            />
            <Boton
              etiqueta={t('autenticacion.recuperar.yaTengo')}
              variante="texto"
              deshabilitado={!correoLeido.success || ocupado !== null}
              onPress={() => {
                setError(null);
                setPaso('codigo');
              }}
            />
            <Boton
              etiqueta={t('comun.volver')}
              variante="texto"
              deshabilitado={ocupado !== null}
              onPress={alVolver}
            />
          </>
        ) : (
          <>
            <Texto nivel="texto" tono="secundario">
              {t('autenticacion.recuperar.pideCodigo', { correo: correoLeido.data ?? correo })}
            </Texto>

            <CampoTexto
              etiqueta={t('autenticacion.recuperar.codigo')}
              value={codigo}
              onChangeText={setCodigo}
              onBlur={tocar('codigo')}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              autoCorrect={false}
              deshabilitado={ocupado !== null}
              {...errorDe('codigo', codigoLeido)}
            />

            <CampoTexto
              etiqueta={t('autenticacion.recuperar.contrasenaNueva')}
              value={contrasena}
              onChangeText={setContrasena}
              onBlur={tocar('contrasena')}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="newPassword"
              deshabilitado={ocupado !== null}
              {...errorDe('contrasena', contrasenaLeida)}
            />

            <Texto nivel="nota" tono="secundario">
              {t('autenticacion.recuperar.quePasa')}
            </Texto>

            {aviso}

            <Boton
              etiqueta={t('autenticacion.recuperar.cambiar')}
              deshabilitado={
                !codigoLeido.success || !contrasenaLeida.success || ocupado === 'pidiendo'
              }
              cargando={ocupado === 'cambiando'}
              onPress={() => void cambiar()}
            />
            <Boton
              etiqueta={t('autenticacion.recuperar.otroCodigo')}
              variante="texto"
              deshabilitado={ocupado === 'cambiando'}
              cargando={ocupado === 'pidiendo'}
              onPress={() => void pedir(true)}
            />
            <Boton
              etiqueta={t('comun.volver')}
              variante="texto"
              deshabilitado={ocupado !== null}
              onPress={() => {
                setError(null);
                setReenviado(false);
                setPaso('correo');
              }}
            />
          </>
        )}
      </ScrollView>
    </PantallaBase>
  );
}
