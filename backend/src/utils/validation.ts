import { z } from 'zod';

// Common schemas
export const paginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(5000).default(20),
});

export const idParamSchema = z.object({
  id: z.string().min(1),
});

// Company schemas
export const createCompanySchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().optional(),
  plan: z.enum(['free', 'starter', 'professional', 'enterprise']).default('free'),
  limits: z.object({
    maxProjects: z.number().default(3),
    maxProducts: z.number().default(10),
    maxStorage: z.number().default(5), // GB
  }).optional(),
});

export const updateCompanySchema = createCompanySchema.partial();

// Project schemas
export const createProjectSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/),
  domain: z.string().optional(),
  appDomain: z.string().optional(),
  payDomain: z.string().optional(),
  status: z.enum(['active', 'draft', 'archived']).optional(),
  razaoSocial: z.string().optional(),
  cnpj: z.string().optional(),
  theme: z.object({
    primaryColor: z.string().optional(),
    secondaryColor: z.string().optional(),
    primaryGradient: z.string().optional(),
    secondaryGradient: z.string().optional(),
    logo: z.string().optional(),
    logoDark: z.string().optional(),
    favicon: z.string().optional(),
    appIcon: z.string().optional(),
    fontFamily: z.string().optional(),
    banner: z.object({
      type: z.enum(['image', 'carousel', 'video']).optional(),
      images: z.array(z.string()).optional(), // Array of image URLs for carousel
      videoUrl: z.string().optional(), // YouTube, Vimeo, or direct video URL
      singleImage: z.string().optional(), // Single banner image
      autoplay: z.boolean().optional(),
      loop: z.boolean().optional(),
      interval: z.number().optional(), // Carousel interval in seconds
    }).optional(),
  }).optional(),
  branding: z.object({
    name: z.string().optional(),
    tagline: z.string().optional(),
    description: z.string().optional(),
    socialLinks: z.record(z.string()).optional(),
  }).optional(),
  settings: z.record(z.unknown()).optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

// Product schemas
export const createProductSchema = z.object({
  name: z.string().min(2).max(200),
  description: z.string().optional(),
  type: z.enum(['course', 'membership', 'ebook', 'community', 'mentorship', 'file', 'app', 'EXTERNAL_APP']).optional(),
  category: z.string().optional(),
  appUrl: z.string().url().optional(),
  appSecret: z.string().optional(),
  price: z.number().min(0).optional(),
  billingType: z.enum(['one_time', 'subscription', 'monthly', 'yearly']).optional(),
  subscriptionPeriod: z.enum(['monthly', 'quarterly', 'semiannual', 'annual']).optional(),
  trialDays: z.number().min(0).optional(),
  showInShowcase: z.boolean().optional(),
  showPriceInShowcase: z.boolean().optional(),
  showcaseOfferId: z.string().optional(),
  status: z.enum(['draft', 'published', 'offline', 'archived']).optional(),
  thumbnail: z.string().optional(),
  thumbnailPath: z.string().optional(),
  banner: z.string().optional(),
  bannerPath: z.string().optional(),
  settings: z.record(z.unknown()).optional(),
  projectId: z.string().optional(),
  checkoutConfig: z.record(z.unknown()).optional(),
  subscriptionConfig: z.object({
    period: z.enum(['monthly', 'quarterly', 'semiannual', 'annual']).optional(),
    price: z.number().min(0).optional(),
    trialDays: z.number().min(0).optional(),
    allowCancellation: z.boolean().optional(),
    maxCycles: z.number().nullable().optional(),
  }).optional(),
});

// Offer schemas
export const createOfferSchema = z.object({
  name: z.string().min(2),
  price: z.number().min(0),
  originalPrice: z.number().optional(),
  billingType: z.enum(['one_time', 'monthly', 'yearly']),
  checkoutUrl: z.string().url().optional(),
  externalProvider: z.enum(['hotmart', 'stripe', 'greenn', 'efi', 'custom']).optional(),
  externalOfferId: z.string().optional(),
  status: z.enum(['active', 'inactive']).default('active'),
});

// Customer schemas
export const createCustomerSchema = z.object({
  name: z.string().min(2),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().optional(),
});

// Lesson schemas
export const createLessonSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional(),
  moduleId: z.string(),
  order: z.number().default(0),
  status: z.enum(['draft', 'published']).default('draft'),
});

// Content block schemas
export const contentBlockSchema = z.object({
  type: z.enum(['video', 'text', 'pdf', 'audio', 'embed', 'quiz', 'download', 'link']),
  order: z.number(),
  data: z.record(z.unknown()),
});

export const updateLessonBlocksSchema = z.object({
  contentBlocks: z.array(contentBlockSchema),
});

// Ticket schemas
export const createTicketSchema = z.object({
  subject: z.string().min(2),
  type: z.enum(['question', 'bug', 'feature', 'billing', 'other']),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  message: z.string().min(10),
});

export const ticketMessageSchema = z.object({
  content: z.string().min(1),
  isInternal: z.boolean().default(false),
});

// Comment schemas
export const createCommentSchema = z.object({
  lessonId: z.string(),
  content: z.string().min(1),
  parentId: z.string().optional(),
});

export const replyCommentSchema = z.object({
  content: z.string().min(1),
  profileType: z.enum(['admin', 'support', 'instructor']).optional(),
});

// Review schemas
export const createReviewSchema = z.object({
  productId: z.string(),
  rating: z.number().min(1).max(5),
  content: z.string().optional(),
});

// Webhook schemas
export const createWebhookSchema = z.object({
  name: z.string().min(2),
  url: z.string().url(),
  events: z.array(z.string()),
  secret: z.string().optional(),
  active: z.boolean().default(true),
});

// Tracking event schemas
export const trackingEventSchema = z.object({
  type: z.enum([
    'page_view', 'checkout_start', 'checkout_complete', 'purchase',
    'refund', 'lesson_start', 'lesson_complete', 'quiz_submit',
    'download', 'login', 'signup'
  ]),
  productId: z.string().optional(),
  lessonId: z.string().optional(),
  data: z.record(z.unknown()).optional(),
  utm: z.object({
    source: z.string().optional(),
    medium: z.string().optional(),
    campaign: z.string().optional(),
    content: z.string().optional(),
    term: z.string().optional(),
  }).optional(),
});

// Validation helper
export function validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

export function safeParse<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error };
}
