/**
 * Un tipo generado cuyos campos `K` puede no mandarlos un servidor publicado antes que la app. Marcarlos
 * opcionales obliga a TypeScript a pedir qué se muestra sin ellos. Se quita cuando ese servidor ya no exista.
 */
export type ConServidorViejo<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
