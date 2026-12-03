// ============================================
// estruturadigital-HUB - TypeScript Models
// ============================================

// =================== Base Types ===================
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

// =================== Auth & Users ===================
export type UserRole = 'superadmin' | 'admin' | 'student';

export interface User extends BaseEntity {
  email: string;
  name: string;
  role: UserRole;
  avatar?: string;
  companyId?: string;
  projectId?: string;
  customerId?: string;
  isActive: boolean;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

export interface LoginCredentials {
  email: string;
  password: string;
  projectId?: string;
}

export interface MagicLinkRequest {
  customerId: string;
  projectId: string;
  channel: 'whatsapp' | 'email';
}

// =================== Company & Project ===================
export type CompanyStatus = 'active' | 'pending' | 'suspended';
export type PlanType = 'starter' | 'pro' | 'enterprise';

export interface CompanyLimits {
  maxProjects: number;
  maxProducts: number;
  maxStorage: number;
  maxCustomers: number;
  maxAdmins: number;
  maxApiCalls: number;
}

export interface CompanyFeatures {
  skyads?: boolean;
  [key: string]: boolean | undefined;
}

// =================== Module Configs ===================
export interface EstruturaDigitalAdsModuleConfig {
  enabled: boolean;
  maxAdClients: number;
}

export interface SimpleModuleConfig {
  enabled: boolean;
}

export interface CompanyModules {
  skyads?: EstruturaDigitalAdsModuleConfig;
  certificates?: SimpleModuleConfig;
  affiliate_program?: SimpleModuleConfig;
  community?: SimpleModuleConfig;
  live_classes?: SimpleModuleConfig;
  advanced_analytics?: SimpleModuleConfig;
  custom_domain?: SimpleModuleConfig;
  white_label?: SimpleModuleConfig;
  api_access?: SimpleModuleConfig;
  webhooks?: SimpleModuleConfig;
  external_apps?: SimpleModuleConfig;
}

export interface Company extends BaseEntity {
  name: string;
  email: string;
  phone: string;
  plan: PlanType;
  status: CompanyStatus;
  limits: CompanyLimits;
  features?: CompanyFeatures;
  modules?: CompanyModules;
  planTemplateId?: string;
  storageUsedGB?: number;
  settings?: Record<string, unknown>;
}

// =================== Plan Templates ===================
export interface PlanTemplate extends BaseEntity {
  name: string;
  description?: string;
  isBuiltIn: boolean;
  isActive: boolean;
  color: string;
  limits: CompanyLimits;
  modules: CompanyModules;
}

// =================== Company Usage ===================
export interface CompanyUsage {
  projects: { used: number; limit: number };
  products: { used: number; limit: number };
  customers: { used: number; limit: number };
  storageGB: { used: number; limit: number };
  adClients: { used: number; limit: number };
}

export interface CompanyStats {
  projectsCount: number;
  productsCount: number;
  customersCount: number;
  revenue: number;
}

export type ProjectStatus = 'active' | 'draft' | 'archived';

export interface ProjectTheme {
  primaryColor: string;
  secondaryColor: string;
  logo?: string;
  favicon?: string;
  fontFamily?: string;
}

export interface ProjectBranding {
  name: string;
  tagline?: string;
  description?: string;
  socialLinks?: Record<string, string>;
}

export interface ProjectIntegrations {
  webhooks: WebhookConfig[];
  n8nFlows: N8nFlowConfig[];
  invoiceWebhook?: {
    url: string;
    token: string;
    enabled: boolean;
    events: {
      invoiceCreated: boolean;
      invoicePaid: boolean;
      invoiceCanceled: boolean;
    };
  };
  agents: AgentConfig[];
}

export interface ProjectSettings {
  fbPixelId?: string;
  fbAccessToken?: string; // For Meta CAPI
  enableLdu?: boolean; // Limited Data Use (Meta data processing options)
  gaId?: string;
  gtmId?: string;
  hotjarId?: string;
  clarityId?: string;
  tiktokPixelId?: string;
  kwaiPixelId?: string;
  checkout?: {
    legalName?: string;
    termsUrl?: string;
    privacyUrl?: string;
    whatsapp?: string;
    whatsappMessage?: string;
    email?: string;
    termsContent?: string;
    privacyContent?: string;
    floatingWhatsappEnabled?: boolean;
    [key: string]: unknown;
  };
  support?: {
    whatsapp?: string;
    email?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface Project extends BaseEntity {
  companyId: string;
  name: string;
  slug: string;
  domain?: string;
  appDomain?: string;
  status: ProjectStatus;
  theme: ProjectTheme;
  branding: ProjectBranding;
  integrations: ProjectIntegrations;
  settings?: ProjectSettings;
}

// =================== Products & Offers ===================
export type ProductType = 'course' | 'ebook' | 'community' | 'mentorship' | 'file' | 'app';
export type ProductStatus = 'draft' | 'published' | 'offline' | 'archived';
export type BillingType = 'one_time' | 'subscription';
export type SubscriptionPeriod = 'monthly' | 'quarterly' | 'semiannual' | 'annual';

export interface Product extends BaseEntity {
  projectId: string;
  companyId: string;
  uniqueId: string; // prod_xxxxx
  name: string;
  description?: string;
  thumbnail?: string;
  banner?: string;
  bannerPath?: string;
  type: ProductType;
  category?: string;
  status: ProductStatus;
  price: number;
  currency: string;
  billingType: BillingType;
  subscriptionPeriod?: SubscriptionPeriod;
  trialDays?: number;
  showInShowcase: boolean;
  accessDays?: number;
  settings?: Record<string, unknown>;
}

export interface ProductStats {
  studentsCount: number;
  totalStudents: number;
  totalRevenue: number;
  conversionRate: number;
  completionRate: number;
  lessonsCount: number;
  modulesCount: number;
  duration?: string;
  rating?: number;
}

export type OfferStatus = 'active' | 'inactive' | 'expired';

export interface Offer extends BaseEntity {
  productId: string;
  projectId: string;
  companyId: string;
  uniqueId: string; // off_xxxxx
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  currency: string;
  status: OfferStatus;
  checkoutUrl?: string;
  expiresAt?: Date;
  maxUses?: number;
  usesCount: number;
  couponCode?: string;
  settings?: Record<string, unknown>;
}

// =================== Content (Lessons) ===================
export type ReleaseType = 'released' | 'days_after' | 'specific_date';

export interface Module extends BaseEntity {
  productId: string;
  projectId: string;
  companyId: string;
  title: string;
  description?: string;
  coverImage?: string;
  order: number;
  status: 'draft' | 'published';
  isPublished: boolean;
  releaseType: ReleaseType;
  releaseDays?: number;
  releaseDate?: string;
  submodules?: Submodule[];
  lessons?: Lesson[];
}

export interface Submodule extends BaseEntity {
  moduleId: string;
  productId: string;
  title: string;
  description?: string;
  coverImage?: string;
  order: number;
  status: 'draft' | 'published';
  isPublished: boolean;
  releaseType: ReleaseType;
  releaseDays?: number;
  releaseDate?: string;
  lessons?: Lesson[];
}

export type ContentBlockType = 'video' | 'text' | 'pdf' | 'audio' | 'embed' | 'quiz' | 'download' | 'link';

export interface ContentBlockData {
  // video
  provider?: 'youtube' | 'vimeo' | 'custom';
  url?: string;
  duration?: number;
  // text
  content?: string;
  // pdf/audio/download
  storageUrl?: string;
  fileName?: string;
  fileSize?: number;
  pages?: number;
  // embed
  html?: string;
  width?: number;
  height?: number;
  // quiz
  questions?: QuizQuestion[];
  passingScore?: number;
  // download
  files?: FileDownload[];
  // link
  title?: string;
  description?: string;
}

export interface ContentBlock extends BaseEntity {
  lessonId: string;
  type: ContentBlockType;
  order: number;
  data: ContentBlockData;
}

export interface Lesson extends BaseEntity {
  moduleId: string;
  submoduleId?: string;
  productId: string;
  projectId: string;
  companyId: string;
  title: string;
  description?: string;
  order: number;
  status: 'draft' | 'published';
  contentBlocks: ContentBlock[];
  duration?: number;
  isFree?: boolean;
  // Extended content for student view
  content?: {
    text?: string;
    videoUrl?: string;
    videoType?: 'youtube' | 'vimeo' | 'upload';
    pdfUrl?: string;
    pptUrl?: string;
    audioUrl?: string;
    embedCode?: string;
    downloads?: { id: string; name: string; url: string; size: string; type: string }[];
    quiz?: {
      id: string;
      title: string;
      questions: { id: string; question: string; options: string[]; correctAnswer: number; explanation?: string }[];
      passingScore: number;
    };
  };
}

// =================== Quiz ===================
export type QuestionType = 'multiple_choice' | 'true_false' | 'text';

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  text: string;
  options?: QuizOption[];
  correctAnswer?: string;
  points: number;
  order: number;
}

export interface QuizSubmission {
  lessonId: string;
  customerId: string;
  answers: Record<string, string>;
  score: number;
  passed: boolean;
  submittedAt: Date;
}

// =================== Files ===================
export interface FileDownload {
  id: string;
  name: string;
  storageUrl: string;
  size: number;
  type: string;
}

export interface FileUpload {
  id: string;
  companyId: string;
  projectId: string;
  originalName: string;
  storageUrl: string;
  size: number;
  mimeType: string;
  uploadedBy: string;
  createdAt: Date;
}

// =================== Customers ===================
export type CustomerStatus = 'active' | 'inactive' | 'blocked';
export type EngagementLevel = 'high' | 'medium' | 'low';

export interface Customer extends BaseEntity {
  companyId: string;
  projectId?: string;
  uniqueId: string; // cli_xxxxx
  name: string;
  email: string;
  phone?: string;
  cpf?: string;
  avatar?: string;
  status: CustomerStatus;
  engagement: EngagementLevel;
  firstAccessAt?: Date;
  lastAccessAt?: Date;
  metadata?: Record<string, unknown>;
}

export interface CustomerStats {
  totalSpent: number;
  productsCount: number;
  overallProgress: number;
  certificatesCount: number;
}

// =================== Enrollments & Progress ===================
export interface Enrollment extends BaseEntity {
  customerId: string;
  productId: string;
  projectId: string;
  companyId: string;
  purchaseId?: string;
  status: 'active' | 'expired' | 'cancelled';
  expiresAt?: Date;
  progress: number;
  lastAccessAt?: Date;
  completedAt?: Date;
}

export interface LessonProgress extends BaseEntity {
  customerId: string;
  lessonId: string;
  productId: string;
  completed: boolean;
  completedAt?: Date;
  watchTime?: number;
  quizScore?: number;
}

export interface ProductProgress {
  productId: string;
  customerId: string;
  totalLessons: number;
  completedLessons: number;
  progress: number;
  lastLessonId?: string;
  lastAccessAt?: Date;
}

// =================== Purchases ===================
export type PurchaseStatus = 'pending' | 'completed' | 'refunded' | 'disputed';
export type PaymentMethod = 'credit_card' | 'pix' | 'boleto' | 'external';

export interface Purchase extends BaseEntity {
  customerId: string;
  productId: string;
  offerId?: string;
  projectId: string;
  companyId: string;
  uniqueId: string; // pur_xxxxx
  status: PurchaseStatus;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  externalId?: string;
  gateway?: string;
  metadata?: Record<string, unknown>;
}

// =================== Certificates ===================
export interface Certificate extends BaseEntity {
  customerId: string;
  productId: string;
  projectId: string;
  companyId: string;
  uniqueId: string; // cert_xxxxx
  templateId?: string;
  pdfUrl?: string;
  validationCode: string;
  issuedAt: Date;
  metadata?: Record<string, unknown>;
}

// =================== Comments ===================
export type CommentStatus = 'pending' | 'approved' | 'rejected';

export interface Comment extends BaseEntity {
  customerId: string;
  lessonId: string;
  productId: string;
  projectId: string;
  companyId: string;
  content: string;
  status: CommentStatus;
  isPrivate?: boolean;
  reply?: string;
  repliedAt?: Date;
  repliedBy?: string;
  // Extended fields for UI
  customerName?: string;
  customerEmail?: string;
  customerAvatar?: string;
  productName?: string;
  lessonTitle?: string;
  replyAdminName?: string;
  replyCreatedAt?: string;
}

// =================== Tickets ===================
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketType = 'question' | 'bug' | 'feature' | 'billing' | 'other';

export interface Ticket extends BaseEntity {
  customerId: string;
  projectId: string;
  companyId: string;
  uniqueId: string; // tkt_xxxxx
  subject: string;
  type: TicketType;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo?: string;
  resolvedAt?: Date;
  // Extended fields for UI
  content?: string;
  customerName?: string;
  customerEmail?: string;
  customerAvatar?: string;
  productId?: string;
  productName?: string;
  messages?: TicketMessage[];
}

export interface TicketMessage extends BaseEntity {
  ticketId: string;
  senderId: string;
  senderType: 'customer' | 'admin' | 'agent';
  content: string;
  attachments?: string[];
}

// =================== Reviews ===================
export interface Review extends BaseEntity {
  customerId: string;
  productId: string;
  projectId: string;
  companyId: string;
  rating: number;
  content?: string;
  status: 'pending' | 'approved' | 'rejected';
  featured?: boolean;
}

// =================== Integrations & Webhooks ===================
export type WebhookEvent = 
  | 'purchase.completed'
  | 'purchase.refunded'
  | 'customer.created'
  | 'customer.updated'
  | 'lesson.completed'
  | 'product.completed'
  | 'certificate.issued';

export interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  secret?: string;
  events: WebhookEvent[];
  isActive: boolean;
  template?: 'email' | 'whatsapp' | 'crm' | 'custom';
}

export interface N8nFlowConfig {
  id: string;
  name: string;
  webhookUrl: string;
  description?: string;
  isActive: boolean;
}

// =================== Tracking & Analytics ===================
export type TrackingEventType = 
  | 'page_view'
  | 'checkout_start'
  | 'checkout_complete'
  | 'purchase'
  | 'refund'
  | 'lesson_start'
  | 'lesson_complete'
  | 'quiz_submit'
  | 'download'
  | 'login'
  | 'signup';

export interface UTMParams {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
}

export interface TrackingEvent extends BaseEntity {
  type: TrackingEventType;
  companyId: string;
  projectId: string;
  customerId?: string;
  productId?: string;
  lessonId?: string;
  data: Record<string, unknown>;
  utm?: UTMParams;
  ip?: string;
  userAgent?: string;
}

export interface FunnelStats {
  pageViews: number;
  checkoutStarts: number;
  checkoutCompletes: number;
  purchases: number;
  conversionRate: number;
  revenue?: number;
}

export interface AnalyticsDashboard {
  period: string;
  revenue: number;
  customers: number;
  purchases: number;
  pageViews?: number | null;
  activeProductsCount?: number;
  customersCount?: number;
  customerMetrics?: {
    total: number;
    period: {
      startDate: string;
      endDate: string;
      previousStartDate: string;
      previousEndDate: string;
      days: number;
      current: number;
      previous: number;
      delta: number;
      growthPercent: number | null;
    } | null;
  };
  totalRevenue?: number;
  revenueGrowth?: number;
  avgTicket: number;
  completionRate: number;
  funnel: FunnelStats;
  // Taxa real da plataforma (Mercado Pago) somada dos pedidos pagos no período
  platformFees?: number;
  revenueWithFee?: number;
  revenueNoFeePix?: number;
  revenueNoFeeCard?: number;
  // Extended dashboard fields
  totalRevenue?: number;
  revenueGrowth?: number;
  totalSales?: number;
  salesGrowth?: number;
  totalVisitors?: number;
  visitorsGrowth?: number;
  conversionRate?: number;
  conversionGrowth?: number;
}

// =================== Domains ===================
export type DomainStatus = 'pending' | 'verified' | 'active' | 'error' | 'failed';

export interface Domain extends BaseEntity {
  projectId: string;
  companyId: string;
  domain: string;
  status: DomainStatus;
  sslEnabled: boolean;
  sslStatus?: 'pending' | 'active' | 'error';
  verifiedAt?: Date;
  dnsRecords?: DnsRecord[];
  // Extended fields for SuperAdmin view
  companyName?: string;
  projectName?: string;
}

export interface DnsRecord {
  type: 'A' | 'CNAME' | 'TXT';
  name: string;
  value: string;
  verified: boolean;
}

// =================== SuperAdmin ===================
export interface PlatformStats {
  companiesCount: number;
  customersCount: number;
  companies?: number;
  customers?: number;
  totalCompanies?: number;
  totalCustomers?: number;
  totalProjects?: number;
  totalProducts?: number;
  mrr: number;
  mrrGrowth?: number;
  companiesGrowth?: number;
  customersGrowth?: number;
  churnRate?: number;
  churnChange?: number;
  health: 'ok' | 'degraded' | 'down';
}

export interface ServiceHealth {
  name: string;
  status: 'ok' | 'degraded' | 'down';
  latency?: number;
  lastCheck: Date;
}

export interface FinancialReport {
  mrr: number;
  arr: number;
  costs: number;
  revenue: number;
  profit: number;
  churn: number;
  // Extended financial metrics
  mrrGrowth?: number;
  arrGrowth?: number;
  ltv?: number;
  ltvGrowth?: number;
  cac?: number;
  cacChange?: number;
  churnRate?: number;
  churnChange?: number;
  pendingRevenue?: number;
  overdueRevenue?: number;
  revenueHistory?: Array<{ month: string; mrr: number; arr: number }>;
  planRevenue?: Array<{ plan: string; revenue: number; companies: number; color: string }>;
  invoices?: Array<{
    id: string;
    company: string;
    plan: string;
    amount: number;
    status: 'paid' | 'pending' | 'overdue';
    dueDate: string;
    paidDate?: string;
  }>;
}

// =================== Favorites ===================
export interface Favorite extends BaseEntity {
  customerId: string;
  productId?: string;
  lessonId?: string;
  type: 'product' | 'lesson';
}

// =================== Estrutura Digital Ads ===================
export type EstruturaDigitalAdsEntityLevel = 'campaign' | 'adset' | 'ad';
export type EstruturaDigitalAdsEntityStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED' | 'DELETED';
export type EstruturaDigitalAdsAccountStatus = 'active' | 'paused' | 'error';
export type EstruturaDigitalAdsActionType = 'pause' | 'activate' | 'budget_change' | 'rename' | 'duplicate';
export type EstruturaDigitalAdsAgentDecisionStatus = 'pending' | 'applied' | 'dismissed';

export interface EstruturaDigitalAdsAdAccount extends BaseEntity {
  companyId: string;
  platform: 'meta';
  accountId: string;
  name: string;
  status: EstruturaDigitalAdsAccountStatus;
  currency: string;
  timezone: string;
}

export interface EstruturaDigitalAdsClient extends BaseEntity {
  companyId: string;
  name: string;
  email: string;
  phone: string;
  notes?: string;
}

export interface EstruturaDigitalAdsAccountClientMap extends BaseEntity {
  adAccountId: string;
  clientId: string;
}

export interface EstruturaDigitalAdsEntity {
  id: string;
  adAccountId: string;
  level: EstruturaDigitalAdsEntityLevel;
  externalId: string;
  parentId?: string;
  name: string;
  status: EstruturaDigitalAdsEntityStatus;
  objective?: string;
  dailyBudget?: number;
  lifetimeBudget?: number;
  bidStrategy?: string;
  creativePreview?: string;
  metadata?: Record<string, unknown>;
  lastSyncAt?: string;
  // Metrics (joined from metrics_cache)
  impressions?: number;
  clicks?: number;
  spend?: number;
  conversions?: number;
  cpc?: number;
  cpm?: number;
  ctr?: number;
  roas?: number;
  cpa?: number;
}

export interface EstruturaDigitalAdsEntityFilters {
  accountId?: string;
  level: EstruturaDigitalAdsEntityLevel;
  since?: string;
  until?: string;
  status?: string;
  objective?: string;
  search?: string;
  spendMin?: number;
  spendMax?: number;
  cpaMin?: number;
  cpaMax?: number;
  roasMin?: number;
  roasMax?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface EstruturaDigitalAdsMetricsCache {
  id: string;
  adAccountId: string;
  date: string;
  campaignId: string;
  adsetId?: string;
  adId?: string;
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  cpc: number;
  cpm: number;
  ctr: number;
  roas: number;
  fetchedAt: string;
}

export interface EstruturaDigitalAdsActionLog extends BaseEntity {
  userId: string;
  source: 'manual' | 'agent';
  action: EstruturaDigitalAdsActionType;
  targetType: EstruturaDigitalAdsEntityLevel;
  targetId: string;
  adAccountId: string;
  details?: Record<string, unknown>;
}

export interface EstruturaDigitalAdsColumnView extends BaseEntity {
  userId: string;
  name: string;
  level: EstruturaDigitalAdsEntityLevel;
  columns: string[];
  isDefault: boolean;
}

export interface EstruturaDigitalAdsAgentDecision extends BaseEntity {
  adAccountId: string;
  level: EstruturaDigitalAdsEntityLevel;
  entityId: string;
  entityName?: string;
  context: Record<string, unknown>;
  ruleTriggered: string;
  recommendation: {
    action: 'pause' | 'activate' | 'budget_increase' | 'budget_decrease';
    reason: string;
    suggestedValue?: number;
    confidence: number;
  };
  status: EstruturaDigitalAdsAgentDecisionStatus;
  appliedByUser?: string;
  appliedAt?: string;
  outcomeMetrics?: Record<string, unknown>;
}

export interface EstruturaDigitalAdsAgentConfig {
  maxDailyBudgetChange: number;
  maxDailySpend: number;
  requireHumanApproval: boolean;
}

export interface EstruturaDigitalAdsBulkActionPayload {
  accountId: string;
  ids: string[];
  level: EstruturaDigitalAdsEntityLevel;
}

export interface EstruturaDigitalAdsProjectLink extends BaseEntity {
  projectId: string;
  adAccountId?: string;
}
