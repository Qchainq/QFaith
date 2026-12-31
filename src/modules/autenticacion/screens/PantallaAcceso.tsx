// Alta de cuenta e inicio de sesión.
//
// El formulario solo valida y entrega credenciales. Quien las usa es el
// servicio de autenticación: esta pantalla nunca llama a Supabase (Documento
// 2), ni registra el correo ni la contraseña en ningún sitio.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  AlCrearLaCuenta,
  useAcuerdosDeLaCuenta,
} from '@modules/ayuda/components/DocumentosLegales';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Acuerdo } from '@shared/components/Acuerdo';
import { CampoContrasena } from '@shared/components/CampoContrasena';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useTema } from '@shared/theme/ProveedorTema';

import { CampoContrasenaNueva } from '../components/CampoContrasenaNueva';
import { Espera } from '../components/Espera';
import { OtrasPuertas } from '../components/OtrasPuertas';
import type { Puerta } from '../use-cases/entrarPorPuerta';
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
  /** A la bienvenida. */
  readonly alVolver?: () => void;
  /** Recibe lo que haya escrito, para no pedírselo otra vez. */
  readonly alOlvidarContrasena?: (correo: string) => void;
  /** Con qué más se puede entrar. */
  readonly puertas?: readonly Puerta[];
  /** Por la que se está entrando ahora. */
  readonly entrandoPor?: Puerta | null;
  readonly alEntrarPorPuerta?: (puerta: Puerta) => void;
}

const NINGUNA: readonly Puerta[] = [];

export function PantallaAcceso({
  modo,
  correoInicial = '',
  cargando = false,
  errorGeneral,
  aviso,
  alEnviar,
  alCambiarModo,
  alVolver,
  alOlvidarContrasena,
  puertas = NINGUNA,
  entrandoPor = null,
  alEntrarPorPuerta,
}: PropsPantallaAcceso) {
  const { t } = useTranslation();
  const tema = useTema();
  const ocupado = cargando || entrandoPor !== null;

  const [correo, setCorreo] = useState(correoInicial);
  const [contrasena, setContrasena] = useState('');
  const [guardada, setGuardada] = useState(false);
  const [faltaGuardarla, setFaltaGuardarla] = useState(false);
  const acuerdos = useAcuerdosDeLaCuenta();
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
    // Nadie puede abrirle lo suyo si la pierde: se pregunta ahora, que tiene remedio.
    setFaltaGuardarla(registrando && !guardada);
    const aceptado = !registrando || acuerdos.comprobar();
    if (!resultadoCorreo.success || falta !== null || (registrando && !guardada)) return;
    if (!aceptado) return;
    alEnviar({ correo: resultadoCorreo.data, contrasena });
  };

  return (
    <PantallaBase
      titulo={t(registrando ? 'autenticacion.crearTitulo' : 'autenticacion.entrarTitulo')}
      enHoja
      sinPestanas
      volverInactivo={ocupado}
      {...(alVolver === undefined ? {} : { alVolver })}
    >
      <Desplazable separacion="md">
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

        {registrando ? (
          <CampoContrasenaNueva
            etiqueta={t('autenticacion.contrasena')}
            value={contrasena}
            onChangeText={setContrasena}
            onBlur={() => setTocados((previos) => ({ ...previos, contrasena: true }))}
            correo={correo}
            {...(errorContrasena === null ? {} : { error: t(errorContrasena) })}
          />
        ) : (
          <CampoContrasena
            etiqueta={t('autenticacion.contrasena')}
            value={contrasena}
            onChangeText={setContrasena}
          />
        )}

        {registrando ? (
          <>
            <Aviso
              titulo={t('autenticacion.nadieTitulo')}
              texto={t('autenticacion.nadieTexto')}
              tinte="dorado"
              icono="clave"
            />
            <Acuerdo
              etiqueta={t('autenticacion.yaLaGuarde')}
              marcado={guardada}
              alCambiar={(si) => {
                setGuardada(si);
                setFaltaGuardarla(false);
              }}
              deshabilitado={ocupado}
              {...(faltaGuardarla ? { error: t('autenticacion.faltaGuardarla') } : {})}
            />
          </>
        ) : alOlvidarContrasena === undefined ? null : (
          <Boton
            compacto
            variante="texto"
            etiqueta={t('autenticacion.olvideContrasena')}
            deshabilitado={ocupado}
            onPress={() => alOlvidarContrasena(correo.trim())}
            // Es del campo de arriba, y no una cosa más que hacer.
            estilo={{ alignSelf: 'flex-start', marginTop: -tema.espaciado.sm }}
          />
        )}

        {registrando ? <AlCrearLaCuenta acuerdos={acuerdos} deshabilitado={ocupado} /> : null}

        {errorGeneral === undefined ? null : <Aviso clase="error" texto={t(errorGeneral)} />}

        {aviso === undefined ? null : <Aviso texto={t(aviso)} />}

        <Boton
          etiqueta={t(registrando ? 'autenticacion.crearCuenta' : 'autenticacion.iniciarSesion')}
          deshabilitado={correo.trim().length === 0 || contrasena.length === 0 || ocupado}
          cargando={cargando}
          onPress={enviar}
        />
        {cargando && !registrando ? <Espera /> : null}

        <Boton
          etiqueta={t(registrando ? 'autenticacion.yaTengoCuenta' : 'autenticacion.crearCuenta')}
          variante="texto"
          deshabilitado={ocupado}
          onPress={alCambiarModo}
        />

        {/*
          Se sabe si las hay cuando contesta el servidor, con la pantalla ya puesta. Aquí
          abajo, al aparecer, no se mueve nada de lo que se puede tocar.
        */}
        {alEntrarPorPuerta === undefined ? null : (
          <OtrasPuertas
            puertas={puertas}
            entrandoPor={entrandoPor}
            deshabilitado={cargando}
            alEntrar={alEntrarPorPuerta}
          />
        )}

        {registrando ? null : (
          <Aviso
            titulo={t('autenticacion.estrenasTitulo')}
            texto={t('autenticacion.estrenasTexto')}
            icono="privacidad"
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
