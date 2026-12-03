import { Storage, Bucket } from '@google-cloud/storage';

let storage: Storage | null = null;

function getStorage(): Storage {
  if (!storage) {
    storage = new Storage({
      projectId: process.env.GOOGLE_PROJECT_ID,
    });
  }
  return storage;
}

function requireBucket(name: 'GCS_BUCKET_FILES' | 'GCS_BUCKET_UPLOADS') {
  const bucket = process.env[name];
  if (!bucket) throw new Error(`Configure ${name} para usar armazenamento.`);
  return bucket;
}

export function getFilesBucket(): Bucket {
  return getStorage().bucket(requireBucket('GCS_BUCKET_FILES'));
}

export function getUploadsBucket(): Bucket {
  return getStorage().bucket(requireBucket('GCS_BUCKET_UPLOADS'));
}

export async function generateSignedUrl(
  bucketName: string,
  fileName: string,
  action: 'read' | 'write' = 'read',
  expiresInMinutes = 60
): Promise<string> {
  const bucket = getStorage().bucket(bucketName);
  const file = bucket.file(fileName);

  const [url] = await file.getSignedUrl({
    version: 'v4',
    action,
    expires: Date.now() + expiresInMinutes * 60 * 1000,
  });

  return url;
}

export async function uploadFile(
  bucketName: string,
  fileName: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  const bucket = getStorage().bucket(bucketName);
  const file = bucket.file(fileName);

  await file.save(buffer, {
    contentType,
    resumable: false,
  });

  return `gs://${bucketName}/${fileName}`;
}

export async function deleteFile(bucketName: string, fileName: string): Promise<void> {
  const bucket = getStorage().bucket(bucketName);
  const file = bucket.file(fileName);
  await file.delete();
}

export { getStorage };
