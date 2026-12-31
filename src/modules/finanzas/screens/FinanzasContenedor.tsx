// Contenedor de las finanzas: qué pantalla se ve, y lo que hace falta en todas.
//
// Cada parte tiene la suya en su carpeta. Aquí solo se decide cuál, y se guarda la pila por la que
// se vuelve.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { PuertaDelArca } from '@shared/components/PuertaDelArca';
import type { PorSeguir } from '@shared/navigation/tipos';
import { useVolver } from '@shared/navigation/volver';

import { useFinanzas } from '../hooks/useFinanzas';
import { usePila } from '../hooks/usePila';
import { leerClave } from '../models/clave';
import { estaVacio } from '../models/finanzas';
import { vistaDeClave, type Vista } from '../models/vistas';
import { ProveedorFinanzas, type Afuera, type LoDeFinanzas } from '../services/contextoFinanzas';
import { EscribirAhorro, PantallaAhorro, PantallaAhorros, RecordarAhorro } from './ahorros';
import { PantallaAjustes, PantallaCategorias } from './ajustes';
import { EscribirCuenta, PantallaCuadrar, PantallaCuenta, PantallaCuentas } from './cuentas';
import {
  EscribirDeuda,
  PantallaDeuda,
  PantallaDeudas,
  PantallaPlanDeDeudas,
  RecordarDeuda,
} from './deudas';
import { PrimerosPasos } from './empezar';
import { PantallaGenerosidad } from './generosidad';
import { PantallaInformes } from './informes';
import { PantallaMayordomia, PantallaTema } from './mayordomia';
import { EscribirMovimiento, PantallaMovimiento, PantallaMovimientos } from './movimientos';
import { EscribirPago, PantallaPago, PantallaPagos } from './pagos';
import { EscribirPresupuesto, PantallaPresupuesto } from './presupuesto';
import { PantallaResumen } from './resumen';

export interface PropsFinanzasContenedor {
  /**
   * Lo que se quiere abrir al llegar: algo por su identificador, un formulario (`claveDe`), una
   * parte entera (`claveDeParte`) o un tema (`claveDeTema`).
   */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Lo que se hace en otro módulo. */
  readonly afuera: (destino: Afuera) => void;
}

/** Lo de aquí se puede quedar a medias: antes de abrir otra cosa hay que saberlo. */
const SE_ESCRIBE: ReadonlySet<Vista['nombre']> = new Set(['escribir', 'recordar', 'cuadrar']);

export function FinanzasContenedor({ porSeguir, alRegresar, afuera }: PropsFinanzasContenedor) {
  const { t } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const salir = useVolver();
  const { mias, sinCargar } = useFinanzas();
  const [sinGuardar, setSinGuardar] = useState(false);
  const { vista, cuantas, clave, nav, abrirSolo } = usePila(() => setSinGuardar(false));

  // Sin haberlas leído no se sabe de qué es una clave.
  usePorSeguir(
    mias === null ? undefined : porSeguir,
    (pedida, { dia }) => {
      if (mias !== null) abrirSolo(vistaDeClave(pedida, mias.finanzas, dia));
    },
    { abierto: SE_ESCRIBE.has(vista.nombre), sinGuardar },
  );
  useRegresar(porSeguir, cuantas === 1, alRegresar);

  // Los primeros pasos no se cierran solos al guardar la primera cuenta: acaban cuando se dice. O si
  // se abre otra cosa: quien entró a apuntar un gasto y lo guardó, ya ha empezado.
  const [empezando, setEmpezando] = useState(false);
  const enLaPortada = vista.nombre === 'resumen';
  const empezo = mias === null || mias.finanzas.ajustes.empezo !== null;
  if (empezando && (empezo || !enLaPortada)) setEmpezando(false);
  else if (!empezando && !empezo && enLaPortada && estaVacio(mias.finanzas)) setEmpezando(true);

  const loMio = useMemo(
    (): LoDeFinanzas | null =>
      mias === null ? null : { ...mias, ...nav, hoy, afuera, alTocar: setSinGuardar },
    [mias, nav, hoy, afuera],
  );

  if (loMio === null) {
    const titulo = t('finanzas.titulo');
    return sinCargar === null ? (
      <PantallaBase titulo={titulo} mensajeCargando={t('finanzas.cargando')} />
    ) : (
      <PantallaConError titulo={titulo} carga={sinCargar} />
    );
  }
  return (
    <ProveedorFinanzas value={loMio}>
      <PuertaDelArca
        cerrada={loMio.finanzas.ajustes.conLlave}
        seCierraAlSalir={loMio.finanzas.ajustes.conLlave}
        alVolver={alRegresar ?? salir ?? nav.alPrincipio}
      >
        <EnSuSitio key={clave}>
          {enLaPortada && empezando ? <PrimerosPasos /> : <LaVista vista={vista} />}
        </EnSuSitio>
      </PuertaDelArca>
    </ProveedorFinanzas>
  );
}

/** Solo para darle una clave: cada una se monta de nuevas. */
const EnSuSitio = ({ children }: { readonly children: ReactNode }) => <>{children}</>;

function LaVista({ vista }: { readonly vista: Vista }) {
  switch (vista.nombre) {
    case 'resumen':
      return <PantallaResumen />;
    case 'primerosPasos':
      return <PrimerosPasos />;
    case 'movimientos':
      return <PantallaMovimientos {...vista} />;
    case 'movimiento':
      return <PantallaMovimiento {...vista} />;
    case 'cuentas':
      return <PantallaCuentas />;
    case 'cuenta':
      return <PantallaCuenta {...vista} />;
    case 'cuadrar':
      return <PantallaCuadrar {...vista} />;
    case 'presupuesto':
      return <PantallaPresupuesto {...vista} />;
    case 'generosidad':
      return <PantallaGenerosidad />;
    case 'informes':
      return <PantallaInformes {...vista} />;
    case 'pagos':
      return <PantallaPagos />;
    case 'pago':
      return <PantallaPago {...vista} />;
    case 'deudas':
      return <PantallaDeudas />;
    case 'deuda':
      return <PantallaDeuda {...vista} />;
    case 'planDeDeudas':
      return <PantallaPlanDeDeudas />;
    case 'ahorros':
      return <PantallaAhorros />;
    case 'ahorro':
      return <PantallaAhorro {...vista} />;
    case 'mayordomia':
      return <PantallaMayordomia />;
    case 'tema':
      return <PantallaTema {...vista} />;
    case 'ajustes':
      return <PantallaAjustes />;
    case 'categorias':
      return <PantallaCategorias />;
    case 'recordar':
      return vista.que === 'deuda' ? <RecordarDeuda {...vista} /> : <RecordarAhorro {...vista} />;
    case 'escribir':
      return <Escribir clave={vista.clave} />;
    case 'noEsta':
      return <NoEsta />;
  }
}

function Escribir({ clave }: { readonly clave: string }) {
  const cual = leerClave(clave);
  if (cual === null) return <NoEsta />;
  const props = { clave, cual };
  switch (cual.que) {
    case 'movimiento':
      return <EscribirMovimiento {...props} />;
    case 'cuenta':
      return <EscribirCuenta {...props} />;
    case 'fijo':
      return <EscribirPago {...props} />;
    case 'presupuesto':
      return <EscribirPresupuesto {...props} />;
    case 'deuda':
      return <EscribirDeuda {...props} />;
    case 'ahorro':
      return <EscribirAhorro {...props} />;
  }
}

function NoEsta() {
  const { t } = useTranslation();
  return (
    <PantallaBase titulo={t('finanzas.titulo')}>
      <EstadoVacio icono="finanzas" mensaje={t('notificaciones.apertura.noExiste')} loTuyo />
    </PantallaBase>
  );
}
