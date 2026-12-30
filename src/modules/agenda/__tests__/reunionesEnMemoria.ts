// Los encuentros y la agenda a la vez, con su cifrado y su motor, en los teléfonos que hagan
// falta.
import { derivarClaves, generarClaveMaestra } from '@shared/services/crypto/servicioCriptografia';

import type { Encuentro } from '../models/encuentro';
import { crearRepositorioEncuentros } from '../repositories/repositorioEncuentros';
import type { DondeSeGuardan } from '../use-cases/gestionEncuentros';

import { montarAgenda } from './enMemoria';

export function montarReuniones() {
  const { servidor, claveAgenda, enUnTelefono } = montarAgenda();
  const { claveHash } = derivarClaves(generarClaveMaestra());

  const telefono = (dispositivoId: string) => {
    const { almacen, motor, repositorio: agenda } = enUnTelefono(dispositivoId);
    const encuentros = crearRepositorioEncuentros({
      almacen,
      motor,
      usuarioId: 'usuario-1',
      clave: claveAgenda,
      claveHash: () => claveHash,
    });
    const donde: DondeSeGuardan = { encuentros, agenda };
    return {
      almacen,
      motor,
      agenda,
      encuentros,
      donde,
      todos: async (): Promise<readonly Encuentro[]> => (await encuentros.leer()).todos,
      apuntes: async () => (await agenda.leer()).apuntes,
    };
  };
  return { servidor, claveAgenda, claveHash, telefono, ...telefono('dispositivo-1') };
}
