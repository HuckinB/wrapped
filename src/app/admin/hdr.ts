export const hdr = (secret: string): HeadersInit => (secret ? { "x-import-secret": secret } : {});
