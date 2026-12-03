import api from './client';
import type { 
  Product, 
  Lesson, 
  ProductProgress, 
  Certificate, 
  Ticket, 
  Favorite, 
  Customer,
  PaginatedResponse 
} from '@/lib/types';

export interface StudentProfile {
  id: string;
  hasPassword: boolean;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  metadata?: Record<string, unknown>;
  notificationPrefs?: { email?: boolean; push?: boolean };
}

export interface UpdateProfileData {
  name?: string;
  phone?: string;
  avatar?: string;
  notificationPrefs?: { email?: boolean; push?: boolean };
}

export interface StudentPurchase {
  id: string;
  productName: string;
  amount: number;
  status: string;
  createdAt?: string | null;
  billingType?: string;
  paymentMethod?: string | null;
}

export interface StudentSubscription {
  id: string;
  productName: string;
  amount: number;
  status: string;
  createdAt?: string | null;
  period?: string | null;
}

export interface StudentHomeData {
  welcome: boolean;
  recentLessons: Lesson[];
  continueWatching: (Product & { progress: number; lastLesson?: Lesson })[];
  myProducts: (Product & { progress: number })[];
  showcase: (Product & {
    checkoutExternalUrl?: string;
    settings?: Record<string, unknown>;
    isNew?: boolean;
    newProductNotificationAt?: string | null;
  })[];
}

export interface ProjectConfig {
  name?: string;
  theme?: {
    primaryColor?: string;
    secondaryColor?: string;
    fontFamily?: string;
    logo?: string;
    logoDark?: string;
    favicon?: string;
  };
  settings?: Record<string, unknown>;
  branding?: {
    name?: string;
    description?: string;
  };
}

export const studentApi = {
  // ========== Project Config ==========
  getProjectConfig: async (): Promise<ProjectConfig> => {
    const { data } = await api.get('/student/project-config');
    return data;
  },

  // ========== Home ==========
  getHome: async (): Promise<StudentHomeData> => {
    const { data } = await api.get('/student/home');
    return data;
  },

  // ========== Products ==========
  getProducts: async (): Promise<{ data: (Product & { progress: number })[] }> => {
    const { data } = await api.get('/student/products');
    return data;
  },

  getProduct: async (id: string): Promise<Product & { modules: unknown[] }> => {
    const { data } = await api.get(`/student/products/${id}`);
    return data;
  },

  // ========== Lessons ==========
  getLesson: async (id: string): Promise<Lesson> => {
    const { data } = await api.get(`/student/lessons/${id}`);
    return data;
  },

  completeLesson: async (lessonId: string, productId: string): Promise<{ success: boolean; completedLessons: string[] }> => {
    const { data } = await api.post(`/student/lessons/${lessonId}/complete`, { productId });
    return data;
  },

  uncompleteLesson: async (lessonId: string, productId: string): Promise<{ success: boolean; completedLessons: string[] }> => {
    const { data } = await api.post(`/student/lessons/${lessonId}/uncomplete`, { productId });
    return data;
  },

  // ========== Progress ==========
  getProgress: async (): Promise<{
    overall: number;
    overallPercent?: number;
    products: ProductProgress[];
    weeklyStudyTime?: { day: string; hours: number }[];
    streak?: number;
    achievements?: { id: string; name: string; icon: string; unlocked: boolean }[];
  }> => {
    const { data } = await api.get('/student/progress');
    return data;
  },

  getPurchases: async (): Promise<{ data: StudentPurchase[] }> => {
    const { data } = await api.get('/student/purchases');
    return data;
  },

  getSubscriptions: async (): Promise<{ data: StudentSubscription[] }> => {
    const { data } = await api.get('/student/subscriptions');
    return data;
  },

  getLessonRating: async (lessonId: string, productId: string): Promise<{ rating: number }> => {
    const { data } = await api.get(`/student/lessons/${lessonId}/rating`, { params: { productId } });
    return data;
  },

  rateLesson: async (lessonId: string, productId: string, rating: number): Promise<{ success: boolean; rating: number }> => {
    const { data } = await api.post(`/student/lessons/${lessonId}/rate`, { productId, rating });
    return data;
  },

  // ========== Certificates ==========
  getCertificates: async (): Promise<{ data: Certificate[] }> => {
    const { data } = await api.get('/student/certificates');
    return data;
  },

  downloadCertificate: async (id: string): Promise<{ url: string }> => {
    const { data } = await api.get(`/student/certificates/${id}/download`);
    return data;
  },

  // ========== Favorites ==========
  getFavorites: async (): Promise<{ data: Favorite[] }> => {
    const { data } = await api.get('/student/favorites');
    return data;
  },

  addFavorite: async (lessonId: string, productId?: string): Promise<{ success: boolean }> => {
    const { data } = await api.post('/student/favorites', { lessonId, productId });
    return data;
  },

  removeFavorite: async (favoriteId: string): Promise<{ success: boolean }> => {
    const { data } = await api.delete(`/student/favorites/${favoriteId}`);
    return data;
  },

  // ========== Profile ==========
  getProfile: async (): Promise<StudentProfile> => {
    const { data } = await api.get('/student/profile');
    return data;
  },

  updateProfile: async (profileData: UpdateProfileData): Promise<StudentProfile> => {
    const { data } = await api.put('/student/profile', profileData);
    return data;
  },

  // ========== Tickets ==========
  getTickets: async (): Promise<{ data: Ticket[] }> => {
    const { data } = await api.get('/student/tickets');
    return data;
  },

  createTicket: async (ticketData: { subject: string; type: string; message: string }): Promise<Ticket> => {
    const { data } = await api.post('/student/tickets', ticketData);
    return data;
  },
};

export default studentApi;
