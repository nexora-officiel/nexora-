import type {
  DraftPost,
  MessageThread,
  UserProfile,
  VideoPost,
} from '../types/nexora.ts';

export const SOUND_LIBRARY = [
  { id: 's1', title: 'Stade en feu · Afro-Trap Beat (Original)', duration: '1:18' },
  { id: 's2', title: 'Abidjan Street Skillz · Coupé-Décalé Mix', duration: '1:05' },
  { id: 's3', title: 'Paris Nocturne · Drill Instrumental', duration: '1:24' },
  { id: 's4', title: 'Champions Warmup · Stadium Anthem', duration: '1:42' },
  { id: 's5', title: 'Dakar Freestyle · Afro House Rhythm', duration: '1:12' },
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  registered: false,
  role: 'creator',
  displayName: 'NEXORA',
  handle: '@comtenu1234',
  bio: 'Passion Football',
  countryCode: 'CI',
  is18Plus: true,
  isProfessional: false,
  proCategory: 'Créateur vidéo',
  isVerified: false,
  followingCount: 0,
  followersCount: 0,
  likesCount: 0,
  monthlyViewsCount: 0,
  monetizationNotifyEnabled: false,
  identityVerified: false,
  linkedPaymentAccounts: {},
  preferredPaymentMethodId: 'orange_money',
  creatorBalanceLocal: 0,
  transactions: [],
};

export const INITIAL_VIDEOS: VideoPost[] = [
  {
    id: 'vid-1',
    authorName: 'NEXORA',
    authorHandle: '@comtenu1234',
    authorVerified: true,
    authorIsPro: true,
    isOwner: true,
    isFollowed: false,
    imageUrl: '/src/assets/images/nexora_football_night_1797443956304.jpg',
    durationSec: 68,
    categories: ['Pour toi', 'Communauté', 'Suivis'],
    isFriendPost: true,
    description:
      'Contrôle aérien sous les projecteurs ! Qui tente ce geste ce soir ? ⚽🔥 #PassionFootball #NEXORA #Freestyle',
    musicTitle: 'Abidjan Street Skillz · Coupé-Décalé Mix',
    likesCount: 148,
    commentsCount: 24,
    bookmarksCount: 39,
    sharesCount: 18,
    viewsCount: 18400,
    isLiked: false,
    isBookmarked: false,
    countryCode: 'CI',
    comments: [
      {
        id: 'c1',
        authorHandle: '@koffi_foot',
        text: 'Le contrôle orienté est incroyable frère !',
        timeAgo: 'il y a 12 min',
        likes: 19,
      },
      {
        id: 'c2',
        authorHandle: '@lucas_paris75',
        text: 'Propre sur le bitume sous les lumières 🔥',
        timeAgo: 'il y a 34 min',
        likes: 7,
      },
    ],
  },
  {
    id: 'vid-2',
    authorName: 'Paris Street Ball',
    authorHandle: '@paris_freestyle',
    isFollowed: true,
    imageUrl: '/src/assets/images/nexora_paris_freestyle_1797443956610.jpg',
    durationSec: 74,
    categories: ['Pour toi', 'Paris', 'Suivis'],
    isFriendPost: true,
    description:
      'Session crépuscule à Paris face à la Tour Eiffel. 1 min 14 de combos non-stop 🇫🇷⚽ #Paris #Freestyle #Football',
    musicTitle: 'Paris Nocturne · Drill Instrumental',
    likesCount: 4210,
    commentsCount: 312,
    bookmarksCount: 640,
    sharesCount: 195,
    viewsCount: 92400,
    isLiked: false,
    isBookmarked: false,
    countryCode: 'FR',
    comments: [
      {
        id: 'c3',
        authorHandle: '@amine_maroc',
        text: 'Le cadre avec les pavés mouillés est dingue',
        timeAgo: 'il y a 1 h',
        likes: 41,
      },
    ],
  },
  {
    id: 'vid-3',
    authorName: 'Lucarne TV',
    authorHandle: '@lucarne_officiel',
    isFollowed: false,
    isLive: true,
    liveViewers: 2840,
    imageUrl: '/src/assets/images/nexora_stadium_goal_1797443956605.jpg',
    durationSec: 95,
    categories: ['LIVE', 'Pour toi', 'Communauté'],
    description:
      'EN DIRECT — Débrief des plus belles lucarnes de la semaine et buts décisifs ! Rejoins le live 🎙️⚽ #LIVE #Football',
    musicTitle: 'Champions Warmup · Stadium Anthem',
    likesCount: 8920,
    commentsCount: 740,
    bookmarksCount: 512,
    sharesCount: 410,
    viewsCount: 145000,
    isLiked: true,
    isBookmarked: false,
    countryCode: 'SN',
    comments: [
      {
        id: 'c4',
        authorHandle: '@moussa_dkr',
        text: 'La frappe pleine lucarne à la 89e minute !!',
        timeAgo: 'à l’instant',
        likes: 64,
      },
    ],
  },
  {
    id: 'vid-4',
    authorName: 'NEXORA',
    authorHandle: '@comtenu1234',
    authorVerified: true,
    authorIsPro: true,
    isOwner: true,
    isFollowed: false,
    imageUrl: '/src/assets/images/nexora_training_drills_1797443958315.jpg',
    durationSec: 65,
    categories: ['Pour toi', 'Communauté'],
    isFriendPost: true,
    description:
      'Travail d’appuis explosifs à l’entraînement ce matin. Vidéo > 1 min pour le programme récompenses ! 💪⚡ #Training #NEXORA',
    musicTitle: 'Stade en feu · Afro-Trap Beat (Original)',
    likesCount: 163,
    commentsCount: 19,
    bookmarksCount: 44,
    sharesCount: 12,
    viewsCount: 19600,
    isLiked: false,
    isBookmarked: true,
    countryCode: 'CI',
    comments: [],
  },
  {
    id: 'vid-5',
    authorName: 'Studio Tactique',
    authorHandle: '@tactique_creator',
    isFollowed: true,
    imageUrl: '/src/assets/images/nexora_creator_studio_1797443957549.jpg',
    durationSec: 82,
    categories: ['Pour toi', 'Communauté', 'Suivis', 'Paris'],
    description:
      'Comment je filme et monte mes analyses football en 4K depuis mon studio créateur NEXORA 🎥🔥 #CreatorStudio #NEXORA',
    musicTitle: 'Dakar Freestyle · Afro House Rhythm',
    likesCount: 1890,
    commentsCount: 118,
    bookmarksCount: 410,
    sharesCount: 92,
    viewsCount: 38200,
    isLiked: false,
    isBookmarked: false,
    countryCode: 'CM',
    comments: [],
  },
];

export const INITIAL_DRAFTS: DraftPost[] = [
  {
    id: 'draft-1',
    mode: 'CAMÉRA',
    description: 'Top 5 des dribbles de rue à Abidjan & Paris ⚽ #PassionFootball',
    musicTitle: 'Abidjan Street Skillz · Coupé-Décalé Mix',
    imageUrl: '/src/assets/images/nexora_football_night_1797443956304.jpg',
    durationSec: 72,
    savedAt: 'Hier · 21:14',
  },
];

export const INITIAL_MESSAGES: MessageThread[] = [
  {
    id: 'msg-1',
    name: 'Paris Street Ball',
    handle: '@paris_freestyle',
    lastMessage: 'On tourne une collab freestyle ce week-end ?',
    timeAgo: '2 min',
    unreadCount: 3,
    category: 'message',
    messages: [
      {
        id: 'm1',
        sender: 'them',
        text: 'Salut NEXORA ! J’ai vu ton dernier contrôle sous les projecteurs.',
        time: '14:10',
      },
      {
        id: 'm2',
        sender: 'them',
        text: 'On tourne une collab freestyle ce week-end ?',
        time: '14:12',
      },
    ],
  },
  {
    id: 'msg-2',
    name: 'Studio Tactique',
    handle: '@tactique_creator',
    lastMessage: 'Ton palier des 10 000 followers arrive très vite !',
    timeAgo: '18 min',
    unreadCount: 12,
    category: 'message',
    messages: [
      {
        id: 'm3',
        sender: 'them',
        text: 'Ton palier des 10 000 followers arrive très vite !',
        time: '13:45',
      },
    ],
  },
  {
    id: 'msg-3',
    name: 'Notifications NEXORA',
    handle: '@nexora_system',
    lastMessage: '+85 nouveaux followers et 311 J’aime cette semaine',
    timeAgo: '1 h',
    unreadCount: 85,
    category: 'activity',
    messages: [
      {
        id: 'm4',
        sender: 'them',
        text: 'Félicitations ! Vos vidéos ont généré +48 200 vues ce mois-ci. Vérifiez votre pièce d’identité pour recevoir vos paiements par vues.',
        time: '12:00',
      },
    ],
  },
];

export const PRESET_EDITABLE_SVGS: Array<{ id: string; label: string; svg: string }> = [
  {
    id: 'svg-matchday',
    label: 'Affiche Matchday NEXORA',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" width="360" height="480">
  <g id="Arriere-plan">
    <rect width="360" height="480" rx="24" fill="#0D0D12"/>
    <circle cx="180" cy="180" r="140" fill="#FE2C55" opacity="0.18"/>
  </g>
  <g id="Terrain-Geometrique">
    <rect x="28" y="36" width="304" height="408" rx="16" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0.25"/>
    <circle cx="180" cy="240" r="54" fill="none" stroke="#25F4EE" stroke-width="2.5"/>
    <line x1="28" y1="240" x2="332" y2="240" stroke="#FFFFFF" stroke-width="2" opacity="0.35"/>
  </g>
  <g id="Ballon-Central">
    <circle cx="180" cy="185" r="46" fill="#FFFFFF"/>
    <polygon points="180,152 204,170 195,198 165,198 156,170" fill="#0D0D12"/>
  </g>
  <g id="Titres">
    <text x="180" y="325" text-anchor="middle" fill="#FFFFFF" font-family="Plus Jakarta Sans, sans-serif" font-size="30" font-weight="800">PASSION FOOTBALL</text>
    <text x="180" y="362" text-anchor="middle" fill="#FE2C55" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="700">NEXORA · @comtenu1234</text>
  </g>
</svg>`,
  },
  {
    id: 'svg-live-badge',
    label: 'Bannière Live & Score',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" width="360" height="480">
  <g id="Fond-Sombre">
    <rect width="360" height="480" rx="24" fill="#111116"/>
    <rect x="0" y="0" width="360" height="12" fill="#FE2C55"/>
  </g>
  <g id="Cadre-Score">
    <rect x="40" y="130" width="280" height="170" rx="20" fill="#1C1C24" stroke="#FE2C55" stroke-width="2"/>
    <circle cx="88" cy="164" r="8" fill="#FE2C55"/>
  </g>
  <g id="Textes-Score">
    <text x="110" y="170" fill="#FFFFFF" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700">EN DIRECT · NEXORA</text>
    <text x="180" y="242" text-anchor="middle" fill="#FFFFFF" font-family="JetBrains Mono, monospace" font-size="52" font-weight="700">3 - 1</text>
    <text x="180" y="280" text-anchor="middle" fill="#25F4EE" font-family="DM Sans, sans-serif" font-size="15" font-weight="600">FINALE STREET CUP</text>
  </g>
</svg>`,
  },
];
