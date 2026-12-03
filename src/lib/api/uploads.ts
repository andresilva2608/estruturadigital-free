import api from './client';

type UploadContext = 'product-cover' | 'lesson-video' | 'lesson-pdf' | 'lesson-audio' | 'lesson-download' | 'avatar' | 'certificate' | 'checkout-image' | 'general';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix (e.g. "data:image/png;base64,")
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const uploadsApi = {
  /**
   * Upload a file to GCS via the backend direct endpoint.
   * Converts the file to base64 and sends it through the API.
   */
  uploadFile: async (
    file: File,
    context: UploadContext,
    extra?: { productId?: string; lessonId?: string }
  ): Promise<{ downloadUrl: string; storagePath: string; bucket: string }> => {
    const fileData = await fileToBase64(file);

    const { data } = await api.post('/uploads/direct', {
      fileName: file.name,
      contentType: file.type,
      context,
      fileData,
      ...extra,
    });

    return data;
  },
};
