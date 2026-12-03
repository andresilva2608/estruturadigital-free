// ============================================
// estruturadigital-HUB - API Layer
// Barrel export for all API modules
// ============================================

// Base client
export { default as api } from './client';

// Auth
export { authApi } from './auth';
export type { LoginCredentials } from './auth';

// Companies (SuperAdmin)
export { companiesApi } from './companies';
export type { CreateCompanyData, UpdateCompanyData, CompaniesFilters } from './companies';

// Projects
export { projectsApi } from './projects';
export type { CreateProjectData, UpdateProjectData, ProjectsFilters } from './projects';

// Products
export { productsApi } from './products';
export type { CreateProductData, UpdateProductData, ProductsFilters } from './products';

// Customers
export { customersApi } from './customers';
export type { CreateCustomerData, UpdateCustomerData, CustomersFilters } from './customers';

// Lessons & Content
export { lessonsApi } from './lessons';
export type { CreateLessonData, UpdateLessonData } from './lessons';

// Tickets
export { ticketsApi } from './tickets';
export type { CreateTicketData, UpdateTicketData, TicketsFilters } from './tickets';

// Comments
export { commentsApi } from './comments';
export type { CreateCommentData, ReplyCommentData, CommentsFilters } from './comments';

// Certificates
export { certificatesApi } from './certificates';
export type { CertificatesFilters } from './certificates';

// Tracking
export { trackingApi } from './tracking';
export type { TrackEventData, TrackingFilters } from './tracking';

// Analytics
export { analyticsApi } from './analytics';
export type { AnalyticsFilters } from './analytics';

// Agents


// Student
export { studentApi } from './student';
export type { StudentProfile, UpdateProfileData } from './student';

// Re-export types
export type * from '@/lib/types';
