import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  AtSign,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Columns2,
  Copy,
  Crop,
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
  MapPin,
  Mic,
  Music,
  Plus,
  PlusSquare,
  Radio,
  RefreshCw,
  Scissors,
  Send,
  Settings,
  Share2,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Square,
  Target,
  Timer,
  Upload,
  Users,
  Video,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { CreateMode, DraftPost, VideoPost } from '../types/nexora';
import { SOUND_LIBRARY } from '../data/initialFeed';
import { SvgLayerEditor } from './SvgLayerEditor';
import { NexoraAvatarCrest } from './NexoraLogo';
import { apiFetch, inferMediaMimeType, readJsonResponse } from '../utils/apiClient';
import { useBackHandler } from '../utils/backNavigation';

interface CreateViewProps {
  drafts: DraftPost[];
  initialDraft?: DraftPost | null;
  initialMode?: CreateMode;
  duetSource?: { mode: 'duo' | 'collage'; video: VideoPost } | null;
  onClearDuetSource?: () => void;
  currentUserAvatar?: string;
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
    locationLabel?: string;
    externalLink?: string;
    isSponsored?: boolean;
    durationSec: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  onPublishStory: (payload: {
    mediaType: 'image' | 'video' | 'text';
    imageUrl?: string;
    videoUrl?: string;
    textOverlay?: string;
    filterCss?: string;
    bgGradient?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSaveDraft: (draft: Omit<DraftPost, 'id' | 'savedAt'>) => void;
  onLoadDraft: (draft: DraftPost) => void;
  onClose: () => void;
}

const MAIN_TABS: Array<{ id: 'LIVE' | 'CAMÉRA' | 'CRÉER'; label: string }> = [
  { id: 'LIVE', label: 'LIVE' },
  { id: 'CAMÉRA', label: 'CAMÉRA' },
  { id: 'CRÉER', label: 'CRÉER' },
];

const CAMERA_SUB_STRIP: Array<{
  id: string;
  label: string;
  mode: CreateMode;
  sec?: number;
}> = [
  { id: '10m', label: '10 min', mode: 'CAMÉRA', sec: 600 },
  { id: '60s', label: '60 s', mode: 'CAMÉRA', sec: 68 },
  { id: '15s', label: '15 s', mode: 'CAMÉRA', sec: 15 },
  { id: 'photo', label: 'PHOTO', mode: 'PHOTO' },
  { id: 'texte', label: 'TEXTE', mode: 'TEXTE' },
];

const LIVE_SUBTYPES = [
  { id: 'cam', label: 'Caméra', title: 'LIVE en direct sur NEXORA' },
  { id: 'qa', label: 'Q&A', title: 'Questions & Réponses en direct' },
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
  currentUserAvatar,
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
  const [publishPanel, setPublishPanel] = useState<'none' | 'cover' | 'hashtags' | 'disclosure' | 'location' | 'link' | 'visibility' | 'options' | 'share'>('none');
  const [locationLabel, setLocationLabel] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [disclosureOn, setDisclosureOn] = useState(false);
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);
  const [textEditorOpen, setTextEditorOpen] = useState(false);
  const [liveTitle, setLiveTitle] = useState('');

  useBackHandler(publishSheetOpen, () => setPublishSheetOpen(false));
  useBackHandler(soundPickerOpen, () => setSoundPickerOpen(false));
  useBackHandler(draftsDrawerOpen, () => setDraftsDrawerOpen(false));
  useBackHandler(filtersTrayOpen, () => setFiltersTrayOpen(false));
  useBackHandler(effectsTrayOpen, () => setEffectsTrayOpen(false));
  useBackHandler(stickersTrayOpen, () => setStickersTrayOpen(false));
  useBackHandler(textEditorOpen, () => setTextEditorOpen(false));

  const [uploadedImage, setUploadedImage] = useState<string | undefined>(
    initialDraft?.imageUrl
  );
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | undefined>(
    initialDraft?.videoUrl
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
  const [statusTone, setStatusTone] = useState<'info' | 'error' | 'success'>('info');
  const statusTimerRef = useRef<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const uploadedPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bottomModesRef = useRef<HTMLDivElement | null>(null);

  const showStatus = (
    msg: string | null,
    tone: 'info' | 'error' | 'success' = 'info',
    autoClearMs = 0
  ) => {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
    setStatusTone(tone);
    setStatusMsg(msg);
    if (msg && autoClearMs > 0) {
      statusTimerRef.current = window.setTimeout(() => {
        setStatusMsg(null);
        statusTimerRef.current = null;
      }, autoClearMs);
    }
  };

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
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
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
      showStatus(
        'Connectez-vous à votre compte pour importer une vidéo ou photo.',
        'error'
      );
      onRequireAuth();
      return;
    }

    if (blob.size === 0) {
      showStatus('Fichier vide. Veuillez réessayer.', 'error');
      return;
    }

    setUploadingMedia(true);
    showStatus('Envoi du média vers le serveur...', 'info');
    try {
      const normalizedType = contentType.split(';')[0].trim().toLowerCase() || 'application/octet-stream';
      const res = await apiFetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': normalizedType },
        body: blob,
      });
      const { data, isProxyRedirect } = await readJsonResponse<{
        ok?: boolean;
        url?: string;
        mediaType?: 'video' | 'image';
        error?: string;
      }>(res);

      if (isProxyRedirect) {
        showStatus(
          'Envoi bloqué par une redirection navigateur (cookie de prévisualisation). Rechargez dans AI Studio ou déployez sur Render.',
          'error'
        );
        return;
      }

      if (res.status === 401) {
        showStatus('Session expirée : connectez-vous pour publier.', 'error');
        onRequireAuth();
        return;
      }

      if (res.status === 413) {
        showStatus('Fichier trop volumineux (maximum 50 Mo).', 'error');
        return;
      }

      if (!res.ok || !data?.url) {
        showStatus(
          data?.error || 'Échec de l’envoi du fichier. Vérifiez le format (MP4, WebM, MOV, JPG, PNG).',
          'error'
        );
        return;
      }

      if (data.mediaType === 'video') {
        setUploadedVideoUrl(data.url);
        setUploadedImage(undefined);
        showStatus('Vidéo importée ! Ajustez le montage puis publiez.', 'success', 2600);
      } else {
        setUploadedImage(data.url);
        setUploadedVideoUrl(undefined);
        showStatus('Photo prête à être publiée !', 'success', 2600);
      }
    } catch {
      showStatus('Erreur réseau pendant l’envoi du fichier.', 'error');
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
        const rawMime = (recorder.mimeType || 'video/webm').split(';')[0].trim().toLowerCase();
        const blobMime =
          rawMime === 'video/mp4' || rawMime === 'video/webm' || rawMime === 'video/quicktime'
            ? rawMime
            : 'video/webm';
        const blob = new Blob(chunksRef.current, { type: blobMime });
        if (blob.size === 0) {
          showStatus('Enregistrement vide. Maintenez ou filmez au moins 1 seconde.', 'error');
          stopCamera();
          return;
        }
        if (localPreviewVideo && localPreviewVideo.startsWith('blob:')) {
          URL.revokeObjectURL(localPreviewVideo);
        }
        const previewUrl = URL.createObjectURL(blob);
        setLocalPreviewVideo(previewUrl);
        stopCamera();
        void uploadBinaryMedia(blob, blobMime);
      };
      recorderRef.current = recorder;
      recorder.start(1000);
      setIsRecording(true);
      setRecordingSec(0);
    } catch {
      showStatus('Enregistrement non supporté sur ce navigateur.', 'error');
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
        const ok = await startCameraStream();
        if (!ok) {
          showStatus('Autorisez la caméra ou utilisez Importer pour choisir une photo.', 'error');
        }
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
    e.target.value = '';
    if (!file) return;
    if (file.size === 0) {
      showStatus('Ce fichier est vide. Choisissez une autre vidéo ou photo.', 'error');
      return;
    }
    if (file.size > 48 * 1024 * 1024) {
      showStatus('Fichier trop volumineux (maximum 48 Mo).', 'error');
      return;
    }
    stopCamera();
    const detectedMime = inferMediaMimeType(file);
    if (localPreviewVideo && localPreviewVideo.startsWith('blob:')) {
      URL.revokeObjectURL(localPreviewVideo);
      setLocalPreviewVideo(undefined);
    }
    if (detectedMime.startsWith('video/')) {
      const previewUrl = URL.createObjectURL(file);
      setLocalPreviewVideo(previewUrl);
    }
    void uploadBinaryMedia(file, detectedMime);
  };

  const handleSelectTemplate = (tpl: (typeof VIDEO_TEMPLATES)[number]) => {
    setSelectedTemplateId(tpl.id);
    setSelectedSound(tpl.musicTitle);
    setDurationSec(tpl.durationSec);
    showStatus(`Style « ${tpl.label} » sélectionné · Importez votre vidéo ou photo.`, 'info', 2200);
  };

  const handlePublishClick = async () => {
    if (uploadingMedia || publishing) return;
    if (!isAuthenticated) {
      showStatus('Veuillez vous connecter avant de publier.', 'error');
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
        showStatus('Filmez, importez une image/vidéo ou saisissez un texte pour votre Story.', 'error');
        return;
      }
      setPublishing(true);
      showStatus(null);
      try {
        const mediaType: 'image' | 'video' | 'text' = uploadedVideoUrl
          ? 'video'
          : uploadedImage
            ? 'image'
            : 'text';
        const result = await onPublishStory({
          mediaType,
          imageUrl: mediaType === 'image' ? uploadedImage : undefined,
          videoUrl: mediaType === 'video' ? uploadedVideoUrl : undefined,
          textOverlay: textOverlay.trim() || description.trim() || undefined,
          filterCss: activeFilterCss,
        });
        if (!result.ok) {
          showStatus(result.error || 'Publication de story impossible.', 'error');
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
      showStatus(
        localPreviewVideo
          ? 'L’envoi de votre vidéo n’a pas abouti. Réimportez le fichier avant de publier.'
          : 'Filmez une vidéo, prenez une photo ou importez un fichier depuis votre appareil.',
        'error'
      );
      return;
    }

    if (mode === 'TEXTE' && !textOverlay.trim()) {
      showStatus('Écrivez votre texte avant de publier.', 'error');
      return;
    }

    if (mode === 'CRÉER' && !svgMarkup.trim()) {
      showStatus('Créez ou générez un visuel avant de publier.', 'error');
      return;
    }

    const cleanLink = externalLink.trim();
    if (cleanLink) {
      try {
        const parsed = new URL(/^https?:\/\//i.test(cleanLink) ? cleanLink : `https://${cleanLink}`);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          showStatus('Le lien externe doit commencer par https:// ou http://.', 'error');
          return;
        }
      } catch {
        showStatus('Lien externe invalide. Exemple : https://exemple.com', 'error');
        return;
      }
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
    showStatus(null);
    try {
      const result = await onPublish({
        mode,
        description: finalDescription,
        musicTitle:
          audioMix === 'original'
            ? 'Son original · NEXORA'
            : selectedSound,
        imageUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedImage,
        videoUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedVideoUrl,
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
        locationLabel: locationLabel.trim() || undefined,
        externalLink: cleanLink || undefined,
        isSponsored: disclosureOn,
        durationSec,
      });
      if (!result.ok) {
        showStatus(result.error || 'Publication impossible. Vérifiez votre connexion.', 'error');
      } else {
        onClearDuetSource?.();
        setPublishSheetOpen(false);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleQuickPublishStory = async () => {
    if (uploadingMedia || publishing) return;
    if (!isAuthenticated) {
      showStatus('Connectez-vous pour publier votre Story.', 'error');
      onRequireAuth();
      return;
    }
    if (!uploadedVideoUrl && !uploadedImage && !textOverlay.trim()) {
      showStatus('Ajoutez une photo, une vidéo ou un texte pour votre Story.', 'error');
      return;
    }
    setPublishing(true);
    showStatus(null);
    try {
      const mediaType: 'image' | 'video' | 'text' = uploadedVideoUrl
        ? 'video'
        : uploadedImage
          ? 'image'
          : 'text';
      const result = await onPublishStory({
        mediaType,
        imageUrl: mediaType === 'image' ? uploadedImage : undefined,
        videoUrl: mediaType === 'video' ? uploadedVideoUrl : undefined,
        textOverlay: textOverlay.trim() || undefined,
        filterCss: activeFilterCss,
      });
      if (!result.ok) {
        showStatus(result.error || 'Publication de story impossible.', 'error');
      } else {
        showStatus('Story publiée pour 24h !', 'success', 2000);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleClearPreview = () => {
    if (localPreviewVideo && localPreviewVideo.startsWith('blob:')) {
      URL.revokeObjectURL(localPreviewVideo);
    }
    setLocalPreviewVideo(undefined);
    setUploadedVideoUrl(undefined);
    setUploadedImage(undefined);
    setTextEditorOpen(false);
  };

  const handleLaunchRealLive = () => {
    if (!isAuthenticated) {
      showStatus('Connectez-vous pour démarrer un LIVE en direct.', 'error');
      onRequireAuth();
      return;
    }
    stopCamera();
    const sub = LIVE_SUBTYPES.find((s) => s.id === liveSubtype);
    onStartLive(
      liveTitle.trim() || description.trim() || sub?.title || 'LIVE en direct sur NEXORA !'
    );
  };

  const handleSaveDraftClick = () => {
    onSaveDraft({
      mode,
      description: description.trim() || 'Brouillon NEXORA',
      musicTitle: selectedSound,
      imageUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedImage,
      videoUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedVideoUrl,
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
    showStatus('Brouillon sauvegardé !', 'success', 2200);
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

  const isPreviewStage = Boolean(
    (activeVideoPreview || uploadedImage) && mode !== 'CRÉER' && mode !== 'LIVE'
  );
  const activeMainTab: 'LIVE' | 'CAMÉRA' | 'CRÉER' =
    mode === 'LIVE' ? 'LIVE' : mode === 'CRÉER' ? 'CRÉER' : 'CAMÉRA';

  const switchMainTab = (tab: 'LIVE' | 'CAMÉRA' | 'CRÉER') => {
    if (tab === 'CRÉER') {
      stopCamera();
      setMode('CRÉER');
    } else if (tab === 'LIVE') {
      setMode('LIVE');
    } else {
      setMode('CAMÉRA');
    }
  };

  return (
    <div className="relative h-[calc(100dvh-64px)] bg-black text-white flex flex-col overflow-hidden select-none">
      {/* Status Toast (hidden when Publish Sheet shows its own inline banner) */}
      {statusMsg && !publishSheetOpen && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[60] px-4 max-w-sm w-full pointer-events-none">
          <div
            className={`py-2 px-4 rounded-xl bg-neutral-900/95 border text-xs font-semibold text-center text-white flex items-center justify-center gap-2 shadow-lg ${
              statusTone === 'error'
                ? 'border-[#FE2C55]/80'
                : statusTone === 'success'
                  ? 'border-emerald-400/70'
                  : 'border-[#25F4EE]/50'
            }`}
          >
            {uploadingMedia && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#25F4EE] shrink-0" />
            )}
            {statusTone === 'error' && !uploadingMedia && (
              <AlertCircle className="w-3.5 h-3.5 text-[#FE2C55] shrink-0" />
            )}
            <span>{statusMsg}</span>
          </div>
        </div>
      )}

      {/* =================================================================
          1. PREVIEW / EDITOR STAGE (after capture or import) — TikTok 19:44
          ================================================================= */}
      {isPreviewStage ? (
        <div className="relative flex-1 min-h-0 flex flex-col bg-black overflow-hidden">
          {/* Media full-screen viewport */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-black">
            {activeVideoPreview ? (
              <video
                ref={uploadedPreviewVideoRef}
                src={activeVideoPreview}
                autoPlay
                loop
                muted
                playsInline
                style={{ filter: activeFilterCss }}
                className="w-full h-full object-cover max-w-[480px] mx-auto"
              />
            ) : (
              uploadedImage && (
                <img
                  src={uploadedImage}
                  alt="Aperçu création"
                  referrerPolicy="no-referrer"
                  style={{ filter: activeFilterCss }}
                  className="w-full h-full object-cover max-w-[480px] mx-auto"
                />
              )
            )}

            {/* Active text overlay preview */}
            {textOverlay.trim() && (
              <div className="absolute inset-x-6 top-1/3 z-20 pointer-events-none text-center">
                <span className="inline-block px-3.5 py-1.5 rounded-lg bg-black/65 font-display font-extrabold text-xl text-white drop-shadow">
                  {textOverlay}
                </span>
              </div>
            )}

            {/* Active Stickers Overlay */}
            {selectedStickers.length > 0 && (
              <div className="absolute top-20 left-4 z-20 flex flex-wrap gap-2 max-w-[220px]">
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

            {/* Top bar: < back left + ♪ Ajouter un son pill center */}
            <header className="absolute top-0 left-0 right-0 z-30 pt-[max(0.75rem,env(safe-area-inset-top))] px-3.5 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent pb-4">
              <button
                type="button"
                onClick={handleClearPreview}
                aria-label="Revenir à la caméra"
                className="w-10 h-10 flex items-center justify-center text-white cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]"
              >
                <ChevronLeft className="w-7 h-7" strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={() => setSoundPickerOpen(true)}
                className="h-9 px-4 rounded-full bg-black/65 text-white text-[13px] font-semibold inline-flex items-center gap-2 max-w-[220px] cursor-pointer"
              >
                <Music className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {selectedSound ? `Ajouter un son` : 'Ajouter un son'}
                </span>
              </button>

              <div className="w-10 h-10" aria-hidden="true" />
            </header>

            {/* Right vertical minimalist icon rail (no heavy boxes) */}
            <div className="absolute right-3 top-20 z-20 flex flex-col items-center gap-5">
              <button
                type="button"
                onClick={() => setPublishSheetOpen(true)}
                aria-label="Paramètres de publication"
                className="flex flex-col items-center gap-0.5 text-white cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
              >
                <Settings className="w-6 h-6" strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={handleSaveDraftClick}
                aria-label="Enregistrer en brouillon"
                className="flex flex-col items-center gap-0.5 text-white cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
              >
                <FileArchive className="w-6 h-6" strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setTextEditorOpen((v) => !v);
                  setFiltersTrayOpen(false);
                  setEffectsTrayOpen(false);
                  setStickersTrayOpen(false);
                }}
                aria-label="Ajouter du texte"
                className={`flex flex-col items-center gap-0.5 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                  textEditorOpen || textOverlay.trim() ? 'text-[#25F4EE]' : 'text-white'
                }`}
              >
                <span className="font-display font-extrabold text-[19px] leading-none">
                  Aa
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStickersTrayOpen((v) => !v);
                  setFiltersTrayOpen(false);
                  setEffectsTrayOpen(false);
                  setTextEditorOpen(false);
                }}
                aria-label="Stickers"
                className={`flex flex-col items-center gap-0.5 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                  selectedStickers.length > 0 ? 'text-amber-400' : 'text-white'
                }`}
              >
                <Smile className="w-6 h-6" strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setFiltersTrayOpen((v) => !v);
                  setEffectsTrayOpen(false);
                  setStickersTrayOpen(false);
                  setTextEditorOpen(false);
                }}
                aria-label="Filtres"
                className={`flex flex-col items-center gap-0.5 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                  selectedFilterId !== 'none' ? 'text-[#FE2C55]' : 'text-white'
                }`}
              >
                <SlidersHorizontal className="w-6 h-6" strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setEffectsTrayOpen((v) => !v);
                  setFiltersTrayOpen(false);
                  setStickersTrayOpen(false);
                  setTextEditorOpen(false);
                }}
                aria-label="Effets"
                className={`flex flex-col items-center gap-0.5 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                  selectedEffectId !== 'none' ? 'text-[#25F4EE]' : 'text-white'
                }`}
              >
                <Sparkles className="w-6 h-6" strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={() => {
                  const idx = SPEEDS.indexOf(playbackSpeed);
                  setPlaybackSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
                  setStatusMsg(`Vitesse : ${SPEEDS[(idx + 1) % SPEEDS.length]}x`);
                  setTimeout(() => setStatusMsg(null), 1300);
                }}
                aria-label="Vitesse de lecture"
                className="flex flex-col items-center gap-0.5 text-white cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
              >
                <Crop className="w-6 h-6" strokeWidth={2} />
              </button>
            </div>

            {/* Inline Text Editor Tray */}
            {textEditorOpen && (
              <div className="absolute bottom-20 left-3 right-3 z-30 p-3 rounded-2xl bg-black/90 border border-white/15 flex items-center gap-2 max-w-md mx-auto">
                <input
                  type="text"
                  value={textOverlay}
                  onChange={(e) => setTextOverlay(e.target.value)}
                  placeholder="Écrire un texte sur la vidéo/photo..."
                  autoFocus
                  className="flex-1 h-10 px-3 rounded-xl bg-neutral-900 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#25F4EE]"
                />
                <button
                  type="button"
                  onClick={() => setTextEditorOpen(false)}
                  className="h-10 px-3.5 rounded-xl bg-[#25F4EE] text-black text-xs font-extrabold cursor-pointer"
                >
                  OK
                </button>
              </div>
            )}

            {/* Quick Filters Pop-up Tray */}
            {filtersTrayOpen && (
              <div className="absolute bottom-20 left-3 right-3 z-30 p-2.5 rounded-2xl bg-black/90 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar max-w-md mx-auto">
                {VIDEO_FILTERS.map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => {
                      setSelectedFilterId(flt.id);
                      setFiltersTrayOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      flt.id === selectedFilterId
                        ? 'bg-[#FE2C55] text-white'
                        : 'bg-neutral-900 text-neutral-300'
                    }`}
                  >
                    {flt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Quick Effects Pop-up Tray */}
            {effectsTrayOpen && (
              <div className="absolute bottom-20 left-3 right-3 z-30 p-2.5 rounded-2xl bg-black/90 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar max-w-md mx-auto">
                {EFFECT_PRESETS.map((eff) => (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => {
                      setSelectedEffectId(eff.id);
                      setEffectsTrayOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      eff.id === selectedEffectId
                        ? 'bg-[#25F4EE] text-black'
                        : 'bg-neutral-900 text-neutral-300'
                    }`}
                  >
                    {eff.label}
                  </button>
                ))}
              </div>
            )}

            {/* Quick Stickers Pop-up Tray */}
            {stickersTrayOpen && (
              <div className="absolute bottom-20 left-3 right-3 z-30 p-2.5 rounded-2xl bg-black/90 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar max-w-md mx-auto">
                {STICKER_OPTIONS.map((stk) => (
                  <button
                    key={stk}
                    type="button"
                    onClick={() => toggleSticker(stk)}
                    className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center shrink-0 cursor-pointer ${
                      selectedStickers.includes(stk)
                        ? 'bg-[#FE2C55]/30 border border-[#FE2C55]'
                        : 'bg-neutral-900'
                    }`}
                  >
                    {stk}
                  </button>
                ))}
              </div>
            )}

            {/* Small Thumbnail Strip above bottom buttons */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
              <div className="w-11 h-11 rounded-lg bg-black/60 border border-white/20 flex items-center justify-center text-white/70">
                <Grid3X3 className="w-4 h-4" />
              </div>
              <div className="w-11 h-11 rounded-lg overflow-hidden border-2 border-white bg-neutral-900">
                {activeVideoPreview ? (
                  <video
                    src={activeVideoPreview}
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  uploadedImage && (
                    <img
                      src={uploadedImage}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  )
                )}
              </div>
              <label
                title="Remplacer le média"
                className="w-11 h-11 rounded-lg bg-black/60 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                <input
                  type="file"
                  accept="image/*,video/*"
                  disabled={uploadingMedia}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Bottom Dual Pills: Ta Story (white) | Suivant (#FE2C55) */}
          <footer className="relative z-30 bg-black px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={uploadingMedia || publishing}
                onClick={() => void handleQuickPublishStory()}
                className="h-12 rounded-full bg-white hover:bg-neutral-100 disabled:opacity-60 text-neutral-950 text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full overflow-hidden border-2 border-[#25F4EE] bg-black flex items-center justify-center shrink-0">
                  {currentUserAvatar ? (
                    <img
                      src={currentUserAvatar}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <NexoraAvatarCrest size={26} />
                  )}
                </span>
                <span>Ta Story</span>
              </button>

              <button
                type="button"
                onClick={() => setPublishSheetOpen(true)}
                className="h-12 rounded-full bg-[#FE2C55] hover:bg-[#e52349] text-white text-[15px] font-bold inline-flex items-center justify-center cursor-pointer"
              >
                Suivant
              </button>
            </div>
          </footer>
        </div>
      ) : (
        /* =================================================================
           2. CAMERA / LIVE / CRÉER STAGE — TikTok 19:42 & 19:43
           ================================================================= */
        <>
          {/* Top Floating Bar */}
          <header className="relative z-30 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 px-3.5 flex items-center justify-between gap-2 bg-black">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              aria-label="Fermer la création"
              className="w-10 h-10 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-6 h-6" strokeWidth={2.2} />
            </button>

            {mode === 'LIVE' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const idx = LIVE_SUBTYPES.findIndex((s) => s.id === liveSubtype);
                    const next = LIVE_SUBTYPES[(idx + 1) % LIVE_SUBTYPES.length];
                    setLiveSubtype(next.id);
                    setStatusMsg(`Mode LIVE : ${next.label}`);
                    setTimeout(() => setStatusMsg(null), 1500);
                  }}
                  aria-label="Objectifs LIVE"
                  className="w-10 h-10 rounded-full bg-neutral-900 border border-white/10 flex items-center justify-center text-white cursor-pointer"
                >
                  <Target className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEffectsTrayOpen((v) => !v)}
                  aria-label="Effets LIVE"
                  className="w-10 h-10 rounded-full bg-neutral-900 border border-white/10 flex items-center justify-center text-white cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setBeautyEnabled((v) => !v)}
                  aria-label="Embellir LIVE"
                  className={`w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer ${
                    beautyEnabled
                      ? 'bg-[#FE2C55] border-[#FE2C55] text-white'
                      : 'bg-neutral-900 border-white/10 text-white'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setSoundPickerOpen(true)}
                  className="h-9 px-4 rounded-full bg-neutral-900 border border-white/10 text-[13px] font-semibold inline-flex items-center gap-2 max-w-[210px] cursor-pointer"
                >
                  <Music className="w-3.5 h-3.5 text-white shrink-0" />
                  <span className="truncate">Ajouter un son</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDraftsDrawerOpen(true)}
                  aria-label={`Brouillons (${drafts.length})`}
                  className="relative w-10 h-10 flex items-center justify-center text-white/85 cursor-pointer"
                >
                  <FileArchive className="w-5 h-5" />
                  {drafts.length > 0 && (
                    <span className="absolute top-1.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FE2C55] text-[10px] font-bold text-white flex items-center justify-center">
                      {drafts.length}
                    </span>
                  )}
                </button>
              </>
            )}
          </header>

          {/* Main Stage */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-black">
            {mode === 'CRÉER' ? (
              <div className="w-full h-full overflow-y-auto px-3 sm:px-6 pb-4">
                <div className="max-w-3xl mx-auto rounded-2xl bg-neutral-950 border border-neutral-800 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-sm sm:text-base">
                        Studio de calques SVG
                      </h2>
                      <p className="text-xs text-neutral-400">
                        Modifiez les calques ou générez un visuel puis appuyez sur Suivant.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPublishSheetOpen(true)}
                      className="h-9 px-4 rounded-full bg-[#FE2C55] text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      Suivant
                    </button>
                  </div>
                  <SvgLayerEditor value={svgMarkup} onChange={setSvgMarkup} />
                </div>
              </div>
            ) : (
              <div className="relative w-full max-w-[480px] h-full mx-auto bg-black overflow-hidden flex items-center justify-center">
                {mode === 'TEXTE' ? (
                  <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-black to-[#FE2C55]/35 p-6 flex flex-col items-center justify-center text-center gap-4">
                    <p className="font-display font-extrabold text-2xl text-white">
                      {textOverlay}
                    </p>
                    <input
                      type="text"
                      value={textOverlay}
                      onChange={(e) => setTextOverlay(e.target.value)}
                      placeholder="Écrivez votre texte..."
                      className="w-full max-w-xs h-11 px-4 rounded-xl bg-black/70 border border-white/25 text-center text-sm text-white focus:outline-none focus:border-[#25F4EE]"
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
                ) : mode === 'LIVE' ? (
                  <div className="flex flex-col items-center justify-center text-center px-6 gap-3 opacity-80">
                    <Radio className="w-10 h-10 text-[#FE2C55]" />
                    <p className="text-xs text-neutral-400 max-w-[220px]">
                      Entrez un titre ci-dessous puis appuyez sur Démarrer le LIVE.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center px-6 gap-3">
                    <button
                      type="button"
                      onClick={() => void startCameraStream(facingMode)}
                      className="px-4 py-2.5 rounded-full bg-neutral-900 border border-white/15 hover:border-white/35 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-[#25F4EE]" />
                      <span>
                        {cameraError ? 'Réessayer la caméra' : 'Activer la caméra'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Duet / Collage split-preview badge */}
                {duetSource && (
                  <div className="absolute top-3 left-3 right-14 z-20 p-2 rounded-2xl bg-black/85 border border-[#25F4EE]/45 flex items-center justify-between gap-2">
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

                {/* Templates strip if in MODÈLES mode */}
                {mode === 'MODÈLES' && (
                  <div className="absolute bottom-4 left-3 right-3 z-20 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {VIDEO_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        className={`px-3 py-1.5 rounded-xl border text-left flex items-center gap-2 shrink-0 cursor-pointer ${
                          selectedTemplateId === tpl.id
                            ? 'border-[#FE2C55] bg-[#FE2C55]/20 text-white'
                            : 'border-neutral-800 bg-neutral-900 text-neutral-300'
                        }`}
                      >
                        <LayoutTemplate className="w-3.5 h-3.5 text-[#25F4EE] shrink-0" />
                        <span className="text-[11px] font-bold whitespace-nowrap">
                          {tpl.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Countdown overlay */}
                {countdown !== null && (
                  <div className="absolute inset-0 z-30 bg-black/50 flex items-center justify-center">
                    <span className="font-display font-extrabold text-7xl text-white animate-pulse">
                      {countdown}
                    </span>
                  </div>
                )}

                {/* Recording timer badge */}
                {isRecording && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#FE2C55] text-white text-xs font-mono-num font-bold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span>
                      {String(Math.floor(recordingSec / 60)).padStart(2, '0')}:
                      {String(recordingSec % 60).padStart(2, '0')}
                    </span>
                  </div>
                )}

                {/* Right-Side Minimalist Camera Rail (matching TikTok 19:42) */}
                {mode !== 'LIVE' && mode !== 'TEXTE' && (
                  <div className="absolute right-3 top-6 z-20 flex flex-col items-center gap-4 max-h-[85%] overflow-y-auto no-scrollbar py-1">
                    <button
                      type="button"
                      onClick={() => void handleFlipCamera()}
                      aria-label="Retourner la caméra"
                      className="text-white cursor-pointer active:scale-90 transition-transform"
                    >
                      <RefreshCw className="w-6 h-6" strokeWidth={2} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFiltersTrayOpen((v) => !v);
                        setEffectsTrayOpen(false);
                        setStickersTrayOpen(false);
                      }}
                      aria-label="Flash / Filtres"
                      className={`cursor-pointer active:scale-90 transition-transform ${
                        selectedFilterId !== 'none' ? 'text-[#FE2C55]' : 'text-white'
                      }`}
                    >
                      <Zap className="w-6 h-6" strokeWidth={2} />
                    </button>

                    <span className="w-5 h-px bg-white/20" aria-hidden="true" />

                    <button
                      type="button"
                      onClick={() =>
                        setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))
                      }
                      aria-label="Minuteur"
                      className={`flex flex-col items-center cursor-pointer active:scale-90 transition-transform ${
                        timerSec > 0 ? 'text-[#25F4EE]' : 'text-white'
                      }`}
                    >
                      <Timer className="w-6 h-6" strokeWidth={2} />
                      {timerSec > 0 && (
                        <span className="text-[9px] font-bold font-mono-num">{timerSec}s</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setGridEnabled((v) => !v)}
                      aria-label="Grille de cadrage"
                      className={`cursor-pointer active:scale-90 transition-transform ${
                        gridEnabled ? 'text-[#25F4EE]' : 'text-white'
                      }`}
                    >
                      <Grid3X3 className="w-6 h-6" strokeWidth={2} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEffectsTrayOpen((v) => !v);
                        setFiltersTrayOpen(false);
                        setStickersTrayOpen(false);
                      }}
                      aria-label="Effets"
                      className={`cursor-pointer active:scale-90 transition-transform ${
                        selectedEffectId !== 'none' ? 'text-[#25F4EE]' : 'text-white'
                      }`}
                    >
                      <Sparkles className="w-6 h-6" strokeWidth={2} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setBeautyEnabled((v) => !v)}
                      aria-label="Embellir"
                      className={`relative cursor-pointer active:scale-90 transition-transform ${
                        beautyEnabled ? 'text-[#FE2C55]' : 'text-white'
                      }`}
                    >
                      <Wand2 className="w-6 h-6" strokeWidth={2} />
                      {beautyEnabled && (
                        <span className="w-2 h-2 rounded-full bg-[#FE2C55] absolute -top-0.5 -right-0.5" />
                      )}
                    </button>

                    {moreToolsOpen && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const idx = SPEEDS.indexOf(playbackSpeed);
                            setPlaybackSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
                          }}
                          aria-label="Vitesse"
                          className="text-[11px] font-bold font-mono-num text-white cursor-pointer"
                        >
                          {playbackSpeed}x
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStickersTrayOpen((v) => !v);
                            setFiltersTrayOpen(false);
                            setEffectsTrayOpen(false);
                          }}
                          aria-label="Stickers"
                          className={`cursor-pointer ${
                            selectedStickers.length > 0 ? 'text-amber-400' : 'text-white'
                          }`}
                        >
                          <Smile className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setAudioMix((prev) =>
                              prev === 'mix' ? 'original' : prev === 'original' ? 'music' : 'mix'
                            )
                          }
                          aria-label="Mix Audio"
                          className="text-[#25F4EE] cursor-pointer"
                        >
                          <Mic className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode(mode === 'MONTAGE' ? 'CAMÉRA' : 'MONTAGE')}
                          aria-label="Montage"
                          className={`cursor-pointer ${
                            mode === 'MONTAGE' ? 'text-[#FE2C55]' : 'text-white'
                          }`}
                        >
                          <Scissors className="w-5 h-5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setMoreToolsOpen((v) => !v)}
                      aria-label="Plus d'outils"
                      className={`text-white/80 cursor-pointer transition-transform ${
                        moreToolsOpen ? 'rotate-180' : ''
                      }`}
                    >
                      <ChevronDown className="w-5 h-5" />
                    </button>
                  </div>
                )}

                {/* Quick Filters Pop-up Tray */}
                {filtersTrayOpen && (
                  <div className="absolute bottom-3 left-3 right-3 z-30 p-2.5 rounded-2xl bg-neutral-950 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {VIDEO_FILTERS.map((flt) => (
                      <button
                        key={flt.id}
                        type="button"
                        onClick={() => {
                          setSelectedFilterId(flt.id);
                          setFiltersTrayOpen(false);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                          flt.id === selectedFilterId
                            ? 'bg-[#FE2C55] text-white'
                            : 'bg-neutral-900 text-neutral-300'
                        }`}
                      >
                        {flt.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick Effects Pop-up Tray */}
                {effectsTrayOpen && (
                  <div className="absolute bottom-3 left-3 right-3 z-30 p-2.5 rounded-2xl bg-neutral-950 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {EFFECT_PRESETS.map((eff) => (
                      <button
                        key={eff.id}
                        type="button"
                        onClick={() => {
                          setSelectedEffectId(eff.id);
                          setEffectsTrayOpen(false);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                          eff.id === selectedEffectId
                            ? 'bg-[#25F4EE] text-black'
                            : 'bg-neutral-900 text-neutral-300'
                        }`}
                      >
                        {eff.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Quick Stickers Pop-up Tray */}
                {stickersTrayOpen && (
                  <div className="absolute bottom-3 left-3 right-3 z-30 p-2.5 rounded-2xl bg-neutral-950 border border-white/15 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {STICKER_OPTIONS.map((stk) => (
                      <button
                        key={stk}
                        type="button"
                        onClick={() => toggleSticker(stk)}
                        className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center shrink-0 cursor-pointer ${
                          selectedStickers.includes(stk)
                            ? 'bg-[#FE2C55]/30 border border-[#FE2C55]'
                            : 'bg-neutral-900'
                        }`}
                      >
                        {stk}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Dock: either LIVE pre-dock (19:43) or Camera Dock (19:42) */}
          <footer className="relative z-30 bg-black pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] px-3">
            <div className="max-w-md mx-auto space-y-3">
              {mode === 'LIVE' ? (
                <>
                  {/* 4 minimalist icons: Retourner / Embellir / Effets / Paramètres */}
                  <div className="grid grid-cols-4 gap-2 px-2 pb-1">
                    <button
                      type="button"
                      onClick={() => void handleFlipCamera()}
                      className="flex flex-col items-center gap-1 text-white cursor-pointer"
                    >
                      <RefreshCw className="w-6 h-6" strokeWidth={1.9} />
                      <span className="text-[11px] font-medium">Retourner</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBeautyEnabled((v) => !v)}
                      className={`flex flex-col items-center gap-1 cursor-pointer ${
                        beautyEnabled ? 'text-[#FE2C55]' : 'text-white'
                      }`}
                    >
                      <Wand2 className="w-6 h-6" strokeWidth={1.9} />
                      <span className="text-[11px] font-medium">Embellir</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEffectsTrayOpen((v) => !v)}
                      className="relative flex flex-col items-center gap-1 text-white cursor-pointer"
                    >
                      <Sparkles className="w-6 h-6" strokeWidth={1.9} />
                      <span className="text-[11px] font-medium">Effets</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFiltersTrayOpen((v) => !v);
                      }}
                      className="flex flex-col items-center gap-1 text-white cursor-pointer"
                    >
                      <Settings className="w-6 h-6" strokeWidth={1.9} />
                      <span className="text-[11px] font-medium">Paramètres</span>
                    </button>
                  </div>

                  {/* Dark rounded card: Ajouter un titre + Démarrer le LIVE */}
                  <div className="rounded-2xl bg-neutral-900/95 border border-white/10 p-3.5 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-neutral-700/80 shrink-0 flex items-center justify-center overflow-hidden">
                        {currentUserAvatar ? (
                          <img
                            src={currentUserAvatar}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Radio className="w-4 h-4 text-white/70" />
                        )}
                      </div>
                      <input
                        type="text"
                        value={liveTitle}
                        onChange={(e) => setLiveTitle(e.target.value)}
                        placeholder="Ajouter un titre"
                        className="flex-1 bg-transparent text-sm text-white placeholder:text-neutral-400 focus:outline-none min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const idx = LIVE_SUBTYPES.findIndex((s) => s.id === liveSubtype);
                          setLiveSubtype(LIVE_SUBTYPES[(idx + 1) % LIVE_SUBTYPES.length].id);
                        }}
                        className="text-[11px] font-semibold text-neutral-300 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Target className="w-3.5 h-3.5" />
                        <span>
                          {LIVE_SUBTYPES.find((s) => s.id === liveSubtype)?.label || 'Caméra'}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLaunchRealLive()}
                      className="w-full h-12 rounded-full bg-[#FE2C55] hover:bg-[#e52349] text-white text-[15px] font-bold cursor-pointer"
                    >
                      Démarrer le LIVE
                    </button>
                  </div>

                  {/* Camera mode label */}
                  <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-white/90">
                    <Video className="w-3.5 h-3.5" />
                    <span>Appareil photo de l&apos;appareil</span>
                  </div>
                </>
              ) : mode !== 'CRÉER' ? (
                <>
                  {/* Duration / Mode pill strip: 10 min · 60 s · 15 s · PHOTO · TEXTE */}
                  <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar">
                    {CAMERA_SUB_STRIP.map((sub) => {
                      const isSel =
                        sub.mode === 'CAMÉRA'
                          ? mode === 'CAMÉRA' && durationSec === sub.sec
                          : mode === sub.mode;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setMode(sub.mode);
                            if (sub.sec) setDurationSec(sub.sec);
                          }}
                          className={`px-3 py-1 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            isSel
                              ? 'bg-white text-black'
                              : 'text-white/90 hover:text-white'
                          }`}
                        >
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Shutter Row: Gallery thumbnail left | Big double-ring Shutter center | Next shortcut right */}
                  <div className="flex items-center justify-between px-4">
                    <label
                      title="Importer depuis la galerie"
                      className="w-11 h-11 rounded-xl bg-neutral-900 border-2 border-white/80 flex items-center justify-center cursor-pointer overflow-hidden shrink-0"
                    >
                      {uploadingMedia ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#25F4EE]" />
                      ) : (
                        <Upload className="w-5 h-5 text-white" />
                      )}
                      <input
                        type="file"
                        accept="image/*,video/*"
                        disabled={uploadingMedia}
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => void handleShutterClick()}
                      aria-label={
                        mode === 'PHOTO'
                          ? 'Prendre une photo'
                          : isRecording
                            ? 'Arrêter enregistrement'
                            : mode === 'TEXTE'
                              ? 'Publier le texte'
                              : 'Filmer'
                      }
                      className="w-[74px] h-[74px] rounded-full border-[4px] border-white p-1 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                    >
                      {isRecording ? (
                        <span className="w-7 h-7 rounded-md bg-[#FE2C55] flex items-center justify-center">
                          <Square className="w-4 h-4 fill-white text-white" />
                        </span>
                      ) : mode === 'PHOTO' || mode === 'TEXTE' ? (
                        <span className="w-full h-full rounded-full bg-white" />
                      ) : (
                        <span className="w-full h-full rounded-full bg-[#FE2C55]" />
                      )}
                    </button>

                    {mode === 'TEXTE' && textOverlay.trim() ? (
                      <button
                        type="button"
                        onClick={() => setPublishSheetOpen(true)}
                        className="h-10 px-3 rounded-full bg-[#FE2C55] text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        Suivant
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMode(mode === 'MODÈLES' ? 'CAMÉRA' : 'MODÈLES')}
                        title="Modèles"
                        aria-label="Modèles vidéo"
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 ${
                          mode === 'MODÈLES'
                            ? 'border-[#25F4EE] text-[#25F4EE] bg-neutral-900'
                            : 'border-white/20 text-white/80 bg-neutral-900'
                        }`}
                      >
                        <Gauge className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </>
              ) : null}

              {/* Very Bottom 3 Tabs: LIVE · CAMÉRA · CRÉER */}
              <div
                ref={bottomModesRef}
                className="flex items-center justify-center gap-7 pt-1"
              >
                {MAIN_TABS.map((tab) => {
                  const isActive = activeMainTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => switchMainTab(tab.id)}
                      className={`text-[14px] font-bold tracking-wide whitespace-nowrap cursor-pointer transition-colors ${
                        isActive ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </footer>
        </>
      )}

      {/* Publish Details Screen matching Screenshot 2 */}
      {publishSheetOpen && (
        <div className="fixed inset-0 z-50 bg-white text-neutral-950 flex flex-col">
          {/* Clean Top Bar */}
          <header className="shrink-0 h-14 px-4 pt-[env(safe-area-inset-top)] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setPublishPanel('none');
                setPublishSheetOpen(false);
              }}
              aria-label="Retour"
              className="w-10 h-10 -ml-2 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-7 h-7 text-neutral-950" strokeWidth={2} />
            </button>
            <span className="font-display font-bold text-[15px] text-neutral-950">
              {mode === 'STORY' ? 'Publier en Story' : ''}
            </span>
            <div className="w-10" aria-hidden="true" />
          </header>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-28">
            <div className="max-w-lg mx-auto space-y-4">
              {/* Description + Thumbnail Preview Card */}
              <div className="flex items-start justify-between gap-4 pt-1">
                <div className="flex-1 min-w-0">
                  {mode === 'STORY' ? (
                    <textarea
                      rows={5}
                      value={textOverlay}
                      onChange={(e) => setTextOverlay(e.target.value)}
                      placeholder="Ajouter une légende à ta Story..."
                      className="w-full resize-none bg-transparent text-[15.5px] leading-relaxed text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
                    />
                  ) : (
                    <textarea
                      rows={5}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ajouter une description..."
                      className="w-full resize-none bg-transparent text-[15.5px] leading-relaxed text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
                    />
                  )}
                </div>

                {/* Vertical Preview Thumbnail with Aperçu & Modifier la couverture */}
                <div className="relative w-[112px] h-[148px] rounded-2xl overflow-hidden bg-neutral-900 shrink-0">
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
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon className="w-6 h-6 text-neutral-500" />
                    </div>
                  )}
                  <span className="absolute top-2 left-2.5 text-[11px] font-semibold text-white drop-shadow">
                    Aperçu
                  </span>
                  {mode !== 'STORY' && (
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'cover' ? 'none' : 'cover'))
                      }
                      className="absolute inset-x-1.5 bottom-1.5 py-1.5 px-1.5 rounded-xl bg-black/65 text-white text-[10.5px] font-semibold leading-tight text-center cursor-pointer"
                    >
                      Modifier la couverture
                    </button>
                  )}
                </div>
              </div>

              {/* Cover Picker Panel */}
              {mode !== 'STORY' && publishPanel === 'cover' && (
                <div className="p-3 rounded-2xl bg-[#F5F5F5] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {COVER_STYLES.map((cStyle) => (
                    <button
                      key={cStyle}
                      type="button"
                      onClick={() => {
                        setCoverLabel(cStyle);
                        setPublishPanel('none');
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        coverLabel === cStyle
                          ? 'bg-black text-white'
                          : 'bg-white text-neutral-800 border border-neutral-200'
                      }`}
                    >
                      {cStyle}
                    </button>
                  ))}
                </div>
              )}

              {/* Quick # Hashtags / @ Mention Chips */}
              {mode !== 'STORY' && (
                <div className="space-y-2.5 pb-2 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'hashtags' ? 'none' : 'hashtags'))
                      }
                      className="h-9 px-3.5 rounded-lg bg-[#F1F1F2] hover:bg-neutral-200 text-neutral-950 text-[13.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Hash className="w-4 h-4" />
                      <span>Hashtags</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDescription((prev) =>
                          prev.endsWith(' ') || prev === '' ? `${prev}@` : `${prev} @`
                        )
                      }
                      className="h-9 px-3.5 rounded-lg bg-[#F1F1F2] hover:bg-neutral-200 text-neutral-950 text-[13.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <AtSign className="w-4 h-4" />
                      <span>Mention</span>
                    </button>
                  </div>

                  {publishPanel === 'hashtags' && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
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
                          className="px-3 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 text-xs font-semibold text-neutral-800 cursor-pointer"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Settings Rows List matching Screenshot 2 */}
              {mode !== 'STORY' && (
                <div className="divide-y divide-neutral-100">
                  {/* Row 1: Divulgation de contenu */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'disclosure' ? 'none' : 'disclosure'))
                      }
                      className="w-full py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-3.5">
                        <Clapperboard className="w-5 h-5 text-neutral-950 shrink-0" />
                        <span className="text-[15.5px] font-semibold text-neutral-950">
                          Divulgation de contenu et publicités
                        </span>
                      </span>
                      <ChevronRight className="w-4.5 h-4.5 text-neutral-400 shrink-0" />
                    </button>
                    {publishPanel === 'disclosure' && (
                      <label className="mb-3 px-3 py-2.5 rounded-xl bg-[#F5F5F5] flex items-center justify-between cursor-pointer">
                        <span className="text-xs font-medium text-neutral-800">
                          Contenu sponsorisé ou commercial
                        </span>
                        <input
                          type="checkbox"
                          checked={disclosureOn}
                          onChange={(e) => setDisclosureOn(e.target.checked)}
                          className="w-4 h-4 accent-[#FE2C55]"
                        />
                      </label>
                    )}
                  </div>

                  {/* Row 2: Localisation */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'location' ? 'none' : 'location'))
                      }
                      className="w-full py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="flex items-start gap-3.5">
                        <MapPin className="w-5 h-5 text-neutral-950 mt-0.5 shrink-0" />
                        <span>
                          <span className="block text-[15.5px] font-semibold text-neutral-950">
                            Localisation
                          </span>
                          <span className="block text-[13px] text-neutral-500 mt-0.5">
                            {locationLabel.trim() || 'Activer la position'}
                          </span>
                        </span>
                      </span>
                      <ChevronRight className="w-4.5 h-4.5 text-neutral-400 shrink-0" />
                    </button>
                    {publishPanel === 'location' && (
                      <div className="mb-3">
                        <input
                          type="text"
                          value={locationLabel}
                          onChange={(e) => setLocationLabel(e.target.value)}
                          placeholder="Ville ou lieu (ex: Abidjan)"
                          className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F5] text-sm text-neutral-950 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Row 3: Ajouter un lien */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'link' ? 'none' : 'link'))
                      }
                      className="w-full py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-3.5">
                        <PlusSquare className="w-5 h-5 text-neutral-950 shrink-0" />
                        <span className="text-[15.5px] font-semibold text-neutral-950 truncate">
                          {externalLink.trim() ? externalLink : 'Ajouter un lien'}
                        </span>
                      </span>
                      <ChevronRight className="w-4.5 h-4.5 text-neutral-400 shrink-0" />
                    </button>
                    {publishPanel === 'link' && (
                      <div className="mb-3">
                        <input
                          type="url"
                          value={externalLink}
                          onChange={(e) => setExternalLink(e.target.value)}
                          placeholder="https://..."
                          className="w-full h-10 px-3.5 rounded-xl bg-[#F5F5F5] text-sm text-neutral-950 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Row 4: Visibilité */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'visibility' ? 'none' : 'visibility'))
                      }
                      className="w-full py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-3.5">
                        {visibility === 'everyone' ? (
                          <Globe className="w-5 h-5 text-neutral-950 shrink-0" />
                        ) : visibility === 'friends' ? (
                          <Users className="w-5 h-5 text-neutral-950 shrink-0" />
                        ) : (
                          <Lock className="w-5 h-5 text-neutral-950 shrink-0" />
                        )}
                        <span className="text-[15.5px] font-semibold text-neutral-950">
                          {visibility === 'everyone'
                            ? 'Tout le monde peut voir cette publication'
                            : visibility === 'friends'
                              ? 'Tes amis peuvent voir cette publication'
                              : 'Moi seul peut voir cette publication'}
                        </span>
                      </span>
                      <ChevronRight className="w-4.5 h-4.5 text-neutral-400 shrink-0" />
                    </button>
                    {publishPanel === 'visibility' && (
                      <div className="mb-3 grid grid-cols-3 gap-2">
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
                              onClick={() => {
                                setVisibility(opt.id);
                                setPublishPanel('none');
                              }}
                              className={`h-10 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                                active
                                  ? 'bg-black text-white'
                                  : 'bg-[#F5F5F5] text-neutral-800'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Row 5: Plus d'options */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'options' ? 'none' : 'options'))
                      }
                      className="w-full py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-3.5">
                        <Settings className="w-5 h-5 text-neutral-950 shrink-0" />
                        <span className="text-[15.5px] font-semibold text-neutral-950">
                          Plus d&apos;options
                        </span>
                      </span>
                      <ChevronRight className="w-4.5 h-4.5 text-neutral-400 shrink-0" />
                    </button>
                    {publishPanel === 'options' && (
                      <div className="mb-3 rounded-2xl bg-[#F5F5F5] divide-y divide-neutral-200/70">
                        <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
                          <span className="text-xs font-semibold text-neutral-900">
                            Autoriser les commentaires
                          </span>
                          <input
                            type="checkbox"
                            checked={allowComments}
                            onChange={(e) => setAllowComments(e.target.checked)}
                            className="w-4 h-4 accent-[#FE2C55]"
                          />
                        </label>
                        <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
                          <span className="text-xs font-semibold text-neutral-900">
                            Autoriser le Duo
                          </span>
                          <input
                            type="checkbox"
                            checked={allowDuet}
                            onChange={(e) => setAllowDuet(e.target.checked)}
                            className="w-4 h-4 accent-[#FE2C55]"
                          />
                        </label>
                        <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
                          <span className="text-xs font-semibold text-neutral-900">
                            Autoriser le Collage
                          </span>
                          <input
                            type="checkbox"
                            checked={allowStitch}
                            onChange={(e) => setAllowStitch(e.target.checked)}
                            className="w-4 h-4 accent-[#FE2C55]"
                          />
                        </label>
                        <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
                          <span className="text-xs font-semibold text-neutral-900 inline-flex items-center gap-1.5">
                            <Download className="w-3.5 h-3.5 text-[#0ea5e9]" />
                            <span>Enregistrer sur l’appareil</span>
                          </span>
                          <input
                            type="checkbox"
                            checked={saveToDevice}
                            onChange={(e) => setSaveToDevice(e.target.checked)}
                            className="w-4 h-4 accent-[#20D5EC]"
                          />
                        </label>
                        <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
                          <div>
                            <div className="text-xs font-semibold text-neutral-900">
                              Format long (&gt; 1 minute)
                            </div>
                            <div className="text-[10.5px] text-neutral-500">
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
                    )}
                  </div>

                  {/* Row 6: Partager sur */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setPublishPanel((p) => (p === 'share' ? 'none' : 'share'))
                      }
                      className="w-full py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-3.5">
                        <Share2 className="w-5 h-5 text-neutral-950 shrink-0" />
                        <span className="text-[15.5px] font-semibold text-neutral-950">
                          Partager sur
                        </span>
                      </span>
                      <ChevronRight className="w-4.5 h-4.5 text-neutral-400 shrink-0" />
                    </button>
                    {publishPanel === 'share' && (
                      <div className="mb-3 p-3 rounded-2xl bg-[#F5F5F5] space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(window.location.origin);
                                showStatus('Lien NEXORA copié !', 'success', 2000);
                              } catch {
                                showStatus('Copie impossible sur ce navigateur.', 'error');
                              }
                            }}
                            className="h-10 rounded-xl bg-white border border-neutral-200 text-xs font-semibold text-neutral-900 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copier le lien</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (navigator.share) {
                                try {
                                  await navigator.share({
                                    title: 'NEXORA',
                                    text: description.trim() || 'Découvre ma publication sur NEXORA !',
                                    url: window.location.origin,
                                  });
                                } catch {
                                  // User cancelled share sheet
                                }
                              } else {
                                showStatus('Partage système indisponible sur cet appareil.', 'info', 2200);
                              }
                            }}
                            className="h-10 rounded-xl bg-black text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Partager</span>
                          </button>
                        </div>
                        <p className="text-[11px] text-neutral-500">
                          Une fois publiée, ta création apparaîtra dans le fil NEXORA pour tous les utilisateurs autorisés.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Bottom Dual Pills: Brouillons | Publier */}
          <div className="shrink-0 bg-white border-t border-neutral-100 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {statusMsg && (
              <div
                className={`max-w-lg mx-auto mb-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  statusTone === 'error'
                    ? 'bg-rose-50 text-[#d91e43] border border-rose-200'
                    : statusTone === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-neutral-100 text-neutral-800 border border-neutral-200'
                }`}
              >
                {uploadingMedia ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : statusTone === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <Check className="w-4 h-4 shrink-0" />
                )}
                <span className="flex-1">{statusMsg}</span>
              </div>
            )}
            <div className={`max-w-lg mx-auto grid ${mode === 'STORY' ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
              {mode !== 'STORY' && (
                <button
                  type="button"
                  onClick={handleSaveDraftClick}
                  className="h-13 rounded-full bg-[#F1F1F2] hover:bg-neutral-200 text-neutral-950 text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FileArchive className="w-5 h-5" />
                  <span>Brouillons</span>
                </button>
              )}

              <button
                type="button"
                disabled={uploadingMedia || publishing}
                onClick={() => void handlePublishClick()}
                className="h-13 rounded-full bg-[#FE2C55] hover:bg-[#e8244b] disabled:opacity-50 text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {publishing || uploadingMedia ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ArrowUpCircle className="w-5 h-5" />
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
                      if (d.videoUrl) setUploadedVideoUrl(d.videoUrl);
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
