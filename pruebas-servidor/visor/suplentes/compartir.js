// Queda anotado en window.compartidos para que quien mira lo compruebe.
export const isAvailableAsync = async () => true;
export const shareAsync = async (uri, o) => void (window.compartidos ??= []).push({ uri, ...o });
