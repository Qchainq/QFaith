// Los datos de la iglesia, para quien la administra. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { LARGOS } from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { FormularioDatos } from '../models/organizar';
import { juntarConLoDeAhora } from '../use-cases/juntarConLoDeAhora';

export interface PropsPantallaDatos {
  readonly partida: FormularioDatos;
  readonly aMedias?: AMedias<FormularioDatos>;
  /** La hora de este teléfono, por si la de la iglesia es otra. Vacía si no lo dice. */
  readonly zonaDeAqui: string;
  readonly leerLoDeAhora?: (() => Promise<FormularioDatos | null>) | undefined;
  readonly alGuardar: (escrito: FormularioDatos) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaDatos({
  partida,
  aMedias,
  zonaDeAqui,
  leerLoDeAhora,
  alGuardar,
  alCancelar,
}: PropsPantallaDatos) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioDatos>({ partida, esNuevo: false, aMedias });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [conLaDeAqui] = useState(() => zonaDeAqui !== '' && zonaDeAqui !== partida.zona);

  const guardar = () =>
    intentar(async () => {
      await alGuardar(await juntarConLoDeAhora(formulario, leerLoDeAhora));
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t('iglesia.datos.titulo')}
      alVolver={alCancelar}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: valores.nombre.trim() === '' || !sinGuardar,
        alPulsar: () => {
          Keyboard.dismiss();
          void guardar();
        },
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('iglesia.crear.nombre')}
          value={valores.nombre}
          onChangeText={(nombre) => cambiar({ nombre })}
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
          etiqueta={t('iglesia.datos.descripcion')}
          opcional
          placeholder={t('iglesia.datos.descripcionEjemplo')}
          value={valores.descripcion}
          onChangeText={(descripcion) => cambiar({ descripcion })}
          multiline
          lineas={3}
          maxLength={LARGOS.descripcionDeIglesia}
        />
        <CampoTexto
          etiqueta={t('iglesia.datos.direccion')}
          opcional
          value={valores.direccion}
          onChangeText={(direccion) => cambiar({ direccion })}
          maxLength={LARGOS.direccion}
        />
        <CampoTexto
          etiqueta={t('iglesia.sobre.correo')}
          opcional
          value={valores.correo}
          onChangeText={(correo) => cambiar({ correo })}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={LARGOS.correo}
        />
        <CampoTexto
          etiqueta={t('iglesia.sobre.web')}
          opcional
          value={valores.web}
          onChangeText={(web) => cambiar({ web })}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={LARGOS.web}
        />
        <GrupoFilas>
          <Fila
            icono="historial"
            tinte="azul"
            titulo={t('iglesia.datos.zona')}
            detalle={valores.zona.replace(/_/g, ' ')}
          />
        </GrupoFilas>
        {conLaDeAqui && valores.zona !== zonaDeAqui ? (
          <Boton
            variante="texto"
            etiqueta={t('iglesia.datos.zonaDeAqui', { zona: zonaDeAqui.replace(/_/g, ' ') })}
            onPress={() => cambiar({ zona: zonaDeAqui })}
          />
        ) : null}
        <NotaPrivada icono="ver" texto={t('iglesia.organizar.loVenTodos')} />
      </Desplazable>
    </PantallaBase>
  );
}
