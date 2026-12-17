import React, { useEffect, useState } from 'react';
import {
  Award,
  Globe,
  Home,
  MessageCircle,
  Plus,
  Sparkles,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AppTab,
  CreateMode,
  CreatorEarningsState,
  DraftPost,
  EligibleCountryCode,
  HomeFeedTab,
  MessageThread,
  OwnerConfig,
  OwnerLedgerState,
  OwnerRevenueCategory,
  UserProfile,
  UserRole,
  VideoPost,
} from './types/nexora';
import {
  DEFAULT_USER_PROFILE,
  INITIAL_DRAFTS,
  INITIAL_MESSAGES,
  INITIAL_VIDEOS,
} from './data/initialFeed';
import { DEFAULT_OWNER_LEDGER } from './data/ownerDefaults';
import { getCountryByCode } from './data/countriesAndPayments';
import { RegistrationModal } from './components/RegistrationModal';
import { BottomNavBar } from './components/BottomNavBar';
import { HomeFeedView } from './components/HomeFeedView';
import { ProfileView } from './components/ProfileView';
import { StudioView } from './components/StudioView';
import { MonetizationView } from './components/MonetizationView';
import { CreateView } from './components/CreateView';
import { MessagesView } from './components/MessagesView';
import { PaymentsView } from './components/PaymentsView';
import { OwnerEarningsView } from './components/OwnerEarningsView';
import { OwnerConnectPaymentsView } from './components/OwnerConnectPaymentsView';
import { CreatorEarningsView } from './components/CreatorEarningsView';
import { CheckoutResult, UserPaymentModal } from './components/UserPaymentModal';
import { NexoraWordmark } from './components/NexoraLogo';
import {
  AndroidDirectInstallBanner,
  PWAInstallButton,
} from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const STORAGE_KEYS = {
  profile: 'nexora_profile_v3',
  videos: 'nexora_videos_v3',
  drafts: 'nexora_drafts_v3',
  messages: 'nexora_messages_v3',
  ownerLedger: 'nexora_owner_ledger_v3',
  ownerEmail: 'nexora_owner_email_v3',
};

function buildDefaultCreatorLedger(
  handle: string,
  name: string,
  countryCode: EligibleCountryCode
): CreatorEarningsState {
  const norm = (handle || '@createur').trim().toLowerCase();
  return {
    creatorHandle: norm,
    creatorName: name || norm,
    countryCode,
    balanceUsd: 0,
    videoRewardsUsd: 0,
    giftsReceivedUsd: 0,
    history: [],
  };
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile>(() => {
    const loaded = loadJson<UserProfile>(STORAGE_KEYS.profile, DEFAULT_USER_PROFILE);
    return {
      ...DEFAULT_USER_PROFILE,
      ...loaded,
      role: loaded.role === 'owner' ? 'owner' : 'creator',
    };
  });
  const [ownerEmail, setOwnerEmail] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.ownerEmail) || '';
    } catch {
      return '';
    }
  });
  const [videos, setVideos] = useState<VideoPost[]>(() =>
    loadJson<VideoPost[]>(STORAGE_KEYS.videos, INITIAL_VIDEOS)
  );
  const [drafts, setDrafts] = useState<DraftPost[]>(() =>
    loadJson<DraftPost[]>(STORAGE_KEYS.drafts, INITIAL_DRAFTS)
  );
  const [threads, setThreads] = useState<MessageThread[]>(() =>
    loadJson<MessageThread[]>(STORAGE_KEYS.messages, INITIAL_MESSAGES)
  );
  const [ownerLedger, setOwnerLedger] = useState<OwnerLedgerState>(() =>
    loadJson<OwnerLedgerState>(STORAGE_KEYS.ownerLedger, DEFAULT_OWNER_LEDGER)
  );
  const [creatorLedger, setCreatorLedger] = useState<CreatorEarningsState>(() =>
    loadJson<CreatorEarningsState>(
      `nexora_creator_ledger_v2_${(DEFAULT_USER_PROFILE.handle || '@createur').toLowerCase()}`,
      buildDefaultCreatorLedger(
        DEFAULT_USER_PROFILE.handle,
        DEFAULT_USER_PROFILE.displayName,
        DEFAULT_USER_PROFILE.countryCode
      )
    )
  );

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [homeFeedTab, setHomeFeedTab] = useState<HomeFeedTab>('Pour toi');
  const [focusedVideoId, setFocusedVideoId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('video');
    } catch {
      return null;
    }
  });
  const [activeDraft, setActiveDraft] = useState<DraftPost | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [userPayModal, setUserPayModal] = useState<{
    open: boolean;
    category: OwnerRevenueCategory;
  }>({ open: false, category: 'live_gifts' });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      if (ownerEmail) {
        localStorage.setItem(STORAGE_KEYS.ownerEmail, ownerEmail);
      } else {
        localStorage.removeItem(STORAGE_KEYS.ownerEmail);
      }
    } catch {
      // Ignore quota errors
    }
  }, [ownerEmail]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.videos, JSON.stringify(videos));
    } catch {
      // Ignore quota errors
    }
  }, [videos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.drafts, JSON.stringify(drafts));
    } catch {
      // Ignore quota errors
    }
  }, [drafts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(threads));
    } catch {
      // Ignore quota errors
    }
  }, [threads]);

  useEffect(() => {
    try {
      if (profile.role === 'owner') {
        localStorage.setItem(STORAGE_KEYS.ownerLedger, JSON.stringify(ownerLedger));
      }
    } catch {
      // Ignore quota errors
    }
  }, [ownerLedger, profile.role]);

  useEffect(() => {
    try {
      const key = `nexora_creator_ledger_v2_${profile.handle.trim().toLowerCase()}`;
      localStorage.setItem(key, JSON.stringify(creatorLedger));
    } catch {
      // Ignore quota errors
    }
  }, [creatorLedger, profile.handle]);

  // Sync owner ledger ONLY when signed in as verified owner
  useEffect(() => {
    if (profile.role !== 'owner' || !ownerEmail) return;
    let active = true;
    fetch('/api/owner/ledger', {
      headers: { 'x-nexora-owner-email': ownerEmail },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: OwnerLedgerState | null) => {
        if (active && data && data.config && typeof data.totalBalanceUsd === 'number') {
          setOwnerLedger(data);
        }
      })
      .catch(() => {
        // Keep localStorage fallback
      });
    return () => {
      active = false;
    };
  }, [profile.role, ownerEmail]);

  // Sync isolated creator ledger ONLY for the current creator handle
  useEffect(() => {
    let active = true;
    const normHandle = profile.handle.trim().toLowerCase();
    const fallback = loadJson<CreatorEarningsState>(
      `nexora_creator_ledger_v2_${normHandle}`,
      buildDefaultCreatorLedger(normHandle, profile.displayName, profile.countryCode)
    );
    setCreatorLedger(fallback);

    const params = new URLSearchParams({
      handle: normHandle,
      name: profile.displayName,
      countryCode: profile.countryCode,
    });
    fetch(`/api/creator/ledger?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CreatorEarningsState | null) => {
        if (active && data && data.creatorHandle === normHandle) {
          setCreatorLedger(data);
        }
      })
      .catch(() => {
        // Keep local fallback
      });

    return () => {
      active = false;
    };
  }, [profile.handle, profile.displayName, profile.countryCode]);

  // Sync shared feed & messages from server
  useEffect(() => {
    let active = true;
    fetch('/api/feed')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: VideoPost[] | null) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setVideos(data);
        }
      })
      .catch(() => {});

    fetch('/api/messages')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MessageThread[] | null) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setThreads(data);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const unreadMessagesCount = threads.reduce((acc, t) => acc + t.unreadCount, 0);
  const activeCountry = getCountryByCode(profile.countryCode);

  const isDarkScreen =
    activeTab === 'home' || activeTab === 'friends' || activeTab === 'create';

  const handleCompleteRegistration = (data: {
    role: UserRole;
    displayName: string;
    handle: string;
    countryCode: EligibleCountryCode;
    is18Plus: boolean;
    ownerEmail?: string;
  }) => {
    const country = getCountryByCode(data.countryCode);
    if (data.role === 'owner' && data.ownerEmail) {
      setOwnerEmail(data.ownerEmail);
    } else {
      setOwnerEmail('');
    }
    setProfile((prev) => ({
      ...prev,
      registered: true,
      role: data.role,
      displayName: data.displayName,
      handle: data.handle,
      countryCode: data.countryCode,
      is18Plus: data.is18Plus,
      preferredPaymentMethodId: country.paymentMethods[0].id,
    }));
    setAccountModalOpen(false);
    if (data.role === 'creator' && (activeTab === 'owner_earnings' || activeTab === 'owner_connect')) {
      setActiveTab('creator_earnings');
    } else if (data.role === 'owner' && activeTab === 'creator_earnings') {
      setActiveTab('owner_earnings');
    }
  };

  const handleToggleLike = (videoId: string) => {
    let delta = 0;
    let nextLikedState = false;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const nextLiked = !v.isLiked;
        nextLikedState = nextLiked;
        delta = nextLiked ? 1 : -1;
        return {
          ...v,
          isLiked: nextLiked,
          likesCount: Math.max(0, v.likesCount + delta),
        };
      })
    );
    setProfile((prev) => ({
      ...prev,
      likesCount: Math.max(0, prev.likesCount + delta),
    }));
    fetch(`/api/feed/${encodeURIComponent(videoId)}/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liked: nextLikedState }),
    }).catch(() => {});
  };

  const handleToggleBookmark = (videoId: string) => {
    let nextBookmarkedState = false;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const nextSaved = !v.isBookmarked;
        nextBookmarkedState = nextSaved;
        return {
          ...v,
          isBookmarked: nextSaved,
          bookmarksCount: Math.max(0, v.bookmarksCount + (nextSaved ? 1 : -1)),
        };
      })
    );
    fetch(`/api/feed/${encodeURIComponent(videoId)}/bookmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookmarked: nextBookmarkedState }),
    }).catch(() => {});
  };

  const handleToggleFollow = (videoId: string) => {
    let delta = 0;
    let nextFollowState = false;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const nextFollow = !v.isFollowed;
        nextFollowState = nextFollow;
        delta = nextFollow ? 1 : -1;
        return { ...v, isFollowed: nextFollow };
      })
    );
    setProfile((prev) => ({
      ...prev,
      followingCount: Math.max(0, prev.followingCount + delta),
    }));
    fetch(`/api/feed/${encodeURIComponent(videoId)}/follow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ followed: nextFollowState }),
    }).catch(() => {});
  };

  const handleAddComment = (videoId: string, text: string) => {
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        return {
          ...v,
          commentsCount: v.commentsCount + 1,
          comments: [
            {
              id: `c-${Date.now()}`,
              authorHandle: profile.handle,
              text,
              timeAgo: 'à l’instant',
              likes: 0,
            },
            ...v.comments,
          ],
        };
      })
    );
    fetch(`/api/feed/${encodeURIComponent(videoId)}/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, authorHandle: profile.handle }),
    }).catch(() => {});
  };

  const handleShareVideo = (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) =>
        v.id === videoId ? { ...v, sharesCount: v.sharesCount + 1 } : v
      )
    );
    fetch(`/api/feed/${encodeURIComponent(videoId)}/share`, {
      method: 'POST',
    }).catch(() => {});
  };

  const handleViewVideo = (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) =>
        v.id === videoId ? { ...v, viewsCount: v.viewsCount + 1 } : v
      )
    );
    setProfile((prev) => ({
      ...prev,
      monthlyViewsCount: prev.monthlyViewsCount + 1,
    }));
    fetch(`/api/feed/${encodeURIComponent(videoId)}/view`, {
      method: 'POST',
    }).catch(() => {});
  };

  const handlePublishPost = (payload: {
    mode: CreateMode;
    description: string;
    musicTitle: string;
    imageUrl?: string;
    videoDataUrl?: string;
    svgMarkup?: string;
    textOverlay?: string;
    durationSec: number;
  }) => {
    const newVideo: VideoPost = {
      id: `vid-${Date.now()}`,
      authorName: profile.displayName,
      authorHandle: profile.handle,
      isOwner: true,
      isFollowed: false,
      isLive: payload.mode === 'LIVE',
      liveViewers: payload.mode === 'LIVE' ? 1 : undefined,
      imageUrl: payload.imageUrl,
      videoDataUrl: payload.videoDataUrl,
      svgMarkup: payload.svgMarkup,
      textOverlay: payload.textOverlay,
      durationSec: payload.durationSec,
      categories:
        payload.mode === 'LIVE'
          ? ['LIVE', 'Pour toi', 'Communauté']
          : ['Pour toi', 'Communauté', 'Suivis'],
      isFriendPost: true,
      description: payload.description,
      musicTitle: payload.musicTitle,
      likesCount: 0,
      commentsCount: 0,
      bookmarksCount: 0,
      sharesCount: 0,
      viewsCount: 0,
      isLiked: false,
      isBookmarked: false,
      comments: [],
      countryCode: profile.countryCode,
    };

    setVideos((prev) => [newVideo, ...prev]);
    fetch('/api/feed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newVideo),
    }).catch(() => {});

    setActiveDraft(null);
    setHomeFeedTab(payload.mode === 'LIVE' ? 'LIVE' : 'Pour toi');
    setActiveTab('home');
  };

  const handleSaveDraft = (draft: Omit<DraftPost, 'id' | 'savedAt'>) => {
    const nextDraft: DraftPost = {
      ...draft,
      id: `draft-${Date.now()}`,
      savedAt: "À l'instant",
    };
    setDrafts((prev) => [nextDraft, ...prev]);
  };

  const handleSendMessage = (threadId: string, text: string) => {
    const now = new Date();
    const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              lastMessage: text,
              timeAgo: 'à l’instant',
              messages: [
                ...t.messages,
                { id: `m-${Date.now()}`, sender: 'me', text, time: timeLabel },
              ],
            }
          : t
      )
    );
    fetch(`/api/messages/${encodeURIComponent(threadId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    }).catch(() => {});
  };

  const handleMarkThreadRead = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
    fetch(`/api/messages/${encodeURIComponent(threadId)}/read`, {
      method: 'POST',
    }).catch(() => {});
  };

  const handleChangeCountry = (code: EligibleCountryCode) => {
    const nextCountry = getCountryByCode(code);
    setProfile((prev) => ({
      ...prev,
      countryCode: code,
      preferredPaymentMethodId: nextCountry.paymentMethods[0].id,
    }));
  };

  const handleSavePaymentAccount = (key: string, accountValue: string) => {
    const methodId = key.split('_').slice(1).join('_');
    setProfile((prev) => ({
      ...prev,
      preferredPaymentMethodId: methodId,
      linkedPaymentAccounts: {
        ...prev.linkedPaymentAccounts,
        [key]: accountValue,
      },
    }));
  };

  const handleExecuteTransaction = (
    methodId: string,
    methodName: string,
    amount: number,
    kind: 'retrait' | 'recharge'
  ) => {
    const accountKey = `${profile.countryCode}_${methodId}`;
    const acct = profile.linkedPaymentAccounts[accountKey] || 'Compte vérifié';
    setProfile((prev) => ({
      ...prev,
      creatorBalanceLocal:
        kind === 'retrait'
          ? Math.max(0, prev.creatorBalanceLocal - amount)
          : prev.creatorBalanceLocal + amount,
      transactions: [
        {
          id: `tx-${Date.now()}`,
          methodName,
          accountLabel: acct,
          amount,
          currencySymbol: activeCountry.currencySymbol,
          kind,
          date: "Aujourd'hui",
          status: 'Confirmé',
        },
        ...prev.transactions,
      ],
    }));
  };

  const handleSaveOwnerConfig = async (nextConfig: OwnerConfig) => {
    if (profile.role !== 'owner' || !ownerEmail) return;
    try {
      const res = await fetch('/api/owner/connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-nexora-owner-email': ownerEmail,
        },
        body: JSON.stringify(nextConfig),
      });
      if (res.ok) {
        const updated = (await res.json()) as OwnerLedgerState;
        setOwnerLedger(updated);
        return;
      }
    } catch {
      // Fallback to local state update
    }
    setOwnerLedger((prev) => ({
      ...prev,
      config: nextConfig,
    }));
  };

  const handlePayToOwner = async (payload: {
    payerName: string;
    payerAccount?: string;
    countryCode: EligibleCountryCode;
    category: OwnerRevenueCategory;
    paymentMethodName: string;
    amountUsd: number;
    originalAmount: number;
    originalCurrencySymbol: string;
  }): Promise<CheckoutResult> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (profile.role === 'owner' && ownerEmail) {
      headers['x-nexora-owner-email'] = ownerEmail;
    }

    const res = await fetch('/api/payments/checkout', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    }).catch(() => null);

    if (res && res.ok) {
      const data = (await res.json()) as {
        ok?: boolean;
        mode?: 'live' | 'demo';
        provider?: string;
        checkoutUrl?: string;
        ledger?: OwnerLedgerState;
      };
      if (data.mode === 'live' && data.checkoutUrl) {
        return {
          mode: 'live',
          provider: data.provider,
          checkoutUrl: data.checkoutUrl,
        };
      }
      if (profile.role === 'owner' && data.ledger) {
        setOwnerLedger(data.ledger);
      }
      return { mode: 'demo' };
    }

    if (res && !res.ok) {
      const errJson = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(errJson?.error || 'Erreur lors du paiement.');
    }

    if (profile.role === 'owner') {
      const labels: Record<OwnerRevenueCategory, string> = {
        ads: 'Publicités',
        subscriptions: 'Abonnements',
        live_gifts: 'Cadeaux LIVE',
        shop: 'Boutique',
      };
      setOwnerLedger((prev) => ({
        ...prev,
        totalBalanceUsd:
          Math.round((prev.totalBalanceUsd + payload.amountUsd) * 100) / 100,
        breakdownUsd: {
          ...prev.breakdownUsd,
          [payload.category]:
            Math.round(
              (prev.breakdownUsd[payload.category] + payload.amountUsd) * 100
            ) / 100,
        },
        history: [
          {
            id: `oh-${Date.now()}`,
            date: "Aujourd'hui",
            payerName: payload.payerName,
            category: payload.category,
            categoryLabel: labels[payload.category],
            amountUsd: payload.amountUsd,
            originalAmount: payload.originalAmount,
            originalCurrencySymbol: payload.originalCurrencySymbol,
            paymentMethodName: payload.paymentMethodName,
            countryCode: payload.countryCode,
            kind: 'incoming',
          },
          ...prev.history,
        ],
      }));
    }
    return { mode: 'demo' };
  };

  const handleOwnerWithdraw = async (payload: {
    methodId: string;
    methodName: string;
    destinationAccount: string;
    amountUsd: number;
    originalAmount: number;
    originalCurrencySymbol: string;
  }) => {
    if (profile.role !== 'owner' || !ownerEmail) {
      throw new Error('Accès réservé au propriétaire.');
    }
    const res = await fetch('/api/owner/withdraw', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-nexora-owner-email': ownerEmail,
      },
      body: JSON.stringify(payload),
    }).catch(() => null);

    if (res && res.ok) {
      const updated = (await res.json()) as OwnerLedgerState;
      setOwnerLedger(updated);
      return;
    }

    if (res && !res.ok) {
      const errJson = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(errJson?.error || 'Erreur lors du retrait.');
    }

    setOwnerLedger((prev) => ({
      ...prev,
      totalBalanceUsd: Math.max(
        0,
        Math.round((prev.totalBalanceUsd - payload.amountUsd) * 100) / 100
      ),
      history: [
        {
          id: `ow-${Date.now()}`,
          date: "Aujourd'hui",
          payerName: `${prev.config.ownerName} (Retrait)`,
          category: 'withdrawal',
          categoryLabel: 'Retrait propriétaire',
          amountUsd: payload.amountUsd,
          originalAmount: payload.originalAmount,
          originalCurrencySymbol: payload.originalCurrencySymbol,
          paymentMethodName: payload.methodName,
          countryCode: prev.config.ownerCountryCode,
          kind: 'withdrawal',
          destinationAccount: payload.destinationAccount,
        },
        ...prev.history,
      ],
    }));
  };

  const handleCreatorWithdraw = async (payload: {
    paymentMethodName: string;
    destinationAccount: string;
    amountUsd: number;
  }) => {
    const res = await fetch('/api/creator/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        handle: profile.handle,
        creatorName: profile.displayName,
        countryCode: profile.countryCode,
        paymentMethodName: payload.paymentMethodName,
        destinationAccount: payload.destinationAccount,
        amountUsd: payload.amountUsd,
      }),
    }).catch(() => null);

    if (res && res.ok) {
      const updated = (await res.json()) as CreatorEarningsState;
      setCreatorLedger(updated);
      return;
    }

    if (res && !res.ok) {
      const errJson = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(errJson?.error || 'Erreur lors du retrait.');
    }

    const digits = payload.destinationAccount.replace(/\D/g, '');
    const masked =
      digits.length >= 4 ? `**** ${digits.slice(-4)}` : '****';

    setCreatorLedger((prev) => ({
      ...prev,
      balanceUsd: Math.max(
        0,
        Math.round((prev.balanceUsd - payload.amountUsd) * 100) / 100
      ),
      payoutAccountMasked: masked,
      payoutMethodName: payload.paymentMethodName,
      history: [
        {
          id: `crw-${Date.now()}`,
          date: "Aujourd'hui",
          sourceLabel: `Retrait ${payload.paymentMethodName}`,
          amountUsd: payload.amountUsd,
          paymentMethodName: payload.paymentMethodName,
          destinationMasked: masked,
          kind: 'withdrawal',
        },
        ...prev.history,
      ],
    }));
  };

  return (
    <div
      className={`min-h-dvh flex ${
        isDarkScreen ? 'bg-black text-white' : 'bg-white text-neutral-950'
      }`}
    >
      {/* Desktop Left Navigation Sidebar (balances 1440px viewport without replacing bottom bar) */}
      <aside
        className={`hidden lg:flex flex-col w-60 shrink-0 border-r h-dvh sticky top-0 p-4 justify-between ${
          isDarkScreen
            ? 'bg-black border-neutral-800 text-white'
            : 'bg-white border-neutral-200 text-neutral-950'
        }`}
      >
        <div className="space-y-6">
          <div className="px-2 pt-1 flex items-center justify-between">
            <NexoraWordmark dark={isDarkScreen} />
          </div>

          <nav className="space-y-1">
            {[
              { id: 'home' as AppTab, label: 'Accueil', icon: Home },
              { id: 'friends' as AppTab, label: 'Amis', icon: Users },
              { id: 'create' as AppTab, label: 'Créer', icon: Plus },
              {
                id: 'messages' as AppTab,
                label: 'Messages',
                icon: MessageCircle,
                badge:
                  unreadMessagesCount > 0
                    ? unreadMessagesCount > 99
                      ? '99+'
                      : String(unreadMessagesCount)
                    : undefined,
              },
              { id: 'profile' as AppTab, label: 'Profil', icon: User },
              { id: 'studio' as AppTab, label: 'NEXORA Studio', icon: Sparkles },
              {
                id: 'monetization' as AppTab,
                label: 'Programme de récompenses',
                icon: Award,
              },
              profile.role === 'owner'
                ? {
                    id: 'owner_earnings' as AppTab,
                    label: 'Mes Gains - Propriétaire',
                    icon: Wallet,
                  }
                : {
                    id: 'creator_earnings' as AppTab,
                    label: 'Mes Gains - Créateur',
                    icon: Wallet,
                  },
            ].map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id ||
                (item.id === 'monetization' && activeTab === 'payments') ||
                (item.id === 'owner_earnings' && activeTab === 'owner_connect');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full h-11 px-3 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#FE2C55] text-white'
                      : isDarkScreen
                        ? 'text-neutral-300 hover:bg-neutral-900'
                        : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-white text-[#FE2C55]'
                          : 'bg-[#FE2C55] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* PWA Install + Active Country Card */}
        <div className="space-y-2.5">
          <PWAInstallButton dark={isDarkScreen} />
          <button
            type="button"
            onClick={() => setActiveTab('monetization')}
            className={`w-full p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
              isDarkScreen
                ? 'bg-neutral-950 border-neutral-800 hover:border-neutral-700'
                : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#FE2C55]" />
                <span>
                  {activeCountry.flag} {activeCountry.name}
                </span>
              </span>
            </div>
            <div
              className={`text-[11px] mt-1 truncate ${
                isDarkScreen ? 'text-neutral-400' : 'text-neutral-500'
              }`}
            >
              {profile.role === 'owner'
                ? 'Propriétaire · NEXORA'
                : `Créateur · ${profile.handle}`}
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="flex-1 min-w-0">
        {(activeTab === 'home' || activeTab === 'friends') && (
          <HomeFeedView
            videos={videos}
            mode={activeTab === 'friends' ? 'friends' : 'home'}
            activeFeedTab={homeFeedTab}
            focusedVideoId={focusedVideoId}
            onConsumeFocusedVideo={() => setFocusedVideoId(null)}
            onChangeFeedTab={setHomeFeedTab}
            onToggleLike={handleToggleLike}
            onToggleBookmark={handleToggleBookmark}
            onToggleFollow={handleToggleFollow}
            onAddComment={handleAddComment}
            onShareVideo={handleShareVideo}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenLiveGift={() =>
              setUserPayModal({ open: true, category: 'live_gifts' })
            }
            onViewVideo={handleViewVideo}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={profile}
            videos={videos}
            drafts={drafts}
            onOpenStudio={() => setActiveTab('studio')}
            onOpenRewards={() => setActiveTab('monetization')}
            onOpenOwnerEarnings={() => setActiveTab('owner_earnings')}
            onOpenCreatorEarnings={() => setActiveTab('creator_earnings')}
            onSwitchAccount={() => setAccountModalOpen(true)}
            onChangeCountry={handleChangeCountry}
            onSelectVideo={(videoId) => {
              setFocusedVideoId(videoId);
              setHomeFeedTab('Pour toi');
              setActiveTab('home');
            }}
            onLoadDraft={(draftId) => {
              const found = drafts.find((d) => d.id === draftId) ?? null;
              setActiveDraft(found);
              setActiveTab('create');
            }}
            onUpdateProfile={(patch) =>
              setProfile((prev) => ({ ...prev, ...patch }))
            }
          />
        )}

        {activeTab === 'studio' && (
          <StudioView
            profile={profile}
            onBack={() => setActiveTab('profile')}
            onOpenRewards={() => setActiveTab('monetization')}
            onOpenOwnerEarnings={() => setActiveTab('owner_earnings')}
            onOpenCreatorEarnings={() => setActiveTab('creator_earnings')}
            onOpenUserPayModal={(category) =>
              setUserPayModal({ open: true, category })
            }
          />
        )}

        {activeTab === 'monetization' && (
          <MonetizationView
            profile={profile}
            creatorBalanceUsd={creatorLedger.balanceUsd}
            onBack={() => setActiveTab('profile')}
            onToggleNotify={() =>
              setProfile((prev) => ({
                ...prev,
                monetizationNotifyEnabled: !prev.monetizationNotifyEnabled,
              }))
            }
            onSimulateCriteriaReached={() =>
              setProfile((prev) => ({
                ...prev,
                followersCount: Math.max(prev.followersCount, 10000),
                monthlyViewsCount: Math.max(prev.monthlyViewsCount, 100000),
              }))
            }
            onVerifyIdentity={(docType, photoDataUrl) => {
              setProfile((prev) => ({
                ...prev,
                identityVerified: true,
                identityDocType: docType,
                identityPhotoDataUrl: photoDataUrl,
                identityVerifiedAt: "Aujourd'hui",
              }));
              if (
                creatorLedger.videoRewardsUsd === 0 &&
                profile.monthlyViewsCount > 0
              ) {
                const earnedUsd =
                  Math.round((profile.monthlyViewsCount / 1000) * 0.85 * 100) /
                  100;
                if (earnedUsd > 0) {
                  fetch('/api/creator/earn', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      handle: profile.handle,
                      creatorName: profile.displayName,
                      countryCode: profile.countryCode,
                      amountUsd: earnedUsd,
                      sourceType: 'video_reward',
                      sourceLabel: `Récompense ${profile.monthlyViewsCount.toLocaleString('fr-FR')} vues`,
                    }),
                  })
                    .then((res) => (res.ok ? res.json() : null))
                    .then((updated: CreatorEarningsState | null) => {
                      if (updated) {
                        setCreatorLedger(updated);
                      } else {
                        setCreatorLedger((prev) => ({
                          ...prev,
                          balanceUsd: Math.round((prev.balanceUsd + earnedUsd) * 100) / 100,
                          videoRewardsUsd: Math.round((prev.videoRewardsUsd + earnedUsd) * 100) / 100,
                          history: [
                            {
                              id: `cr-${Date.now()}`,
                              date: "Aujourd'hui",
                              sourceLabel: `Récompense ${profile.monthlyViewsCount.toLocaleString('fr-FR')} vues`,
                              amountUsd: earnedUsd,
                              paymentMethodName: 'Solde créateur',
                              kind: 'earning',
                            },
                            ...prev.history,
                          ],
                        }));
                      }
                    })
                    .catch(() => {
                      setCreatorLedger((prev) => ({
                        ...prev,
                        balanceUsd: Math.round((prev.balanceUsd + earnedUsd) * 100) / 100,
                        videoRewardsUsd: Math.round((prev.videoRewardsUsd + earnedUsd) * 100) / 100,
                        history: [
                          {
                            id: `cr-${Date.now()}`,
                            date: "Aujourd'hui",
                            sourceLabel: `Récompense ${profile.monthlyViewsCount.toLocaleString('fr-FR')} vues`,
                            amountUsd: earnedUsd,
                            paymentMethodName: 'Solde créateur',
                            kind: 'earning',
                          },
                          ...prev.history,
                        ],
                      }));
                    });
                }
              }
            }}
            onOpenWithdraw={() => setActiveTab('creator_earnings')}
          />
        )}

        {activeTab === 'create' && (
          <CreateView
            drafts={drafts}
            initialDraft={activeDraft}
            onPublish={handlePublishPost}
            onSaveDraft={handleSaveDraft}
            onLoadDraft={(d) => setActiveDraft(d)}
            onClose={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            threads={threads}
            unreadTotal={unreadMessagesCount}
            onSendMessage={handleSendMessage}
            onMarkThreadRead={handleMarkThreadRead}
          />
        )}

        {activeTab === 'payments' && (
          <PaymentsView
            profile={profile}
            onBack={() => setActiveTab('monetization')}
            onChangeCountry={handleChangeCountry}
            onSavePaymentAccount={handleSavePaymentAccount}
            onExecuteTransaction={handleExecuteTransaction}
          />
        )}

        {/* Strict Separation: Admin ledger ONLY for authorized account; Creators ALWAYS get CreatorEarningsView */}
        {activeTab === 'owner_earnings' && profile.role === 'owner' && (
          <OwnerEarningsView
            ledger={ownerLedger}
            onBack={() => setActiveTab('profile')}
            onOpenConnectPayments={() => setActiveTab('owner_connect')}
            onOpenUserPayModal={(category = 'live_gifts') =>
              setUserPayModal({ open: true, category })
            }
            onWithdraw={handleOwnerWithdraw}
          />
        )}

        {activeTab === 'owner_connect' && profile.role === 'owner' && (
          <OwnerConnectPaymentsView
            config={ownerLedger.config}
            onBack={() => setActiveTab('owner_earnings')}
            onSave={handleSaveOwnerConfig}
          />
        )}

        {(activeTab === 'creator_earnings' ||
          ((activeTab === 'owner_earnings' || activeTab === 'owner_connect') &&
            profile.role !== 'owner')) && (
          <CreatorEarningsView
            profile={profile}
            creatorLedger={creatorLedger}
            onBack={() => setActiveTab('profile')}
            onOpenRewards={() => setActiveTab('monetization')}
            onWithdrawCreator={handleCreatorWithdraw}
          />
        )}
      </main>

      {/* Android Direct 1-Tap Install Banner when Chrome beforeinstallprompt is active */}
      <AndroidDirectInstallBanner />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Always-Visible Bottom Navigation Bar (Accueil | Amis | + | Messages 99+ | Profil) */}
      <BottomNavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        unreadMessagesCount={unreadMessagesCount}
        isDarkTheme={isDarkScreen}
      />

      {/* User Payment Checkout Modal -> Directly credits owner's balance */}
      <UserPaymentModal
        key={`${userPayModal.open}-${userPayModal.category}`}
        isOpen={userPayModal.open}
        defaultCountryCode={profile.countryCode}
        defaultPayerName={profile.displayName}
        defaultCategory={userPayModal.category}
        ownerName="NEXORA"
        onClose={() => setUserPayModal((prev) => ({ ...prev, open: false }))}
        onPayToOwner={handlePayToOwner}
      />

      {/* First-Launch Country Registration / Account Switch Modal */}
      {(!profile.registered || accountModalOpen) && (
        <RegistrationModal
          initialDisplayName={profile.displayName}
          initialHandle={profile.handle}
          initialCountry={profile.countryCode}
          allowClose={profile.registered}
          onClose={() => setAccountModalOpen(false)}
          onComplete={handleCompleteRegistration}
        />
      )}
    </div>
  );
}
