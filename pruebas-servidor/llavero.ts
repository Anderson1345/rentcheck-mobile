// El llavero del teléfono, en memoria.
const guardado = new Map<string, string>();
export const llavero = {
  getItemAsync: async (k: string) => guardado.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void guardado.set(k, v),
  deleteItemAsync: async (k: string) => void guardado.delete(k),
};
export const vaciarLlavero = () => guardado.clear();
export const clavesDelLlavero = () => [...guardado.keys()];
