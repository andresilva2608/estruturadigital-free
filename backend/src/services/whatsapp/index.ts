/** Envia mensagens de boas-vindas por WhatsApp via Cloud API, com W-API como alternativa. */
import { getDb } from '../../config/firebase';
import { getSecret } from '../../config/secrets';
import { decryptSecret } from '../../utils/encryption';

export type WhatsappProvider = 'cloud' | 'wapi';

export interface SendResult {
  ok: boolean;
  provider: WhatsappProvider | null;
  groupId: string;
  error?: string;
}

/** Descritor de template oficial. Usado no 1:1 (fora da janela de 24h). */
export interface TemplateDescriptor {
  /** Parâmetros do corpo, na ordem ({{1}}, {{2}}, ...). */
  params: string[];
  /** Sobrescreve o nome do template configurado no tenant (opcional). */
  name?: string;
  /** Sobrescreve o idioma configurado no tenant (opcional). */
  language?: string;
}

interface CloudConfig {
  phoneNumberId: string;
  accessToken: string;
  apiVersion: string;
  templateName?: string;
  templateLanguage: string;
}

interface WapiConfig {
  apiUrl: string;
  apiKey: string;
  instanceId: string;
}

interface ResolvedConfig {
  cloud?: CloudConfig;
  wapi?: WapiConfig;
  active?: boolean;
}

const FETCH_TIMEOUT_MS = 15_000;
const DEFAULT_GRAPH_VERSION = 'v21.0';

async function postJson(url: string, body: unknown, headers: Record<string, string>): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${detail.slice(0, 300)}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolve uma chave/token a partir de uma das duas fontes, nesta ordem:
 *   1. `enc`  — criptografada (AES) em texto no Firestore (digitada no admin).
 *   2. `secretId` — id de segredo no Secret Manager (config manual/legada).
 * Retorna `null` se nenhuma resolver (config incompleta ou falha de acesso).
 */
async function resolveKey(secretId?: string, enc?: string): Promise<string | null> {
  if (enc) {
    try { return decryptSecret(enc); } catch (e) { console.warn('[whatsapp] decrypt key failed:', e); }
  }
  if (secretId) {
    try { return await getSecret(secretId); } catch (e) { console.warn('[whatsapp] getSecret failed:', e); }
  }
  return null;
}

async function resolveConfig(companyId: string): Promise<ResolvedConfig> {
  const snap = await getDb().collection('tenant_whatsapp_settings').doc(companyId).get();
  if (!snap.exists) return {};
  const d = snap.data()!;

  const out: ResolvedConfig = { active: d.active === true };

  // Oficial (Cloud API) — usado no 1:1. Só monta se habilitado e com token + phoneNumberId.
  const off = d.official;
  if (off?.enabled) {
    const token = await resolveKey(off.accessTokenSecretId, off.accessTokenEnc);
    if (off.phoneNumberId && token) {
      out.cloud = {
        phoneNumberId: String(off.phoneNumberId),
        accessToken: token,
        apiVersion: off.apiVersion || DEFAULT_GRAPH_VERSION,
        templateName: off.templateName || undefined,
        templateLanguage: off.templateLanguage || 'pt_BR',
      };
    }
  }

  // W-API — alternativa para mensagens diretas.
  const b = d.backup;
  const wapiKey = b ? await resolveKey(b.apiKeySecretId, b.apiKeyEnc) : null;
  if (b?.apiUrl && b?.instanceId && wapiKey) {
    out.wapi = {
      apiUrl: String(b.apiUrl).replace(/\/$/, ''),
      apiKey: wapiKey,
      instanceId: b.instanceId,
    };
  }

  return out;
}

/**
 * Envia um template aprovado via Cloud API oficial da Meta.
 * `POST /{version}/{phoneNumberId}/messages` com corpo `type: "template"`.
 */
async function sendViaCloud(cfg: CloudConfig, phone: string, template: TemplateDescriptor): Promise<void> {
  const name = template.name || cfg.templateName;
  if (!name) throw new Error('template não configurado (templateName ausente)');
  const language = template.language || cfg.templateLanguage;

  const components = template.params.length
    ? [{
        type: 'body',
        parameters: template.params.map((text) => ({ type: 'text', text })),
      }]
    : [];

  await postJson(
    `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}/messages`,
    {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: { name, language: { code: language }, components },
    },
    { Authorization: `Bearer ${cfg.accessToken}` }
  );
}

// W-API (não-oficial): texto livre. Usado como alternativa para mensagens diretas.
async function sendViaWapi(cfg: WapiConfig, target: string, text: string): Promise<void> {
  await postJson(
    `${cfg.apiUrl}/message/send-text?instanceId=${encodeURIComponent(cfg.instanceId)}`,
    { phone: target, message: text },
    { Authorization: `Bearer ${cfg.apiKey}` }
  );
}

/**
 * Normaliza um telefone para o formato esperado pelos provedores: só dígitos,
 * com DDI. Assume Brasil (55) quando o número vem só com DDD + linha (10/11
 * dígitos). Retorna `null` se não houver dígitos suficientes para um número.
 */
export function normalizePhone(raw: string): string | null {
  let digits = (raw || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return null;
  // DDD + linha (fixo 10, celular 11) sem DDI → prefixa 55 (Brasil).
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    digits = `55${digits}`;
  }
  // Sanidade mínima: DDI (2) + DDD (2) + linha (8/9) = 12 ou 13 dígitos.
  if (digits.length < 12 || digits.length > 13) return null;
  return digits;
}

/**
 * Envia direto a um número (1:1). Usado na mensagem de boas-vindas/link mágico
 * logo após a compra aprovada.
 *
 * Roteamento:
 *   - Se a API oficial (Cloud) está configurada e um `template` foi informado,
 *     envia via oficial (template aprovado — exigido fora da janela de 24h).
 *   - Se a oficial falhar OU não estiver configurada, faz fallback para W-API
 *     usando `text` (texto livre).
 */
export async function sendDirectMessage(params: {
  companyId: string;
  phone: string;
  text: string;
  template?: TemplateDescriptor;
}): Promise<SendResult> {
  const number = normalizePhone(params.phone);
  if (!number) {
    return { ok: false, provider: null, groupId: '', error: 'telefone inválido ou ausente' };
  }

  const cfg = await resolveConfig(params.companyId);
  // Só dispara o 1:1 se o admin ligou o toggle "boas-vindas (onboarding)".
  if (!cfg.active) {
    return { ok: false, provider: null, groupId: number, error: 'WhatsApp desativado (toggle off)' };
  }

  const errors: string[] = [];

  // 1) Oficial (Cloud API) com template aprovado.
  if (cfg.cloud && params.template) {
    try {
      await sendViaCloud(cfg.cloud, number, params.template);
      return { ok: true, provider: 'cloud', groupId: number };
    } catch (err) {
      errors.push(`cloud: ${(err as Error).message}`);
    }
  }

  // 2) Fallback W-API (texto livre).
  if (cfg.wapi) {
    try {
      await sendViaWapi(cfg.wapi, number, params.text);
      return { ok: true, provider: 'wapi', groupId: number };
    } catch (err) {
      errors.push(`wapi: ${(err as Error).message}`);
    }
  }

  return {
    ok: false,
    provider: null,
    groupId: number,
    error: errors.length ? errors.join(' | ') : 'nenhum provedor de WhatsApp configurado',
  };
}
