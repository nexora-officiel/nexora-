import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  X,
  Check,
  Radio,
  Gift,
} from 'lucide-react';
import DOMPurify from 'dompurify';
import { HomeFeedTab, VideoPost } from '../types/nexora';
import { NexoraAvatarCrest } from './NexoraLogo';
import { getCountryByCode } from '../data/countriesAndPayments';
import { PWAInstallButton } from './PWAInstallButton';

interface HomeFeedViewProps {
  videos: VideoPost[];
  mode: 'home' | 'friends';
  activeFeedTab: HomeFeedTab;
  focusedVideoId?: string | null;
  onConsumeFocusedVideo?: () => void;
  onChangeFeedTab: (tab: HomeFeedTab) => void;
  onToggleLike: (videoId: string) => void;
  onToggleBookmark: (videoId: string) => void;
  onToggleFollow: (videoId: string) => void;
  onAddComment: (videoId: string, text: string) => void;
  onShareVideo: (videoId: string) => void;
  onOpenProfile: () => void;
  onOpenLiveGift: () => void;
  onViewVideo?: (videoId: string) => void;
}

const TOP_TABS: HomeFeedTab[] = [
  'LIVE',
  'Communauté',
  'Paris',
  'Suivis',
  'Pour toi',
];

function formatCompactCount(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace('.', ',')} M`;
  if (num >= 10000) {
    const k = num / 1000;
    return Number.isInteger(k)
      ? `${k}k`
      : `${k.toFixed(1).replace('.', ',')}k`;
  }
  return String(num);
}

export function HomeFeedView({
  videos,
  mode,
  activeFeedTab,
  focusedVideoId,
  onConsumeFocusedVideo,
  onChangeFeedTab,
  onToggleLike,
  onToggleBookmark,
  onToggleFollow,
  onAddComment,
  onShareVideo,
  onOpenProfile,
  onOpenLiveGift,
  onViewVideo,
}: HomeFeedViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [commentDrawerVideoId, setCommentDrawerVideoId] = useState<string | null>(
    null
  );
  const [commentInput, setCommentInput] = useState('');
  const [pausedIds, setPausedIds] = useState<Record<string, boolean>>({});
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const filteredVideos = useMemo(() => {
    let list = videos;
    if (mode === 'friends') {
      list = videos.filter((v) => v.isFriendPost || v.isFollowed);
    } else {
      const catMatch = videos.filter((v) =>
        v.categories.includes(activeFeedTab)
      );
      list = catMatch.length > 0 ? catMatch : videos;
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = videos.filter(
        (v) =>
          v.description.toLowerCase().includes(q) ||
          v.authorName.toLowerCase().includes(q) ||
          v.authorHandle.toLowerCase().includes(q) ||
          v.musicTitle.toLowerCase().includes(q)
      );
    }
    return list;
  }, [videos, mode, activeFeedTab, searchQuery]);

  const currentVideo =
    filteredVideos[Math.min(activeIndex, Math.max(0, filteredVideos.length - 1))] ??
    filteredVideos[0];

  const commentVideo = videos.find((v) => v.id === commentDrawerVideoId);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex) {
      setActiveIndex(idx);
      const vid = filteredVideos[idx];
      if (vid && onViewVideo) {
        onViewVideo(vid.id);
      }
    }
  };

  const scrollByStep = (direction: -1 | 1) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const nextIdx = Math.max(
      0,
      Math.min(filteredVideos.length - 1, activeIndex + direction)
    );
    el.scrollTo({ top: nextIdx * el.clientHeight, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!focusedVideoId) return;
    const idx = filteredVideos.findIndex((v) => v.id === focusedVideoId);
    if (idx >= 0) {
      setActiveIndex(idx);
      const el = scrollContainerRef.current;
      if (el && el.clientHeight > 0) {
        el.scrollTo({ top: idx * el.clientHeight });
      }
      onConsumeFocusedVideo?.();
    }
  }, [focusedVideoId, filteredVideos, onConsumeFocusedVideo]);

  const togglePlay = (id: string) => {
    setPausedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const triggerShare = async (videoId: string) => {
    onShareVideo(videoId);
    const shareUrl = `${window.location.origin}/?video=${encodeURIComponent(videoId)}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'NEXORA',
          text: 'Regarde cette vidéo sur NEXORA :',
          url: shareUrl,
        });
        setShareToast('Vidéo partagée');
        setTimeout(() => setShareToast(null), 2400);
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast('Lien vidéo copié · Prêt à partager');
    } catch {
      setShareToast('Partage enregistré');
    }
    setTimeout(() => setShareToast(null), 2400);
  };

  const submitComment = (e: React.FormEvent, targetVideoId: string) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    onAddComment(targetVideoId, commentInput.trim());
    setCommentInput('');
  };

  return (
    <div className="relative w-full h-[calc(100dvh-64px)] bg-black text-white flex overflow-hidden">
      {/* Main Vertical Snap-Scroll Video Viewport */}
      <div className="relative flex-1 h-full flex items-center justify-center bg-black">
        {/* Top Overlay Bar: Exact placement LIVE | Communauté | Paris | Suivis | Pour toi + Loupe */}
        <header className="absolute top-0 left-0 right-0 z-30 bg-gradient-to-b from-black/80 via-black/35 to-transparent pt-3 pb-5 px-3 sm:px-6">
          <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
            {mode === 'friends' ? (
              <div className="flex-1 text-center text-base font-display font-bold tracking-tight">
                Amis · Activité
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-between sm:justify-center sm:gap-4 overflow-x-auto no-scrollbar">
                {TOP_TABS.map((tab) => {
                  const isActive = activeFeedTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        onChangeFeedTab(tab);
                        setActiveIndex(0);
                        scrollContainerRef.current?.scrollTo({ top: 0 });
                      }}
                      className={`relative py-2 px-1 text-[13px] sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'text-white font-bold'
                          : 'text-white/70 font-medium hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {tab === 'LIVE' && (
                          <Radio className="w-3.5 h-3.5 text-[#FE2C55]" />
                        )}
                        {tab}
                      </span>
                      {isActive && (
                        <span className="absolute left-1/2 -translate-x-1/2 bottom-0.5 w-6 h-[2.5px] rounded-full bg-white" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-0.5 shrink-0">
              <div className="lg:hidden">
                <PWAInstallButton iconOnly dark />
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-label="Rechercher une vidéo"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-white hover:text-[#FE2C55] transition-colors shrink-0 cursor-pointer"
              >
                {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {searchOpen && (
            <div className="max-w-lg mx-auto mt-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un créateur, #football, un son..."
                autoFocus
                className="w-full h-10 px-4 rounded-xl bg-black/80 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#FE2C55]"
              />
            </div>
          )}
        </header>

        {/* Share toast */}
        {shareToast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-neutral-900/95 border border-white/15 text-xs font-semibold text-white shadow-lg">
            {shareToast}
          </div>
        )}

        {/* Snap-Scroll Video Feed */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="w-full max-w-[460px] h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar bg-black"
        >
          {filteredVideos.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <p className="text-base font-semibold text-white">
                Aucune vidéo trouvée
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Essayez un autre mot-clé ou revenez à Pour toi.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onChangeFeedTab('Pour toi');
                }}
                className="mt-4 px-4 py-2 rounded-xl bg-[#FE2C55] text-white text-xs font-semibold cursor-pointer"
              >
                Voir Pour toi
              </button>
            </div>
          ) : (
            filteredVideos.map((video, idx) => {
              const isPaused = !!pausedIds[video.id];
              const isCurrentSlide = idx === activeIndex;
              const country = getCountryByCode(video.countryCode);

              return (
                <article
                  key={video.id}
                  className="relative w-full h-full snap-start snap-always overflow-hidden bg-neutral-950 select-none"
                >
                  {/* Visual media surface (tap to play/pause) */}
                  <div
                    onClick={() => togglePlay(video.id)}
                    className="absolute inset-0 cursor-pointer flex items-center justify-center"
                  >
                    {video.videoDataUrl ? (
                      <video
                        src={video.videoDataUrl}
                        ref={(el) => {
                          if (!el) return;
                          if ((!isCurrentSlide || isPaused) && !el.paused) {
                            el.pause();
                          } else if (isCurrentSlide && !isPaused && el.paused) {
                            el.play().catch(() => {});
                          }
                        }}
                        autoPlay={isCurrentSlide}
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : video.svgMarkup ? (
                      <div
                        className="w-full h-full flex items-center justify-center bg-neutral-950 p-4"
                        dangerouslySetInnerHTML={{
                          __html: DOMPurify.sanitize(video.svgMarkup, {
                            USE_PROFILES: { svg: true },
                          }),
                        }}
                      />
                    ) : video.imageUrl ? (
                      <img
                        src={video.imageUrl}
                        alt={video.description}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition-transform duration-700 ${
                          isPaused ? 'scale-100' : 'scale-[1.03]'
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-full h-full flex items-center justify-center p-8 text-center ${
                          video.bgGradient ??
                          'bg-gradient-to-br from-neutral-900 via-black to-[#FE2C55]/30'
                        }`}
                      >
                        <p className="font-display text-2xl font-extrabold text-white max-w-xs">
                          {video.textOverlay || video.description}
                        </p>
                      </div>
                    )}

                    {/* Contrast scrim for text legibility */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/40 pointer-events-none" />

                    {/* Play/Pause indicator */}
                    {isPaused && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center">
                          <Play className="w-8 h-8 text-white fill-white ml-1" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* LIVE indicator if live + direct gift button */}
                  {video.isLive && (
                    <div className="absolute top-16 left-4 z-20 flex items-center gap-2">
                      <div className="flex items-center gap-2 bg-[#FE2C55] px-2.5 py-1 rounded-md text-[11px] font-bold tracking-wide">
                        <span>LIVE</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {formatCompactCount(video.liveViewers ?? 1200)} spectateurs
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenLiveGift}
                        className="px-2.5 py-1 rounded-md bg-black/80 hover:bg-black border border-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Gift className="w-3.5 h-3.5 text-[#25F4EE]" />
                        <span>Cadeau</span>
                      </button>
                    </div>
                  )}

                  {/* RIGHT ACTION RAIL: Exact vertical order (Profil +, Cœur, Commentaire, Enregistrer, Partage) */}
                  <div className="absolute right-2.5 bottom-5 z-20 flex flex-col items-center gap-4">
                    {/* 1. Photo de profil + bouton + */}
                    <div className="relative mb-1">
                      <button
                        type="button"
                        onClick={onOpenProfile}
                        aria-label={`Profil de ${video.authorName}`}
                        className="w-12 h-12 rounded-full border-2 border-white overflow-hidden bg-black flex items-center justify-center cursor-pointer"
                      >
                        {video.isOwner ? (
                          <NexoraAvatarCrest size={48} />
                        ) : (
                          <span className="font-display font-bold text-sm text-white">
                            {video.authorName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </button>
                      {!video.isOwner && (
                        <button
                          type="button"
                          onClick={() => onToggleFollow(video.id)}
                          aria-label={
                            video.isFollowed ? 'Abonné' : 'Suivre le créateur'
                          }
                          className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center text-white shadow cursor-pointer transition-colors ${
                            video.isFollowed ? 'bg-neutral-800' : 'bg-[#FE2C55]'
                          }`}
                        >
                          {video.isFollowed ? (
                            <Check className="w-3 h-3" strokeWidth={3} />
                          ) : (
                            <Plus className="w-3.5 h-3.5" strokeWidth={3} />
                          )}
                        </button>
                      )}
                    </div>

                    {/* 2. Cœur */}
                    <button
                      type="button"
                      onClick={() => onToggleLike(video.id)}
                      className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-90 transition-transform"
                    >
                      <Heart
                        className={`w-8 h-8 drop-shadow ${
                          video.isLiked
                            ? 'text-[#FE2C55] fill-[#FE2C55]'
                            : 'text-white fill-white/10'
                        }`}
                      />
                      <span className="text-xs font-semibold font-mono-num drop-shadow">
                        {formatCompactCount(video.likesCount)}
                      </span>
                    </button>

                    {/* 3. Commentaire */}
                    <button
                      type="button"
                      onClick={() => setCommentDrawerVideoId(video.id)}
                      className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-90 transition-transform"
                    >
                      <MessageCircle className="w-8 h-8 text-white fill-white/10 drop-shadow" />
                      <span className="text-xs font-semibold font-mono-num drop-shadow">
                        {formatCompactCount(video.commentsCount)}
                      </span>
                    </button>

                    {/* 4. Enregistrer */}
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(video.id)}
                      className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-90 transition-transform"
                    >
                      <Bookmark
                        className={`w-8 h-8 drop-shadow ${
                          video.isBookmarked
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-white fill-white/10'
                        }`}
                      />
                      <span className="text-xs font-semibold font-mono-num drop-shadow">
                        {formatCompactCount(video.bookmarksCount)}
                      </span>
                    </button>

                    {/* 5. Partage */}
                    <button
                      type="button"
                      onClick={() => triggerShare(video.id)}
                      className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-90 transition-transform"
                    >
                      <Share2 className="w-7 h-7 text-white drop-shadow" />
                      <span className="text-xs font-semibold font-mono-num drop-shadow">
                        {formatCompactCount(video.sharesCount)}
                      </span>
                    </button>

                    {/* Disque musical animé */}
                    <div
                      className={`w-10 h-10 rounded-full border-[6px] border-neutral-800 bg-neutral-950 flex items-center justify-center shadow-md ${
                        isPaused ? '' : 'animate-spin-slow'
                      }`}
                    >
                      <Music className="w-3.5 h-3.5 text-white" />
                    </div>
                  </div>

                  {/* BOTTOM-LEFT OVERLAY: Nom, Description, Musique */}
                  <div className="absolute left-3.5 right-16 bottom-5 z-20 space-y-2 pointer-events-auto">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onOpenProfile}
                        className="font-display font-bold text-base text-white hover:underline cursor-pointer"
                      >
                        {video.authorName}
                      </button>
                      <span className="text-xs text-white/75">
                        {video.authorHandle} · {country.flag}
                      </span>
                      {video.durationSec >= 60 && (
                        <span className="text-[11px] font-medium text-[#25F4EE]">
                          · {Math.floor(video.durationSec / 60)}m
                          {String(video.durationSec % 60).padStart(2, '0')}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-white/95 leading-snug line-clamp-3">
                      {video.description}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-white/90 overflow-hidden max-w-[260px]">
                      <Music className="w-3.5 h-3.5 shrink-0" />
                      <div className="overflow-hidden whitespace-nowrap">
                        <span className="inline-block animate-marquee">
                          {video.musicTitle} &nbsp;&nbsp;·&nbsp;&nbsp;{' '}
                          {video.musicTitle} &nbsp;&nbsp;·&nbsp;&nbsp;
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Subtle bottom playback bar */}
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/20 z-20">
                    <div
                      className={`h-full bg-white transition-all duration-300 ${
                        isPaused ? 'w-1/3' : 'w-2/3'
                      }`}
                    />
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Desktop Up/Down navigation arrows */}
        <div className="hidden md:flex flex-col gap-2 absolute right-6 top-1/2 -translate-y-1/2 z-30">
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            disabled={activeIndex === 0}
            aria-label="Vidéo précédente"
            className="w-11 h-11 rounded-full bg-neutral-900/90 border border-neutral-800 flex items-center justify-center text-white disabled:opacity-30 hover:bg-neutral-800 cursor-pointer"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            disabled={activeIndex >= filteredVideos.length - 1}
            aria-label="Vidéo suivante"
            className="w-11 h-11 rounded-full bg-neutral-900/90 border border-neutral-800 flex items-center justify-center text-white disabled:opacity-30 hover:bg-neutral-800 cursor-pointer"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Wide Desktop Context Column (prevents empty void on 1440px viewports) */}
      {currentVideo && (
        <aside className="hidden xl:flex flex-col w-96 h-full border-l border-neutral-800 bg-neutral-950 p-5">
          <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
            <div>
              <h2 className="font-display font-bold text-base text-white">
                {currentVideo.authorName}
              </h2>
              <p className="text-xs text-neutral-400">
                {currentVideo.authorHandle} · {getCountryByCode(currentVideo.countryCode).flag}{' '}
                {getCountryByCode(currentVideo.countryCode).name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => togglePlay(currentVideo.id)}
              className="px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {pausedIds[currentVideo.id] ? (
                <>
                  <Play className="w-3.5 h-3.5" /> Lire
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" /> Pause
                </>
              )}
            </button>
          </div>

          <div className="py-4 border-b border-neutral-800">
            <p className="text-sm text-neutral-200 leading-relaxed">
              {currentVideo.description}
            </p>
            <div className="mt-3 flex items-center gap-4 text-xs text-neutral-400 font-mono-num">
              <span>{formatCompactCount(currentVideo.viewsCount)} vues</span>
              <span aria-hidden="true">·</span>
              <span>{formatCompactCount(currentVideo.likesCount)} j’aime</span>
              <span aria-hidden="true">·</span>
              <span>{currentVideo.durationSec}s</span>
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0 pt-4">
            <h3 className="text-xs font-semibold text-neutral-400 mb-3">
              Commentaires ({currentVideo.commentsCount})
            </h3>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {currentVideo.comments.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Soyez le premier à commenter cette vidéo.
                </p>
              ) : (
                currentVideo.comments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-neutral-900 border border-neutral-800/80"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">{c.authorHandle}</span>
                      <span className="text-neutral-500">{c.timeAgo}</span>
                    </div>
                    <p className="text-xs text-neutral-300 mt-1">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => submitComment(e, currentVideo.id)}
              className="mt-3 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Ajouter un commentaire..."
                className="flex-1 h-10 px-3.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs text-white focus:outline-none focus:border-[#FE2C55]"
              />
              <button
                type="submit"
                aria-label="Envoyer le commentaire"
                className="w-10 h-10 rounded-xl bg-[#FE2C55] flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </aside>
      )}

      {/* Mobile/Tablet Comments Bottom Sheet */}
      {commentVideo && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center xl:hidden">
          <div className="w-full max-w-lg bg-white text-neutral-950 rounded-t-3xl max-h-[75dvh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
              <span className="text-sm font-bold">
                {commentVideo.commentsCount} commentaires
              </span>
              <button
                type="button"
                onClick={() => setCommentDrawerVideoId(null)}
                aria-label="Fermer les commentaires"
                className="w-9 h-9 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {commentVideo.comments.length === 0 ? (
                <p className="text-sm text-neutral-500 text-center py-6">
                  Aucun commentaire pour le moment. Lancez la discussion !
                </p>
              ) : (
                commentVideo.comments.map((c) => (
                  <div key={c.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span className="font-semibold text-neutral-900">
                        {c.authorHandle}
                      </span>
                      <span>{c.timeAgo}</span>
                    </div>
                    <p className="text-sm text-neutral-800">{c.text}</p>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => submitComment(e, commentVideo.id)}
              className="p-4 border-t border-neutral-200 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Ajouter un commentaire..."
                className="flex-1 h-11 px-4 rounded-xl bg-neutral-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#FE2C55]"
              />
              <button
                type="submit"
                className="h-11 px-4 rounded-xl bg-[#FE2C55] text-white text-sm font-semibold cursor-pointer"
              >
                Envoyer
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
