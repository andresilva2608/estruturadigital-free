import { Router, Request, Response } from 'express';
import { authMiddleware } from '../../../middleware/auth';
import { tenantMiddleware, validateTenantAccess } from '../../../middleware/tenant';
import { generateSignedUrl, uploadFile, deleteFile } from '../../../config/storage';
import { checkStorageLimit, incrementStorage } from '../../../middleware/limits';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';

const router = Router();
router.use(authMiddleware(['admin', 'superadmin']));

const BUCKET_FILES = process.env.GCS_BUCKET_FILES || '';
const BUCKET_UPLOADS = process.env.GCS_BUCKET_UPLOADS || '';

// Schema for requesting a signed upload URL
const signedUploadSchema = z.object({
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  context: z.enum(['product-cover', 'lesson-video', 'lesson-pdf', 'lesson-audio', 'lesson-download', 'avatar', 'certificate', 'checkout-image', 'general']),
  productId: z.string().optional(),
  lessonId: z.string().optional(),
  fileSizeBytes: z.number().int().positive().optional(), // optional: used for storage quota check
});

// POST /api/v1/uploads/signed-url - Get a signed URL for direct upload
router.post('/signed-url', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { fileName, contentType, context, productId, lessonId, fileSizeBytes } = signedUploadSchema.parse(req.body);
    const companyId = req.companyId || 'global';
    const projectId = req.projectId || 'global';

    // Enforce storage quota (skip for global/avatar context)
    if (companyId !== 'global' && fileSizeBytes) {
      const fileSizeGB = fileSizeBytes / 1_073_741_824;
      const storageCheck = await checkStorageLimit(companyId, fileSizeGB);
      if (!storageCheck.allowed) {
        return res.status(403).json({
          error: 'Limite de armazenamento atingido',
          code: 'LIMIT_EXCEEDED',
          limit: storageCheck.limit,
          used: storageCheck.used,
        });
      }
    }

    // Build storage path based on context
    const fileId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const ext = fileName.split('.').pop() || 'bin';
    let storagePath: string;

    switch (context) {
      case 'product-cover':
        storagePath = `companies/${companyId}/projects/${projectId}/products/${productId || 'unknown'}/cover-${fileId}.${ext}`;
        break;
      case 'lesson-video':
      case 'lesson-pdf':
      case 'lesson-audio':
      case 'lesson-download':
        storagePath = `companies/${companyId}/projects/${projectId}/lessons/${lessonId || 'unknown'}/${context.replace('lesson-', '')}-${fileId}.${ext}`;
        break;
      case 'avatar':
        storagePath = `avatars/${req.user!.id}-${fileId}.${ext}`;
        break;
      case 'checkout-image':
        storagePath = `companies/${companyId}/projects/${projectId}/checkout/${productId || 'general'}/img-${fileId}.${ext}`;
        break;
      case 'certificate':
        storagePath = `companies/${companyId}/certificates/cert-${fileId}.${ext}`;
        break;
      default:
        storagePath = `companies/${companyId}/general/${fileId}.${ext}`;
    }

    const bucket = context === 'certificate' ? BUCKET_FILES : BUCKET_UPLOADS;

    const uploadUrl = await generateSignedUrl(bucket, storagePath, 'write', 30);
    const downloadUrl = await generateSignedUrl(bucket, storagePath, 'read', 60 * 24); // 24h read URL

    res.json({
      uploadUrl,
      downloadUrl,
      storagePath,
      bucket,
      expiresIn: '30 minutes',
    });
  } catch (error) {
    console.error('Signed URL error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to generate signed URL' });
  }
});

// POST /api/v1/uploads/direct - Upload file directly via base64 (avoids signed URL permission issues)
const directUploadSchema = z.object({
  fileName: z.string().min(1),
  contentType: z.string().min(1),
  context: z.enum(['product-cover', 'lesson-video', 'lesson-pdf', 'lesson-audio', 'lesson-download', 'avatar', 'certificate', 'checkout-image', 'general']),
  productId: z.string().optional(),
  lessonId: z.string().optional(),
  fileData: z.string().min(1), // base64 encoded
});

router.post('/direct', tenantMiddleware(false), async (req: Request, res: Response) => {
  try {
    const { fileName, contentType, context, productId, lessonId, fileData } = directUploadSchema.parse(req.body);
    const companyId = req.companyId || 'global';
    const projectId = req.projectId || 'global';

    const fileId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const ext = fileName.split('.').pop() || 'bin';
    let storagePath: string;

    switch (context) {
      case 'product-cover':
        storagePath = `companies/${companyId}/projects/${projectId}/products/${productId || 'unknown'}/cover-${fileId}.${ext}`;
        break;
      case 'lesson-video':
      case 'lesson-pdf':
      case 'lesson-audio':
      case 'lesson-download':
        storagePath = `companies/${companyId}/projects/${projectId}/lessons/${lessonId || 'unknown'}/${context.replace('lesson-', '')}-${fileId}.${ext}`;
        break;
      case 'avatar':
        storagePath = `avatars/${req.user!.id}-${fileId}.${ext}`;
        break;
      case 'checkout-image':
        storagePath = `companies/${companyId}/projects/${projectId}/checkout/${productId || 'general'}/img-${fileId}.${ext}`;
        break;
      case 'certificate':
        storagePath = `companies/${companyId}/certificates/cert-${fileId}.${ext}`;
        break;
      default:
        storagePath = `companies/${companyId}/general/${fileId}.${ext}`;
    }

    const bucketName = context === 'certificate' ? BUCKET_FILES : BUCKET_UPLOADS;
    const buffer = Buffer.from(fileData, 'base64');

    // Enforce storage quota before writing
    if (companyId !== 'global') {
      const fileSizeGB = buffer.byteLength / 1_073_741_824;
      const storageCheck = await checkStorageLimit(companyId, fileSizeGB);
      if (!storageCheck.allowed) {
        return res.status(403).json({
          error: 'Limite de armazenamento atingido',
          code: 'LIMIT_EXCEEDED',
          limit: storageCheck.limit,
          used: storageCheck.used,
        });
      }
      await uploadFile(bucketName, storagePath, buffer, contentType);
      await incrementStorage(companyId, fileSizeGB);
    } else {
      await uploadFile(bucketName, storagePath, buffer, contentType);
    }

    // Build public URL
    const publicUrl = `https://storage.googleapis.com/${bucketName}/${storagePath}`;

    res.json({
      downloadUrl: publicUrl,
      storagePath,
      bucket: bucketName,
    });
  } catch (error: any) {
    console.error('Direct upload error:', error?.message || error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', details: error.errors });
    }
    res.status(500).json({ error: 'Failed to upload file', detail: error?.message || 'Unknown error' });
  }
});

// GET /api/v1/uploads/download-url - Get a signed download URL for an existing file
router.get('/download-url', async (req: Request, res: Response) => {
  try {
    const { bucket, path } = req.query;
    if (!bucket || !path) {
      return res.status(400).json({ error: 'bucket and path are required' });
    }

    const url = await generateSignedUrl(bucket as string, path as string, 'read', 60);
    res.json({ url, expiresIn: '60 minutes' });
  } catch (error) {
    console.error('Download URL error:', error);
    res.status(500).json({ error: 'Failed to generate download URL' });
  }
});

// DELETE /api/v1/uploads - Delete a file from storage
router.delete('/', async (req: Request, res: Response) => {
  try {
    const { bucket, path } = req.body;
    if (!bucket || !path) {
      return res.status(400).json({ error: 'bucket and path are required' });
    }

    await deleteFile(bucket, path);
    res.json({ success: true });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

export default router;
