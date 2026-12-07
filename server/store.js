import { BlobError, BlobPreconditionFailedError, get, put } from '@vercel/blob';

export const blobDirectory = 'tree-of-hope/';
const options = { access: 'private', token: process.env.BLOB_READ_WRITE_TOKEN };

export const blobStore = {
  async read(key) {
    const result = await get(blobDirectory + key, {
      ...options,
      useCache: false,
      // Conditional writes require the ETag of the stored, uncompressed object.
      headers: { 'Accept-Encoding': 'identity' },
    });
    if (!result) return null;
    return { value: await new Response(result.stream).json(), version: result.blob.etag };
  },

  async write(key, value, version, ttlDays) {
    try {
      await put(blobDirectory + key, JSON.stringify(value), {
        ...options,
        allowOverwrite: version !== null,
        ifMatch: version ?? undefined,
        addRandomSuffix: false,
        contentType: 'application/json',
        ttlDays,
      });
      return true;
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError ||
        (version === null && error instanceof BlobError && /already exists/i.test(error.message))) {
        return false;
      }
      throw error;
    }
  },
};
