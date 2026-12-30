// Una pantalla del taller en la que se escribe: dice si está guardado, y al irse guarda.
//
// Ninguna tiene botón de guardar. Se guarda al parar de escribir y al salir, y lo que no se
// pueda guardar se queda en pantalla y se dice.
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { PantallaBase, type PropsPantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { GuardadoSolo } from '../hooks/useGuardadoSolo';
import { useSalirGuardando } from '../hooks/useSalirGuardando';

export type Guardandose = Pick<
  GuardadoSolo<unknown>,
  'estado' | 'error' | 'sinGuardar' | 'recuperado' | 'asentar' | 'descartar'
>;

export interface PropsMarcoQueSeGuarda extends Pick<
  PropsPantallaBase,
  'botones' | 'menu' | 'pie' | 'encima' | 'fallo' | 'sinPestanas'
> {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  /** De qué predicación es. */
  readonly deCual: string;
  readonly guardado: Guardandose;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
  /** Encima de lo que se escribe, y siempre a la vista. */
  readonly arriba?: ((trasGuardar: (seguir: () => void) => void) => ReactNode) | undefined;
  /** El cuerpo, que pone él lo que se desplaza. `trasGuardar` es para irse a otro sitio. */
  readonly children: (trasGuardar: (seguir: () => void) => void) => ReactNode;
}

export function MarcoQueSeGuarda({
  titulo,
  deCual,
  guardado,
  alTocar,
  alVolver,
  arriba,
  fallo = null,
  children,
  ...marco
}: PropsMarcoQueSeGuarda) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { estado, error, sinGuardar, recuperado, asentar, descartar } = guardado;
  const trasGuardar = useSalirGuardando(asentar);
  useEffect(() => alTocar(sinGuardar), [alTocar, sinGuardar]);
  /** Se acaba de elegir salir sin guardar: intentarlo otra vez no dejaría irse. */
  const descartado = useRef(false);

  return (
    <PantallaBase
      titulo={titulo}
      forma="centrada"
      alVolver={() => {
        if (descartado.current) alVolver();
        else trasGuardar(alVolver);
      }}
      sinGuardar={sinGuardar}
      alDescartar={() => {
        // Se sale en este mismo instante. Pasado, lo que se escriba se vuelve a guardar.
        descartado.current = true;
        queueMicrotask(() => (descartado.current = false));
        descartar();
      }}
      fallo={error ?? fallo}
      {...marco}
      bajoElTitulo={
        <View style={{ gap: espaciado.xs }}>
          {arriba?.(trasGuardar)}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: espaciado.sm,
            }}
          >
            <Texto nivel="nota" tono="secundario" numberOfLines={1} style={{ flexShrink: 1 }}>
              {deCual}
            </Texto>
            {estado === 'guardado' && !sinGuardar ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs }}>
                <Icono nombre="hecho" color={colores.exito} tamano={14} />
                <Texto nivel="nota" tono="exito">
                  {t('predicaciones.taller.guardado')}
                </Texto>
              </View>
            ) : null}
          </View>
          {recuperado && !sinGuardar ? (
            <Aviso texto={t('predicaciones.taller.recuperado')} />
          ) : null}
          {/* Lo que está a medio escribir no sale por mucho que se repita: se termina. */}
          {estado === 'fallo' ? (
            <Boton
              variante="texto"
              compacto
              etiqueta={t('comun.reintentar')}
              onPress={() => void asentar()}
            />
          ) : null}
        </View>
      }
    >
      {children(trasGuardar)}
    </PantallaBase>
  );
}
