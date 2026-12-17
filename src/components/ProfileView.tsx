import React, { useState } from 'react';
import {
  Award,
  Bookmark,
  Check,
  Clapperboard,
  Edit3,
  FileEdit,
  Globe,
  Grid3X3,
  Heart,
  LogIn,
  Play,
  Share2,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import {
  DraftPost,
  EligibleCountryCode,
  UserProfile,
  VideoPost,
} from '../types/nexora';
import { ELIGIBLE_COUNTRIES, getCountryByCode } from '../data/countriesAndPayments';
import { NexoraAvatarCrest } from './NexoraLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  profile: UserProfile;
  videos: VideoPost[];
  drafts: DraftPost[];
  onOpenStudio: () => void;
  onOpenRewards: () => void;
  onOpenOwnerEarnings: () => void;
  onOpenCreatorEarnings: () => void;
  onSwitchAccount: () => void;
  onChangeCountry: (code: EligibleCountryCode) => void;
  onSelectVideo: (videoId: string) => void;
  onLoadDraft: (draftId: string) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
}

type ProfileSubTab = 'videos' | 'drafts' | 'saved' | 'liked';

export function ProfileView({
  profile,
  videos,
  drafts,
  onOpenStudio,
  onOpenRewards,
  onOpenOwnerEarnings,
  onOpenCreatorEarnings,
  onSwitchAccount,
  onChangeCountry,
  onSelectVideo,
  onLoadDraft,
  onUpdateProfile,
}: ProfileViewProps) {
  const [subTab, setSubTab] = useState<ProfileSubTab>('videos');
  const [editOpen, setEditOpen] = useState(false);
  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [editName, setEditName] = useState(profile.displayName);
  const [editHandle, setEditHandle] = useState(profile.handle);
  const [editBio, setEditBio] = useState(profile.bio);
  const [shareCopied, setShareCopied] = useState(false);

  const country = getCountryByCode(profile.countryCode);

  const myVideos = videos.filter(
    (v) =>
      v.authorHandle.toLowerCase() === profile.handle.toLowerCase() ||
      (profile.handle === '@comtenu1234' && v.isOwner) ||
      (profile.role === 'owner' && v.isOwner)
  );
  const savedVideos = videos.filter((v) => v.isBookmarked);
  const likedVideos = videos.filter((v) => v.isLiked);

  const displayedVideos =
    subTab === 'videos'
      ? myVideos
      : subTab === 'saved'
        ? savedVideos
        : likedVideos;

  const formatStat = (n: number) => n.toLocaleString('fr-FR');

  const formatViews = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace('.', ',')} M`;
    if (n >= 10000) {
      const k = n / 1000;
      return Number.isInteger(k)
        ? `${k}k`
        : `${k.toFixed(1).replace('.', ',')}k`;
    }
    return String(n);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHandle = editHandle.trim().startsWith('@')
      ? editHandle.trim()
      : `@${editHandle.trim()}`;
    onUpdateProfile({
      displayName: editName.trim() || 'NEXORA',
      handle: cleanHandle || '@comtenu1234',
      bio: editBio.trim() || 'Passion Football',
    });
    setEditOpen(false);
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-white text-neutral-950 pb-24">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-4xl mx-auto h-14 px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCountryModalOpen(true)}
            className="min-h-[40px] px-3 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#FE2C55]" />
            <span>
              {country.flag} {country.name}
            </span>
          </button>

          <h1 className="font-display font-bold text-base tracking-tight">
            {profile.displayName}
          </h1>

          <div className="flex items-center gap-1">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onSwitchAccount}
              aria-label="Changer de compte"
              className="h-9 px-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-1 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Compte</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const profileUrl = `${window.location.origin}/`;
                if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                  try {
                    await navigator.share({
                      title: `${profile.displayName} (${profile.handle}) · NEXORA`,
                      url: profileUrl,
                    });
                    return;
                  } catch {
                    // Fallback to clipboard
                  }
                }
                try {
                  await navigator.clipboard.writeText(profileUrl);
                } catch {
                  // Ignore clipboard unavailability
                }
                setShareCopied(true);
                setTimeout(() => setShareCopied(false), 2000);
              }}
              aria-label="Partager le profil"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-neutral-100 cursor-pointer"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {shareCopied && (
        <div className="max-w-md mx-auto mt-3 px-4">
          <div className="py-2 px-4 rounded-xl bg-neutral-950 text-white text-xs font-semibold text-center">
            Lien du profil {profile.handle} copié !
          </div>
        </div>
      )}

      {/* Profile Identity & Stats */}
      <div className="max-w-4xl mx-auto px-4 pt-6 pb-5 flex flex-col items-center text-center">
        <NexoraAvatarCrest size={92} />

        <h2 className="mt-3 font-display font-extrabold text-xl text-neutral-950">
          {profile.displayName}
        </h2>
        <p className="text-sm font-medium text-neutral-600 mt-0.5">
          {profile.handle}
        </p>

        {/* Exact Stats Row: 24 Suivis | 9 799 Follower | 311 J'aime */}
        <div className="mt-4 grid grid-cols-3 gap-6 sm:gap-10">
          <div className="flex flex-col items-center">
            <span className="font-display font-bold text-lg text-neutral-950 font-mono-num">
              {formatStat(profile.followingCount)}
            </span>
            <span className="text-xs text-neutral-500">Suivis</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-display font-bold text-lg text-neutral-950 font-mono-num">
              {formatStat(profile.followersCount)}
            </span>
            <span className="text-xs text-neutral-500">Follower</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="font-display font-bold text-lg text-neutral-950 font-mono-num">
              {formatStat(profile.likesCount)}
            </span>
            <span className="text-xs text-neutral-500">J&apos;aime</span>
          </div>
        </div>

        {/* Bio: Passion Football */}
        <p className="mt-3 text-sm font-medium text-neutral-800">
          {profile.bio}
        </p>

        {/* Primary Action Buttons (Programme de récompenses replaces Paiements) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 w-full max-w-lg">
          <button
            type="button"
            onClick={() => {
              setEditName(profile.displayName);
              setEditHandle(profile.handle);
              setEditBio(profile.bio);
              setEditOpen(true);
            }}
            className="h-10 px-4 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Modifier le profil</span>
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="h-10 px-5 rounded-xl bg-[#FE2C55] hover:bg-[#e8244b] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>NEXORA Studio</span>
          </button>

          <button
            type="button"
            onClick={onOpenRewards}
            className="h-10 px-4 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Programme de récompenses</span>
          </button>

          {profile.role === 'owner' ? (
            <button
              type="button"
              onClick={onOpenOwnerEarnings}
              className="h-10 px-4 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Mes Gains - Propriétaire</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCreatorEarnings}
              className="h-10 px-4 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Mes Gains - Créateur</span>
            </button>
          )}
        </div>

        <div className="mt-3 w-full max-w-xs">
          <PWAInstallButton label="Télécharger sur Android" />
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="border-y border-neutral-200 bg-white sticky top-14 z-10">
        <div className="max-w-4xl mx-auto grid grid-cols-4">
          <button
            type="button"
            onClick={() => setSubTab('videos')}
            className={`h-11 flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              subTab === 'videos'
                ? 'border-neutral-950 text-neutral-950'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            <Grid3X3 className="w-4 h-4" />
            <span className="hidden sm:inline">Vidéos ({myVideos.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('drafts')}
            className={`h-11 flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              subTab === 'drafts'
                ? 'border-neutral-950 text-neutral-950'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            <FileEdit className="w-4 h-4" />
            <span className="hidden sm:inline">Brouillons ({drafts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('saved')}
            className={`h-11 flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              subTab === 'saved'
                ? 'border-neutral-950 text-neutral-950'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span className="hidden sm:inline">Enregistrées ({savedVideos.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('liked')}
            className={`h-11 flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              subTab === 'liked'
                ? 'border-neutral-950 text-neutral-950'
                : 'border-transparent text-neutral-400 hover:text-neutral-700'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span className="hidden sm:inline">J&apos;aime ({likedVideos.length})</span>
          </button>
        </div>
      </div>

      {/* Content Grid */}
      <div className="max-w-4xl mx-auto p-1 sm:p-4">
        {subTab === 'drafts' ? (
          drafts.length === 0 ? (
            <div className="py-16 text-center text-sm text-neutral-500">
              Aucun brouillon enregistré.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1 sm:gap-3">
              {drafts.map((draft) => (
                <button
                  key={draft.id}
                  type="button"
                  onClick={() => onLoadDraft(draft.id)}
                  className="relative aspect-[3/4] bg-neutral-900 rounded-md sm:rounded-xl overflow-hidden text-left group cursor-pointer"
                >
                  {draft.svgMarkup ? (
                    <div
                      className="w-full h-full flex items-center justify-center bg-neutral-950 p-2"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(draft.svgMarkup, {
                          USE_PROFILES: { svg: true },
                        }),
                      }}
                    />
                  ) : draft.imageUrl ? (
                    <img
                      src={draft.imageUrl}
                      alt={draft.description}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-3 text-white text-xs font-semibold text-center">
                      {draft.description}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-[10px] font-bold text-white">
                    Brouillon · {draft.mode}
                  </span>
                  <div className="absolute bottom-2 left-2 right-2 text-[11px] text-white font-medium line-clamp-2">
                    {draft.description || 'Sans titre'}
                  </div>
                </button>
              ))}
            </div>
          )
        ) : displayedVideos.length === 0 ? (
          <div className="py-16 text-center text-sm text-neutral-500">
            Aucune vidéo dans cette section pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 sm:gap-3">
            {displayedVideos.map((vid) => (
              <button
                key={vid.id}
                type="button"
                onClick={() => onSelectVideo(vid.id)}
                className="relative aspect-[3/4] bg-neutral-950 sm:rounded-xl overflow-hidden group cursor-pointer"
              >
                {vid.videoDataUrl ? (
                  <video
                    src={vid.videoDataUrl}
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : vid.svgMarkup ? (
                  <div
                    className="w-full h-full flex items-center justify-center bg-neutral-950 p-2"
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(vid.svgMarkup, {
                        USE_PROFILES: { svg: true },
                      }),
                    }}
                  />
                ) : vid.imageUrl ? (
                  <img
                    src={vid.imageUrl}
                    alt={vid.description}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-neutral-900 to-[#FE2C55]/40 flex items-center justify-center p-3 text-white text-xs font-bold text-center">
                    {vid.textOverlay || vid.description}
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                {vid.durationSec >= 60 && (
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-semibold text-[#25F4EE] inline-flex items-center gap-1">
                    <Clapperboard className="w-2.5 h-2.5" /> +1m
                  </span>
                )}

                <div className="absolute bottom-2 left-2 flex items-center gap-1 text-white text-xs font-semibold font-mono-num">
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>{formatViews(vid.viewsCount)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                Modifier le profil
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Nom
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Identifiant
                </label>
                <input
                  type="text"
                  value={editHandle}
                  onChange={(e) => setEditHandle(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Bio
                </label>
                <textarea
                  rows={2}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full p-3 rounded-xl border border-neutral-300 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#FE2C55] text-white text-sm font-semibold cursor-pointer"
              >
                Enregistrer
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Account Country Selector Modal (no payment methods exposed here) */}
      {countryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                Pays du compte
              </h3>
              <button
                type="button"
                onClick={() => setCountryModalOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
              {ELIGIBLE_COUNTRIES.map((c) => {
                const isCurrent = c.code === profile.countryCode;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      onChangeCountry(c.code);
                      setCountryModalOpen(false);
                    }}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                      isCurrent
                        ? 'border-[#FE2C55] bg-[#FE2C55]/8 text-neutral-950'
                        : 'border-neutral-200 hover:bg-neutral-50 text-neutral-800'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-base shrink-0">{c.flag}</span>
                      <span className="text-xs font-semibold truncate">
                        {c.name}
                      </span>
                    </span>
                    {isCurrent && (
                      <Check className="w-4 h-4 text-[#FE2C55] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
