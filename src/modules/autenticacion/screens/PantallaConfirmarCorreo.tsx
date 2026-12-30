// El código que confirma el correo de una cuenta nueva.
//
// Aquí se llega al crearla y también al entrar con una que se quedó sin confirmar, así que
// quien cierra la aplicación para ir a leer el correo vuelve al entrar. Salvo si había repetido
// el alta con otra contraseña: el servidor conserva la primera hasta que se escribe el código,
// y con la segunda no se entra. Entonces toca crear la cuenta otra vez, que manda otro código.
//
// No dice si ese correo ya tenía cuenta: el servidor tampoco se lo dice a la aplicación.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { CampoCodigo } from '../components/CampoCodigo';
import { Espera } from '../components/Espera';
import { esquemaCodigo, primerError } from '../use-cases/validacion';

export interface PropsPantallaConfirmarCorreo {
  /** El que hay que confirmar. */
  readonly correo: string;
  /** Si se le acaba de mandar un código. Decirlo sin ser verdad deja a alguien esperándolo. */
  readonly enviado: boolean;
  /** Las tres fallan con un error que se dice aquí. Si salen bien, ya no se está aquí. */
  readonly alConfirmar: (codigo: string) => Promise<void>;
  readonly alDecirQueYaEsta: () => Promise<void>;
  readonly alPedirOtro: () => Promise<void>;
  /** El correo no era ese: a crear la cuenta otra vez. */
  readonly alCorregirCorreo: () => void;
  /** Está confirmado, pero la contraseña no se ha podido poner: a elegir otra. */
  readonly alOlvidarContrasena: () => void;
  readonly alVolver: () => void;
}

/** El único fallo que no se arregla aquí. */
const FALTA_CONTRASENA = 'autenticacion.confirmarCorreo.faltaContrasena';

type Ocupado = 'confirmando' | 'comprobando' | 'pidiendoOtro';

export function PantallaConfirmarCorreo({
  correo,
  enviado,
  alConfirmar,
  alDecirQueYaEsta,
  alPedirOtro,
  alCorregirCorreo,
  alOlvidarContrasena,
  alVolver,
}: PropsPantallaConfirmarCorreo) {
  const { t } = useTranslation();
  const [codigo, setCodigo] = useState('');
  const [tocado, setTocado] = useState(false);
  const [reenviado, setReenviado] = useState(false);
  const [loUltimo, setLoUltimo] = useState<Ocupado>('confirmando');
  const { error, enMarcha, intentar } = useIntento();
  const ocupado = enMarcha ? loUltimo : null;
  const conOtraCosa = (que: Ocupado): boolean => ocupado !== null && ocupado !== que;

  const codigoLeido = esquemaCodigo.safeParse(codigo);
  const falta = primerError(codigoLeido);

  const hacer = async (que: Ocupado, accion: () => Promise<void>): Promise<boolean> => {
    setReenviado(false);
    setLoUltimo(que);
    return intentar(accion, 'errores.generico');
  };

  const confirmar = (): void => {
    setTocado(true);
    if (!codigoLeido.success) return;
    void hacer('confirmando', () => alConfirmar(codigoLeido.data));
  };

  const pedirOtro = async (): Promise<void> => {
    if (!(await hacer('pidiendoOtro', alPedirOtro))) return;
    setCodigo('');
    setTocado(false);
    setReenviado(true);
  };

  return (
    <PantallaBase
      titulo={t('autenticacion.confirmarCorreo.titulo')}
      enHoja
      sinPestanas
      alVolver={alVolver}
      // Salir a mitad de lo demás dejaría a medias la cuenta. Pedir otro código, no.
      volverInactivo={ocupado !== null && ocupado !== 'pidiendoOtro'}
    >
      <Desplazable separacion="md">
        <Texto nivel="texto">
          {t(
            enviado
              ? 'autenticacion.confirmarCorreo.pideCodigo'
              : 'autenticacion.confirmarCorreo.pideCodigoDeAntes',
            { correo },
          )}
        </Texto>

        <CampoCodigo
          value={codigo}
          onChangeText={setCodigo}
          onBlur={() => setTocado(true)}
          deshabilitado={ocupado !== null}
          {...(tocado && codigo.length > 0 && falta !== null ? { error: t(falta) } : {})}
        />

        {error === null ? null : (
          <Aviso clase="error" texto={t(error)}>
            {error === FALTA_CONTRASENA ? (
              <Boton
                variante="texto"
                etiqueta={t('autenticacion.olvideContrasena')}
                onPress={alOlvidarContrasena}
              />
            ) : null}
          </Aviso>
        )}
        {reenviado ? <Aviso icono="correo" texto={t('autenticacion.recuperar.reenviado')} /> : null}

        <Boton
          etiqueta={t('autenticacion.cambiarCorreo.confirmar')}
          deshabilitado={codigo.trim().length === 0 || conOtraCosa('confirmando')}
          cargando={ocupado === 'confirmando'}
          onPress={confirmar}
        />
        {ocupado === null || ocupado === 'pidiendoOtro' ? null : (
          <Espera clave="seguridad.generandoClaves" />
        )}
        <Boton
          etiqueta={t('autenticacion.recuperar.otroCodigo')}
          variante="texto"
          deshabilitado={conOtraCosa('pidiendoOtro')}
          cargando={ocupado === 'pidiendoOtro'}
          onPress={() => void pedirOtro()}
        />
        <Boton
          etiqueta={t('autenticacion.confirmarCorreo.yaConfirmado')}
          variante="texto"
          deshabilitado={conOtraCosa('comprobando')}
          cargando={ocupado === 'comprobando'}
          onPress={() => void hacer('comprobando', alDecirQueYaEsta)}
        />
        <Boton
          etiqueta={t('autenticacion.cambiarCorreo.otraVez')}
          variante="texto"
          deshabilitado={ocupado !== null}
          onPress={alCorregirCorreo}
        />

        <Aviso
          titulo={t('autenticacion.confirmarCorreo.noLlegaTitulo')}
          texto={t('autenticacion.confirmarCorreo.noLlega')}
          icono="correo"
        />
      </Desplazable>
    </PantallaBase>
  );
}
