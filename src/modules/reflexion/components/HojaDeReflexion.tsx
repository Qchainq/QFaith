// Lo que tienen en común las dos: cómo se sale, por qué paso se va y dónde está el botón.
//
// Abierta sola se guarda arriba, como todo lo que se escribe. Dentro del camino el botón va
// abajo, donde están los de los demás pasos, y sin haber escrito nada también se puede seguir.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Tramos } from '@shared/components/Tramos';

/** Por cuál se va, si es parte de un recorrido. Empieza en 1. */
export interface PasoDelRecorrido {
  readonly numero: number;
  readonly total: number;
}

export interface PropsHojaDeReflexion {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly paso: PasoDelRecorrido | undefined;
  readonly alVolver: (() => void) | undefined;
  readonly children: ReactNode;
  /** Mientras se escribe. Sin él, solo se está leyendo. */
  readonly escribir?: {
    readonly hayAlgo: boolean;
    readonly sinGuardar: boolean;
    readonly enMarcha: boolean;
    /** Clave de i18n. */
    readonly fallo: string | null;
    readonly alDescartar: () => void;
    readonly alGuardar: () => void;
    /** Ya estaba guardada, y se corrige. */
    readonly seCorrige: boolean;
    /** Lo que se abre sobre el pie: la ayuda para quien lo está pasando mal. */
    readonly hoja: ReactNode;
  };
  /** Sigue sin guardar nada: o no hay, o ya lo está. */
  readonly alSeguir: () => void;
}

export function HojaDeReflexion({
  titulo,
  paso,
  alVolver,
  children,
  escribir,
  alSeguir,
}: PropsHojaDeReflexion) {
  const { t } = useTranslation();
  // Dejar en blanco lo que ya estaba guardado no lo borra: eso se hace en el diario.
  const seGuarda = escribir?.sinGuardar === true && escribir.hayAlgo;
  const nada = escribir !== undefined && !escribir.hayAlgo && !escribir.seCorrige;
  const enElPie =
    paso === undefined ? null : (
      <Boton
        etiqueta={t(`reflexion.seguir.${seGuarda ? 'guardando' : nada ? 'enBlanco' : 'sinMas'}`)}
        variante={nada ? 'secundario' : 'primario'}
        cargando={escribir?.enMarcha ?? false}
        onPress={seGuarda ? escribir.alGuardar : alSeguir}
      />
    );
  return (
    <PantallaBase
      titulo={titulo}
      forma="formulario"
      seCierra={paso === undefined}
      {...(alVolver === undefined ? {} : { alVolver })}
      {...(paso === undefined
        ? {}
        : {
            bajoElTitulo: (
              <Tramos
                etiqueta={t('reflexion.paso', { numero: paso.numero, total: paso.total })}
                total={paso.total}
                hechos={paso.numero - 1}
                actual={paso.numero}
              />
            ),
          })}
      {...(escribir === undefined
        ? {}
        : {
            volverInactivo: escribir.enMarcha,
            sinGuardar: escribir.sinGuardar,
            alDescartar: escribir.alDescartar,
            fallo: escribir.fallo,
          })}
      guardar={
        escribir === undefined || paso !== undefined
          ? undefined
          : {
              etiqueta: t('comun.guardar'),
              alPulsar: escribir.alGuardar,
              cargando: escribir.enMarcha,
              deshabilitado: !seGuarda,
            }
      }
      pie={escribir?.hoja ?? enElPie ?? undefined}
    >
      <Desplazable separacion="lg">
        {children}
        {escribir === undefined ? null : <NotaPrivada texto={t('reflexion.privacidad')} />}
      </Desplazable>
    </PantallaBase>
  );
}
