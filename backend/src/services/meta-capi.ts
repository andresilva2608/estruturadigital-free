
import crypto from 'crypto';

interface UserData {
  em?: string; // email (hashed)
  ph?: string; // phone (hashed)
  client_ip_address?: string;
  client_user_agent?: string;
  fbc?: string;
  fbp?: string;
  [key: string]: any;
}

interface CustomData {
  value?: number;
  currency?: string;
  content_name?: string;
  content_ids?: string[];
  content_type?: string;
  order_id?: string;
  [key: string]: any;
}

interface MetaCAPIEvent {
  event_name: string;
  event_time: number;
  event_id?: string;
  user_data: UserData;
  custom_data?: CustomData;
  event_source_url?: string;
  action_source: 'website';
}

export async function sendMetaCAPI(
  pixelId: string,
  accessToken: string,
  events: MetaCAPIEvent[],
  testEventCode?: string
) {
  if (!pixelId || !accessToken || !events.length) return;

  const url = `https://graph.facebook.com/v22.0/${pixelId}/events`;
  
  const payload = {
    data: events,
    access_token: accessToken,
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    
    if (!response.ok) {
      console.error('Meta CAPI Error:', JSON.stringify(result));
      return { success: false, error: result };
    }

    return { success: true, data: result };
  } catch (error) {
    console.error('Meta CAPI Network Error:', error);
    return { success: false, error };
  }
}

export function hashData(data: string): string {
  return crypto.createHash('sha256').update(data.trim().toLowerCase()).digest('hex');
}

export function mapEventToMeta(type: string): string | null {
  if (['PageView', 'ViewContent', 'InitiateCheckout', 'Purchase', 'Lead', 'AddToCart'].includes(type)) {
    return type;
  }
  const map: Record<string, string> = {
    'page_view': 'PageView',
    'purchase': 'Purchase',
    'checkout_start': 'InitiateCheckout',
    'add_to_cart': 'AddToCart',
    'view_content': 'ViewContent',
    'ClickCTA': 'ViewContent',
    'ScrollComplete': 'ViewContent',
    'lead': 'Lead',
    'complete_registration': 'CompleteRegistration',
    'lesson_complete': 'LessonComplete',
  };
  return map[type] || null;
}
