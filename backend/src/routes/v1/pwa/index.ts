import { Router, Request, Response } from 'express';
import { getDb } from '../../../config/firebase';

const router = Router();

// Public: dynamic PWA manifest per tenant
// GET /api/v1/pwa/manifest?companyId=xxx&projectId=yyy
router.get('/manifest', async (req: Request, res: Response) => {
  const { companyId, projectId } = req.query as { companyId?: string; projectId?: string };

  let name = 'Área de Membros';
  let logoUrl: string | null = null;
  let themeColor = '#102f34';
  let backgroundColor = '#091c20';

  const normalizeHex = (value: unknown): string | null => {
    if (typeof value !== 'string') return null;
    const v = value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
    if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v.toLowerCase()}`;
    return null;
  };

  if (companyId && projectId) {
    try {
      const db = getDb();
      const projectDoc = await db
        .collection('companies').doc(companyId)
        .collection('projects').doc(projectId)
        .get();

      if (projectDoc.exists) {
        const data = projectDoc.data()!;
        name = data.branding?.name || data.name || name;
        logoUrl =
          data.theme?.appIcon ||
          data.theme?.logo ||
          data.theme?.logoLight ||
          data.branding?.logoUrl ||
          data.branding?.logo ||
          data.logoUrl ||
          null;

        const primaryHex = normalizeHex(data.theme?.primaryColor);
        if (primaryHex) themeColor = primaryHex;

        const darkBgHex = normalizeHex(data.settings?.colors?.dark?.background);
        const lightBgHex = normalizeHex(data.settings?.colors?.light?.background);
        backgroundColor = darkBgHex || lightBgHex || backgroundColor;
      }
    } catch (err) {
      console.error('[PWA manifest] Firestore error:', err);
    }
  }

  const shortName = name.length > 12 ? name.slice(0, 12) : name;

  const icons = logoUrl
    ? [
        { src: logoUrl, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: logoUrl, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ]
    : [
        { src: '/estrutura-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/estrutura-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ];

  const manifest = {
    name,
    short_name: shortName,
    description: `Área de aprendizado — ${name}`,
    id: '/student',
    start_url: '/student',
    scope: '/student',
    display: 'standalone',
    // Reaproveita a janela já aberta do PWA quando um link da própria origem é
    // capturado (Android, quando o link chega pelo navegador do sistema).
    launch_handler: { client_mode: 'navigate-existing' },
    orientation: 'portrait',
    background_color: backgroundColor,
    theme_color: themeColor,
    lang: 'pt-BR',
    icons,
  };

  res.setHeader('Content-Type', 'application/manifest+json');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.json(manifest);
});

export default router;
