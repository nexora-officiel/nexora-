import React, { useEffect, useRef, useState } from 'react';
import {
  AtSign,
  Camera,
  Check,
  Columns2,
  Download,
  FileArchive,
  Gauge,
  Globe,
  Grid3X3,
  Hash,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Lock,
  Mic,
  Music,
  Radio,
  RefreshCw,
  Scissors,
  Send,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Square,
  Timer,
  Upload,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { CreateMode, DraftPost, VideoPost } from '../types/nexora';
import { PRESET_EDITABLE_SVGS, SOUND_LIBRARY } from '../data/initialFeed';
import { SvgLayerEditor } from './SvgLayerEditor';
import { apiFetch } from '../utils/apiClient';
import { useBackHandler } from '../utils/backNavigation';

interface CreateViewProps {
  drafts: DraftPost[];
  initialDraft?: DraftPost | null;
  initialMode?: CreateMode;
  duetSource?: { mode: 'duo' | 'collage'; video: VideoPost } | null;
  onClearDuetSource?: () => void;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onStartLive: (title: string) => void;
  onPublish: (payload: {
    mode: CreateMode;
    description: string;
    musicTitle: string;
    imageUrl?: string;
    videoUrl?: string;
    svgMarkup?: string;
    textOverlay?: string;
    filterCss?: string;
    templateLabel?: string;
    stickers?: string[];
    playbackSpeed?: number;
    visibility?: 'everyone' | 'friends' | 'private';
    allowComments?: boolean;
    allowDuet?: boolean;
    allowStitch?: boolean;
    coverLabel?: string;
    effectLabel?: string;
    duetFromHandle?: string;
    durationSec: number;
  }) => Promise<boolean>;
  onPublishStory: (payload: {
    mediaType: 'image' | 'video' | 'text';
    imageUrl?: string;
    videoUrl?: string;
    textOverlay?: string;
    filterCss?: string;
    bgGradient?: string;
  }) => Promise<boolean>;
  onSaveDraft: (draft: Omit<DraftPost, 'id' | 'savedAt'>) => void;
  onLoadDraft: (draft: DraftPost) => void;
  onClose: () => void;
}

const BOTTOM_MODES: CreateMode[] = [
  'STORY',
  'CAMÉRA',
  'MONTAGE',
  'MODÈLES',
  'PHOTO',
  'TEXTE',
  'CRÉER',
  'LIVE',
];

const DURATION_SUBTYPES = [
  { id: '15s', label: '15s', sec: 15 },
  { id: '60s', label: '60s (+1m)', sec: 68 },
  { id: '3m', label: '3m', sec: 180 },
];

const LIVE_SUBTYPES = [
  { id: 'cam', label: 'Caméra en direct', title: 'LIVE en direct sur NEXORA' },
  { id: 'qa', label: 'Session Q&A', title: 'Questions & Réponses en direct' },
  { id: 'colive', label: 'Co-LIVE', title: 'Session Co-LIVE en direct' },
];

const VIDEO_FILTERS = [
  { id: 'none', label: 'Original', css: '' },
  { id: 'night', label: 'Stade Nuit', css: 'contrast(1.18) saturate(1.25) brightness(0.95)' },
  { id: 'neon', label: 'Néon Cyber', css: 'saturate(1.45) contrast(1.15) hue-rotate(-8deg)' },
  { id: 'gold', label: 'Cinéma Or', css: 'sepia(0.22) contrast(1.12) brightness(1.04)' },
  { id: 'vibrant', label: 'Vibrant', css: 'saturate(1.38) brightness(1.06)' },
  { id: 'bw', label: 'Noir & Blanc', css: 'grayscale(1) contrast(1.25)' },
];

const EFFECT_PRESETS = [
  { id: 'none', label: 'Aucun', css: '' },
  { id: 'green', label: 'Écran vert', css: 'contrast(1.08) saturate(1.2)' },
  { id: 'vhs', label: 'Rétro VHS', css: 'sepia(0.18) contrast(1.22)' },
  { id: 'glow', label: 'Lumière Stade', css: 'brightness(1.12) contrast(1.08)' },
  { id: 'cyber', label: 'Glitch Néon', css: 'hue-rotate(12deg) saturate(1.5)' },
];

const STICKER_OPTIONS = ['⚽', '🔥', '🏆', '⚡', '🎯', '👑', '🎶', '💯'];

const PUBLISH_HASHTAGS = ['#NEXORA', '#PourToi', '#Creation', '#Tendance', '#Musique'];
const COVER_STYLES = ['Classique', 'Néon', 'Cinéma', 'Titre centré'] as const;

const VIDEO_TEMPLATES = [
  {
    id: 'tpl-cinema',
    label: 'Cinéma Nuit',
    description: '',
    musicTitle: SOUND_LIBRARY[0].title,
    durationSec: 68,
    filterCss: 'contrast(1.15) saturate(1.2)',
  },
  {
    id: 'tpl-neon',
    label: 'Néon Studio',
    description: '',
    musicTitle: SOUND_LIBRARY[2].title,
    durationSec: 74,
    filterCss: 'saturate(1.35) contrast(1.12)',
  },
  {
    id: 'tpl-dynamic',
    label: 'Montage Dynamique',
    description: '',
    musicTitle: SOUND_LIBRARY[1].title,
    durationSec: 65,
    filterCss: 'contrast(1.18)',
  },
  {
    id: 'tpl-bw',
    label: 'Noir & Blanc',
    description: '',
    musicTitle: SOUND_LIBRARY[3].title,
    durationSec: 62,
    filterCss: 'grayscale(1) contrast(1.25)',
  },
];

const SPEEDS = [0.5, 1, 1.5, 2] as const;

export function CreateView({
  drafts,
  initialDraft,
  initialMode,
  duetSource,
  onClearDuetSource,
  isAuthenticated,
  onRequireAuth,
  onStartLive,
  onPublish,
  onPublishStory,
  onSaveDraft,
  onLoadDraft,
  onClose,
}: CreateViewProps) {
  const [mode, setMode] = useState<CreateMode>(
    initialDraft?.mode ?? initialMode ?? 'CAMÉRA'
  );
  const [durationSec, setDurationSec] = useState<number>(
    initialDraft?.durationSec ?? 68
  );
  const [liveSubtype, setLiveSubtype] = useState(LIVE_SUBTYPES[0].id);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedFilterId, setSelectedFilterId] = useState('none');
  const [selectedEffectId, setSelectedEffectId] = useState('none');
  const [beautyEnabled, setBeautyEnabled] = useState(false);
  const [gridEnabled, setGridEnabled] = useState(false);
  const [audioMix, setAudioMix] = useState<'original' | 'music' | 'mix'>('mix');
  const [selectedStickers, setSelectedStickers] = useState<string[]>(
    initialDraft?.stickers ?? []
  );
  const [playbackSpeed, setPlaybackSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const [description, setDescription] = useState(
    initialDraft?.description ??
      (duetSource
        ? `#${duetSource.mode === 'duo' ? 'Duo' : 'Collage'} avec ${duetSource.video.authorHandle} #NEXORA`
        : '')
  );
  const [textOverlay, setTextOverlay] = useState(
    initialDraft?.textOverlay ?? ''
  );
  const [selectedSound, setSelectedSound] = useState(
    initialDraft?.musicTitle ??
      duetSource?.video.musicTitle ??
      SOUND_LIBRARY[0].title
  );

  // TikTok Publish Sheet Settings
  const [visibility, setVisibility] = useState<'everyone' | 'friends' | 'private'>(
    initialDraft?.visibility ?? 'everyone'
  );
  const [allowComments, setAllowComments] = useState<boolean>(
    initialDraft?.allowComments ?? true
  );
  const [allowDuet, setAllowDuet] = useState<boolean>(
    initialDraft?.allowDuet ?? true
  );
  const [allowStitch, setAllowStitch] = useState<boolean>(
    initialDraft?.allowStitch ?? true
  );
  const [saveToDevice, setSaveToDevice] = useState<boolean>(false);
  const [coverLabel, setCoverLabel] = useState<string>(COVER_STYLES[0]);

  const [soundPickerOpen, setSoundPickerOpen] = useState(false);
  const [draftsDrawerOpen, setDraftsDrawerOpen] = useState(false);
  const [filtersTrayOpen, setFiltersTrayOpen] = useState(false);
  const [effectsTrayOpen, setEffectsTrayOpen] = useState(false);
  const [stickersTrayOpen, setStickersTrayOpen] = useState(false);
  const [publishSheetOpen, setPublishSheetOpen] = useState(false);

  useBackHandler(publishSheetOpen, () => setPublishSheetOpen(false));
  useBackHandler(soundPickerOpen, () => setSoundPickerOpen(false));
  useBackHandler(draftsDrawerOpen, () => setDraftsDrawerOpen(false));
  useBackHandler(filtersTrayOpen, () => setFiltersTrayOpen(false));
  useBackHandler(effectsTrayOpen, () => setEffectsTrayOpen(false));
  useBackHandler(stickersTrayOpen, () => setStickersTrayOpen(false));

  const [uploadedImage, setUploadedImage] = useState<string | undefined>(
    initialDraft?.imageUrl
  );
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | undefined>(
    undefined
  );
  const [localPreviewVideo, setLocalPreviewVideo] = useState<string | undefined>(
    undefined
  );
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [svgMarkup, setSvgMarkup] = useState<string>(
    initialDraft?.svgMarkup ?? ''
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const uploadedPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bottomModesRef = useRef<HTMLDivElement | null>(null);

  const [cameraError, setCameraError] = useState<boolean>(false);

  const activeFilter =
    VIDEO_FILTERS.find((f) => f.id === selectedFilterId) ?? VIDEO_FILTERS[0];
  const activeEffect =
    EFFECT_PRESETS.find((e) => e.id === selectedEffectId) ?? EFFECT_PRESETS[0];
  const activeTemplate = VIDEO_TEMPLATES.find((t) => t.id === selectedTemplateId);

  const stopCamera = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setIsRecording(false);
    setRecordingSec(0);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (localPreviewVideo && localPreviewVideo.startsWith('blob:')) {
        URL.revokeObjectURL(localPreviewVideo);
      }
    };
  }, [localPreviewVideo]);

  // Camera is started on-demand to keep CreateView instant and light on low-end phones.
  // Release camera tracks when switching away from camera modes.
  useEffect(() => {
    const cameraModes: CreateMode[] = ['CAMÉRA', 'MONTAGE', 'STORY', 'PHOTO', 'LIVE'];
    if (!cameraModes.includes(mode) && cameraActive) {
      stopCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    if (uploadedPreviewVideoRef.current) {
      uploadedPreviewVideoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, uploadedVideoUrl, localPreviewVideo]);

  const uploadBinaryMedia = async (blob: Blob, contentType: string) => {
    if (!isAuthenticated) {
      setStatusMsg('Connectez-vous à votre compte pour importer une vidéo ou photo.');
      onRequireAuth();
      return;
    }

    setUploadingMedia(true);
    setStatusMsg('Envoi du média vers le serveur...');
    try {
      const normalizedType = contentType.split(';')[0].trim() || 'video/mp4';
      const res = await apiFetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': normalizedType },
        body: blob,
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        mediaType?: 'video' | 'image';
        error?: string;
      } | null;

      if (res.status === 401) {
        setStatusMsg('Session requise : connectez-vous pour publier.');
        onRequireAuth();
        return;
      }

      if (!res.ok || !data?.url) {
        setStatusMsg(data?.error || 'Échec de l’envoi du fichier.');
        return;
      }

      if (data.mediaType === 'video') {
        setUploadedVideoUrl(data.url);
        setUploadedImage(undefined);
        setStatusMsg('Vidéo importée ! Ajustez le montage puis publiez.');
      } else {
        setUploadedImage(data.url);
        setUploadedVideoUrl(undefined);
        setStatusMsg('Photo prête à être publiée !');
      }
      setTimeout(() => setStatusMsg(null), 2600);
    } catch {
      setStatusMsg('Erreur réseau pendant l’envoi du fichier.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const startCameraStream = async (nextFacing: 'environment' | 'user' = facingMode) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(true);
      return false;
    }
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      let stream: MediaStream;
      const lightVideoConstraints: MediaTrackConstraints = {
        facingMode: nextFacing,
        width: { ideal: 640 },
        height: { ideal: 1136 },
        frameRate: { ideal: 24, max: 30 },
      };
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: lightVideoConstraints,
          audio: true,
        });
      } catch {
        // Fallback to video-only if microphone permission is unavailable
        stream = await navigator.mediaDevices.getUserMedia({
          video: lightVideoConstraints,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraError(false);
      setCameraActive(true);
      setUploadedVideoUrl(undefined);
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }
      }, 60);
      return true;
    } catch {
      setCameraError(true);
      return false;
    }
  };

  const capturePhotoFromCamera = async () => {
    const vid = videoPreviewRef.current;
    if (!vid || !cameraActive || vid.videoWidth === 0) {
      setPublishSheetOpen(true);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (activeFilterCss) ctx.filter = activeFilterCss;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopCamera();
        const dataPreview = canvas.toDataURL('image/jpeg', 0.9);
        setUploadedImage(dataPreview);
        void uploadBinaryMedia(blob, 'image/jpeg');
        setPublishSheetOpen(true);
      },
      'image/jpeg',
      0.92
    );
  };

  const beginRecordingNow = () => {
    if (!streamRef.current) return;
    try {
      chunksRef.current = [];
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(streamRef.current, {
          videoBitsPerSecond: 650_000,
          audioBitsPerSecond: 48_000,
        });
      } catch {
        recorder = new MediaRecorder(streamRef.current);
      }
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const previewUrl = URL.createObjectURL(blob);
        setLocalPreviewVideo(previewUrl);
        stopCamera();
        void uploadBinaryMedia(blob, 'video/webm');
        setPublishSheetOpen(true);
      };
      recorderRef.current = recorder;
      recorder.start(1000);
      setIsRecording(true);
      setRecordingSec(0);
    } catch {
      setStatusMsg('Enregistrement non supporté sur ce navigateur.');
      stopCamera();
    }
  };

  const handleShutterClick = async () => {
    if (mode === 'LIVE') {
      handleLaunchRealLive();
      return;
    }
    if (mode === 'PHOTO') {
      if (cameraActive) {
        await capturePhotoFromCamera();
      } else {
        setPublishSheetOpen(true);
      }
      return;
    }
    if (mode === 'MODÈLES' || mode === 'TEXTE' || mode === 'CRÉER') {
      setPublishSheetOpen(true);
      return;
    }

    if (!cameraActive) {
      const ok = await startCameraStream();
      if (!ok) {
        setStatusMsg('Autorisez la caméra ou utilisez Importer.');
        return;
      }
    }

    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (timerSec > 0) {
      setCountdown(timerSec);
      let remaining = timerSec;
      const tId = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(tId);
          setCountdown(null);
          beginRecordingNow();
        } else {
          setCountdown(remaining);
        }
      }, 1000);
    } else {
      beginRecordingNow();
    }
  };

  const handleFlipCamera = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      await startCameraStream(next);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 48 * 1024 * 1024) {
      setStatusMsg('Fichier trop volumineux (maximum 48 Mo).');
      return;
    }
    stopCamera();
    if (file.type.startsWith('video/')) {
      const previewUrl = URL.createObjectURL(file);
      setLocalPreviewVideo(previewUrl);
    }
    void uploadBinaryMedia(file, file.type || 'video/mp4');
  };

  const handleSelectTemplate = (tpl: (typeof VIDEO_TEMPLATES)[number]) => {
    setSelectedTemplateId(tpl.id);
    setSelectedSound(tpl.musicTitle);
    setDurationSec(tpl.durationSec);
    setStatusMsg(`Style « ${tpl.label} » sélectionné · Importez votre vidéo ou photo.`);
    setTimeout(() => setStatusMsg(null), 2200);
  };

  const handlePublishClick = async () => {
    if (uploadingMedia || publishing) return;
    if (!isAuthenticated) {
      setStatusMsg('Veuillez vous connecter avant de publier.');
      onRequireAuth();
      return;
    }

    if (mode === 'LIVE') {
      setPublishSheetOpen(false);
      handleLaunchRealLive();
      return;
    }

    if (mode === 'STORY') {
      if (!uploadedVideoUrl && !uploadedImage && !textOverlay.trim() && !description.trim()) {
        setStatusMsg('Filmez, importez une image/vidéo ou saisissez un texte pour votre Story.');
        return;
      }
      setPublishing(true);
      try {
        const mediaType: 'image' | 'video' | 'text' = uploadedVideoUrl
          ? 'video'
          : uploadedImage
            ? 'image'
            : 'text';
        const ok = await onPublishStory({
          mediaType,
          imageUrl: mediaType === 'image' ? uploadedImage : undefined,
          videoUrl: mediaType === 'video' ? uploadedVideoUrl : undefined,
          textOverlay: textOverlay.trim() || description.trim() || undefined,
          filterCss: activeFilter.css || undefined,
        });
        if (!ok) {
          setStatusMsg('Publication de story impossible.');
        } else {
          setPublishSheetOpen(false);
        }
      } finally {
        setPublishing(false);
      }
      return;
    }

    if (
      (mode === 'CAMÉRA' || mode === 'MONTAGE' || mode === 'PHOTO' || mode === 'MODÈLES') &&
      !uploadedVideoUrl &&
      !uploadedImage
    ) {
      setStatusMsg('Filmez une vidéo, prenez une photo ou importez un fichier depuis votre appareil.');
      return;
    }

    if (mode === 'TEXTE' && !textOverlay.trim()) {
      setStatusMsg('Écrivez votre texte avant de publier.');
      return;
    }

    if (mode === 'CRÉER' && !svgMarkup.trim()) {
      setStatusMsg('Créez ou générez un visuel avant de publier.');
      return;
    }

    const finalDescription =
      description.trim() ||
      (mode === 'TEXTE' ? textOverlay.trim() : 'Publication NEXORA');

    if (saveToDevice && (localPreviewVideo || uploadedVideoUrl || uploadedImage)) {
      try {
        const a = document.createElement('a');
        a.href = localPreviewVideo || uploadedVideoUrl || uploadedImage!;
        a.download = `nexora-creation-${Date.now()}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch {
        // Ignore download fallback errors
      }
    }

    setPublishing(true);
    try {
      const ok = await onPublish({
        mode,
        description: finalDescription,
        musicTitle:
          audioMix === 'original'
            ? 'Son original · NEXORA'
            : selectedSound,
        imageUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedImage,
        videoUrl:
          mode === 'CAMÉRA' || mode === 'MONTAGE' || mode === 'MODÈLES'
            ? uploadedVideoUrl
            : undefined,
        svgMarkup: mode === 'CRÉER' ? svgMarkup : undefined,
        textOverlay:
          mode === 'TEXTE' || mode === 'MONTAGE' ? textOverlay.trim() || undefined : undefined,
        filterCss: activeFilterCss,
        templateLabel: activeTemplate?.label,
        stickers: selectedStickers.length > 0 ? selectedStickers : undefined,
        playbackSpeed,
        visibility,
        allowComments,
        allowDuet,
        allowStitch,
        coverLabel,
        effectLabel: activeEffect.id !== 'none' ? activeEffect.label : undefined,
        duetFromHandle: duetSource?.video.authorHandle,
        durationSec,
      });
      if (!ok) {
        setStatusMsg('Publication impossible. Vérifiez votre connexion.');
      } else {
        onClearDuetSource?.();
        setPublishSheetOpen(false);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleLaunchRealLive = () => {
    if (!isAuthenticated) {
      setStatusMsg('Connectez-vous pour démarrer un LIVE en direct.');
      onRequireAuth();
      return;
    }
    stopCamera();
    const sub = LIVE_SUBTYPES.find((s) => s.id === liveSubtype);
    onStartLive(description.trim() || sub?.title || 'LIVE en direct sur NEXORA !');
  };

  const handleSaveDraftClick = () => {
    onSaveDraft({
      mode,
      description: description.trim() || 'Brouillon NEXORA',
      musicTitle: selectedSound,
      imageUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedImage,
      svgMarkup: mode === 'CRÉER' ? svgMarkup : undefined,
      textOverlay: mode === 'TEXTE' || mode === 'MONTAGE' ? textOverlay : undefined,
      filterCss: activeFilterCss,
      stickers: selectedStickers.length > 0 ? selectedStickers : undefined,
      visibility,
      allowComments,
      allowDuet,
      allowStitch,
      durationSec,
    });
    setStatusMsg('Brouillon sauvegardé !');
    setTimeout(() => setStatusMsg(null), 2200);
    setPublishSheetOpen(false);
  };

  const toggleSticker = (stk: string) => {
    setSelectedStickers((prev) =>
      prev.includes(stk)
        ? prev.filter((item) => item !== stk)
        : prev.length < 6
          ? [...prev, stk]
          : prev
    );
  };

  const activeVideoPreview = uploadedVideoUrl || localPreviewVideo;
  const beautyCss = beautyEnabled ? 'brightness(1.08) contrast(1.04) saturate(1.1)' : '';
  const combinedFilterParts = [
    activeFilter.css || activeTemplate?.filterCss || '',
    activeEffect.css || '',
    beautyCss,
  ].filter(Boolean);
  const activeFilterCss =
    combinedFilterParts.length > 0 ? combinedFilterParts.join(' ') : undefined;

  return (
    <div className="relative h-[calc(100dvh-64px)] bg-black text-white flex flex-col overflow-hidden select-none">
      {/* Top Floating Bar (TikTok style) */}
      <header className="relative z-30 pt-[max(0.65rem,env(safe-area-inset-top))] pb-2 px-3 sm:px-5 flex items-center justify-between gap-2 bg-gradient-to-b from-black/85 to-transparent">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          aria-label="Fermer la création"
          className="w-10 h-10 rounded-full bg-black/50 hover:bg-neutral-900 flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Center Sound Pill */}
        <button
          type="button"
          onClick={() => setSoundPickerOpen(true)}
          className="h-9 px-4 rounded-full bg-neutral-900/90 border border-white/15 hover:border-white text-xs font-semibold inline-flex items-center gap-2 max-w-[220px] cursor-pointer"
        >
          <Music className="w-3.5 h-3.5 text-[#FE2C55] shrink-0" />
          <span className="truncate">Ajouter un son · {selectedSound}</span>
        </button>

        <button
          type="button"
          onClick={() => setDraftsDrawerOpen(true)}
          className="h-9 px-3 rounded-full bg-black/50 hover:bg-neutral-900 text-xs font-semibold text-neutral-200 whitespace-nowrap cursor-pointer"
        >
          Brouillons ({drafts.length})
        </button>
      </header>

      {statusMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 max-w-sm w-full">
          <div className="py-2 px-4 rounded-xl bg-neutral-900/95 border border-[#25F4EE]/50 text-xs font-semibold text-center text-white flex items-center justify-center gap-2 shadow-lg">
            {uploadingMedia && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#25F4EE]" />}
            <span>{statusMsg}</span>
          </div>
        </div>
      )}

      {/* Main Stage */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {mode === 'CRÉER' ? (
          <div className="w-full h-full overflow-y-auto px-3 sm:px-6 pb-4">
            <div className="max-w-3xl mx-auto rounded-2xl bg-neutral-950 border border-neutral-800 p-4 space-y-3">
              <div>
                <h2 className="font-display font-bold text-sm sm:text-base">
                  Studio de calques SVG
                </h2>
                <p className="text-xs text-neutral-400">
                  Modifiez les calques ou générez un visuel puis appuyez sur Suivant en bas.
                </p>
              </div>
              <SvgLayerEditor value={svgMarkup} onChange={setSvgMarkup} />
            </div>
          </div>
        ) : (
          <div className="relative w-full max-w-[460px] h-full mx-auto bg-neutral-950 overflow-hidden sm:rounded-3xl sm:border sm:border-neutral-800 flex items-center justify-center">
            {mode === 'TEXTE' ? (
              <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-black to-[#FE2C55]/40 p-6 flex flex-col items-center justify-center text-center gap-4">
                <p className="font-display font-extrabold text-2xl text-white">
                  {textOverlay}
                </p>
                <input
                  type="text"
                  value={textOverlay}
                  onChange={(e) => setTextOverlay(e.target.value)}
                  placeholder="Écrivez votre texte..."
                  className="w-full max-w-xs h-10 px-3.5 rounded-xl bg-black/70 border border-white/25 text-center text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                />
              </div>
            ) : cameraActive ? (
              <video
                ref={videoPreviewRef}
                autoPlay
                muted
                playsInline
                style={{ filter: activeFilterCss }}
                className="w-full h-full object-cover"
              />
            ) : activeVideoPreview ? (
              <video
                ref={uploadedPreviewVideoRef}
                src={activeVideoPreview}
                autoPlay
                loop
                muted
                playsInline
                style={{ filter: activeFilterCss }}
                className="w-full h-full object-cover"
              />
            ) : uploadedImage ? (
              <img
                src={uploadedImage}
                alt="Aperçu création"
                referrerPolicy="no-referrer"
                style={{ filter: activeFilterCss }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center px-6 gap-4">
                <div className="w-16 h-16 rounded-full bg-white/10 border border-white/15 flex items-center justify-center">
                  <Camera className="w-8 h-8 text-white" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white">
                    Prêt à créer ?
                  </p>
                  <p className="text-xs text-neutral-400 max-w-[240px]">
                    Ouvrez la caméra à la demande ou importez directement une vidéo/photo légère depuis votre téléphone.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full max-w-[240px]">
                  <button
                    type="button"
                    onClick={() => void startCameraStream(facingMode)}
                    className="w-full h-10 px-4 rounded-xl bg-[#FE2C55] hover:bg-[#e52349] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Activer la caméra</span>
                  </button>
                  <label className="w-full h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#25F4EE]" />
                    <span>Importer</span>
                    <input
                      type="file"
                      accept="video/*,image/*"
                      className="sr-only"
                      onChange={handleFileChange}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Duet / Collage split-preview badge */}
            {duetSource && (
              <div className="absolute top-3 left-3 right-16 z-20 p-2 rounded-2xl bg-black/80 border border-[#25F4EE]/45 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Columns2 className="w-4 h-4 text-[#25F4EE] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white truncate">
                      {duetSource.mode === 'duo' ? 'Mode Duo' : 'Mode Collage'} avec{' '}
                      {duetSource.video.authorHandle}
                    </div>
                    <div className="text-[10px] text-neutral-300 truncate">
                      {duetSource.video.musicTitle}
                    </div>
                  </div>
                </div>
                {onClearDuetSource && (
                  <button
                    type="button"
                    onClick={onClearDuetSource}
                    aria-label="Quitter le mode Duo"
                    className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* 3x3 Composition Grid Guide */}
            {gridEnabled && (
              <div className="absolute inset-0 z-10 pointer-events-none grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/15" />
                ))}
              </div>
            )}

            {/* Active Stickers Overlay */}
            {selectedStickers.length > 0 && (
              <div className="absolute top-16 left-4 z-20 flex flex-wrap gap-2 max-w-[200px]">
                {selectedStickers.map((stk) => (
                  <button
                    key={stk}
                    type="button"
                    onClick={() => toggleSticker(stk)}
                    title="Cliquer pour retirer le sticker"
                    className="text-3xl drop-shadow-lg hover:scale-110 transition-transform cursor-pointer"
                  >
                    {stk}
                  </button>
                ))}
              </div>
            )}

            {/* Story overlay & photo snapshot */}
            {mode === 'STORY' && (
              <div className="absolute top-4 left-4 right-16 z-20 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-[#25F4EE] to-[#FE2C55] text-[11px] font-extrabold text-white shadow">
                    <Sparkles className="w-3 h-3" />
                    <span>STORY 24H</span>
                  </span>
                  {cameraActive && (
                    <button
                      type="button"
                      onClick={() => void capturePhotoFromCamera()}
                      className="px-2.5 py-1 rounded-md bg-black/80 border border-white/25 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3 h-3 text-[#25F4EE]" />
                      <span>Photo</span>
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={textOverlay}
                  onChange={(e) => setTextOverlay(e.target.value)}
                  placeholder="Texte sur votre Story (optionnel)..."
                  className="w-full h-9 px-3 rounded-xl bg-black/65 border border-white/20 text-xs text-white focus:outline-none focus:border-[#25F4EE]"
                />
              </div>
            )}

            {/* Montage text overlay badge */}
            {mode === 'MONTAGE' && (
              <div className="absolute top-4 left-4 right-16 z-20 space-y-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/70 border border-[#25F4EE]/50 text-[11px] font-bold text-[#25F4EE]">
                  <Scissors className="w-3 h-3" />
                  <span>Montage · {playbackSpeed}x · {durationSec}s</span>
                </span>
                <input
                  type="text"
                  value={textOverlay}
                  onChange={(e) => setTextOverlay(e.target.value)}
                  placeholder="Texte sur le montage..."
                  className="w-full h-9 px-3 rounded-xl bg-black/65 border border-white/20 text-xs text-white focus:outline-none focus:border-[#FE2C55]"
                />
              </div>
            )}

            {mode === 'LIVE' && (
              <div className="absolute top-4 left-4 z-20 px-3 py-1 rounded-md bg-[#FE2C55] text-white text-xs font-bold inline-flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>PRÊT POUR LE LIVE</span>
              </div>
            )}

            {cameraError &&
              !cameraActive &&
              (mode === 'CAMÉRA' || mode === 'STORY' || mode === 'MONTAGE') && (
                <button
                  type="button"
                  onClick={() => void startCameraStream()}
                  className="absolute bottom-4 left-4 z-20 px-3 py-1.5 rounded-xl bg-black/80 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#FE2C55]" />
                  <span>Activer la caméra</span>
                </button>
              )}

            {/* Countdown overlay */}
            {countdown !== null && (
              <div className="absolute inset-0 z-30 bg-black/45 flex items-center justify-center">
                <span className="font-display font-extrabold text-7xl text-white drop-shadow-lg animate-pulse">
                  {countdown}
                </span>
              </div>
            )}

            {/* Recording timer badge */}
            {isRecording && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#FE2C55] text-white text-xs font-mono-num font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span>
                  {String(Math.floor(recordingSec / 60)).padStart(2, '0')}:
                  {String(recordingSec % 60).padStart(2, '0')}
                </span>
              </div>
            )}

            {/* Right-Side Complete TikTok Tools Rail */}
            {mode !== 'TEXTE' && (
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2 max-h-[82%] overflow-y-auto no-scrollbar py-1">
                <button
                  type="button"
                  onClick={() => void handleFlipCamera()}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-black/75 border border-white/15 flex items-center justify-center">
                    <RefreshCw className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Retourner</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const idx = SPEEDS.indexOf(playbackSpeed);
                    setPlaybackSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
                  }}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-black/75 border border-white/15 flex items-center justify-center text-[11px] font-bold font-mono-num">
                    {playbackSpeed}x
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Vitesse</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFiltersTrayOpen((v) => !v);
                    setEffectsTrayOpen(false);
                    setStickersTrayOpen(false);
                  }}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      selectedFilterId !== 'none'
                        ? 'bg-[#FE2C55] border-[#FE2C55]'
                        : 'bg-black/75 border-white/15'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Filtres</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEffectsTrayOpen((v) => !v);
                    setFiltersTrayOpen(false);
                    setStickersTrayOpen(false);
                  }}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      selectedEffectId !== 'none'
                        ? 'bg-[#25F4EE] text-black border-[#25F4EE]'
                        : 'bg-black/75 border-white/15'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Effets</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBeautyEnabled((v) => !v)}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      beautyEnabled
                        ? 'bg-[#FE2C55] border-[#FE2C55]'
                        : 'bg-black/75 border-white/15'
                    }`}
                  >
                    <Wand2 className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Beauté</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStickersTrayOpen((v) => !v);
                    setFiltersTrayOpen(false);
                    setEffectsTrayOpen(false);
                  }}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      selectedStickers.length > 0
                        ? 'bg-amber-400 text-black border-amber-400'
                        : 'bg-black/75 border-white/15'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Stickers</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))
                  }
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      timerSec > 0
                        ? 'bg-[#25F4EE] text-black border-[#25F4EE]'
                        : 'bg-black/75 border-white/15'
                    }`}
                  >
                    <Timer className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">
                    {timerSec === 0 ? 'Minuteur' : `${timerSec}s`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setGridEnabled((v) => !v)}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      gridEnabled
                        ? 'bg-white text-black border-white'
                        : 'bg-black/75 border-white/15'
                    }`}
                  >
                    <Grid3X3 className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Grille</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setAudioMix((prev) =>
                      prev === 'mix' ? 'original' : prev === 'original' ? 'music' : 'mix'
                    )
                  }
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-black/75 border border-white/15 flex items-center justify-center">
                    <Mic className="w-4 h-4 text-[#25F4EE]" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">
                    {audioMix === 'mix'
                      ? 'Mix Audio'
                      : audioMix === 'original'
                        ? 'Voix'
                        : 'Musique'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('MONTAGE')}
                  className="flex flex-col items-center gap-0.5 text-white cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      mode === 'MONTAGE'
                        ? 'bg-[#FE2C55] border-[#FE2C55]'
                        : 'bg-black/75 border-white/15'
                    }`}
                  >
                    <Gauge className="w-4 h-4" />
                  </span>
                  <span className="text-[9px] font-semibold drop-shadow">Montage</span>
                </button>
              </div>
            )}

            {/* Quick Filters Pop-up Tray */}
            {filtersTrayOpen && (
              <div className="absolute bottom-3 left-3 right-3 z-30 p-2.5 rounded-2xl bg-black/85 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar">
                {VIDEO_FILTERS.map((flt) => {
                  const active = flt.id === selectedFilterId;
                  return (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => {
                        setSelectedFilterId(flt.id);
                        setFiltersTrayOpen(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#FE2C55] text-white'
                          : 'bg-neutral-900 text-neutral-300 hover:text-white'
                      }`}
                    >
                      {flt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Effects Pop-up Tray */}
            {effectsTrayOpen && (
              <div className="absolute bottom-3 left-3 right-3 z-30 p-2.5 rounded-2xl bg-black/85 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar">
                {EFFECT_PRESETS.map((eff) => {
                  const active = eff.id === selectedEffectId;
                  return (
                    <button
                      key={eff.id}
                      type="button"
                      onClick={() => {
                        setSelectedEffectId(eff.id);
                        setEffectsTrayOpen(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#25F4EE] text-black'
                          : 'bg-neutral-900 text-neutral-300 hover:text-white'
                      }`}
                    >
                      {eff.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Stickers Pop-up Tray */}
            {stickersTrayOpen && (
              <div className="absolute bottom-3 left-3 right-3 z-30 p-2.5 rounded-2xl bg-black/85 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar">
                {STICKER_OPTIONS.map((stk) => {
                  const active = selectedStickers.includes(stk);
                  return (
                    <button
                      key={stk}
                      type="button"
                      onClick={() => toggleSticker(stk)}
                      className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#FE2C55]/30 border border-[#FE2C55]'
                          : 'bg-neutral-900 hover:bg-neutral-800'
                      }`}
                    >
                      {stk}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* TIKTOK-STYLE BOTTOM DOCK: Sub-types -> Shutter/Actions -> Modes tout en bas */}
      <footer className="relative z-30 bg-black/95 border-t border-neutral-900 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] px-3">
        <div className="max-w-lg mx-auto space-y-2.5">
          {/* 1. Dynamic Sub-types Strip (Durées / Modèles / Sous-types LIVE) */}
          {(mode === 'CAMÉRA' || mode === 'MONTAGE') && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar">
              {DURATION_SUBTYPES.map((sub) => {
                const isSel = durationSec === sub.sec;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setDurationSec(sub.sec)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-white text-black'
                        : 'bg-neutral-900 text-neutral-300 hover:text-white'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          )}

          {mode === 'MODÈLES' && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {VIDEO_TEMPLATES.map((tpl) => {
                const isSel = selectedTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`px-3 py-1.5 rounded-xl border text-left flex items-center gap-2 shrink-0 cursor-pointer ${
                      isSel
                        ? 'border-[#FE2C55] bg-[#FE2C55]/20 text-white'
                        : 'border-neutral-800 bg-neutral-900 text-neutral-300'
                    }`}
                  >
                    <LayoutTemplate className="w-3.5 h-3.5 text-[#25F4EE] shrink-0" />
                    <span className="text-[11px] font-bold whitespace-nowrap">
                      {tpl.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {mode === 'LIVE' && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar">
              {LIVE_SUBTYPES.map((sub) => {
                const isSel = liveSubtype === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setLiveSubtype(sub.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      isSel
                        ? 'bg-[#FE2C55] text-white'
                        : 'bg-neutral-900 text-neutral-300'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* 2. TikTok Main Action Row: Importer | Shutter/Go Live | Suivant */}
          <div className="flex items-center justify-between gap-4 px-2">
            <label className="w-24 h-10 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-white/30 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5 text-[#25F4EE] shrink-0" />
              <span className="truncate">
                {uploadingMedia ? 'Envoi...' : 'Importer'}
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                disabled={uploadingMedia}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {mode === 'LIVE' ? (
              <button
                type="button"
                onClick={() => void handleShutterClick()}
                className="h-12 px-6 rounded-full bg-[#FE2C55] hover:bg-[#e8244b] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                <span>Passer en LIVE</span>
              </button>
            ) : mode === 'CAMÉRA' || mode === 'MONTAGE' || mode === 'STORY' || mode === 'PHOTO' ? (
              <button
                type="button"
                onClick={() => void handleShutterClick()}
                aria-label={
                  mode === 'PHOTO'
                    ? 'Prendre une photo'
                    : isRecording
                      ? 'Arrêter enregistrement'
                      : 'Filmer'
                }
                className="w-16 h-16 rounded-full border-4 border-white p-1 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                {isRecording ? (
                  <span className="w-7 h-7 rounded-md bg-[#FE2C55] flex items-center justify-center">
                    <Square className="w-4 h-4 fill-white text-white" />
                  </span>
                ) : mode === 'PHOTO' ? (
                  <span className="w-full h-full rounded-full bg-white flex items-center justify-center">
                    <Camera className="w-5 h-5 text-black" />
                  </span>
                ) : (
                  <span className="w-full h-full rounded-full bg-[#FE2C55] flex items-center justify-center">
                    <Video className="w-5 h-5 text-white" />
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPublishSheetOpen(true)}
                className="h-12 px-6 rounded-full bg-[#FE2C55] hover:bg-[#e8244b] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Publier ce {mode.toLowerCase()}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPublishSheetOpen(true)}
              className="w-24 h-10 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <span>{mode === 'STORY' ? 'Publier' : 'Suivant'}</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 3. Very Bottom TikTok Modes Strip (tout en bas !) */}
          <div
            ref={bottomModesRef}
            className="flex items-center justify-start sm:justify-center gap-4 overflow-x-auto no-scrollbar pt-1 pb-0.5 px-2"
          >
            {BOTTOM_MODES.map((m) => {
              const isActive = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    if (
                      m !== 'CAMÉRA' &&
                      m !== 'MONTAGE' &&
                      m !== 'STORY' &&
                      m !== 'PHOTO' &&
                      m !== 'LIVE'
                    ) {
                      stopCamera();
                    }
                    setMode(m);
                  }}
                  className={`relative pb-1.5 text-xs font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-white'
                      : 'text-neutral-500 hover:text-neutral-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {m === 'LIVE' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FE2C55]" />
                    )}
                    {m}
                  </span>
                  {isActive && (
                    <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-4 h-0.5 rounded-full bg-white" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </footer>

      {/* Publish Details Sheet (Suivant -> Brouillons / Publier complet TikTok) */}
      {publishSheetOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-neutral-950 border border-neutral-800 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-white">
                {mode === 'STORY'
                  ? 'Publier votre Story (24h)'
                  : 'Finaliser la publication'}
              </h3>
              <button
                type="button"
                onClick={() => setPublishSheetOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-neutral-900 border border-neutral-800">
              <div className="relative w-16 h-20 rounded-xl overflow-hidden bg-black flex items-center justify-center shrink-0">
                {activeVideoPreview ? (
                  <video
                    src={activeVideoPreview}
                    muted
                    style={{ filter: activeFilterCss }}
                    className="w-full h-full object-cover"
                  />
                ) : uploadedImage ? (
                  <img
                    src={uploadedImage}
                    alt="Aperçu"
                    style={{ filter: activeFilterCss }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-neutral-500" />
                )}
                <span className="absolute inset-x-0 bottom-0 py-0.5 bg-black/80 text-[9px] font-bold text-center text-white">
                  {coverLabel}
                </span>
              </div>
              <div className="min-w-0 flex-1 text-xs space-y-0.5">
                <div className="font-bold text-white">
                  Mode : {mode}
                  {activeTemplate ? ` · ${activeTemplate.label}` : ''}
                </div>
                <div className="text-neutral-400 truncate">Son : {selectedSound}</div>
                <div className="text-[#25F4EE]">
                  {mode === 'STORY'
                    ? `Visible 24h · Filtre : ${activeFilter.label}`
                    : `Durée : ${durationSec}s · ${playbackSpeed}x · ${activeFilter.label}`}
                </div>
                {mode !== 'STORY' && (
                  <div className="flex items-center gap-1 pt-1 overflow-x-auto no-scrollbar">
                    {COVER_STYLES.map((cStyle) => (
                      <button
                        key={cStyle}
                        type="button"
                        onClick={() => setCoverLabel(cStyle)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap cursor-pointer ${
                          coverLabel === cStyle
                            ? 'bg-[#FE2C55] text-white'
                            : 'bg-neutral-800 text-neutral-300'
                        }`}
                      >
                        {cStyle}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {mode === 'STORY' ? (
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Légende de votre Story
                </label>
                <input
                  type="text"
                  value={textOverlay}
                  onChange={(e) => setTextOverlay(e.target.value)}
                  placeholder="Ajoutez un texte sur votre story..."
                  className="w-full h-11 px-3.5 rounded-xl bg-neutral-900 border border-neutral-800 text-base sm:text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#25F4EE]"
                />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-neutral-300">
                    Description, Hashtags &amp; Mentions
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Décrivez votre vidéo... #NEXORA"
                    className="w-full p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 text-base sm:text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FE2C55]"
                  />
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() =>
                        setDescription((prev) =>
                          prev.endsWith(' ') || prev === '' ? `${prev}@nexora ` : `${prev} @nexora `
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-700 text-[11px] font-bold text-[#25F4EE] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <AtSign className="w-3 h-3" />
                      <span>Mentionner</span>
                    </button>
                    {PUBLISH_HASHTAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setDescription((prev) =>
                            prev.includes(tag)
                              ? prev
                              : prev.trim()
                                ? `${prev.trim()} ${tag}`
                                : tag
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-neutral-600 text-[11px] font-semibold text-neutral-200 inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                      >
                        <Hash className="w-3 h-3 text-[#FE2C55]" />
                        <span>{tag.slice(1)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Audience selector */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-neutral-300">
                    Qui peut regarder cette vidéo
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'everyone' as const, label: 'Tout le monde', icon: Globe },
                      { id: 'friends' as const, label: 'Amis', icon: Users },
                      { id: 'private' as const, label: 'Moi seul', icon: Lock },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = visibility === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setVisibility(opt.id)}
                          className={`h-10 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                              : 'bg-neutral-900 border-neutral-800 text-neutral-300'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* TikTok Publishing Permissions & Options */}
                <div className="rounded-2xl bg-neutral-900 border border-neutral-800 divide-y divide-neutral-800/80">
                  <label className="flex items-center justify-between p-3 cursor-pointer">
                    <span className="text-xs font-semibold text-white">
                      Autoriser les commentaires
                    </span>
                    <input
                      type="checkbox"
                      checked={allowComments}
                      onChange={(e) => setAllowComments(e.target.checked)}
                      className="w-4 h-4 accent-[#FE2C55]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 cursor-pointer">
                    <span className="text-xs font-semibold text-white">
                      Autoriser le Duo
                    </span>
                    <input
                      type="checkbox"
                      checked={allowDuet}
                      onChange={(e) => setAllowDuet(e.target.checked)}
                      className="w-4 h-4 accent-[#FE2C55]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 cursor-pointer">
                    <span className="text-xs font-semibold text-white">
                      Autoriser le Collage
                    </span>
                    <input
                      type="checkbox"
                      checked={allowStitch}
                      onChange={(e) => setAllowStitch(e.target.checked)}
                      className="w-4 h-4 accent-[#FE2C55]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 cursor-pointer">
                    <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-[#25F4EE]" />
                      <span>Enregistrer sur l’appareil</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={saveToDevice}
                      onChange={(e) => setSaveToDevice(e.target.checked)}
                      className="w-4 h-4 accent-[#25F4EE]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 cursor-pointer">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Format long (&gt; 1 minute)
                      </div>
                      <div className="text-[10px] text-neutral-400">
                        Éligible au Programme de récompenses NEXORA Studio
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={durationSec >= 60}
                      onChange={(e) => setDurationSec(e.target.checked ? 68 : 28)}
                      className="w-4 h-4 accent-[#FE2C55]"
                    />
                  </label>
                </div>
              </>
            )}

            <div className={`grid ${mode === 'STORY' ? 'grid-cols-1' : 'grid-cols-2'} gap-3 pt-1`}>
              {mode !== 'STORY' && (
                <button
                  type="button"
                  onClick={handleSaveDraftClick}
                  className="h-12 rounded-xl bg-neutral-900 border border-neutral-700 hover:bg-neutral-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FileArchive className="w-4 h-4" />
                  <span>Brouillons</span>
                </button>
              )}

              <button
                type="button"
                disabled={uploadingMedia || publishing}
                onClick={() => void handlePublishClick()}
                className="h-12 rounded-xl bg-[#FE2C55] hover:bg-[#e8244b] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {publishing || uploadingMedia ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {uploadingMedia
                    ? 'Envoi média...'
                    : publishing
                      ? 'Publication...'
                      : mode === 'STORY'
                        ? 'Publier en Story'
                        : 'Publier'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sound Picker Modal */}
      {soundPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-neutral-950 border border-neutral-800 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                Ajouter un son
              </h3>
              <button
                type="button"
                onClick={() => setSoundPickerOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              {SOUND_LIBRARY.map((s) => {
                const isSel = s.title === selectedSound;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedSound(s.title);
                      setSoundPickerOpen(false);
                    }}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer ${
                      isSel
                        ? 'border-[#FE2C55] bg-[#FE2C55]/10'
                        : 'border-neutral-800 hover:bg-neutral-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {s.title}
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        Durée : {s.duration}
                      </div>
                    </div>
                    {isSel && <Check className="w-4 h-4 text-[#FE2C55] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Drafts Modal */}
      {draftsDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-neutral-950 border border-neutral-800 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                Mes Brouillons ({drafts.length})
              </h3>
              <button
                type="button"
                onClick={() => setDraftsDrawerOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {drafts.length === 0 ? (
                <p className="text-xs text-neutral-400 py-4 text-center">
                  Aucun brouillon sauvegardé.
                </p>
              ) : (
                drafts.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      onLoadDraft(d);
                      setMode(d.mode);
                      setDescription(d.description);
                      setSelectedSound(d.musicTitle);
                      setDurationSec(d.durationSec);
                      if (d.imageUrl) setUploadedImage(d.imageUrl);
                      if (d.svgMarkup) setSvgMarkup(d.svgMarkup);
                      if (d.textOverlay) setTextOverlay(d.textOverlay);
                      if (d.stickers) setSelectedStickers(d.stickers);
                      if (d.visibility) setVisibility(d.visibility);
                      if (typeof d.allowComments === 'boolean') setAllowComments(d.allowComments);
                      if (typeof d.allowDuet === 'boolean') setAllowDuet(d.allowDuet);
                      if (typeof d.allowStitch === 'boolean') setAllowStitch(d.allowStitch);
                      setDraftsDrawerOpen(false);
                    }}
                    className="w-full p-3 rounded-xl border border-neutral-800 hover:border-[#FE2C55] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white">
                      {d.mode} · {d.savedAt}
                    </div>
                    <div className="text-xs text-neutral-400 truncate mt-0.5">
                      {d.description}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
