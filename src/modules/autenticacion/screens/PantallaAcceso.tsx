// Alta de cuenta e inicio de sesión.
//
// El formulario solo valida y entrega credenciales. Quien las usa es el
// servicio de autenticación: esta pantalla nunca llama a Supabase (Documento
// 2), ni registra el correo ni la contraseña en ningún sitio.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoContrasena } from '@shared/components/CampoContrasena';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { Espera } from '../components/Espera';
import {
  esquemaCorreo,
  primerError,
  revisarContrasenaNueva,
  type Credenciales,
} from '../use-cases/validacion';

export type ModoAcceso = 'registro' | 'inicioSesion';

export interface PropsPantallaAcceso {
  readonly modo: ModoAcceso;
  /** El que ya se sabe, para no pedírselo otra vez. */
  readonly correoInicial?: string;
  readonly cargando?: boolean;
  /** Clave de i18n de un error del servidor, ya clasificado. */
  readonly errorGeneral?: string;
  /** Clave de i18n de algo que ha salido bien y conviene saber. */
  readonly aviso?: string;
  readonly alEnviar: (credenciales: Credenciales) => void;
  readonly alCambiarModo: () => void;
  /** Recibe lo que haya escrito, para no pedírselo otra vez. */
  readonly alOlvidarContrasena?: (correo: string) => void;
}

export function PantallaAcceso({
  modo,
  correoInicial = '',
  cargando = false,
  errorGeneral,
  aviso,
  alEnviar,
  alCambiarModo,
  alOlvidarContrasena,
}: PropsPantallaAcceso) {
  const { t } = useTranslation();
  const tema = useTema();

  const [correo, setCorreo] = useState(correoInicial);
  const [contrasena, setContrasena] = useState('');
  const [tocados, setTocados] = useState<{ correo: boolean; contrasena: boolean }>({
    correo: false,
    contrasena: false,
  });

  const resultadoCorreo = esquemaCorreo.safeParse(correo);
  const errorCorreo = tocados.correo ? primerError(resultadoCorreo) : null;
  // Al entrar no se revisa: la contraseña ya existe, y decirle que es corta a
  // quien la escribió mal sería confuso.
  const registrando = modo === 'registro';
  const falta = registrando ? revisarContrasenaNueva(contrasena, correo) : null;
  const errorContrasena = tocados.contrasena ? falta : null;

  // El botón se puede pulsar en cuanto hay algo escrito. Apagarlo hasta que
  // todo valiera dejaba a la persona ante un botón muerto sin saber por qué.
  const enviar = (): void => {
    setTocados({ correo: true, contrasena: true });
    if (!resultadoCorreo.success || falta !== null) return;
    alEnviar({ correo: resultadoCorreo.data, contrasena });
  };

  const titulo = registrando ? t('autenticacion.crearCuenta') : t('autenticacion.iniciarSesion');

  return (
    <PantallaBase titulo={titulo} conMarca>
      <Desplazable separacion="ml">
        <CampoTexto
          etiqueta={t('autenticacion.correo')}
          value={correo}
          onChangeText={setCorreo}
          onBlur={() => setTocados((previos) => ({ ...previos, correo: true }))}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          {...(errorCorreo === null ? {} : { error: t(errorCorreo) })}
        />

        <CampoContrasena
          etiqueta={t('autenticacion.contrasena')}
          value={contrasena}
          onChangeText={setContrasena}
          onBlur={() => setTocados((previos) => ({ ...previos, contrasena: true }))}
          nueva={registrando}
          {...(errorContrasena === null ? {} : { error: t(errorContrasena) })}
        />

        {registrando ? (
          <Texto nivel="nota" tono="secundario">
            {t('autenticacion.loQueCierra')}
          </Texto>
        ) : null}

        {errorGeneral === undefined ? null : <Aviso clase="error" texto={t(errorGeneral)} />}

        {aviso === undefined ? null : <Aviso texto={t(aviso)} />}

        <Boton
          etiqueta={titulo}
          deshabilitado={correo.trim().length === 0 || contrasena.length === 0}
          cargando={cargando}
          onPress={enviar}
        />
        {cargando && !registrando ? <Espera /> : null}

        <View style={{ gap: tema.espaciado.xs }}>
          {!registrando && alOlvidarContrasena !== undefined ? (
            <Boton
              etiqueta={t('autenticacion.olvideContrasena')}
              variante="texto"
              deshabilitado={cargando}
              onPress={() => alOlvidarContrasena(correo.trim())}
            />
          ) : null}

          <Boton
            etiqueta={
              registrando ? t('autenticacion.yaTengoCuenta') : t('autenticacion.crearCuenta')
            }
            variante="texto"
            deshabilitado={cargando}
            onPress={alCambiarModo}
          />
        </View>

        {registrando ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('autenticacion.dispositivoNuevo')}
          </Texto>
        )}
      </Desplazable>
    </PantallaBase>
  );
}
