import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_OWNER_LEDGER } from './src/data/ownerDefaults.ts';
import { INITIAL_MESSAGES, INITIAL_VIDEOS } from './src/data/initialFeed.ts';
import type {
  CreatorEarningsState,
  EligibleCountryCode,
  MessageThread,
  OwnerLedgerState,
  OwnerRevenueCategory,
  VideoPost,
} from './src/types/nexora.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const LEDGER_FILE_PATH = path.resolve(__dirname, '.nexora-owner-ledger.json');
const CREATOR_LEDGERS_PATH = path.resolve(__dirname, '.nexora-creator-ledgers.json');
const FEED_FILE_PATH = path.resolve(__dirname, '.nexora-feed.json');
const MESSAGES_FILE_PATH = path.resolve(__dirname, '.nexora-messages.json');
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'koney5307@gmail.com').trim().toLowerCase();

const VALID_COUNTRIES = new Set<EligibleCountryCode>([
  'CI', 'ML', 'GH', 'SN', 'CM', 'MA', 'NG', 'GN',
  'FR', 'ES', 'IT', 'DE', 'CA', 'US', 'BR',
]);

const CATEGORY_LABELS: Record<OwnerRevenueCategory, string> = {
  ads: 'Publicités',
  subscriptions: 'Abonnements',
  live_gifts: 'Cadeaux LIVE',
  shop: 'Boutique',
};

const COUNTRY_CURRENCY: Record<EligibleCountryCode, string> = {
  CI: 'XOF',
  ML: 'XOF',
  SN: 'XOF',
  GH: 'GHS',
  CM: 'XAF',
  MA: 'MAD',
  NG: 'NGN',
  GN: 'GNF',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  DE: 'EUR',
  CA: 'CAD',
  US: 'USD',
  BR: 'BRL',
};

let cachedLedger: OwnerLedgerState = loadJsonFromDisk(
  LEDGER_FILE_PATH,
  structuredClone(DEFAULT_OWNER_LEDGER)
);
let cachedCreatorLedgers: Record<string, CreatorEarningsState> = loadJsonFromDisk(
  CREATOR_LEDGERS_PATH,
  {}
);
let cachedFeed: VideoPost[] = loadJsonFromDisk(
  FEED_FILE_PATH,
  structuredClone(INITIAL_VIDEOS)
);
let cachedMessages: MessageThread[] = loadJsonFromDisk(
  MESSAGES_FILE_PATH,
  structuredClone(INITIAL_MESSAGES)
);

function loadJsonFromDisk<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(raw) as T;
    }
  } catch {
    // Fallback to default
  }
  return fallback;
}

function saveLedgerToDisk(ledger: OwnerLedgerState): void {
  cachedLedger = ledger;
  try {
    fs.writeFileSync(LEDGER_FILE_PATH, JSON.stringify(ledger, null, 2), 'utf-8');
  } catch {
    // Keep cached in memory if disk is read-only
  }
}

function saveCreatorLedgersToDisk(
  map: Record<string, CreatorEarningsState>
): void {
  cachedCreatorLedgers = map;
  try {
    fs.writeFileSync(
      CREATOR_LEDGERS_PATH,
      JSON.stringify(map, null, 2),
      'utf-8'
    );
  } catch {
    // Keep in memory
  }
}

function saveFeedToDisk(feed: VideoPost[]): void {
  cachedFeed = feed;
  try {
    fs.writeFileSync(FEED_FILE_PATH, JSON.stringify(feed, null, 2), 'utf-8');
  } catch {
    // Keep in memory
  }
}

function saveMessagesToDisk(threads: MessageThread[]): void {
  cachedMessages = threads;
  try {
    fs.writeFileSync(
      MESSAGES_FILE_PATH,
      JSON.stringify(threads, null, 2),
      'utf-8'
    );
  } catch {
    // Keep in memory
  }
}

function normalizeCreatorHandle(raw?: string): string {
  const cleaned = (raw || '@createur').trim().toLowerCase();
  return cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
}

function buildDefaultCreatorLedger(
  rawHandle: string,
  creatorName?: string,
  countryCode: EligibleCountryCode = 'CI'
): CreatorEarningsState {
  const key = normalizeCreatorHandle(rawHandle);
  return {
    creatorHandle: key,
    creatorName: creatorName || key,
    countryCode,
    balanceUsd: 0,
    videoRewardsUsd: 0,
    giftsReceivedUsd: 0,
    history: [],
  };
}

function getCreatorLedgerReadOnly(
  rawHandle: string,
  creatorName?: string,
  countryCode: EligibleCountryCode = 'CI'
): CreatorEarningsState {
  const key = normalizeCreatorHandle(rawHandle);
  if (cachedCreatorLedgers[key]) {
    return cachedCreatorLedgers[key];
  }
  return buildDefaultCreatorLedger(key, creatorName, countryCode);
}

function maskAccountString(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `**** ${digits.slice(-4)}`;
  }
  const trimmed = raw.trim();
  if (trimmed.length > 4) {
    return `**** ${trimmed.slice(-4)}`;
  }
  return '****';
}

function isOwnerAuthorized(req: express.Request): boolean {
  const headerEmail = req.header('x-nexora-owner-email')?.trim().toLowerCase();
  return headerEmail === OWNER_EMAIL;
}

function formatNowFr(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timePart = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

function getConfiguredProviders() {
  const hasCinetPay = Boolean(
    process.env.CINETPAY_API_KEY?.trim() && process.env.CINETPAY_SITE_ID?.trim()
  );
  const hasPaystack = Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
  const hasStripe = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  return {
    cinetpay: hasCinetPay,
    paystack: hasPaystack,
    stripe: hasStripe,
    hasAnyLiveGateway: hasCinetPay || hasPaystack || hasStripe,
  };
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '50mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'NEXORA',
      gateways: getConfiguredProviders(),
    });
  });

  // Check whether the published public URL is live (200) or unpublished (404)
  app.get('/api/install-target', async (req, res) => {
    const host = (req.get('host') || '').toLowerCase();
    const isDevHost = /^ais-dev-[a-z0-9.-]+\.run\.app$/.test(host);
    if (!isDevHost) {
      return res.json({ published: true, isDevHost: false });
    }
    const publicHost = host.replace(/^ais-dev-/, 'ais-pre-');
    try {
      const probe = await fetch(`https://${publicHost}/`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(2000),
      });
      return res.json({
        published: probe.ok,
        isDevHost: true,
        publicOrigin: `https://${publicHost}`,
      });
    } catch {
      return res.json({
        published: false,
        isDevHost: true,
        publicOrigin: `https://${publicHost}`,
      });
    }
  });

  // Shared Video Feed endpoints (persisted on server across devices/sessions)
  app.get('/api/feed', (_req, res) => {
    return res.json(cachedFeed);
  });

  app.post('/api/feed', (req, res) => {
    const body = req.body ?? {};
    const newVideo: VideoPost = {
      id: typeof body.id === 'string' && body.id ? body.id : `vid-${Date.now()}`,
      authorName:
        typeof body.authorName === 'string' && body.authorName.trim()
          ? body.authorName.trim().slice(0, 80)
          : 'NEXORA',
      authorHandle:
        typeof body.authorHandle === 'string' && body.authorHandle.trim()
          ? body.authorHandle.trim().slice(0, 60)
          : '@comtenu1234',
      isOwner: Boolean(body.isOwner),
      isFollowed: false,
      isLive: Boolean(body.isLive),
      liveViewers: body.isLive ? Number(body.liveViewers) || 1 : undefined,
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
      videoDataUrl:
        typeof body.videoDataUrl === 'string' ? body.videoDataUrl : undefined,
      svgMarkup: typeof body.svgMarkup === 'string' ? body.svgMarkup : undefined,
      textOverlay:
        typeof body.textOverlay === 'string' ? body.textOverlay : undefined,
      durationSec: Number(body.durationSec) || 60,
      categories: Array.isArray(body.categories)
        ? body.categories
        : ['Pour toi', 'Communauté'],
      isFriendPost: true,
      description:
        typeof body.description === 'string'
          ? body.description.slice(0, 500)
          : '',
      musicTitle:
        typeof body.musicTitle === 'string'
          ? body.musicTitle.slice(0, 140)
          : 'Son original · NEXORA',
      likesCount: Number(body.likesCount) || 0,
      commentsCount: 0,
      bookmarksCount: 0,
      sharesCount: 0,
      viewsCount: Number(body.viewsCount) || 0,
      isLiked: false,
      isBookmarked: false,
      comments: [],
      countryCode: VALID_COUNTRIES.has(body.countryCode)
        ? body.countryCode
        : 'CI',
    };

    const nextFeed = [newVideo, ...cachedFeed];
    saveFeedToDisk(nextFeed);
    return res.json(newVideo);
  });

  app.post('/api/feed/:id/like', (req, res) => {
    const id = req.params.id;
    const liked = Boolean(req.body?.liked);
    let updatedVideo: VideoPost | null = null;
    const nextFeed = cachedFeed.map((v) => {
      if (v.id !== id) return v;
      updatedVideo = {
        ...v,
        isLiked: liked,
        likesCount: Math.max(0, v.likesCount + (liked ? 1 : -1)),
      };
      return updatedVideo;
    });
    if (!updatedVideo) {
      return res.status(404).json({ error: 'Vidéo introuvable.' });
    }
    saveFeedToDisk(nextFeed);
    return res.json(updatedVideo);
  });

  app.post('/api/feed/:id/comment', (req, res) => {
    const id = req.params.id;
    const text =
      typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 400) : '';
    const authorHandle =
      typeof req.body?.authorHandle === 'string' && req.body.authorHandle.trim()
        ? req.body.authorHandle.trim().slice(0, 60)
        : '@comtenu1234';
    if (!text) {
      return res.status(400).json({ error: 'Commentaire vide.' });
    }
    let updatedVideo: VideoPost | null = null;
    const nextFeed = cachedFeed.map((v) => {
      if (v.id !== id) return v;
      updatedVideo = {
        ...v,
        commentsCount: v.commentsCount + 1,
        comments: [
          {
            id: `c-${Date.now()}`,
            authorHandle,
            text,
            timeAgo: 'à l’instant',
            likes: 0,
          },
          ...v.comments,
        ],
      };
      return updatedVideo;
    });
    if (!updatedVideo) {
      return res.status(404).json({ error: 'Vidéo introuvable.' });
    }
    saveFeedToDisk(nextFeed);
    return res.json(updatedVideo);
  });

  app.post('/api/feed/:id/share', (req, res) => {
    const id = req.params.id;
    let updatedVideo: VideoPost | null = null;
    const nextFeed = cachedFeed.map((v) => {
      if (v.id !== id) return v;
      updatedVideo = { ...v, sharesCount: v.sharesCount + 1 };
      return updatedVideo;
    });
    if (!updatedVideo) {
      return res.status(404).json({ error: 'Vidéo introuvable.' });
    }
    saveFeedToDisk(nextFeed);
    return res.json(updatedVideo);
  });

  app.post('/api/feed/:id/bookmark', (req, res) => {
    const id = req.params.id;
    const bookmarked = Boolean(req.body?.bookmarked);
    let updatedVideo: VideoPost | null = null;
    const nextFeed = cachedFeed.map((v) => {
      if (v.id !== id) return v;
      updatedVideo = {
        ...v,
        isBookmarked: bookmarked,
        bookmarksCount: Math.max(0, v.bookmarksCount + (bookmarked ? 1 : -1)),
      };
      return updatedVideo;
    });
    if (!updatedVideo) {
      return res.status(404).json({ error: 'Vidéo introuvable.' });
    }
    saveFeedToDisk(nextFeed);
    return res.json(updatedVideo);
  });

  app.post('/api/feed/:id/follow', (req, res) => {
    const id = req.params.id;
    const followed = Boolean(req.body?.followed);
    let updatedVideo: VideoPost | null = null;
    const nextFeed = cachedFeed.map((v) => {
      if (v.id !== id) return v;
      updatedVideo = { ...v, isFollowed: followed };
      return updatedVideo;
    });
    if (!updatedVideo) {
      return res.status(404).json({ error: 'Vidéo introuvable.' });
    }
    saveFeedToDisk(nextFeed);
    return res.json(updatedVideo);
  });

  app.post('/api/feed/:id/view', (req, res) => {
    const id = req.params.id;
    let updatedVideo: VideoPost | null = null;
    const nextFeed = cachedFeed.map((v) => {
      if (v.id !== id) return v;
      updatedVideo = { ...v, viewsCount: v.viewsCount + 1 };
      return updatedVideo;
    });
    if (!updatedVideo) {
      return res.status(404).json({ error: 'Vidéo introuvable.' });
    }
    saveFeedToDisk(nextFeed);
    return res.json(updatedVideo);
  });

  // Persisted Messages endpoints
  app.get('/api/messages', (_req, res) => {
    return res.json(cachedMessages);
  });

  app.post('/api/messages/:threadId/read', (req, res) => {
    const threadId = req.params.threadId;
    let found = false;
    const nextThreads = cachedMessages.map((t) => {
      if (t.id !== threadId) return t;
      found = true;
      return { ...t, unreadCount: 0 };
    });
    if (!found) {
      return res.status(404).json({ error: 'Conversation introuvable.' });
    }
    saveMessagesToDisk(nextThreads);
    return res.json(nextThreads);
  });

  app.post('/api/messages/:threadId', (req, res) => {
    const threadId = req.params.threadId;
    const text =
      typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 600) : '';
    if (!text) {
      return res.status(400).json({ error: 'Message vide.' });
    }
    const now = new Date();
    const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    let found = false;
    const nextThreads = cachedMessages.map((t) => {
      if (t.id !== threadId) return t;
      found = true;
      return {
        ...t,
        lastMessage: text,
        timeAgo: 'à l’instant',
        unreadCount: 0,
        messages: [
          ...t.messages,
          { id: `m-${Date.now()}`, sender: 'me' as const, text, time: timeLabel },
        ],
      };
    });
    if (!found) {
      return res.status(404).json({ error: 'Conversation introuvable.' });
    }
    saveMessagesToDisk(nextThreads);
    return res.json(nextThreads);
  });

  // Payment Gateway Status & Real/Demo Checkout
  app.get('/api/payments/status', (_req, res) => {
    return res.json(getConfiguredProviders());
  });

  app.post('/api/payments/checkout', async (req, res) => {
    const payerName =
      typeof req.body?.payerName === 'string' && req.body.payerName.trim()
        ? req.body.payerName.trim().slice(0, 80)
        : 'Utilisateur NEXORA';
    const rawCountry = req.body?.countryCode as EligibleCountryCode;
    if (!VALID_COUNTRIES.has(rawCountry)) {
      return res.status(400).json({ error: 'Pays non éligible.' });
    }
    const category = req.body?.category as OwnerRevenueCategory;
    if (!CATEGORY_LABELS[category]) {
      return res.status(400).json({ error: 'Catégorie de gain invalide.' });
    }
    const paymentMethodName =
      typeof req.body?.paymentMethodName === 'string' &&
      req.body.paymentMethodName.trim()
        ? req.body.paymentMethodName.trim().slice(0, 60)
        : 'Paiement mobile';
    const amountUsd = Number(req.body?.amountUsd);
    const originalAmount = Number(req.body?.originalAmount);
    const originalCurrencySymbol =
      typeof req.body?.originalCurrencySymbol === 'string'
        ? req.body.originalCurrencySymbol.slice(0, 12)
        : '$';
    const payerPhoneOrRef =
      typeof req.body?.payerAccount === 'string'
        ? req.body.payerAccount.trim().slice(0, 80)
        : '';

    if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 50000) {
      return res.status(400).json({ error: 'Montant invalide.' });
    }

    const currencyCode = COUNTRY_CURRENCY[rawCountry] || 'USD';
    const appOrigin =
      process.env.APP_URL ||
      `${req.protocol}://${req.get('host')}`;

    // Attempt real live payment gateway if configured in Secrets
    const cinetPayKey = process.env.CINETPAY_API_KEY?.trim();
    const cinetPaySiteId = process.env.CINETPAY_SITE_ID?.trim();
    if (
      cinetPayKey &&
      cinetPaySiteId &&
      ['CI', 'ML', 'SN', 'CM', 'GN'].includes(rawCountry)
    ) {
      try {
        const txId = `NEX-${Date.now()}`;
        const roundedLocal = Math.max(
          100,
          Math.round((Number.isFinite(originalAmount) ? originalAmount : amountUsd * 615) / 5) * 5
        );
        const cpRes = await fetch('https://api-checkout.cinetpay.com/v2/payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apikey: cinetPayKey,
            site_id: cinetPaySiteId,
            transaction_id: txId,
            amount: roundedLocal,
            currency: currencyCode,
            description: `NEXORA - ${CATEGORY_LABELS[category]}`,
            customer_name: payerName,
            customer_phone_number: payerPhoneOrRef || undefined,
            notify_url: `${appOrigin}/api/health`,
            return_url: `${appOrigin}/?payment=success`,
            channels: 'ALL',
          }),
        });
        const cpData = (await cpRes.json().catch(() => null)) as {
          code?: string;
          data?: { payment_url?: string };
          message?: string;
        } | null;
        if (cpData?.data?.payment_url) {
          return res.json({
            ok: true,
            mode: 'live',
            provider: 'CinetPay',
            checkoutUrl: cpData.data.payment_url,
            transactionId: txId,
          });
        }
      } catch {
        // Fall through if gateway unreachable
      }
    }

    const paystackKey = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (paystackKey && ['NG', 'GH'].includes(rawCountry)) {
      try {
        const amountMinor = Math.round(
          (Number.isFinite(originalAmount) ? originalAmount : amountUsd * 1550) * 100
        );
        const psRes = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: OWNER_EMAIL,
            amount: amountMinor,
            currency: currencyCode,
            callback_url: `${appOrigin}/?payment=success`,
            metadata: {
              payerName,
              category,
              paymentMethodName,
            },
          }),
        });
        const psData = (await psRes.json().catch(() => null)) as {
          status?: boolean;
          data?: { authorization_url?: string; reference?: string };
        } | null;
        if (psData?.status && psData.data?.authorization_url) {
          return res.json({
            ok: true,
            mode: 'live',
            provider: 'Paystack',
            checkoutUrl: psData.data.authorization_url,
            transactionId: psData.data.reference,
          });
        }
      } catch {
        // Fall through
      }
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (
      stripeKey &&
      ['FR', 'ES', 'IT', 'DE', 'CA', 'US', 'BR', 'MA'].includes(rawCountry)
    ) {
      try {
        const unitAmount = Math.round(
          (Number.isFinite(originalAmount) ? originalAmount : amountUsd) * 100
        );
        const params = new URLSearchParams({
          mode: 'payment',
          success_url: `${appOrigin}/?payment=success`,
          cancel_url: `${appOrigin}/?payment=cancelled`,
          'line_items[0][price_data][currency]': currencyCode.toLowerCase(),
          'line_items[0][price_data][product_data][name]': `NEXORA · ${CATEGORY_LABELS[category]}`,
          'line_items[0][price_data][unit_amount]': String(Math.max(50, unitAmount)),
          'line_items[0][quantity]': '1',
        });
        const stRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        const stData = (await stRes.json().catch(() => null)) as {
          id?: string;
          url?: string;
        } | null;
        if (stData?.url) {
          return res.json({
            ok: true,
            mode: 'live',
            provider: 'Stripe',
            checkoutUrl: stData.url,
            transactionId: stData.id,
          });
        }
      } catch {
        // Fall through
      }
    }

    // Demo ledger mode (when merchant gateway keys are not configured)
    const roundedUsd = Math.round(amountUsd * 100) / 100;
    const maskedRef = payerPhoneOrRef
      ? ` (${maskAccountString(payerPhoneOrRef)})`
      : '';

    const updated: OwnerLedgerState = {
      ...cachedLedger,
      totalBalanceUsd:
        Math.round((cachedLedger.totalBalanceUsd + roundedUsd) * 100) / 100,
      breakdownUsd: {
        ...cachedLedger.breakdownUsd,
        [category]:
          Math.round((cachedLedger.breakdownUsd[category] + roundedUsd) * 100) /
          100,
      },
      history: [
        {
          id: `oh-${Date.now()}`,
          date: formatNowFr(),
          payerName: `${payerName}${maskedRef}`,
          category,
          categoryLabel: CATEGORY_LABELS[category],
          amountUsd: roundedUsd,
          originalAmount:
            Number.isFinite(originalAmount) && originalAmount > 0
              ? originalAmount
              : roundedUsd,
          originalCurrencySymbol,
          paymentMethodName,
          countryCode: rawCountry,
          kind: 'incoming',
        },
        ...cachedLedger.history,
      ],
    };

    saveLedgerToDisk(updated);
    if (isOwnerAuthorized(req)) {
      return res.json({ ok: true, mode: 'demo', ledger: updated });
    }
    return res.json({ ok: true, mode: 'demo', paidUsd: roundedUsd });
  });

  // Owner authentication check
  app.post('/api/auth/owner-login', (req, res) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    if (!email || email !== OWNER_EMAIL) {
      return res.status(403).json({
        error: 'Accès refusé : cet espace est réservé au propriétaire.',
      });
    }
    return res.json({
      ok: true,
      ownerName: cachedLedger.config.ownerName,
      countryCode: cachedLedger.config.ownerCountryCode,
    });
  });

  // Owner earnings ledger (restricted to owner only)
  app.get('/api/owner/ledger', (req, res) => {
    if (!isOwnerAuthorized(req)) {
      return res
        .status(403)
        .json({ error: 'Accès réservé au propriétaire.' });
    }
    return res.json(cachedLedger);
  });

  app.post('/api/owner/connect', (req, res) => {
    if (!isOwnerAuthorized(req)) {
      return res
        .status(403)
        .json({ error: 'Accès réservé au propriétaire.' });
    }
    const ownerName =
      typeof req.body?.ownerName === 'string' && req.body.ownerName.trim()
        ? req.body.ownerName.trim().slice(0, 80)
        : cachedLedger.config.ownerName;

    const rawCountry = req.body?.ownerCountryCode as EligibleCountryCode;
    const ownerCountryCode = VALID_COUNTRIES.has(rawCountry)
      ? rawCountry
      : cachedLedger.config.ownerCountryCode;

    const rawAccounts =
      req.body?.payoutAccounts && typeof req.body.payoutAccounts === 'object'
        ? (req.body.payoutAccounts as Record<string, unknown>)
        : {};

    const cleanedAccounts: Record<string, string> = {
      ...cachedLedger.config.payoutAccounts,
    };
    for (const [k, v] of Object.entries(rawAccounts)) {
      if (typeof v === 'string') {
        const trimmed = v.trim().slice(0, 120);
        if (trimmed) {
          cleanedAccounts[k] = trimmed;
        } else {
          delete cleanedAccounts[k];
        }
      }
    }

    const updated: OwnerLedgerState = {
      ...cachedLedger,
      config: {
        ownerName,
        ownerCountryCode,
        payoutAccounts: cleanedAccounts,
      },
    };
    saveLedgerToDisk(updated);
    return res.json(updated);
  });

  app.post('/api/owner/pay', (req, res) => {
    const payerName =
      typeof req.body?.payerName === 'string' && req.body.payerName.trim()
        ? req.body.payerName.trim().slice(0, 80)
        : 'Utilisateur NEXORA';

    const rawCountry = req.body?.countryCode as EligibleCountryCode;
    if (!VALID_COUNTRIES.has(rawCountry)) {
      return res.status(400).json({ error: 'Pays non éligible.' });
    }

    const category = req.body?.category as OwnerRevenueCategory;
    if (!CATEGORY_LABELS[category]) {
      return res.status(400).json({ error: 'Catégorie de gain invalide.' });
    }

    const paymentMethodName =
      typeof req.body?.paymentMethodName === 'string' &&
      req.body.paymentMethodName.trim()
        ? req.body.paymentMethodName.trim().slice(0, 60)
        : 'Paiement mobile';

    const amountUsd = Number(req.body?.amountUsd);
    const originalAmount = Number(req.body?.originalAmount);
    const originalCurrencySymbol =
      typeof req.body?.originalCurrencySymbol === 'string'
        ? req.body.originalCurrencySymbol.slice(0, 12)
        : '$';

    if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 50000) {
      return res.status(400).json({ error: 'Montant invalide.' });
    }

    const roundedUsd = Math.round(amountUsd * 100) / 100;

    const updated: OwnerLedgerState = {
      ...cachedLedger,
      totalBalanceUsd:
        Math.round((cachedLedger.totalBalanceUsd + roundedUsd) * 100) / 100,
      breakdownUsd: {
        ...cachedLedger.breakdownUsd,
        [category]:
          Math.round((cachedLedger.breakdownUsd[category] + roundedUsd) * 100) /
          100,
      },
      history: [
        {
          id: `oh-${Date.now()}`,
          date: formatNowFr(),
          payerName,
          category,
          categoryLabel: CATEGORY_LABELS[category],
          amountUsd: roundedUsd,
          originalAmount:
            Number.isFinite(originalAmount) && originalAmount > 0
              ? originalAmount
              : roundedUsd,
          originalCurrencySymbol,
          paymentMethodName,
          countryCode: rawCountry,
          kind: 'incoming',
        },
        ...cachedLedger.history,
      ],
    };

    saveLedgerToDisk(updated);
    if (isOwnerAuthorized(req)) {
      return res.json({ ok: true, ledger: updated });
    }
    return res.json({ ok: true, paidUsd: roundedUsd });
  });

  app.post('/api/owner/withdraw', (req, res) => {
    if (!isOwnerAuthorized(req)) {
      return res
        .status(403)
        .json({ error: 'Accès réservé au propriétaire.' });
    }
    const amountUsd = Number(req.body?.amountUsd);
    const paymentMethodName =
      typeof req.body?.paymentMethodName === 'string' &&
      req.body.paymentMethodName.trim()
        ? req.body.paymentMethodName.trim().slice(0, 60)
        : 'Orange Money';
    const destinationAccount =
      typeof req.body?.destinationAccount === 'string' &&
      req.body.destinationAccount.trim()
        ? req.body.destinationAccount.trim().slice(0, 100)
        : '';

    if (!destinationAccount) {
      return res.status(400).json({
        error:
          'Veuillez d’abord renseigner votre numéro ou compte dans Connecter mes paiements.',
      });
    }

    if (
      !Number.isFinite(amountUsd) ||
      amountUsd <= 0 ||
      amountUsd > cachedLedger.totalBalanceUsd + 0.01
    ) {
      return res.status(400).json({
        error: 'Montant de retrait supérieur au solde disponible.',
      });
    }

    const withdrawUsd = Math.min(
      cachedLedger.totalBalanceUsd,
      Math.round(amountUsd * 100) / 100
    );
    const remainingUsd = Math.max(
      0,
      Math.round((cachedLedger.totalBalanceUsd - withdrawUsd) * 100) / 100
    );

    const originalAmount = Number(req.body?.originalAmount) || withdrawUsd;
    const originalCurrencySymbol =
      typeof req.body?.originalCurrencySymbol === 'string'
        ? req.body.originalCurrencySymbol.slice(0, 12)
        : '$';

    const maskedAccount = maskAccountString(destinationAccount);

    const updated: OwnerLedgerState = {
      ...cachedLedger,
      totalBalanceUsd: remainingUsd,
      history: [
        {
          id: `ow-${Date.now()}`,
          date: formatNowFr(),
          payerName: `${cachedLedger.config.ownerName} (Retrait)`,
          category: 'withdrawal',
          categoryLabel: 'Retrait propriétaire',
          amountUsd: withdrawUsd,
          originalAmount,
          originalCurrencySymbol,
          paymentMethodName,
          countryCode: cachedLedger.config.ownerCountryCode,
          kind: 'withdrawal',
          destinationAccount: maskedAccount,
        },
        ...cachedLedger.history,
      ],
    };

    saveLedgerToDisk(updated);
    return res.json(updated);
  });

  // Isolated per-creator earnings endpoints (each creator sees ONLY their own ledger)
  app.get('/api/creator/ledger', (req, res) => {
    const rawHandle =
      typeof req.query?.handle === 'string' ? req.query.handle : '@createur';
    const creatorName =
      typeof req.query?.name === 'string' ? req.query.name : undefined;
    const rawCountry = req.query?.countryCode as EligibleCountryCode;
    const countryCode = VALID_COUNTRIES.has(rawCountry) ? rawCountry : 'CI';

    const ledger = getCreatorLedgerReadOnly(rawHandle, creatorName, countryCode);
    return res.json(ledger);
  });

  app.post('/api/creator/earn', (req, res) => {
    const rawHandle =
      typeof req.body?.handle === 'string' ? req.body.handle : '@createur';
    const creatorName =
      typeof req.body?.creatorName === 'string'
        ? req.body.creatorName
        : undefined;
    const rawCountry = req.body?.countryCode as EligibleCountryCode;
    const countryCode = VALID_COUNTRIES.has(rawCountry) ? rawCountry : 'CI';
    const amountUsd = Number(req.body?.amountUsd);
    const sourceType =
      req.body?.sourceType === 'gift' ? 'gift' : 'video_reward';
    const sourceLabel =
      typeof req.body?.sourceLabel === 'string' && req.body.sourceLabel.trim()
        ? req.body.sourceLabel.trim().slice(0, 80)
        : sourceType === 'gift'
          ? 'Cadeau reçu'
          : 'Récompense vidéos (+1 min)';

    if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 10000) {
      return res.status(400).json({ error: 'Montant invalide.' });
    }

    const current = getCreatorLedgerReadOnly(rawHandle, creatorName, countryCode);
    const roundedUsd = Math.round(amountUsd * 100) / 100;
    const updated: CreatorEarningsState = {
      ...current,
      creatorName: creatorName || current.creatorName,
      countryCode,
      balanceUsd: Math.round((current.balanceUsd + roundedUsd) * 100) / 100,
      videoRewardsUsd:
        sourceType === 'video_reward'
          ? Math.round((current.videoRewardsUsd + roundedUsd) * 100) / 100
          : current.videoRewardsUsd,
      giftsReceivedUsd:
        sourceType === 'gift'
          ? Math.round((current.giftsReceivedUsd + roundedUsd) * 100) / 100
          : current.giftsReceivedUsd,
      history: [
        {
          id: `cr-${Date.now()}`,
          date: formatNowFr(),
          sourceLabel,
          amountUsd: roundedUsd,
          paymentMethodName: 'Solde créateur',
          kind: 'earning',
        },
        ...current.history,
      ],
    };

    cachedCreatorLedgers[updated.creatorHandle] = updated;
    saveCreatorLedgersToDisk(cachedCreatorLedgers);
    return res.json(updated);
  });

  app.post('/api/creator/withdraw', (req, res) => {
    const rawHandle =
      typeof req.body?.handle === 'string' ? req.body.handle : '@createur';
    const creatorName =
      typeof req.body?.creatorName === 'string'
        ? req.body.creatorName
        : undefined;
    const rawCountry = req.body?.countryCode as EligibleCountryCode;
    const countryCode = VALID_COUNTRIES.has(rawCountry) ? rawCountry : 'CI';
    const amountUsd = Number(req.body?.amountUsd);
    const paymentMethodName =
      typeof req.body?.paymentMethodName === 'string' &&
      req.body.paymentMethodName.trim()
        ? req.body.paymentMethodName.trim().slice(0, 60)
        : 'Orange Money';
    const destinationAccount =
      typeof req.body?.destinationAccount === 'string' &&
      req.body.destinationAccount.trim()
        ? req.body.destinationAccount.trim().slice(0, 100)
        : '';

    if (!destinationAccount) {
      return res.status(400).json({
        error: 'Veuillez renseigner votre numéro ou compte de retrait.',
      });
    }

    const current = getCreatorLedgerReadOnly(rawHandle, creatorName, countryCode);
    if (
      !Number.isFinite(amountUsd) ||
      amountUsd <= 0 ||
      amountUsd > current.balanceUsd + 0.01
    ) {
      return res.status(400).json({
        error: 'Montant de retrait supérieur à votre solde disponible.',
      });
    }

    const withdrawUsd = Math.min(
      current.balanceUsd,
      Math.round(amountUsd * 100) / 100
    );
    const maskedAccount = maskAccountString(destinationAccount);

    const updated: CreatorEarningsState = {
      ...current,
      countryCode,
      balanceUsd: Math.max(
        0,
        Math.round((current.balanceUsd - withdrawUsd) * 100) / 100
      ),
      payoutAccountMasked: maskedAccount,
      payoutMethodName: paymentMethodName,
      history: [
        {
          id: `crw-${Date.now()}`,
          date: formatNowFr(),
          sourceLabel: `Retrait ${paymentMethodName}`,
          amountUsd: withdrawUsd,
          paymentMethodName,
          destinationMasked: maskedAccount,
          kind: 'withdrawal',
        },
        ...current.history,
      ],
    };

    cachedCreatorLedgers[updated.creatorHandle] = updated;
    saveCreatorLedgersToDisk(cachedCreatorLedgers);
    return res.json(updated);
  });

  // Server-side Nano Banana 3 layered SVG generation (v1beta dedicated client)
  app.post('/api/layers/generate', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(400).json({
        error:
          'Clé API Gemini requise pour générer des calques IA. Configurez une clé payante dans Settings > Secrets.',
      });
    }

    const promptText =
      typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
    const mimeType =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'image/png';

    if (!promptText && !imageBase64) {
      return res
        .status(400)
        .json({ error: 'Veuillez fournir une description ou une image source.' });
    }

    try {
      const imageBetaAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          timeout: 300_000,
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const inputContent = imageBase64
        ? [
            { type: 'image' as const, mime_type: mimeType, data: imageBase64 },
            {
              type: 'text' as const,
              text:
                promptText ||
                'Décompose cette composition en calques SVG distincts (<g>) avec textes modifiables.',
            },
          ]
        : `Crée un visuel vectoriel SVG structuré en calques <g> distincts (arrière-plan, formes principales, texte modifiable) pour une miniature ou sticker NEXORA : ${promptText}`;

      const interaction = await imageBetaAi.interactions.create({
        model: 'gemini-nano-banana-3',
        input: inputContent,
        generation_config: {
          image_config: { task: 'svg_layering' },
          thinking_level: 'medium',
        },
        store: false,
      });

      let svgContent: string | null = null;
      let previewDataUrl: string | null = null;

      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (
              block.type === 'image' &&
              block.data &&
              block.mime_type === 'image/svg+xml'
            ) {
              svgContent = Buffer.from(block.data, 'base64').toString('utf-8');
            } else if (block.type === 'image' && block.data) {
              const mType = block.mime_type || 'image/png';
              previewDataUrl = `data:${mType};base64,${block.data}`;
            }
          }
        }
      }

      if (!svgContent) {
        return res.status(502).json({
          error:
            'Aucun calque SVG retourné par le modèle. Vérifiez votre clé API payante dans Settings > Secrets.',
        });
      }

      return res.json({ svg: svgContent, previewDataUrl });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erreur lors de la génération SVG';
      const status =
        message.includes('403') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 500;
      return res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    process.env.RENDER === 'true' ||
    process.env.npm_lifecycle_event === 'start';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          } else if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('/{*splat}', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXORA server running at http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
