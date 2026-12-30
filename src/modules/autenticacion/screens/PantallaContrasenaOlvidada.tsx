// «Olvidé mi contraseña»: pedir un código por correo y elegir otra.
//
// Nunca dice si existe una cuenta con ese correo. Quien la prueba podría no ser
// su dueño, y que alguien use la aplicación ya dice algo de esa persona.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { mensajeDeFallo } from '@shared/errores/fallos';

import { CampoCodigo } from '../components/CampoCodigo';
import { CampoContrasenaNueva } from '../components/CampoContrasenaNueva';
import { Espera } from '../components/Espera';
import type {
  PasoTrasContrasena,
  RecuperacionDeContrasena,
} from '../use-cases/recuperarContrasena';
import {
  esquemaCodigo,
  esquemaCorreo,
  primerError,
  revisarContrasenaNueva,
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
  const [recuperacion] = useState(crearRecuperacion);

  const [paso, setPaso] = useState<'correo' | 'codigo'>('correo');
  const [correo, setCorreo] = useState(correoInicial);
  const [codigo, setCodigo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [tocados, setTocados] = useState<readonly Campo[]>([]);
  const [ocupado, setOcupado] = useState<'pidiendo' | 'cambiando' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reenviado, setReenviado] = useState(false);
  /** Con «Ya tengo un código» no se manda ninguno, y no se puede decir que llegará. */
  const [enviado, setEnviado] = useState(false);

  const correoLeido = esquemaCorreo.safeParse(correo);
  const codigoLeido = esquemaCodigo.safeParse(codigo);
  const falta = revisarContrasenaNueva(contrasena, correo);

  const tocar = (campo: Campo) => () => setTocados((previos) => [...previos, campo]);
  const errorDe = (campo: Campo, clave: string | null) =>
    clave !== null && tocados.includes(campo) ? { error: t(clave) } : {};

  const intentar = async (
    que: 'pidiendo' | 'cambiando',
    accion: () => Promise<void>,
  ): Promise<void> => {
    setError(null);
    setOcupado(que);
    try {
      await accion();
    } catch (causa) {
      setError(mensajeDeFallo(causa));
    } finally {
      setOcupado(null);
    }
  };

  // Los botones se pueden pulsar en cuanto hay algo escrito, y si algo no vale
  // lo dice el campo. Apagados, no se sabía qué faltaba.
  const pedir = async (otraVez: boolean): Promise<void> => {
    tocar('correo')();
    if (!correoLeido.success) return;
    await intentar('pidiendo', async () => {
      await recuperacion.pedirCodigo(correoLeido.data);
      setPaso('codigo');
      setEnviado(true);
      setReenviado(otraVez);
    });
  };

  const cambiar = async (): Promise<void> => {
    setTocados(['correo', 'codigo', 'contrasena']);
    if (!correoLeido.success || !codigoLeido.success || falta !== null) return;
    await intentar('cambiando', async () => {
      alTerminar(
        await recuperacion.terminar({
          correo: correoLeido.data,
          codigo: codigoLeido.data,
          contrasena,
        }),
      );
    });
  };

  const aviso =
    error !== null ? (
      <Aviso clase="error" texto={t(error)} />
    ) : reenviado ? (
      <Aviso icono="correo" texto={t('autenticacion.recuperar.reenviado')} />
    ) : null;

  /** Del código se vuelve al correo, y del correo a la pantalla de entrar. */
  const volver = (): void => {
    if (paso === 'correo') {
      alVolver();
      return;
    }
    setError(null);
    setReenviado(false);
    setPaso('correo');
  };

  return (
    <PantallaBase
      titulo={t(
        paso === 'correo' ? 'autenticacion.recuperar.recupera' : 'autenticacion.recuperar.titulo',
      )}
      enHoja
      sinPestanas
      alVolver={volver}
      volverInactivo={ocupado !== null}
    >
      <Desplazable separacion="md">
        {paso === 'correo' ? (
          <>
            <Texto nivel="texto">{t('autenticacion.recuperar.pideCorreo')}</Texto>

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
              {...errorDe('correo', primerError(correoLeido))}
            />

            {aviso}

            <Boton
              etiqueta={t('autenticacion.recuperar.enviar')}
              deshabilitado={correo.trim().length === 0}
              cargando={ocupado === 'pidiendo'}
              onPress={() => void pedir(false)}
            />
            <Boton
              etiqueta={t('autenticacion.recuperar.yaTengo')}
              variante="texto"
              deshabilitado={correo.trim().length === 0 || ocupado !== null}
              onPress={() => {
                tocar('correo')();
                if (!correoLeido.success) return;
                setError(null);
                setEnviado(false);
                setPaso('codigo');
              }}
            />
            <Aviso
              titulo={t('autenticacion.recuperar.anteriorTitulo')}
              texto={t('autenticacion.recuperar.anteriorTexto')}
              tinte="dorado"
              icono="clave"
            />
          </>
        ) : (
          <>
            <Texto nivel="texto">
              {t(
                enviado
                  ? 'autenticacion.recuperar.pideCodigo'
                  : 'autenticacion.recuperar.pideElQueTienes',
                { correo: correoLeido.data ?? correo },
              )}
            </Texto>

            <CampoCodigo
              value={codigo}
              onChangeText={setCodigo}
              onBlur={tocar('codigo')}
              deshabilitado={ocupado !== null}
              {...errorDe('codigo', primerError(codigoLeido))}
            />

            <CampoContrasenaNueva
              etiqueta={t('autenticacion.recuperar.contrasenaNueva')}
              value={contrasena}
              onChangeText={setContrasena}
              onBlur={tocar('contrasena')}
              correo={correo}
              deshabilitado={ocupado !== null}
              {...errorDe('contrasena', falta)}
            />

            <Aviso
              titulo={t('autenticacion.recuperar.enEsteTelefonoTitulo')}
              texto={t('autenticacion.recuperar.enEsteTelefono')}
              icono="privacidad"
            />
            <Texto nivel="nota" tono="secundario">
              {t('autenticacion.recuperar.quePasa')}
            </Texto>

            {aviso}

            <Boton
              etiqueta={t('autenticacion.recuperar.cambiar')}
              deshabilitado={
                codigo.trim().length === 0 || contrasena.length === 0 || ocupado === 'pidiendo'
              }
              cargando={ocupado === 'cambiando'}
              onPress={() => void cambiar()}
            />
            {ocupado === 'cambiando' ? <Espera /> : null}
            <Boton
              etiqueta={t('autenticacion.recuperar.otroCodigo')}
              variante="texto"
              deshabilitado={ocupado === 'cambiando'}
              cargando={ocupado === 'pidiendo'}
              onPress={() => void pedir(true)}
            />
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
