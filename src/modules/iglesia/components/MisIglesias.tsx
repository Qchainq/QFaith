// Las iglesias a las que se pertenece, y cómo se le ve a uno en ellas.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Insignia } from '@shared/components/Insignia';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { MAXIMO_NOMBRE } from '../models/iglesia';
import type { AccionDeIglesia, IglesiaConRol } from '../use-cases/gestionIglesia';

export interface PropsMisIglesias {
  readonly mias: readonly IglesiaConRol[];
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia, alSalirBien?: () => void) => void;
}

function TarjetaDeIglesia({
  iglesia,
  membresia,
  trabajando,
  alHacer,
}: IglesiaConRol & Omit<PropsMisIglesias, 'mias'>) {
  const { t } = useTranslation();
  /** Lo que se está escribiendo. `null` mientras no se cambia. */
  const [nombre, setNombre] = useState<string | null>(null);

  return (
    <Superficie separacion="sm">
      <Texto nivel="subtitulo">{iglesia.nombre}</Texto>
      <Insignia
        tinte={membresia.estado === 'active' ? 'oliva' : 'neutro'}
        texto={`${t(`iglesia.roles.${membresia.rol}`)} · ${t(`iglesia.estados.${membresia.estado}`)}`}
      />
      <Texto nivel="nota" tono="secundario">
        {membresia.estado === 'pending'
          ? t('iglesia.solicitudEnviada')
          : membresia.estado !== 'active'
            ? t('iglesia.fuera')
            : membresia.nombre === null
              ? t('iglesia.sinNombrePropio')
              : t('iglesia.teVenComo', { nombre: membresia.nombre })}
      </Texto>

      {membresia.estado === 'inactive' ? null : nombre === null ? (
        <Boton
          variante="texto"
          etiqueta={t('iglesia.cambiarNombre')}
          onPress={() => setNombre(membresia.nombre ?? '')}
          deshabilitado={trabajando}
        />
      ) : (
        <>
          <CampoTexto
            etiqueta={t('iglesia.campoNombre')}
            ayuda={t('iglesia.ayudaNombre')}
            value={nombre}
            onChangeText={setNombre}
            autoCapitalize="words"
            maxLength={MAXIMO_NOMBRE}
          />
          <Boton
            variante="secundario"
            etiqueta={t('comun.guardar')}
            // Se cierra cuando ya está guardado: si falla, lo escrito sigue ahí.
            onPress={() =>
              alHacer({ hacer: 'cambiarNombre', membresiaId: membresia.id, nombre }, () =>
                setNombre(null),
              )
            }
            deshabilitado={nombre.trim().length === 0 || trabajando}
          />
          <Boton
            variante="texto"
            etiqueta={t('comun.cancelar')}
            onPress={() => setNombre(null)}
            deshabilitado={trabajando}
          />
        </>
      )}

      {membresia.estado !== 'pending' ? (
        <BotonConPregunta
          etiqueta={t('iglesia.abandonar')}
          pregunta={t('iglesia.abandonarQuePasa')}
          confirmar={t('iglesia.abandonarSi')}
          alConfirmar={() => alHacer({ hacer: 'salir', membresiaId: membresia.id })}
          deshabilitado={trabajando}
        />
      ) : (
        <Boton
          variante="texto"
          destructivo
          etiqueta={t('iglesia.retirarSolicitud')}
          onPress={() => alHacer({ hacer: 'salir', membresiaId: membresia.id })}
          deshabilitado={trabajando}
        />
      )}
    </Superficie>
  );
}

export function MisIglesias({ mias, ...resto }: PropsMisIglesias) {
  return mias.map((una) => <TarjetaDeIglesia key={una.iglesia.id} {...una} {...resto} />);
}
