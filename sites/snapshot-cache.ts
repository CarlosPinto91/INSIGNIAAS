/** Una sola versión inmutable en memoria privada; nunca almacena conexiones ni promesas de I/O. */
export class SnapshotCache {
  private entry?: { key: string; bytes: Uint8Array };
  constructor(private maxBytes = 2 * 1024 * 1024) {}

  async read(key: string, load: () => Promise<ArrayBuffer>): Promise<Uint8Array> {
    if (this.entry?.key === key) return this.entry.bytes.slice();
    const bytes = new Uint8Array(await load());
    this.entry = bytes.length <= this.maxBytes ? { key, bytes: bytes.slice() } : undefined;
    return bytes;
  }
}
