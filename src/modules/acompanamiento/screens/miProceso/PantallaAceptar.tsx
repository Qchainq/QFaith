// Antes de aceptar: de quién es, en qué consiste y qué derechos se tienen. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { useTema } from '@shared/theme/ProveedorTema';

import { Derechos } from '../../components/Derechos';
import { Puntos } from '../../components/Puntos';
import { LARGO_DEL_NOMBRE } from '../../models/registros';

const CONSISTE = [
  { cual: 'propone', icono: 'bandera' },
  { cual: 've', icono: 'ver' },
  { cual: 'noVe', icono: 'privacidad' },
] as const satisfies readonly { cual: string; icono: NombreIcono }[];

export interface PropsPantallaAceptar {
  readonly quien: string;
  /** Ya le acompaña por la iglesia, y falta decir si quiere participar desde aquí. */
  readonly yaLeAcompana: boolean;
  /** El del perfil. */
  readonly miNombre: string;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly alAceptar: (miNombre: string) => void;
  /** Solo donde ya hay algo que parar. */
  readonly alDecidir?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaAceptar({
  quien,
  yaLeAcompana,
  miNombre,
  trabajando,
  fallo,
  alAceptar,
  alDecidir,
  alVolver,
}: PropsPantallaAceptar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [escrito, setEscrito] = useState<string | null>(null);
  const nombre = escrito ?? miNombre;
  const alguien = quien === '' ? t('miProceso.aceptar.alguien') : quien;
  return (
    <PantallaBase
      titulo={t(yaLeAcompana ? 'miProceso.aceptar.yaTeAcompana' : 'miProceso.aceptar.titulo', {
        quien: alguien,
      })}
      alVolver={alVolver}
      volverInactivo={trabajando}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        <Aviso tinte="arcilla" texto={t('miProceso.aceptar.noLoConoces')} />
        <Aviso tinte="arcilla" icono="persona" texto={t('miProceso.aceptar.menores')} />
        <Seccion titulo={t('miProceso.aceptar.queEs')}>
          <Superficie>
            <Puntos
              puntos={CONSISTE.map(({ cual, icono }) => ({
                icono,
                texto: t(`miProceso.aceptar.${cual}`),
              }))}
            />
          </Superficie>
        </Seccion>
        <CampoTexto
          etiqueta={t('miProceso.aceptar.nombre')}
          value={nombre}
          onChangeText={setEscrito}
          maxLength={LARGO_DEL_NOMBRE}
          autoCapitalize="words"
          autoComplete="off"
        />
        <Seccion titulo={t('miProceso.derechos.titulo')}>
          <Derechos />
        </Seccion>
        {/* Al final, y no fijos abajo: se pasa por los derechos antes de aceptar. Y con la letra
            grande en un teléfono pequeño, abajo no dejarían sitio para leerlos. */}
        <View style={{ gap: espaciado.sm }}>
          <Boton
            etiqueta={t(yaLeAcompana ? 'miProceso.aceptar.participar' : 'miProceso.aceptar.si')}
            cargando={trabajando}
            onPress={() => alAceptar(nombre)}
          />
          <Boton
            variante="texto"
            compacto
            etiqueta={t('miProceso.aceptar.no')}
            deshabilitado={trabajando}
            onPress={alVolver}
          />
        </View>
        {alDecidir === undefined ? null : (
          <Boton variante="texto" etiqueta={t('miProceso.decides.titulo')} onPress={alDecidir} />
        )}
      </Desplazable>
    </PantallaBase>
  );
}
