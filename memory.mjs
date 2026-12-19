import { randomUUID } from "node:crypto";
const map = new Map(),
  db = {
    async delete(k) { map.delete(k); },
    async get(k) {
      return structuredClone(map.get(k)?.data);
    },
    async getWithMetadata(k) {
      return structuredClone(map.get(k));
    },
    async list({ prefix }) {
      return {
        blobs: [...map.keys()]
          .filter((k) => k.startsWith(prefix))
          .map((key) => ({ key })),
      };
    },
    async setJSON(k, data, o = {}) {
      if (
        (o.onlyIfNew && map.has(k)) ||
        (o.onlyIfMatch && map.get(k)?.etag !== o.onlyIfMatch)
      )
        return { modified: false };
      map.set(k, { data: structuredClone(data), etag: randomUUID() });
      return { modified: true };
    },
  };

export { db };
