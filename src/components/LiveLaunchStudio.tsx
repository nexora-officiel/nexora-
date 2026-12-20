import React, { useEffect, useState } from 'react';
import {
  Camera,
  Gamepad2,
  HelpCircle,
  Mic,
  Radio,
  RefreshCw,
  Sparkles,
  Target,
  Users,
  Wand2,
} from 'lucide-react';
import type { LiveLaunchConfig, LiveMode } from '../types/nexora';
import {
  GAME_CATEGORIES,
  LIVE_GOAL_PRESETS,
  LIVE_MODES,
  getLiveModeDef,
} from '../data/livePresets';

interface LiveLaunchStudioProps {
  currentUserAvatar?: string;
  liveTitle: string;
  onChangeTitle: (value: string) => void;
  liveMode: LiveMode;
  onChangeLiveMode: (mode: LiveMode) => void;
  gameCategory: string;
  onChangeGameCategory: (category: string) => void;
  goalUsd: number;
  onChangeGoalUsd: (usd: number) => void;
  goalLabel: string;
  onChangeGoalLabel: (label: string) => void;
  quality: '720p' | '1080p';
  onChangeQuality: (q: '720p' | '1080p') => void;
  beautyEnabled: boolean;
  onToggleBeauty: () => void;
  onFlipCamera: () => void;
  onToggleEffects: () => void;
  activeStream: MediaStream | null;
  onLaunch: (config: LiveLaunchConfig) => void;
}

const MODE_ICON_MAP = {
  cam: Camera,
  gaming: Gamepad2,
  colive: Users,
  qa: HelpCircle,
  audio: Mic,
} as const;

export function LiveLaunchStudio({
  currentUserAvatar,
  liveTitle,
  onChangeTitle,
  liveMode,
  onChangeLiveMode,
  gameCategory,
  onChangeGameCategory,
  goalUsd,
  onChangeGoalUsd,
  goalLabel,
  onChangeGoalLabel,
  quality,
  onChangeQuality,
  beautyEnabled,
  onToggleBeauty,
  onFlipCamera,
  onToggleEffects,
  activeStream,
  onLaunch,
}: LiveLaunchStudioProps) {
  const [micLevel, setMicLevel] = useState(0);
  const [showGoalSetup, setShowGoalSetup] = useState(false);

  // Real microphone level meter via Web Audio API when a stream with audio is active
  useEffect(() => {
    if (!activeStream || activeStream.getAudioTracks().length === 0) {
      setMicLevel(0);
      return;
    }
    let ctx: AudioContext | null = null;
    let rafId = 0;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(activeStream);
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) sum += buffer[i];
        const avg = sum / buffer.length;
        setMicLevel(Math.min(100, Math.round((avg / 110) * 100)));
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      setMicLevel(0);
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (ctx) ctx.close().catch(() => {});
    };
  }, [activeStream]);

  const modeDef = getLiveModeDef(liveMode);

  const handleSubmit = () => {
    const cleanTitle = liveTitle.trim() || modeDef.defaultTitle;
    onLaunch({
      title: cleanTitle,
      liveMode,
      gameCategory: liveMode === 'gaming' ? gameCategory : undefined,
      goalUsd: goalUsd > 0 ? goalUsd : undefined,
      goalLabel: goalUsd > 0 ? goalLabel.trim() || 'Objectif de la communauté' : undefined,
      quality,
    });
  };

  return (
    <div className="space-y-2.5">
      {/* Compact Broadcast Quick Controls */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5">
          {liveMode !== 'audio' && (
            <>
              <button
                type="button"
                onClick={onFlipCamera}
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-[11px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Caméra</span>
              </button>
              <button
                type="button"
                onClick={onToggleBeauty}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  beautyEnabled
                    ? 'bg-[#FE2C55]/20 border-[#FE2C55]/60 text-[#FE2C55]'
                    : 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Lumière</span>
              </button>
              <button
                type="button"
                onClick={onToggleEffects}
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-[11px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Effets</span>
              </button>
            </>
          )}
        </div>

        {/* Quality Switch & Real Mic Level */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 text-[10px] text-white/75" title="Niveau du micro">
            <Mic className="w-3 h-3 text-[#25F4EE]" />
            <div className="w-8 h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#25F4EE] transition-all duration-75"
                style={{ width: `${micLevel}%` }}
              />
            </div>
          </div>
          {liveMode !== 'audio' && (
            <button
              type="button"
              onClick={() => onChangeQuality(quality === '1080p' ? '720p' : '1080p')}
              className="h-7 px-2 rounded-md bg-white/10 border border-white/15 text-[10px] font-bold text-white tabular-nums cursor-pointer"
            >
              {quality === '1080p' ? '1080p HD' : '720p'}
            </button>
          )}
        </div>
      </div>

      {/* Main Broadcast Deck */}
      <div className="rounded-2xl bg-neutral-950/92 backdrop-blur-xl border border-white/12 p-3.5 space-y-3 shadow-2xl">
        {/* Format Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {LIVE_MODES.map((m) => {
            const Icon = MODE_ICON_MAP[m.id];
            const isSel = liveMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeLiveMode(m.id)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 border transition-colors cursor-pointer ${
                  isSel
                    ? m.id === 'gaming'
                      ? 'bg-[#20D5EC] border-[#20D5EC] text-black'
                      : 'bg-white border-white text-black'
                    : 'bg-white/[0.06] border-white/10 text-white/80 hover:bg-white/[0.12]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Title Row */}
        <div className="flex items-center gap-2.5 pb-2.5 border-b border-white/10">
          <div className="w-10 h-10 rounded-xl bg-neutral-800 shrink-0 flex items-center justify-center overflow-hidden border border-white/15">
            {currentUserAvatar ? (
              <img
                src={currentUserAvatar}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <Radio className="w-4 h-4 text-[#FE2C55]" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={liveTitle}
              maxLength={120}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder={
                liveMode === 'gaming'
                  ? 'Titre du stream (ex : Ranked Warzone / FC 25)...'
                  : 'Titre de votre direct...'
              }
              className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-neutral-500 focus:outline-none"
            />
            <p className="text-[10.5px] text-neutral-400 truncate mt-0.5">
              {modeDef.description}
            </p>
          </div>
        </div>

        {/* Gaming Category Selector (only in Jeux LIVE mode) */}
        {liveMode === 'gaming' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] text-neutral-400">
              <span className="font-semibold text-[#25F4EE]">Catégorie de jeu</span>
              <span>Partage d’écran disponible en direct</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {GAME_CATEGORIES.map((cat) => {
                const isSel = gameCategory === cat.label;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onChangeGameCategory(cat.label)}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-semibold shrink-0 border transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-[#20D5EC]/20 border-[#20D5EC] text-[#25F4EE]'
                        : 'bg-white/[0.05] border-white/10 text-white/75 hover:bg-white/[0.1]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Community Goal Toggle & Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowGoalSetup((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/85 hover:text-white cursor-pointer"
            >
              <Target className={`w-3.5 h-3.5 ${goalUsd > 0 ? 'text-[#25F4EE]' : 'text-neutral-400'}`} />
              <span>
                {goalUsd > 0 ? `Objectif actif : $${goalUsd}` : 'Ajouter un objectif cadeaux'}
              </span>
            </button>
            <span className="text-[10.5px] text-neutral-400">50 % reversés au créateur</span>
          </div>

          {showGoalSetup && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                {LIVE_GOAL_PRESETS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChangeGoalUsd(val)}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border tabular-nums cursor-pointer ${
                      goalUsd === val
                        ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                        : 'bg-white/[0.05] border-white/10 text-white/75'
                    }`}
                  >
                    {val === 0 ? 'Aucun' : `$${val}`}
                  </button>
                ))}
              </div>
              {goalUsd > 0 && (
                <input
                  type="text"
                  value={goalLabel}
                  maxLength={60}
                  onChange={(e) => onChangeGoalLabel(e.target.value)}
                  placeholder="Nom de l’objectif (ex : Nouveau micro, Tournoi)..."
                  className="w-full h-9 px-3 rounded-lg bg-white/[0.07] border border-white/12 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#25F4EE]"
                />
              )}
            </div>
          )}
        </div>

        {/* Primary Launch CTA */}
        <button
          type="button"
          onClick={handleSubmit}
          className={`w-full h-11 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer shadow-lg ${
            liveMode === 'gaming'
              ? 'bg-gradient-to-r from-[#20D5EC] to-[#0ea5e9] text-black'
              : 'bg-[#FE2C55] hover:bg-[#e52349] text-white'
          }`}
        >
          {liveMode === 'gaming' ? (
            <Gamepad2 className="w-4 h-4" />
          ) : liveMode === 'audio' ? (
            <Mic className="w-4 h-4" />
          ) : (
            <Radio className="w-4 h-4" />
          )}
          <span>
            {liveMode === 'gaming'
              ? 'Lancer le LIVE Jeux'
              : liveMode === 'audio'
                ? 'Ouvrir le salon audio'
                : 'Lancer le direct'}
          </span>
        </button>
      </div>
    </div>
  );
}
