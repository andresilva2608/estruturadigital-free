import api from './client';
import type { TrackingEvent, TrackingEventType, UTMParams, PaginatedResponse } from '@/lib/types';
import { getMetaFbp, getMetaFbc, generateEventId } from '@/lib/utils/meta-tracking';

export interface TrackEventData {
  type: TrackingEventType | 'lead' | 'view_content' | 'checkout_interaction' | 'add_payment_info';
  checkoutMatch?: Record<string, string>;
  productId?: string;
  lessonId?: string;
  projectId?: string;
  data?: Record<string, unknown>;
  utm?: UTMParams;
}

export interface TrackingFilters {
  projectId?: string;
  type?: string;
  offerId?: string;
  source?: string;
  q?: string;
  customerId?: string;
  productId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

function enrichData(baseData?: Record<string, unknown>): Record<string, unknown> {
  return {
    ...baseData,
    fbp: getMetaFbp(),
    fbc: getMetaFbc(typeof baseData?.fbclid === "string" ? baseData.fbclid : undefined),
    url: typeof window !== 'undefined' ? window.location.origin + window.location.pathname : undefined,
    referrer: typeof document !== 'undefined' ? document.referrer : undefined,
  };
}

export const trackingApi = {
  // Track event (public/auth)
  track: async (eventData: TrackEventData): Promise<{ success: boolean }> => {
    const { data } = await api.post('/tracking/events', {
      ...eventData,
      projectId: eventData.projectId,
      data: enrichData({
        ...eventData.data,
        eventId: eventData.data?.eventId || generateEventId(eventData.type),
      }),
    });
    return data;
  },

  // List events (admin)
  listEvents: async (filters?: TrackingFilters): Promise<PaginatedResponse<TrackingEvent>> => {
    const { data } = await api.get('/tracking/events', { params: filters });
    return data;
  },

  verify: async (projectId: string): Promise<{
    salesUrl?: string;
    salesOk?: boolean;
    checks: { id: string; label: string; ok: boolean; detail: string; optional?: boolean }[];
  }> => {
    const { data } = await api.get('/tracking/verify', { params: { projectId } });
    return data;
  },

  testMeta: async (projectId: string, testEventCode: string): Promise<{ received: number; eventId: string }> => {
    const { data } = await api.post('/tracking/meta-test', { projectId, testEventCode });
    return data;
  },

  // Get funnel stats
  getFunnelStats: async (projectId: string, startDate: string, endDate: string): Promise<Record<string, number>> => {
    const { data } = await api.get(`/analytics/funnel`, { params: { projectId, startDate, endDate } });
    return data;
  },

  // Helpers for common events
  trackPageView: (productId?: string, utm?: UTMParams) =>
    trackingApi.track({ type: 'page_view', productId, utm }),

  trackCheckoutStart: (
    productId: string,
    data?: Record<string, unknown>,
    utm?: UTMParams,
    extra?: { projectId?: string; offerId?: string },
  ) =>
    trackingApi.track({
      type: 'checkout_start',
      productId,
      projectId: extra?.projectId,
      utm,
      data: { ...data, offerId: extra?.offerId || data?.offerId },
    }),

  trackPurchase: (productId: string, data?: Record<string, unknown>, utm?: UTMParams, extra?: { projectId?: string }) =>
    trackingApi.track({ type: 'purchase', productId, data, utm, projectId: extra?.projectId }),

  trackStep: (type: TrackEventData['type'], opts: { checkoutMatch?: Record<string, string>; productId?: string; projectId?: string; offerId?: string; data?: Record<string, unknown>; utm?: UTMParams }) =>
    trackingApi.track({
      type,
      checkoutMatch: opts.checkoutMatch,
      productId: opts.productId,
      projectId: opts.projectId,
      utm: opts.utm,
      data: { ...opts.data, offerId: opts.offerId },
    }),

  trackLessonStart: (lessonId: string, productId: string) =>
    trackingApi.track({ type: 'lesson_start', lessonId, productId }),

  trackLessonComplete: (lessonId: string, productId: string) =>
    trackingApi.track({ type: 'lesson_complete', lessonId, productId }),

  trackDownload: (lessonId: string, data?: Record<string, unknown>) =>
    trackingApi.track({ type: 'download', lessonId, data }),
};

export default trackingApi;
