// El código, los datos y, para quien la administra, cerrar la iglesia. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { FichaDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { CodigoDeIglesia } from '../components/CodigoDeIglesia';
import { HojaConPregunta } from '../components/HojaConPregunta';

export interface PropsPantallaDatosYCodigo {
  readonly ficha: FichaDeIglesia;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo: string | null;
  readonly alCambiarCodigo: () => void;
  readonly alCambiarDatos: () => void;
  /** Falta si no le toca. */
  readonly alCerrarIglesia?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaDatosYCodigo({
  ficha,
  trabajando,
  fallo,
  alCambiarCodigo,
  alCambiarDatos,
  alCerrarIglesia,
  alVolver,
}: PropsPantallaDatosYCodigo) {
  const { t } = useTranslation();
  const { nombre, ciudad, descripcion, direccion, correo, web } = ficha;
  const sinDecir = t('iglesia.datos.sinDecir');
  const [cerrando, setCerrando] = useState(false);
  return (
    <PantallaBase
      titulo={t('iglesia.organizar.partes.datos.titulo')}
      descripcion={nombre}
      fallo={fallo}
      alVolver={alVolver}
      volverInactivo={trabajando}
      botones={[{ icono: 'editar', etiqueta: t('iglesia.datos.titulo'), alPulsar: alCambiarDatos }]}
      sinPestanas={cerrando}
      pie={
        cerrando && alCerrarIglesia !== undefined ? (
          <HojaConPregunta
            titulo={t('iglesia.datos.cerrar')}
            quePasa={t('iglesia.datos.cerrarQuePasa', { nombre })}
            confirmar={t('iglesia.datos.cerrarSi')}
            trabajando={trabajando}
            alConfirmar={() => {
              setCerrando(false);
              alCerrarIglesia();
            }}
            alCerrar={() => setCerrando(false)}
          />
        ) : undefined
      }
    >
      <Desplazable>
        <CodigoDeIglesia nombre={nombre} codigo={ficha.codigo} />
        <Boton
          variante="texto"
          etiqueta={t('iglesia.datos.cambiarCodigo')}
          onPress={alCambiarCodigo}
          deshabilitado={trabajando}
        />
        <GrupoFilas>
          {(
            [
              ['iglesia', 'arcilla', 'iglesia.crear.nombre', nombre],
              ['documento', 'azul', 'iglesia.datos.descripcion', descripcion],
              [
                'lugar',
                'arcilla',
                'iglesia.sobre.donde',
                [direccion, ciudad].filter(Boolean).join(', '),
              ],
              ['correo', 'azul', 'iglesia.sobre.correo', correo],
              ['idioma', 'oliva', 'iglesia.sobre.web', web],
            ] as const
          ).map(([icono, tinte, titulo, valor]) => (
            <Fila
              key={titulo}
              icono={icono}
              tinte={tinte}
              titulo={t(titulo)}
              detalle={valor === null || valor === '' ? sinDecir : valor}
              alPulsar={alCambiarDatos}
            />
          ))}
        </GrupoFilas>
        {alCerrarIglesia === undefined ? null : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('iglesia.datos.cerrar')}
            onPress={() => setCerrando(true)}
            deshabilitado={trabajando}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
