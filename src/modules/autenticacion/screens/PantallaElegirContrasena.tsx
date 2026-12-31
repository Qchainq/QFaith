// Google o Apple ya han dicho quién es. Falta la contraseña con la que se cierra lo que
// escriba, que ellos no conocen.
//
// Es lo mismo que se pide al crear la cuenta con el correo, y con las mismas reglas. Lo que
// cambia es que aquí nadie espera que se le pida una, así que se dice para qué es.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  AlCrearLaCuenta,
  useAcuerdosDeLaCuenta,
} from '@modules/ayuda/components/DocumentosLegales';
import { Acuerdo } from '@shared/components/Acuerdo';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { CampoContrasenaNueva } from '../components/CampoContrasenaNueva';
import { Espera } from '../components/Espera';
import type { Puerta } from '../use-cases/entrarPorPuerta';
import { esCorreoDeApple, revisarContrasenaNueva } from '../use-cases/validacion';

export interface PropsPantallaElegirContrasena {
  readonly puerta: Puerta;
  /** El que ha dado Google o Apple. No se puede cambiar aquí. */
  readonly correo: string;
  readonly alElegir: (contrasena: string) => Promise<void>;
  /** Cierra esta sesión y vuelve al principio, para entrar con otra cuenta. */
  readonly alDejarlo: () => void;
}

export function PantallaElegirContrasena({
  puerta,
  correo,
  alElegir,
  alDejarlo,
}: PropsPantallaElegirContrasena) {
  const { t } = useTranslation();
  const [contrasena, setContrasena] = useState('');
  const [tocada, setTocada] = useState(false);
  const [guardada, setGuardada] = useState(false);
  const [faltaGuardarla, setFaltaGuardarla] = useState(false);
  const acuerdos = useAcuerdosDeLaCuenta();
  const { error, enMarcha: ocupado, intentar } = useIntento();

  const falta = revisarContrasenaNueva(contrasena, correo);

  const enviar = async (): Promise<void> => {
    setTocada(true);
    setFaltaGuardarla(!guardada);
    const aceptado = acuerdos.comprobar();
    if (falta !== null || !guardada || !aceptado) return;
    await intentar(() => alElegir(contrasena), 'errores.generico');
  };

  return (
    <PantallaBase
      titulo={t('autenticacion.puertas.elegir.titulo')}
      enHoja
      sinPestanas
      alVolver={alDejarlo}
      volverInactivo={ocupado}
    >
      <Desplazable separacion="md">
        <Texto nivel="texto">
          {t('autenticacion.puertas.elegir.paraQue', {
            puerta: t(`autenticacion.puertas.nombre.${puerta}`),
          })}
        </Texto>
        {/* Se puede copiar: el que hace Apple no hay quien se lo aprenda. */}
        <Texto nivel="texto" selectable>
          {t('autenticacion.puertas.elegir.cuenta', { correo })}
        </Texto>
        {esCorreoDeApple(correo) ? (
          <Aviso texto={t('autenticacion.puertas.elegir.correoDeApple')} icono="correo" />
        ) : null}

        <CampoContrasenaNueva
          etiqueta={t('autenticacion.contrasena')}
          value={contrasena}
          onChangeText={setContrasena}
          onBlur={() => setTocada(true)}
          correo={correo}
          deshabilitado={ocupado}
          {...(tocada && falta !== null ? { error: t(falta) } : {})}
        />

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

        {/* Entrar con Google o Apple no pasa por donde se acepta: es aquí donde se crea. */}
        <AlCrearLaCuenta acuerdos={acuerdos} deshabilitado={ocupado} />

        {error === null ? null : <Aviso clase="error" texto={t(error)} />}

        <Boton
          etiqueta={t('autenticacion.crearCuenta')}
          deshabilitado={contrasena.length === 0}
          cargando={ocupado}
          onPress={() => void enviar()}
        />
        {ocupado ? <Espera clave="seguridad.generandoClaves" /> : null}

        <Boton
          variante="texto"
          etiqueta={t('autenticacion.puertas.elegir.otraCuenta')}
          deshabilitado={ocupado}
          onPress={alDejarlo}
        />
      </Desplazable>
    </PantallaBase>
  );
}
