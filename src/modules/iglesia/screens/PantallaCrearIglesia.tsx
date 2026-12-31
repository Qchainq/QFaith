// Abrir el espacio de una iglesia: tres datos y ya está. Pantalla pura.
//
// El código no se pide: sale del nombre, y se puede cambiar después. Lo demás (la dirección,
// el correo, la hora de allí) está en «Datos y código», cuando se quiera.
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { LARGOS } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { MAXIMO_NOMBRE } from '../models/iglesia';
import type { FormularioIglesiaNueva } from '../models/organizar';

export interface PropsPantallaCrearIglesia {
  readonly partida: FormularioIglesiaNueva;
  readonly aMedias?: AMedias<FormularioIglesiaNueva>;
  /** Avisa del código con el que prueba, para poder repetirlo si se corta la red. */
  readonly alCrear: (
    escrito: FormularioIglesiaNueva,
    alProbar: (codigo: string) => void,
  ) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaCrearIglesia({
  partida,
  aMedias,
  alCrear,
  alCancelar,
}: PropsPantallaCrearIglesia) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioIglesiaNueva>({
    partida,
    esNuevo: true,
    aMedias,
    // El código no lo escribe nadie.
    loQueCuenta: ({ codigo: _, ...escrito }) => escrito,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);

  const crear = () =>
    intentar(async () => {
      await alCrear(valores, (codigo) => cambiar({ codigo }));
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t('iglesia.crear.titulo')}
      alVolver={alCancelar}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'iglesia.crear.creando' : 'iglesia.crear.boton'),
        cargando: enMarcha,
        deshabilitado: valores.nombre.trim() === '' || valores.miNombre.trim() === '',
        alPulsar: () => {
          Keyboard.dismiss();
          void crear();
        },
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        <Texto nivel="texto" tono="secundario">
          {t('iglesia.crear.texto')}
        </Texto>
        <CampoTexto
          etiqueta={t('iglesia.crear.nombre')}
          placeholder={t('iglesia.crear.nombreEjemplo')}
          value={valores.nombre}
          // Con otro nombre, el código de antes ya no le va.
          onChangeText={(nombre) => cambiar({ nombre, codigo: '' })}
          autoCapitalize="words"
          maxLength={LARGOS.nombreDeIglesia}
        />
        <CampoTexto
          etiqueta={t('iglesia.crear.ciudad')}
          opcional
          value={valores.ciudad}
          onChangeText={(ciudad) => cambiar({ ciudad })}
          autoCapitalize="words"
          maxLength={LARGOS.ciudad}
        />
        <CampoTexto
          etiqueta={t('iglesia.campoNombre')}
          ayuda={t('iglesia.crear.miNombreAyuda')}
          value={valores.miNombre}
          onChangeText={(miNombre) => cambiar({ miNombre })}
          autoCapitalize="words"
          maxLength={MAXIMO_NOMBRE}
        />
        <NotaPrivada texto={t('iglesia.crear.nota')} />
      </Desplazable>
    </PantallaBase>
  );
}
