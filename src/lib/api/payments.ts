import type { CheckoutPixelObservation } from '@/lib/checkout-meta-match';
import api from './client';

export interface MercadoPagoConfig {
  configured: boolean;
  publicKey: string;
  sandbox: boolean;
  accessTokenSet: boolean;
  webhookUrl?: string;
  webhookSigningConfigured?: boolean;
  connectionStatus?: 'connected' | 'error' | 'unconfigured';
  accountName?: string;
  accountEmail?: string;
  lastValidatedAt?: string | null;
}

export interface StripeConfig {
  configured: boolean;
  sandbox: boolean;
  webhookUrl: string;
}

export interface StripeKeys {
  secretKey: string;
  publicKey: string;
  webhookSecret: string;
}

export interface StripeSession {
  orderId: string;
  clientSecret: string;
  publicKey: string;
}

export interface CheckoutData {
  offer: {
    id: string;
    name: string;
    price: number;
    originalPrice?: number;
    billingType: string;
    description?: string;
    installments?: number;
    pixDiscount?: number;
    period?: string | null;
    trialDays?: number;
    manualRenewal?: boolean;
  };
  product: {
    id: string;
    name: string;
    description?: string;
    thumbnail?: string;
    isFree?: boolean;
    checkoutConfig?: Record<string, unknown>;
  };
  project: {
    id: string;
    name: string;
    slug?: string;
    checkoutOrigins?: string[];
    theme?: Record<string, unknown>;
    settings?: Record<string, unknown>;
    branding?: {
      name?: string;
      description?: string;
    };
  };
  company: {
    id: string;
    name: string;
  };
  payment: {
    gateway: "stripe" | "mercadopago";
    publicKey: string;
    sandbox: boolean;
  };
  tracking?: Record<string, unknown> | null;
}

export interface ProcessPaymentData {
  offerId: string;
  customerName: string;
  customerEmail: string;
  customerCpf: string;
  customerPhone?: string;
  paymentMethod: 'credit_card' | 'pix' | 'boleto';
  cardToken?: string;
  installments?: number;
  issuerId?: string;
  orderBumpIds?: string[];
  tracking?: Record<string, unknown>;
}

export interface PaymentResult {
  status: string;
  orderId: string;
  statusDetail?: string;
  pixQrCode?: string;
  pixQrCodeBase64?: string;
  pixExpirationDate?: string;
  ticketUrl?: string;
  boletoUrl?: string;
  boletoBarcode?: string;
}

export interface OrderStatus {
  status: string;
  paidAt?: string | null;
}

export interface CreatePreferenceData {
  offerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerCpf?: string;
}

export interface ClaimFreeData {
  offerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerCpf?: string;
}

export interface ClaimFreeResult {
  status: string;
  orderId: string;
}

export interface Order {
  metaBrowserExpected?: boolean;
  conversionDelivery?: {
    metaBrowser?: CheckoutPixelObservation & { observedAt: string; eventId: string };
  };
  id: string;
  offerId: string;
  productId: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  status: string;
  paymentProvider: string;
  createdAt: string;
}

export interface InstallmentOption {
  installments: number;
  installmentAmount: number;
  totalAmount: number;
  rate: number;
  hasInterest: boolean;
  message: string;
}

export const paymentsApi = {
  // Get Mercado Pago config
  getConfig: async (): Promise<MercadoPagoConfig> => {
    const { data } = await api.get('/payments/config');
    return data;
  },

  // Get real installment plan (with interest) from the tenant's connected MP account
  getInstallments: async (amount: number, productId?: string): Promise<{ paymentMethodId: string; installments: InstallmentOption[] }> => {
    const { data } = await api.get('/payments/installments', { params: { amount, productId } });
    return data;
  },

  // Save Mercado Pago config
  saveConfig: async (config: { accessToken: string; publicKey?: string; sandbox?: boolean }): Promise<void> => {
    await api.post('/payments/config', config);
  },

  // Get Stripe config
  getStripeConfig: async (): Promise<StripeConfig> => {
    const { data } = await api.get('/payments/stripe-config');
    return data;
  },

  // Save Stripe config
  saveStripeConfig: async (config: StripeKeys): Promise<void> => {
    await api.post('/payments/stripe-config', config);
  },

  startStripe: async (buyer: Omit<ProcessPaymentData, 'paymentMethod' | 'issuerId' | 'cardToken' | 'installments'> & { attemptId: string }): Promise<StripeSession> => {
    const { data } = await api.post('/payments/stripe-session', buyer);
    return data;
  },

  // Get checkout data (public)
  getCheckoutPrefill: async (offerId: string, renewalToken?: string): Promise<{
    name: string; email: string; phone: string; cpf: string;
  }> => {
    const { data } = await api.post(`/payments/checkout/${offerId}/prefill`, { renewalToken });
    return data;
  },

  getCheckout: async (offerId: string): Promise<CheckoutData> => {
    const { data } = await api.get(`/payments/checkout/${offerId}`);
    return data;
  },

  // Create payment preference
  createPreference: async (data: CreatePreferenceData) => {
    const { data: result } = await api.post('/payments/create-preference', data);
    return result as { preferenceId: string; initPoint: string; sandboxInitPoint: string; orderId: string };
  },

  // Process transparent payment (credit card or PIX)
  processPayment: async (paymentData: ProcessPaymentData): Promise<PaymentResult> => {
    const { data } = await api.post('/payments/process', paymentData);
    return data;
  },

  // Claim a free product (no payment)
  claimFree: async (claimData: ClaimFreeData): Promise<ClaimFreeResult> => {
    const { data } = await api.post('/payments/claim-free', claimData);
    return data;
  },

  // Get order status (for PIX polling)
  getOrderStatus: async (orderId: string): Promise<OrderStatus> => {
    const { data } = await api.get(`/payments/status/${orderId}`);
    return data;
  },

  // List orders
  listOrders: async (filters?: { status?: string; page?: number; limit?: number }) => {
    const { data } = await api.get('/payments/orders', { params: filters });
    return data as { data: Order[]; pagination: { page: number; limit: number; total: number } };
  },

  // Disconnect Mercado Pago
  disconnectMercadoPago: async (): Promise<void> => {
    await api.delete('/payments/config');
  },

  // Disconnect Stripe
  disconnectStripe: async (): Promise<void> => {
    await api.delete('/payments/stripe-config');
  },

  // Test MP credentials via real API call
  testConfig: async (accessToken?: string): Promise<{ valid: boolean; error?: string; account?: { name: string; email: string; id: number } }> => {
    const { data } = await api.post('/payments/config/test', accessToken ? { accessToken } : {});
    return data;
  },

  // Save product-level MP config override
  saveProductConfig: async (productId: string, config: { accessToken?: string; publicKey?: string; clear?: boolean }): Promise<void> => {
    await api.post(`/payments/product-config/${productId}`, config);
  },

  // Get product-level MP config status
  getProductConfig: async (productId: string): Promise<{ hasOverride: boolean; accountName?: string; lastValidatedAt?: string | null }> => {
    const { data } = await api.get(`/payments/product-config/${productId}`);
    return data;
  },
};
