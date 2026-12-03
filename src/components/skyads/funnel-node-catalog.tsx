import { GalleryHorizontalEnd, Link, ShoppingCart, Package, BadgePlus, TrendingUp, TrendingDown } from 'lucide-react';

// Catálogo e SVGs do FunnelBuilder do VMX-HUB, acrescidos dos nós do estruturadigital.
export const FUNNEL_NODE_CATALOG = [
  {
    "type": "meta_ad",
    "label": "Meta Ads",
    "color": "#B5D4F4",
    "borderColor": "#85B7EB",
    "category": "Tráfego pago"
  },
  {
    "type": "google_ad",
    "label": "Google Ads",
    "color": "#C0DD97",
    "borderColor": "#97C459",
    "category": "Tráfego pago"
  },
  {
    "type": "tiktok_ad",
    "label": "TikTok Ads",
    "color": "#E8E6DE",
    "borderColor": "#B4B2A9",
    "category": "Tráfego pago"
  },
  {
    "type": "linkedin_ad",
    "label": "LinkedIn Ads",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Tráfego pago"
  },
  {
    "type": "youtube_ad",
    "label": "YouTube Ads",
    "color": "#FFCCCC",
    "borderColor": "#FF8080",
    "category": "Tráfego pago"
  },
  {
    "type": "twitter_ad",
    "label": "X / Twitter Ads",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Tráfego pago"
  },
  {
    "type": "pinterest_ad",
    "label": "Pinterest Ads",
    "color": "#FFB3B3",
    "borderColor": "#E8373A",
    "category": "Tráfego pago"
  },
  {
    "type": "organic_post",
    "label": "Instagram post",
    "color": "#CECBF6",
    "borderColor": "#AFA9EC",
    "category": "Orgânico — Instagram"
  },
  {
    "type": "reel_story",
    "label": "Reel / Story",
    "color": "#E8C8F0",
    "borderColor": "#CF90E0",
    "category": "Orgânico — Instagram"
  },
  {
    "type": "comment_trigger",
    "label": "Gatilho coment.",
    "color": "#AFA9EC",
    "borderColor": "#7F77DD",
    "category": "Orgânico — Instagram"
  },
  {
    "type": "facebook_post",
    "label": "Facebook post",
    "color": "#B5D4F4",
    "borderColor": "#1877F2",
    "category": "Orgânico — Facebook"
  },
  {
    "type": "facebook_reel",
    "label": "Facebook Reel",
    "color": "#B5D4F4",
    "borderColor": "#1877F2",
    "category": "Orgânico — Facebook"
  },
  {
    "type": "facebook_video",
    "label": "Facebook vídeo",
    "color": "#B5D4F4",
    "borderColor": "#1877F2",
    "category": "Orgânico — Facebook"
  },
  {
    "type": "facebook_story",
    "label": "Facebook Story",
    "color": "#B5D4F4",
    "borderColor": "#1877F2",
    "category": "Orgânico — Facebook"
  },
  {
    "type": "blog_post",
    "label": "Blog (post)",
    "color": "#FFCCB3",
    "borderColor": "#FF8C52",
    "category": "Orgânico — Outros"
  },
  {
    "type": "seo_organic",
    "label": "SEO / busca orgânica",
    "color": "#A7F3D0",
    "borderColor": "#10B981",
    "category": "Orgânico — Outros"
  },
  {
    "type": "podcast",
    "label": "Podcast",
    "color": "#E0C8F0",
    "borderColor": "#B88AD8",
    "category": "Orgânico — Outros"
  },
  {
    "type": "youtube_organic",
    "label": "YouTube orgânico",
    "color": "#FFCCCC",
    "borderColor": "#FF8080",
    "category": "Orgânico — Outros"
  },
  {
    "type": "linkedin_post",
    "label": "LinkedIn post",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "linkedin_carousel",
    "label": "LinkedIn carrossel",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "linkedin_video",
    "label": "LinkedIn vídeo",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "linkedin_article",
    "label": "LinkedIn artigo",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "linkedin_poll",
    "label": "LinkedIn enquete",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "linkedin_live",
    "label": "LinkedIn Live",
    "color": "#FFB3B3",
    "borderColor": "#E62E32",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "linkedin_event",
    "label": "LinkedIn evento",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "linkedin_newsletter",
    "label": "LinkedIn newsletter",
    "color": "#B3D4E8",
    "borderColor": "#6AADD5",
    "category": "Orgânico — LinkedIn"
  },
  {
    "type": "tiktok_video",
    "label": "TikTok vídeo",
    "color": "#E8E6DE",
    "borderColor": "#B4B2A9",
    "category": "Orgânico — TikTok"
  },
  {
    "type": "tiktok_photo",
    "label": "TikTok foto / carrossel",
    "color": "#E8E6DE",
    "borderColor": "#B4B2A9",
    "category": "Orgânico — TikTok"
  },
  {
    "type": "tiktok_story",
    "label": "TikTok story",
    "color": "#E8E6DE",
    "borderColor": "#B4B2A9",
    "category": "Orgânico — TikTok"
  },
  {
    "type": "tiktok_live",
    "label": "TikTok LIVE",
    "color": "#FFB3B3",
    "borderColor": "#FE2C55",
    "category": "Orgânico — TikTok"
  },
  {
    "type": "tiktok_series",
    "label": "TikTok série",
    "color": "#E8E6DE",
    "borderColor": "#B4B2A9",
    "category": "Orgânico — TikTok"
  },
  {
    "type": "twitter_post",
    "label": "X / Twitter post",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "twitter_thread",
    "label": "X / Twitter thread",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "twitter_image",
    "label": "X / Twitter imagem",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "twitter_video",
    "label": "X / Twitter vídeo",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "twitter_poll",
    "label": "X / Twitter enquete",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "twitter_space",
    "label": "X / Twitter Space",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "twitter_live",
    "label": "X / Twitter Live",
    "color": "#FFB3B3",
    "borderColor": "#FE2C55",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "twitter_repost",
    "label": "X / Twitter repost",
    "color": "#D8D8D8",
    "borderColor": "#A0A0A0",
    "category": "Orgânico — X / Twitter"
  },
  {
    "type": "influencer",
    "label": "Influenciador (geral)",
    "color": "#E9D5FF",
    "borderColor": "#9333EA",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_instagram_post",
    "label": "Inf. Instagram post",
    "color": "#FBCFE8",
    "borderColor": "#E1306C",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_instagram_reel",
    "label": "Inf. Instagram Reel",
    "color": "#E8C8F0",
    "borderColor": "#833AB4",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_instagram_story",
    "label": "Inf. Instagram Story",
    "color": "#FBCFE8",
    "borderColor": "#E1306C",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_instagram_live",
    "label": "Inf. Instagram Live",
    "color": "#FBCFE8",
    "borderColor": "#E1306C",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_tiktok_video",
    "label": "Inf. TikTok vídeo",
    "color": "#E8E6DE",
    "borderColor": "#000000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_tiktok_photo",
    "label": "Inf. TikTok foto",
    "color": "#E8E6DE",
    "borderColor": "#000000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_tiktok_live",
    "label": "Inf. TikTok LIVE",
    "color": "#FFB3B3",
    "borderColor": "#FE2C55",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_youtube_video",
    "label": "Inf. YouTube vídeo",
    "color": "#FFCCCC",
    "borderColor": "#FF0000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_youtube_short",
    "label": "Inf. YouTube Short",
    "color": "#FFCCCC",
    "borderColor": "#FF0000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_youtube_live",
    "label": "Inf. YouTube Live",
    "color": "#FFCCCC",
    "borderColor": "#FF0000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_linkedin_post",
    "label": "Inf. LinkedIn post",
    "color": "#B3D4E8",
    "borderColor": "#0077B5",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_linkedin_video",
    "label": "Inf. LinkedIn vídeo",
    "color": "#B3D4E8",
    "borderColor": "#0077B5",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_linkedin_live",
    "label": "Inf. LinkedIn Live",
    "color": "#B3D4E8",
    "borderColor": "#0077B5",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_twitter_post",
    "label": "Inf. X / Twitter post",
    "color": "#D8D8D8",
    "borderColor": "#000000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_twitter_video",
    "label": "Inf. X / Twitter vídeo",
    "color": "#D8D8D8",
    "borderColor": "#000000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_twitter_space",
    "label": "Inf. X / Twitter Space",
    "color": "#D8D8D8",
    "borderColor": "#000000",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_facebook_post",
    "label": "Inf. Facebook post",
    "color": "#B5D4F4",
    "borderColor": "#1877F2",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_facebook_reel",
    "label": "Inf. Facebook Reel",
    "color": "#B5D4F4",
    "borderColor": "#1877F2",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_facebook_live",
    "label": "Inf. Facebook Live",
    "color": "#B5D4F4",
    "borderColor": "#1877F2",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_kwai",
    "label": "Inf. Kwai",
    "color": "#FFD9B3",
    "borderColor": "#FF7A00",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_pinterest",
    "label": "Inf. Pinterest",
    "color": "#FFB3B3",
    "borderColor": "#E60023",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_twitch",
    "label": "Inf. Twitch",
    "color": "#D6BCFA",
    "borderColor": "#9146FF",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_podcast",
    "label": "Inf. Podcast",
    "color": "#E0C8F0",
    "borderColor": "#9B59B6",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_blog",
    "label": "Inf. Blog",
    "color": "#FFCCB3",
    "borderColor": "#FF6B35",
    "category": "Influenciadores"
  },
  {
    "type": "influencer_newsletter",
    "label": "Inf. Newsletter",
    "color": "#FAC775",
    "borderColor": "#EF9F27",
    "category": "Influenciadores"
  },
  {
    "type": "dm_flow",
    "label": "DM automática",
    "color": "#9FE1CB",
    "borderColor": "#5DCAA5",
    "category": "Engajamento"
  },
  {
    "type": "whatsapp",
    "label": "WhatsApp",
    "color": "#9FE1CB",
    "borderColor": "#1D9E75",
    "category": "Engajamento"
  },
  {
    "type": "email_sequence",
    "label": "Email",
    "color": "#FAC775",
    "borderColor": "#EF9F27",
    "category": "Engajamento"
  },
  {
    "type": "sms",
    "label": "SMS",
    "color": "#B3D4FF",
    "borderColor": "#5B9BD5",
    "category": "Engajamento"
  },
  {
    "type": "push_notification",
    "label": "Push notification",
    "color": "#FFCCB3",
    "borderColor": "#FF7043",
    "category": "Engajamento"
  },
  {
    "type": "telegram",
    "label": "Telegram",
    "color": "#B3E5FC",
    "borderColor": "#5BC0DE",
    "category": "Engajamento"
  },
  {
    "type": "lead",
    "label": "Lead",
    "color": "#C0DD97",
    "borderColor": "#639922",
    "category": "Conversão"
  },
  {
    "type": "landing_page",
    "label": "Landing page",
    "color": "#F5C4B3",
    "borderColor": "#F0997B",
    "category": "Conversão"
  },
  {
    "type": "website",
    "label": "Site",
    "color": "#BFDBFE",
    "borderColor": "#3B82F6",
    "category": "Conversão"
  },
  {
    "type": "form",
    "label": "Formulário",
    "color": "#F5C4B3",
    "borderColor": "#F0997B",
    "category": "Conversão"
  },
  {
    "type": "conversion",
    "label": "Conversão",
    "color": "#C0DD97",
    "borderColor": "#639922",
    "category": "Conversão"
  },
  {
    "type": "pixel_event",
    "label": "Pixel / GTM",
    "color": "#D3D1C7",
    "borderColor": "#888780",
    "category": "Rastreamento"
  },
  {
    "type": "condition",
    "label": "Condição",
    "color": "#F7C1C1",
    "borderColor": "#F09595",
    "category": "Lógica"
  },
  {
    "type": "external_link",
    "label": "Link externo",
    "color": "#D3D1C7",
    "borderColor": "#B4B2A9",
    "category": "Outros"
  },
  {
    "type": "tv_ad",
    "label": "TV",
    "color": "#CFD8DC",
    "borderColor": "#90A4AE",
    "category": "Mídia offline"
  },
  {
    "type": "radio_ad",
    "label": "Rádio",
    "color": "#D7CCC8",
    "borderColor": "#A1887F",
    "category": "Mídia offline"
  },
  {
    "type": "print_ad",
    "label": "Impresso",
    "color": "#B0BEC5",
    "borderColor": "#78909C",
    "category": "Mídia offline"
  },
  {
    "type": "ooh_ad",
    "label": "OOH / Outdoor",
    "color": "#B0BEC5",
    "borderColor": "#607D8B",
    "category": "Mídia offline"
  },
  {
    "type": "event_offline",
    "label": "Evento presencial",
    "color": "#C8E6C9",
    "borderColor": "#66BB6A",
    "category": "Mídia offline"
  },
  {
    "type": "carousel_post",
    "label": "Post carrossel",
    "color": "#CECBF6",
    "borderColor": "#AFA9EC",
    "category": "Orgânico — Instagram"
  },
  {
    "type": "link_in_bio",
    "label": "Link na bio",
    "color": "#CECBF6",
    "borderColor": "#AFA9EC",
    "category": "Orgânico — Instagram"
  },
  {
    "type": "checkout",
    "label": "Checkout",
    "color": "#C0DD97",
    "borderColor": "#97C459",
    "category": "Conversão"
  },
  {
    "type": "product",
    "label": "Produto",
    "color": "#C0DD97",
    "borderColor": "#97C459",
    "category": "Conversão"
  },
  { type: 'order_bump', label: 'Order bump', color: '#FADBA6', borderColor: '#EF9F27', category: 'Conversão' },
  { type: 'upsell', label: 'Upsell', color: '#C0DD97', borderColor: '#639922', category: 'Conversão' },
  { type: 'downsell', label: 'Downsell', color: '#B5D4F4', borderColor: '#378ADD', category: 'Conversão' },
] as const;
export const FUNNEL_CATEGORIES = ['Tráfego pago', 'Orgânico — Instagram', 'Orgânico — Facebook', 'Orgânico — LinkedIn', 'Orgânico — TikTok', 'Orgânico — X / Twitter', 'Orgânico — Outros', 'Engajamento', 'Conversão', 'Rastreamento', 'Lógica', 'Outros', 'Influenciadores', 'Mídia offline'];
export const funnelNodeConfig = Object.fromEntries(FUNNEL_NODE_CATALOG.map(n => [n.type, n]));
export const FUNNEL_NODE_DRAG_TYPE = 'application/x-estruturadigital-funnel-node';

export function FunnelNodeIcon({ type, size = 14 }: { type: string; size?: number }) {
  if (type === 'carousel_post') return <GalleryHorizontalEnd size={size} />;
  if (type === 'link_in_bio') return <Link size={size} />;
  if (type === 'checkout') return <ShoppingCart size={size} />;
  if (type === 'product') return <Package size={size} />;
  if (type === 'order_bump') return <BadgePlus size={size} />;
  if (type === 'upsell') return <TrendingUp size={size} />;
  if (type === 'downsell') return <TrendingDown size={size} />;
  const s = size;
  const icons: Record<string, JSX.Element> = {
    meta_ad:          <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>,
    google_ad:        <svg width={s} height={s} viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>,
    tiktok_ad:        <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.75a4.85 4.85 0 01-1.01-.06z"/></svg>,
    linkedin_ad:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>,
    youtube_ad:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF0000"><path d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>,
    twitter_ad:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>,
    pinterest_ad:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#E60023"><path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738a.36.36 0 01.083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.632-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146C9.57 23.812 10.763 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z"/></svg>,
    organic_post:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#E1306C"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>,
    reel_story:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#833AB4"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>,
    comment_trigger:  <svg width={s} height={s} viewBox="0 0 24 24" fill="#7F77DD"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z"/></svg>,
    blog_post:        <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF6B35"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>,
    seo_organic:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#10B981"><path d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 001.48-5.34c-.47-2.78-2.79-5-5.59-5.34a6.505 6.505 0 00-7.27 7.27c.34 2.8 2.56 5.12 5.34 5.59a6.5 6.5 0 005.34-1.48l.27.28v.79l4.25 4.25c.41.41 1.08.41 1.49 0 .41-.41.41-1.08 0-1.49L15.5 14zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>,
    podcast:          <svg width={s} height={s} viewBox="0 0 24 24" fill="#9B59B6"><path d="M12 3a9 9 0 100 18A9 9 0 0012 3zm0 16a7 7 0 110-14 7 7 0 010 14zm-1-7h2v5h-2zm0-4h2v2h-2z"/></svg>,
    youtube_organic:  <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF0000"><path d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>,
    facebook_post:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>,
    facebook_reel:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><path d="M21 6.5l-4 2.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2l4 2.5v-11zM10 16V8l6 4-6 4z"/></svg>,
    facebook_video:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>,
    facebook_story:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><circle cx="12" cy="12" r="10" fill="none" stroke="#1877F2" strokeWidth="2"/><circle cx="12" cy="12" r="5" fill="#1877F2"/></svg>,
    dm_flow:          <svg width={s} height={s} viewBox="0 0 24 24" fill="#5DCAA5"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>,
    whatsapp:         <svg width={s} height={s} viewBox="0 0 24 24" fill="#25D366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>,
    email_sequence:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#EF9F27"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg>,
    sms:              <svg width={s} height={s} viewBox="0 0 24 24" fill="#2196F3"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/></svg>,
    push_notification:<svg width={s} height={s} viewBox="0 0 24 24" fill="#FF5722"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>,
    telegram:         <svg width={s} height={s} viewBox="0 0 24 24" fill="#2CA5E0"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>,
    landing_page:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#F0997B"><path d="M19 4H5c-1.11 0-2 .9-2 2v12c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H5v-2h14v2zm0-4H5v-2h14v2zm0-4H5V8h14v2z"/></svg>,
    website:          <svg width={s} height={s} viewBox="0 0 24 24" fill="#3B82F6"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>,
    form:             <svg width={s} height={s} viewBox="0 0 24 24" fill="#F09595"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-1 7V3.5L18.5 9H13zm-3 8v-2h6v2H9zm0-4v-2h8v2H9zm-2-6V5h2v2H7z"/></svg>,
    condition:        <svg width={s} height={s} viewBox="0 0 24 24" fill="#F09595"><path d="M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z"/></svg>,
    pixel_event:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#888780"><path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/></svg>,
    conversion:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#639922"><path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z"/></svg>,
    lead:             <svg width={s} height={s} viewBox="0 0 24 24" fill="#639922"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>,
    external_link:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#B4B2A9"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-2 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>,
    tv_ad:            <svg width={s} height={s} viewBox="0 0 24 24" fill="#607D8B"><path d="M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z"/></svg>,
    radio_ad:         <svg width={s} height={s} viewBox="0 0 24 24" fill="#795548"><path d="M20 6h-2.18c.07-.44.18-.88.18-1.35C18 2.99 16.56 1.5 14.81 1.5c-.98 0-1.85.48-2.44 1.21L12 3.4l-.37-.69C11.04 1.98 10.17 1.5 9.19 1.5 7.44 1.5 6 2.99 6 4.65c0 .47.1.91.18 1.35H4c-1.1 0-2 .9-2 2v11c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM9.19 3.5c.73 0 1.31.58 1.31 1.15S9.92 6 9.19 6H8.08c-.07-.31-.08-.63-.08-.96V4.73c0-.66.54-1.23 1.19-1.23zm4.62 1.15c0-.57.58-1.15 1.31-1.15.65 0 1.19.57 1.19 1.23v.31c0 .33-.01.65-.08.96h-1.11c-.73 0-1.31-.58-1.31-1.35zM20 19H4V8h16v11z"/></svg>,
    print_ad:         <svg width={s} height={s} viewBox="0 0 24 24" fill="#546E7A"><path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z"/></svg>,
    ooh_ad:           <svg width={s} height={s} viewBox="0 0 24 24" fill="#37474F"><path d="M20 4H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 12H4V6h16v10zM9 20h6v2H9z"/></svg>,
    event_offline:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#4CAF50"><path d="M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z"/></svg>,
    linkedin_post:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>,
    linkedin_carousel:  <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M2 6h2v12H2V6zm18 0h2v12h-2V6zM6 4h12c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zm0 2v12h12V6H6zm2 2h8v2H8V8zm0 4h8v2H8v-2z"/></svg>,
    linkedin_video:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M21 6.5l-4 2.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2l4 2.5v-11zM10 16V8l6 4-6 4z"/></svg>,
    linkedin_article:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-8 14H7v-2h4v2zm6-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>,
    linkedin_poll:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/></svg>,
    linkedin_live:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#E62E32"><path d="M3 3h18v18H3V3zm5 5v8l8-4-8-4z" fill="#E62E32"/><circle cx="6" cy="6" r="2" fill="#fff"/></svg>,
    linkedin_event:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm-7-7l5 5-1.41 1.41L13 15.83V19h-2v-3.17l-2.59 2.58L7 17l5-5z"/></svg>,
    linkedin_newsletter:<svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M22 4H2v16h20V4zm-2 4l-8 5-8-5V6l8 5 8-5v2zM2 20V8.236L12 14.5l10-6.264V20H2z"/></svg>,
    tiktok_video:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.75a4.85 4.85 0 01-1.01-.06z"/></svg>,
    tiktok_photo:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>,
    tiktok_story:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><circle cx="12" cy="12" r="10" fill="none" stroke="#000" strokeWidth="2" strokeDasharray="3 2"/><circle cx="12" cy="12" r="6" fill="#000"/></svg>,
    tiktok_live:        <svg width={s} height={s} viewBox="0 0 24 24" fill="#FE2C55"><circle cx="12" cy="12" r="10"/><path d="M9 8l6 4-6 4V8z" fill="#fff"/></svg>,
    tiktok_series:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M4 6h16v2H4V6zm0 4h16v10H4V10zm6 2v6l5-3-5-3z"/></svg>,
    twitter_post:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>,
    twitter_thread:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M5 3h14v3H5V3zm0 5h14v3H5V8zm0 5h14v3H5v-3zm0 5h10v3H5v-3z"/></svg>,
    twitter_image:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>,
    twitter_video:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M21 6.5l-4 2.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2l4 2.5v-11zM10 16V8l6 4-6 4z"/></svg>,
    twitter_poll:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z"/></svg>,
    twitter_space:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.49 6-3.31 6-6.72h-1.7z"/></svg>,
    twitter_live:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#FE2C55"><circle cx="12" cy="12" r="10"/><path d="M9 8l6 4-6 4V8z" fill="#fff"/></svg>,
    twitter_repost:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>,
    influencer:                  <svg width={s} height={s} viewBox="0 0 24 24" fill="#9333EA"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/><circle cx="18" cy="6" r="3" fill="#FACC15"/></svg>,
    influencer_instagram_post:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#E1306C"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>,
    influencer_instagram_reel:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#833AB4"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8z"/></svg>,
    influencer_instagram_story:  <svg width={s} height={s} viewBox="0 0 24 24" fill="#E1306C"><circle cx="12" cy="12" r="10" fill="none" stroke="#E1306C" strokeWidth="2"/><circle cx="12" cy="12" r="5" fill="#E1306C"/></svg>,
    influencer_instagram_live:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#E1306C"><circle cx="12" cy="12" r="10"/><path d="M9 8l6 4-6 4V8z" fill="#fff"/></svg>,
    influencer_tiktok_video:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.75a4.85 4.85 0 01-1.01-.06z"/></svg>,
    influencer_tiktok_photo:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>,
    influencer_tiktok_live:      <svg width={s} height={s} viewBox="0 0 24 24" fill="#FE2C55"><circle cx="12" cy="12" r="10"/><path d="M9 8l6 4-6 4V8z" fill="#fff"/></svg>,
    influencer_youtube_video:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF0000"><path d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>,
    influencer_youtube_short:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF0000"><path d="M17 8.5l-5-3.5v3H7v5h5v3l5-3.5v-4z"/></svg>,
    influencer_youtube_live:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF0000"><circle cx="12" cy="12" r="10"/><path d="M9 8l6 4-6 4V8z" fill="#fff"/></svg>,
    influencer_linkedin_post:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>,
    influencer_linkedin_video:   <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><path d="M21 6.5l-4 2.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2l4 2.5v-11zM10 16V8l6 4-6 4z"/></svg>,
    influencer_linkedin_live:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#0077B5"><circle cx="12" cy="12" r="10"/><path d="M9 8l6 4-6 4V8z" fill="#fff"/></svg>,
    influencer_twitter_post:     <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>,
    influencer_twitter_video:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M21 6.5l-4 2.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2l4 2.5v-11zM10 16V8l6 4-6 4z"/></svg>,
    influencer_twitter_space:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#000"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.49 6-3.31 6-6.72h-1.7z"/></svg>,
    influencer_facebook_post:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>,
    influencer_facebook_reel:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><path d="M21 6.5l-4 2.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-2l4 2.5v-11zM10 16V8l6 4-6 4z"/></svg>,
    influencer_facebook_live:    <svg width={s} height={s} viewBox="0 0 24 24" fill="#1877F2"><circle cx="12" cy="12" r="10"/><path d="M9 8l6 4-6 4V8z" fill="#fff"/></svg>,
    influencer_kwai:             <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF7A00"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14V8l6 4-6 4z"/></svg>,
    influencer_pinterest:        <svg width={s} height={s} viewBox="0 0 24 24" fill="#E60023"><path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738a.36.36 0 01.083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.632-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146C9.57 23.812 10.763 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z"/></svg>,
    influencer_twitch:           <svg width={s} height={s} viewBox="0 0 24 24" fill="#9146FF"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/></svg>,
    influencer_podcast:          <svg width={s} height={s} viewBox="0 0 24 24" fill="#9B59B6"><path d="M12 3a9 9 0 100 18A9 9 0 0012 3zm0 16a7 7 0 110-14 7 7 0 010 14zm-1-7h2v5h-2zm0-4h2v2h-2z"/></svg>,
    influencer_blog:             <svg width={s} height={s} viewBox="0 0 24 24" fill="#FF6B35"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>,
    influencer_newsletter:       <svg width={s} height={s} viewBox="0 0 24 24" fill="#EF9F27"><path d="M22 4H2v16h20V4zm-2 4l-8 5-8-5V6l8 5 8-5v2zM2 20V8.236L12 14.5l10-6.264V20H2z"/></svg>,
  };
  return icons[type] ?? <svg width={s} height={s} viewBox="0 0 24 24" fill="#9ca3af"><circle cx="12" cy="12" r="10"/></svg>;
}
