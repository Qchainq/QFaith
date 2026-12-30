// El disco del teléfono, en memoria, para mirar qué queda en él.
//
//   jest.mock('expo-file-system', () => jest.requireActual('@shared/testing/discoEnMemoria'));
//
// Solo lo que usa la aplicación, y falla donde falla el de verdad: leer o borrar lo que no
// está, y escribir en una carpeta que nadie ha creado.

/** De la ruta a lo que tiene dentro. */
export const disco = new Map<string, Uint8Array>();
const carpetas = new Set<string>();
/** Rutas que no se dejan borrar, y si queda sitio. */
export const averias = { enUso: new Set<string>(), sinSitio: false };

export function vaciarDisco(): void {
  disco.clear();
  carpetas.clear();
  averias.enUso.clear();
  averias.sinSitio = false;
}

/** Lo que hay en el teléfono con este texto dentro. */
export const dondePone = (texto: string): string[] =>
  [...disco].filter(([, contenido]) => Buffer.from(contenido).includes(texto)).map(([uri]) => uri);

export const Paths = {
  cache: { uri: 'file:///cache/' },
  document: { uri: 'file:///documentos/' },
};

type Parte = string | { readonly uri: string };
const unir = (partes: readonly Parte[]): string =>
  partes
    .map((parte) => (typeof parte === 'string' ? parte : parte.uri))
    .reduce((antes, parte) => `${antes.replace(/\/$/, '')}/${parte}`);

export class Directory {
  readonly uri: string;
  constructor(...partes: Parte[]) {
    this.uri = `${unir(partes)}/`;
  }
  get exists(): boolean {
    return carpetas.has(this.uri) || [...disco.keys()].some((uri) => uri.startsWith(this.uri));
  }
  create(): void {
    carpetas.add(this.uri);
  }
  list(): File[] {
    if (!this.exists) throw new Error('no existe la carpeta');
    return [...disco.keys()].filter((uri) => uri.startsWith(this.uri)).map((uri) => new File(uri));
  }
}

export class File {
  readonly uri: string;
  constructor(...partes: Parte[]) {
    this.uri = unir(partes);
  }
  get name(): string {
    return this.uri.slice(this.uri.lastIndexOf('/') + 1);
  }
  get exists(): boolean {
    return disco.has(this.uri);
  }
  create(): void {
    if (this.exists) throw new Error('ya existe');
    if (!carpetas.has(this.uri.slice(0, this.uri.lastIndexOf('/') + 1))) {
      throw new Error('no existe la carpeta');
    }
    disco.set(this.uri, new Uint8Array());
  }
  write(contenido: Uint8Array): void {
    if (averias.sinSitio) throw new Error('no queda sitio');
    disco.set(this.uri, contenido);
  }
  async bytes(): Promise<Uint8Array> {
    return this.bytesSync();
  }
  bytesSync(): Uint8Array {
    const contenido = disco.get(this.uri);
    if (contenido === undefined) throw new Error('no existe');
    return contenido;
  }
  delete(): void {
    if (averias.enUso.has(this.uri)) throw new Error('en uso');
    if (!disco.delete(this.uri)) throw new Error('no existe');
  }
}
