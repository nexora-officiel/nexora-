import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FileArchive,
  Music,
  Radio,
  Send,
  Square,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { CreateMode, DraftPost, VideoPost } from '../types/nexora';
import { SOUND_LIBRARY } from '../data/initialFeed';
import { SvgLayerEditor } from './SvgLayerEditor';

interface CreateViewProps {
  drafts: DraftPost[];
  initialDraft?: DraftPost | null;
  onPublish: (payload: {
    mode: CreateMode;
    description: string;
    musicTitle: string;
    imageUrl?: string;
    videoDataUrl?: string;
    svgMarkup?: string;
    textOverlay?: string;
    durationSec: number;
  }) => void;
  onSaveDraft: (draft: Omit<DraftPost, 'id' | 'savedAt'>) => void;
  onLoadDraft: (draft: DraftPost) => void;
  onClose: () => void;
}

const MODES: CreateMode[] = ['CAMÉRA', 'LIVE', 'CRÉER', 'PHOTO', 'TEXTE'];

export function CreateView({
  drafts,
  initialDraft,
  onPublish,
  onSaveDraft,
  onLoadDraft,
  onClose,
}: CreateViewProps) {
  const [mode, setMode] = useState<CreateMode>(initialDraft?.mode ?? 'CAMÉRA');
  const [description, setDescription] = useState(
    initialDraft?.description ?? ''
  );
  const [textOverlay, setTextOverlay] = useState(
    initialDraft?.textOverlay ?? 'Passion Football ⚽🔥'
  );
  const [selectedSound, setSelectedSound] = useState(
    initialDraft?.musicTitle ?? SOUND_LIBRARY[0].title
  );
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);
  const [draftsDrawerOpen, setDraftsDrawerOpen] = useState(false);
  const [isOverOneMin, setIsOverOneMin] = useState(
    (initialDraft?.durationSec ?? 68) >= 60
  );
  const [uploadedImage, setUploadedImage] = useState<string | undefined>(
    initialDraft?.imageUrl ??
      '/src/assets/images/nexora_football_night_1797443956304.jpg'
  );
  const [uploadedVideo, setUploadedVideo] = useState<string | undefined>(
    undefined
  );
  const [svgMarkup, setSvgMarkup] = useState<string>(
    initialDraft?.svgMarkup ?? ''
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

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
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleStartCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusMsg('Caméra non disponible sur ce navigateur. Utilisez Importer.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: true,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setUploadedVideo(undefined);
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setStatusMsg('Autorisez la caméra ou importez une vidéo depuis votre appareil.');
    }
  };

  const handleToggleRecord = () => {
    if (!streamRef.current) return;
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }
    try {
      chunksRef.current = [];
      const recorder = new MediaRecorder(streamRef.current);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setUploadedVideo(reader.result);
            setUploadedImage(undefined);
          }
        };
        reader.readAsDataURL(blob);
        stopCamera();
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setStatusMsg('Enregistrement non supporté sur ce navigateur.');
      stopCamera();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 35 * 1024 * 1024) {
      setStatusMsg('Fichier trop volumineux (maximum 35 Mo).');
      return;
    }
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : undefined;
      if (!res) return;
      if (file.type.startsWith('video/')) {
        setUploadedVideo(res);
        setUploadedImage(undefined);
      } else {
        setUploadedImage(res);
        setUploadedVideo(undefined);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublishClick = () => {
    const finalDescription =
      description.trim() ||
      (mode === 'LIVE'
        ? 'Live en direct sur NEXORA ! #PassionFootball'
        : 'Nouvelle vidéo publiée sur NEXORA ⚽🔥 #NEXORA');

    onPublish({
      mode,
      description: finalDescription,
      musicTitle: selectedSound,
      imageUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedImage,
      videoDataUrl:
        mode === 'CAMÉRA' || mode === 'LIVE' ? uploadedVideo : undefined,
      svgMarkup: mode === 'CRÉER' ? svgMarkup : undefined,
      textOverlay: mode === 'TEXTE' ? textOverlay : undefined,
      durationSec: isOverOneMin ? 72 : 28,
    });
  };

  const handleSaveDraftClick = () => {
    onSaveDraft({
      mode,
      description: description.trim() || 'Brouillon NEXORA',
      musicTitle: selectedSound,
      imageUrl: mode === 'TEXTE' || mode === 'CRÉER' ? undefined : uploadedImage,
      svgMarkup: mode === 'CRÉER' ? svgMarkup : undefined,
      textOverlay: mode === 'TEXTE' ? textOverlay : undefined,
      durationSec: isOverOneMin ? 72 : 28,
    });
    setStatusMsg('Brouillon sauvegardé !');
    setTimeout(() => setStatusMsg(null), 2200);
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-black text-white pb-24">
      {/* Top Bar: Close + Ajouter un son */}
      <header className="sticky top-0 z-20 bg-black/95 backdrop-blur-md border-b border-neutral-800">
        <div className="max-w-4xl mx-auto h-14 px-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Fermer la création"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-neutral-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Ajouter un son */}
          <button
            type="button"
            onClick={() => setSoundPickerOpen(true)}
            className="h-9 px-4 rounded-full bg-neutral-900 border border-neutral-700 hover:border-white text-xs font-semibold inline-flex items-center gap-2 max-w-[230px] cursor-pointer"
          >
            <Music className="w-3.5 h-3.5 text-[#FE2C55] shrink-0" />
            <span className="truncate">Ajouter un son · {selectedSound}</span>
          </button>

          <button
            type="button"
            onClick={() => setDraftsDrawerOpen(true)}
            className="text-xs font-semibold text-neutral-300 hover:text-white whitespace-nowrap cursor-pointer"
          >
            Brouillons ({drafts.length})
          </button>
        </div>

        {/* Exact Mode Tabs: CAMÉRA | LIVE | CRÉER | PHOTO | TEXTE */}
        <div className="max-w-4xl mx-auto px-4 pb-2.5 flex items-center justify-center gap-3 sm:gap-5 overflow-x-auto no-scrollbar">
          {MODES.map((m) => {
            const isActive = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </header>

      {statusMsg && (
        <div className="max-w-md mx-auto mt-3 px-4">
          <div className="py-2 px-4 rounded-xl bg-neutral-900 border border-[#25F4EE]/50 text-xs font-semibold text-center text-white">
            {statusMsg}
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        {mode === 'CRÉER' ? (
          <section className="rounded-2xl bg-neutral-950 border border-neutral-800 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-base">
                  Studio de calques SVG
                </h2>
                <p className="text-xs text-neutral-400">
                  Modifiez les calques, éditez les textes et exportez ou publiez directement sur NEXORA.
                </p>
              </div>
            </div>
            <SvgLayerEditor value={svgMarkup} onChange={setSvgMarkup} />
          </section>
        ) : (
          <div className="grid md:grid-cols-2 gap-6 items-start">
            {/* Visual Canvas / Camera Preview */}
            <div className="relative aspect-[9/14] max-h-[500px] mx-auto w-full max-w-[320px] rounded-3xl overflow-hidden bg-neutral-900 border border-neutral-800 flex items-center justify-center">
              {mode === 'TEXTE' ? (
                <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-black to-[#FE2C55]/40 p-6 flex items-center justify-center text-center">
                  <p className="font-display font-extrabold text-2xl text-white">
                    {textOverlay}
                  </p>
                </div>
              ) : cameraActive ? (
                <video
                  ref={videoPreviewRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : uploadedVideo ? (
                <video
                  src={uploadedVideo}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : uploadedImage ? (
                <img
                  src={uploadedImage}
                  alt="Aperçu création"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-12 h-12 text-neutral-600" />
              )}

              {mode === 'LIVE' && (
                <div className="absolute top-4 left-4 px-3 py-1 rounded-md bg-[#FE2C55] text-white text-xs font-bold inline-flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" />
                  <span>PRÊT POUR LE LIVE</span>
                </div>
              )}

              {/* Camera & Upload Controls */}
              {mode !== 'TEXTE' && (
                <div className="absolute bottom-4 left-3 right-3 flex items-center gap-2">
                  {(mode === 'CAMÉRA' || mode === 'LIVE') &&
                    (!cameraActive ? (
                      <button
                        type="button"
                        onClick={handleStartCamera}
                        className="h-10 px-3 rounded-xl bg-[#FE2C55] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Video className="w-4 h-4" />
                        <span>Filmer</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleToggleRecord}
                        className="h-10 px-3 rounded-xl bg-[#FE2C55] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Square className="w-3.5 h-3.5 fill-white" />
                        <span>{isRecording ? 'Arrêter' : 'Enregistrer'}</span>
                      </button>
                    ))}
                  <label className="flex-1 h-10 px-3 rounded-xl bg-black/75 backdrop-blur-md border border-white/20 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-black">
                    <Upload className="w-4 h-4 text-[#25F4EE] shrink-0" />
                    <span className="truncate">Importer vidéo / photo</span>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Metadata & Details */}
            <div className="space-y-4">
              {mode === 'TEXTE' && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                    Texte sur l&apos;écran
                  </label>
                  <input
                    type="text"
                    value={textOverlay}
                    onChange={(e) => setTextOverlay(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-[#FE2C55]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Description & Hashtags
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Décrivez votre vidéo... #PassionFootball #NEXORA"
                  className="w-full p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#FE2C55]"
                />
              </div>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-neutral-900 border border-neutral-800 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-white">
                    Format long (&gt; 1 minute)
                  </div>
                  <div className="text-[11px] text-neutral-400">
                    Éligible au Programme de récompenses NEXORA
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isOverOneMin}
                  onChange={(e) => setIsOverOneMin(e.target.checked)}
                  className="w-4 h-4 accent-[#FE2C55]"
                />
              </label>
            </div>
          </div>
        )}

        {/* Caption input also visible below CRÉER mode */}
        {mode === 'CRÉER' && (
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Description de la publication
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ajoutez une légende pour publier votre création..."
              className="w-full h-11 px-3.5 rounded-xl bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-[#FE2C55]"
            />
          </div>
        )}

        {/* Exact Bottom Buttons: Brouillons | Publier */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={handleSaveDraftClick}
            className="h-12 rounded-xl bg-neutral-900 border border-neutral-700 hover:bg-neutral-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileArchive className="w-4 h-4" />
            <span>Brouillons</span>
          </button>

          <button
            type="button"
            onClick={handlePublishClick}
            className="h-12 rounded-xl bg-[#FE2C55] hover:bg-[#e8244b] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Publier</span>
          </button>
        </div>
      </div>

      {/* Sound Picker Modal */}
      {soundPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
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
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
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
                      if (d.imageUrl) setUploadedImage(d.imageUrl);
                      if (d.svgMarkup) setSvgMarkup(d.svgMarkup);
                      if (d.textOverlay) setTextOverlay(d.textOverlay);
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
