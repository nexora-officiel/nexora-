import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  Eye,
  Gamepad2,
  Gift,
  Heart,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Radio,
  RefreshCw,
  Send,
  Share2,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  LiveChatMessage,
  LiveGoalState,
  LiveMiniGameState,
  LiveMode,
  LivePollState,
  LiveRoomSummary,
} from '../types/nexora';
import { VerifiedBadge } from './NexoraLogo';
import type {
  LiveEndedSummary,
  LiveGameAnswerResult,
  LiveGiftEvent,
  LiveLikeEvent,
  LiveSignalMessage,
} from '../hooks/useLiveSocket';
import { LIVE_GIFT_HOST_SHARE, LIVE_GIFTS, type LiveGiftDef } from '../data/liveGifts';
import { formatUsdAmount, formatUsdAsLocal } from '../data/countriesAndPayments';
import { getLiveModeDef } from '../data/livePresets';
import {
  LiveGameCard,
  LiveGoalBar,
  LiveInteractionDrawer,
  LivePollCard,
} from './LiveGamesPanel';
import { apiFetch, readJsonResponse } from '../utils/apiClient';

interface LiveSocketBridge {
  connected: boolean;
  clientId: string | null;
  chatMessages: LiveChatMessage[];
  activeViewerCount: number;
  activeLikesCount: number;
  activeTotalGiftUsd: number;
  activeGoal: LiveGoalState | null;
  activePoll: LivePollState | null;
  activeGame: LiveMiniGameState | null;
  lastGameResult: LiveGameAnswerResult | null;
  lastGiftEvent: LiveGiftEvent | null;
  lastLikeEvent: LiveLikeEvent | null;
  endedSummary: LiveEndedSummary | null;
  sendRaw: (payload: Record<string, unknown>) => boolean;
  subscribeSignal: (handler: (msg: LiveSignalMessage) => void) => () => void;
  resetChat: () => void;
}

interface LiveRoomModalProps {
  mode: 'host' | 'viewer';
  roomId: string | null;
  roomSummary?: LiveRoomSummary | null;
  initialTitle?: string;
  initialLiveMode?: LiveMode;
  initialGameCategory?: string;
  initialGoalUsd?: number;
  initialGoalLabel?: string;
  initialQuality?: '720p' | '1080p';
  currentUserHandle: string;
  currentUserName: string;
  currentUserAvatar?: string;
  currentUserCountryCode?: string;
  currentUserVerified?: boolean;
  isAuthenticated: boolean;
  isFollowingHost?: boolean;
  liveSocket: LiveSocketBridge;
  onRequireAuth: () => void;
  onToggleFollowHost?: (hostHandle: string, nextFollowed: boolean) => void;
  onGiftCompleted?: () => void;
  onOpenGift?: () => void;
  onClose: () => void;
}

interface FloatingHeart {
  id: number;
  rightOffset: number;
  size: number;
  color: string;
}

const HEART_COLORS = ['#FE2C55', '#25F4EE', '#FFD166', '#FF6B9D'];

function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const turnUrl = import.meta.env.VITE_TURN_URL?.trim();
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USERNAME?.trim() || undefined,
      credential: import.meta.env.VITE_TURN_CREDENTIAL?.trim() || undefined,
    });
  }
  return servers;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const rem = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function LiveRoomModal({
  mode,
  roomId: initialRoomId,
  roomSummary,
  initialTitle,
  initialLiveMode = 'cam',
  initialGameCategory,
  initialGoalUsd,
  initialGoalLabel,
  initialQuality = '720p',
  currentUserHandle,
  currentUserName,
  currentUserAvatar,
  currentUserCountryCode = 'CI',
  currentUserVerified,
  isAuthenticated,
  isFollowingHost = false,
  liveSocket,
  onRequireAuth,
  onToggleFollowHost,
  onGiftCompleted,
  onClose,
}: LiveRoomModalProps) {
  const [activeRoomId, setActiveRoomId] = useState<string | null>(initialRoomId);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [micMuted, setMicMuted] = useState(false);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveEnded, setLiveEnded] = useState(false);
  const [localSummary, setLocalSummary] = useState<LiveEndedSummary | null>(null);
  const [fallbackFrame, setFallbackFrame] = useState<string | undefined>(
    roomSummary?.previewFrame
  );
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [gamesDrawerOpen, setGamesDrawerOpen] = useState(false);
  const [votedPollMap, setVotedPollMap] = useState<Record<string, string>>({});
  const [answeredGameMap, setAnsweredGameMap] = useState<Record<string, number>>({});
  const [chatText, setChatText] = useState('');
  const [hostMeta, setHostMeta] = useState<{
    hostName: string;
    hostHandle: string;
    hostAvatar?: string;
    hostVerified?: boolean;
    liveMode: LiveMode;
    gameCategory?: string;
    startedAt?: number;
  }>({
    hostName: mode === 'host' ? currentUserName : roomSummary?.hostName || 'LIVE NEXORA',
    hostHandle: mode === 'host' ? currentUserHandle : roomSummary?.hostHandle || '@nexora',
    hostAvatar: mode === 'host' ? currentUserAvatar : roomSummary?.hostAvatar,
    hostVerified:
      mode === 'host'
        ? Boolean(currentUserVerified || currentUserHandle.toLowerCase() === '@nexora')
        : Boolean(roomSummary?.hostVerified || roomSummary?.hostHandle === '@nexora'),
    liveMode: mode === 'host' ? initialLiveMode : roomSummary?.liveMode || 'cam',
    gameCategory: mode === 'host' ? initialGameCategory : roomSummary?.gameCategory,
    startedAt: mode === 'host' ? Date.now() : roomSummary?.startedAt,
  });
  const [elapsedSec, setElapsedSec] = useState(0);
  const [giftTrayOpen, setGiftTrayOpen] = useState(false);
  const [sendingGiftId, setSendingGiftId] = useState<string | null>(null);
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);
  const [activeBanner, setActiveBanner] = useState<LiveGiftEvent | null>(null);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const [shareCopied, setShareCopied] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const viewerPeerRef = useRef<RTCPeerConnection | null>(null);
  const activeRoomIdRef = useRef<string | null>(initialRoomId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedSentRef = useRef(false);
  const joinedSentRef = useRef(false);
  const heartSeqRef = useRef(0);
  const lastTapRef = useRef(0);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const iceServers = useMemo(() => buildIceServers(), []);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  // Live duration timer
  useEffect(() => {
    if (liveEnded) return;
    const base = hostMeta.startedAt || Date.now();
    const update = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - base) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [hostMeta.startedAt, liveEnded]);

  // Auto-scroll live chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [liveSocket.chatMessages]);

  const spawnHearts = (count = 2) => {
    const additions: FloatingHeart[] = [];
    for (let i = 0; i < Math.min(5, Math.max(1, count)); i++) {
      heartSeqRef.current += 1;
      additions.push({
        id: heartSeqRef.current,
        rightOffset: 8 + Math.random() * 44,
        size: 18 + Math.round(Math.random() * 14),
        color: HEART_COLORS[heartSeqRef.current % HEART_COLORS.length],
      });
    }
    setHearts((prev) => [...prev.slice(-18), ...additions]);
    window.setTimeout(() => {
      const ids = new Set(additions.map((h) => h.id));
      setHearts((prev) => prev.filter((h) => !ids.has(h.id)));
    }, 1100);
  };

  // React to incoming like events with floating hearts
  useEffect(() => {
    if (!liveSocket.lastLikeEvent) return;
    if (activeRoomIdRef.current && liveSocket.lastLikeEvent.roomId !== activeRoomIdRef.current) {
      return;
    }
    spawnHearts(Math.min(3, liveSocket.lastLikeEvent.count || 1));
  }, [liveSocket.lastLikeEvent]);

  // React to incoming gift events with an animated gift banner
  useEffect(() => {
    if (!liveSocket.lastGiftEvent) return;
    if (activeRoomIdRef.current && liveSocket.lastGiftEvent.roomId !== activeRoomIdRef.current) {
      return;
    }
    setActiveBanner(liveSocket.lastGiftEvent);
    spawnHearts(4);
    const timer = window.setTimeout(() => {
      setActiveBanner((curr) =>
        curr?.id === liveSocket.lastGiftEvent?.id ? null : curr
      );
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [liveSocket.lastGiftEvent]);

  const stopAllPeers = () => {
    for (const pc of peerMapRef.current.values()) {
      pc.close();
    }
    peerMapRef.current.clear();
    if (viewerPeerRef.current) {
      viewerPeerRef.current.close();
      viewerPeerRef.current = null;
    }
  };

  const stopLocalMedia = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  };

  // Queue host live:start once WS is connected
  useEffect(() => {
    if (mode !== 'host' || !liveSocket.connected || startedSentRef.current) return;
    startedSentRef.current = true;
    liveSocket.sendRaw({
      type: 'live:start',
      title: initialTitle || getLiveModeDef(initialLiveMode).defaultTitle,
      liveMode: initialLiveMode,
      gameCategory: initialLiveMode === 'gaming' ? initialGameCategory : undefined,
      goalUsd: initialGoalUsd && initialGoalUsd > 0 ? initialGoalUsd : undefined,
      goalLabel: initialGoalLabel,
    });
  }, [
    mode,
    liveSocket.connected,
    initialTitle,
    initialLiveMode,
    initialGameCategory,
    initialGoalUsd,
    initialGoalLabel,
    liveSocket,
  ]);

  // Queue viewer live:join once WS is connected
  useEffect(() => {
    if (mode !== 'viewer' || !initialRoomId || !liveSocket.connected || joinedSentRef.current) return;
    joinedSentRef.current = true;
    liveSocket.sendRaw({ type: 'live:join', roomId: initialRoomId });
  }, [mode, initialRoomId, liveSocket.connected, liveSocket]);

  // Host camera initialization (with audio-optional fallback) + frame broadcast
  useEffect(() => {
    if (mode !== 'host') return;
    let cancelled = false;
    let frameTimer: number | null = null;

    const startHostBroadcast = async () => {
      setCameraError(null);
      liveSocket.resetChat();

      if (navigator.mediaDevices?.getUserMedia) {
        const isAudioOnly = initialLiveMode === 'audio';
        const targetWidth = initialQuality === '1080p' ? 1080 : 720;
        const targetHeight = initialQuality === '1080p' ? 1920 : 1280;
        try {
          const stream = await navigator.mediaDevices.getUserMedia(
            isAudioOnly
              ? { video: false, audio: true }
              : {
                  video: {
                    facingMode,
                    width: { ideal: targetWidth },
                    height: { ideal: targetHeight },
                  },
                  audio: true,
                }
          );
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (!isAudioOnly && videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        } catch {
          if (isAudioOnly) {
            setCameraError('Micro non autorisé : activez le micro pour parler dans le salon audio.');
          } else {
            // Retry video-only if microphone permission was blocked
            try {
              const videoOnly = await navigator.mediaDevices.getUserMedia({
                video: {
                  facingMode,
                  width: { ideal: targetWidth },
                  height: { ideal: targetHeight },
                },
                audio: false,
              });
              if (cancelled) {
                videoOnly.getTracks().forEach((t) => t.stop());
                return;
              }
              localStreamRef.current = videoOnly;
              setMicMuted(true);
              if (videoRef.current) {
                videoRef.current.srcObject = videoOnly;
              }
              setCameraError('Micro coupé : diffusion vidéo seule active.');
            } catch {
              setCameraError(
                'Caméra ou micro bloqué. Activez l’autorisation dans votre navigateur pour diffuser en vidéo.'
              );
            }
          }
        }
      } else {
        setCameraError('Diffusion caméra non supportée sur ce navigateur.');
      }

      // Send lightweight thumbnail + NAT fallback frame every 2.5s
      frameTimer = window.setInterval(() => {
        const vid = videoRef.current;
        const rId = activeRoomIdRef.current;
        if (!vid || !rId || vid.videoWidth === 0) return;
        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
        }
        const canvas = canvasRef.current;
        const targetW = 320;
        const targetH = Math.round((vid.videoHeight / vid.videoWidth) * targetW) || 480;
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(vid, 0, 0, targetW, targetH);
        const frameDataUrl = canvas.toDataURL('image/jpeg', 0.55);
        liveSocket.sendRaw({
          type: 'live:frame',
          roomId: rId,
          frameDataUrl,
        });
      }, 2500);
    };

    startHostBroadcast();

    return () => {
      cancelled = true;
      startedSentRef.current = false;
      if (frameTimer !== null) window.clearInterval(frameTimer);
      liveSocket.sendRaw({ type: 'live:stop' });
      stopAllPeers();
      stopLocalMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleSwitchCamera = async () => {
    if (mode !== 'host' || !navigator.mediaDevices?.getUserMedia) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: !micMuted,
      });
      const prevStream = localStreamRef.current;
      localStreamRef.current = nextStream;
      if (videoRef.current) {
        videoRef.current.srcObject = nextStream;
      }
      const nextVideoTrack = nextStream.getVideoTracks()[0];
      const nextAudioTrack = nextStream.getAudioTracks()[0];
      if (nextAudioTrack) nextAudioTrack.enabled = !micMuted;
      for (const pc of peerMapRef.current.values()) {
        for (const sender of pc.getSenders()) {
          if (sender.track?.kind === 'video' && nextVideoTrack) {
            sender.replaceTrack(nextVideoTrack).catch(() => {});
          }
          if (sender.track?.kind === 'audio' && nextAudioTrack) {
            sender.replaceTrack(nextAudioTrack).catch(() => {});
          }
        }
      }
      prevStream?.getTracks().forEach((t) => t.stop());
    } catch {
      setCameraError('Impossible de basculer la caméra sur cet appareil.');
    }
  };

  const toggleHostMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
  };

  const replaceOutboundVideoTrack = (track: MediaStreamTrack | undefined) => {
    if (!track) return;
    for (const pc of peerMapRef.current.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind === 'video') {
          sender.replaceTrack(track).catch(() => {});
        }
      }
    }
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setIsScreenSharing(false);
    const camTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoRef.current && localStreamRef.current) {
      videoRef.current.srcObject = localStreamRef.current;
    }
    replaceOutboundVideoTrack(camTrack);
  };

  const handleToggleScreenShare = async () => {
    if (mode !== 'host') return;
    if (isScreenSharing) {
      stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCameraError(
        'Le partage d’écran n’est pas disponible sur ce mobile. Utilisez un ordinateur ou la caméra.'
      );
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 60 } },
        audio: true,
      });
      screenStreamRef.current = displayStream;
      setIsScreenSharing(true);
      setCameraError(null);
      if (videoRef.current) {
        videoRef.current.srcObject = displayStream;
      }
      if (pipVideoRef.current && localStreamRef.current) {
        pipVideoRef.current.srcObject = localStreamRef.current;
      }
      const screenTrack = displayStream.getVideoTracks()[0];
      replaceOutboundVideoTrack(screenTrack);
      if (screenTrack) {
        screenTrack.addEventListener('ended', () => {
          stopScreenShare();
        });
      }
    } catch {
      setCameraError('Partage d’écran annulé ou refusé.');
    }
  };

  // Keep PIP camera preview synced whenever screen share starts
  useEffect(() => {
    if (isScreenSharing && pipVideoRef.current && localStreamRef.current) {
      pipVideoRef.current.srcObject = localStreamRef.current;
      pipVideoRef.current.play().catch(() => {});
    }
  }, [isScreenSharing]);

  // Viewer join & WebRTC signaling subscription
  useEffect(() => {
    if (mode === 'viewer' && initialRoomId) {
      liveSocket.resetChat();
      setActiveRoomId(initialRoomId);
      joinedSentRef.current = false;
      if (liveSocket.connected) {
        joinedSentRef.current = true;
        liveSocket.sendRaw({ type: 'live:join', roomId: initialRoomId });
      }
    }

    const unsubscribe = liveSocket.subscribeSignal(async (msg) => {
      if (msg.type === 'live:state' && msg.roomId) {
        setActiveRoomId(msg.roomId);
        activeRoomIdRef.current = msg.roomId;
        if (msg.previewFrame) {
          setFallbackFrame(msg.previewFrame);
        }
        setHostMeta((prev) => ({
          hostName: msg.hostName || prev.hostName,
          hostHandle: msg.hostHandle || prev.hostHandle,
          hostAvatar: msg.hostAvatar || prev.hostAvatar,
          hostVerified:
            typeof msg.hostVerified === 'boolean' ? msg.hostVerified : prev.hostVerified,
          liveMode: msg.liveMode || prev.liveMode,
          gameCategory: msg.gameCategory || prev.gameCategory,
          startedAt: msg.startedAt || prev.startedAt,
        }));
      }

      if (msg.type === 'live:frame' && msg.roomId === activeRoomIdRef.current && msg.frameDataUrl) {
        setFallbackFrame(msg.frameDataUrl);
      }

      if (msg.type === 'live:ended' && (!msg.roomId || msg.roomId === activeRoomIdRef.current)) {
        if (msg.summary) {
          setLocalSummary(msg.summary);
        }
        setLiveEnded(true);
        stopAllPeers();
        stopLocalMedia();
      }

      // HOST receives a new viewer -> create WebRTC offer
      if (
        mode === 'host' &&
        msg.type === 'live:viewer-joined' &&
        msg.fromId &&
        msg.roomId === activeRoomIdRef.current
      ) {
        const viewerId = msg.fromId;
        const pc = new RTCPeerConnection({ iceServers });
        peerMapRef.current.set(viewerId, pc);

        if (localStreamRef.current) {
          for (const track of localStreamRef.current.getTracks()) {
            pc.addTrack(track, localStreamRef.current);
          }
        }

        pc.onicecandidate = (ev) => {
          if (ev.candidate && activeRoomIdRef.current) {
            liveSocket.sendRaw({
              type: 'rtc:ice',
              roomId: activeRoomIdRef.current,
              targetId: viewerId,
              candidate: ev.candidate.toJSON(),
            });
          }
        };

        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          liveSocket.sendRaw({
            type: 'rtc:offer',
            roomId: msg.roomId,
            targetId: viewerId,
            sdp: offer,
          });
        } catch {
          // Viewer still sees live JPEG frames & chat
        }
      }

      if (mode === 'host' && msg.type === 'live:viewer-left' && msg.fromId) {
        const pc = peerMapRef.current.get(msg.fromId);
        if (pc) {
          pc.close();
          peerMapRef.current.delete(msg.fromId);
        }
      }

      if (mode === 'host' && msg.type === 'rtc:answer' && msg.fromId && msg.sdp) {
        const pc = peerMapRef.current.get(msg.fromId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp)).catch(() => {});
        }
      }

      if (mode === 'host' && msg.type === 'rtc:ice' && msg.fromId && msg.candidate) {
        const pc = peerMapRef.current.get(msg.fromId);
        if (pc) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
        }
      }

      // VIEWER receives offer from host
      if (mode === 'viewer' && msg.type === 'rtc:offer' && msg.fromId && msg.sdp) {
        const hostId = msg.fromId;
        if (viewerPeerRef.current) {
          viewerPeerRef.current.close();
        }
        const pc = new RTCPeerConnection({ iceServers });
        viewerPeerRef.current = pc;

        pc.ontrack = (ev) => {
          const remoteStream = ev.streams[0];
          if (remoteStream && videoRef.current) {
            videoRef.current.srcObject = remoteStream;
            setHasRemoteStream(true);
            videoRef.current.play().catch(() => {});
          }
        };

        pc.onicecandidate = (ev) => {
          if (ev.candidate && activeRoomIdRef.current) {
            liveSocket.sendRaw({
              type: 'rtc:ice',
              roomId: activeRoomIdRef.current,
              targetId: hostId,
              candidate: ev.candidate.toJSON(),
            });
          }
        };

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          liveSocket.sendRaw({
            type: 'rtc:answer',
            roomId: msg.roomId,
            targetId: hostId,
            sdp: answer,
          });
        } catch {
          // Fallback to previewFrame stream
        }
      }

      if (mode === 'viewer' && msg.type === 'rtc:ice' && msg.candidate && viewerPeerRef.current) {
        await viewerPeerRef.current
          .addIceCandidate(new RTCIceCandidate(msg.candidate))
          .catch(() => {});
      }
    });

    return () => {
      unsubscribe();
      if (mode === 'viewer') {
        joinedSentRef.current = false;
        liveSocket.sendRaw({ type: 'live:leave' });
        stopAllPeers();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialRoomId]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const clean = chatText.trim();
    if (!clean || !activeRoomId) return;
    liveSocket.sendRaw({
      type: 'live:chat',
      roomId: activeRoomId,
      text: clean,
    });
    setChatText('');
  };

  const handleSendLike = (count = 1) => {
    if (!activeRoomId) return;
    spawnHearts(count);
    liveSocket.sendRaw({
      type: 'live:like',
      roomId: activeRoomId,
      count,
    });
  };

  const handleStageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      handleSendLike(2);
    }
    lastTapRef.current = now;
  };

  const handleSendGift = async (gift: LiveGiftDef) => {
    if (!isAuthenticated) {
      setGiftTrayOpen(false);
      onRequireAuth();
      return;
    }
    if (!activeRoomId || sendingGiftId) return;
    setSendingGiftId(gift.id);
    setGiftFeedback(null);
    try {
      const res = await apiFetch('/api/live/gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: activeRoomId, giftId: gift.id }),
      });
      const parsed = await readJsonResponse<{
        ok?: boolean;
        error?: string;
        hostShareUsd?: number;
      }>(res);
      if (parsed.isProxyRedirect) {
        setGiftFeedback(
          'Requête bloquée par l’aperçu. Déployez sur Render ou rechargez dans AI Studio.'
        );
        return;
      }
      if (!res.ok) {
        setGiftFeedback(parsed.data?.error || 'Envoi du cadeau impossible.');
        return;
      }
      setGiftFeedback(
        `${gift.emoji} ${gift.label} envoyé ! (${formatUsdAmount(parsed.data?.hostShareUsd ?? gift.usd * LIVE_GIFT_HOST_SHARE)} crédités au créateur)`
      );
      onGiftCompleted?.();
      window.setTimeout(() => {
        setGiftFeedback(null);
      }, 2400);
    } catch {
      setGiftFeedback('Erreur réseau lors de l’envoi du cadeau.');
    } finally {
      setSendingGiftId(null);
    }
  };

  const handleShareLive = () => {
    const text = `Regarde le LIVE de ${hostMeta.hostName} (${hostMeta.hostHandle}) sur NEXORA !`;
    const url = window.location.origin;
    if (navigator.share) {
      navigator.share({ title: 'NEXORA LIVE', text, url }).catch(() => {});
      return;
    }
    navigator.clipboard?.writeText(`${text} ${url}`).catch(() => {});
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  };

  const handleEndHostLive = () => {
    if (mode === 'host' && !liveEnded) {
      setLocalSummary({
        durationSec: elapsedSec,
        peakViewers: liveSocket.activeViewerCount,
        likesCount: liveSocket.activeLikesCount,
        totalGiftUsd: liveSocket.activeTotalGiftUsd,
      });
      liveSocket.sendRaw({ type: 'live:stop' });
      stopAllPeers();
      stopLocalMedia();
      setLiveEnded(true);
      return;
    }
    handleCloseModal();
  };

  const handleCloseModal = () => {
    if (mode === 'host' && !liveEnded) {
      liveSocket.sendRaw({ type: 'live:stop' });
    } else if (mode === 'viewer') {
      liveSocket.sendRaw({ type: 'live:leave' });
    }
    stopAllPeers();
    stopLocalMedia();
    onClose();
  };

  const hostTitle =
    initialTitle || roomSummary?.title || 'Diffusion en direct sur NEXORA';
  const summary = liveSocket.endedSummary || localSummary;
  const hostShareTotalUsd = Math.round(liveSocket.activeTotalGiftUsd * LIVE_GIFT_HOST_SHARE * 100) / 100;

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col select-none">
      {/* Top LIVE Header */}
      <header className="relative z-20 px-3 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2 bg-gradient-to-b from-black/90 to-transparent">
        <div className="flex items-center gap-2 min-w-0">
          {/* Host Avatar + Name Pill */}
          <div className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-black/70 border border-white/15 min-w-0">
            {hostMeta.hostAvatar ? (
              <img
                src={hostMeta.hostAvatar}
                alt={hostMeta.hostName}
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#FE2C55]"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#20D5EC] to-[#FE2C55] flex items-center justify-center text-xs font-extrabold shrink-0">
                {(hostMeta.hostName || 'N').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate inline-flex items-center gap-1 max-w-[120px] sm:max-w-[180px]">
                <span className="truncate">{hostMeta.hostName}</span>
                {hostMeta.hostVerified && <VerifiedBadge size={12} />}
              </p>
              <div className="flex items-center gap-1.5 text-[10px] text-white/75 font-mono-num">
                <span className="text-[#FE2C55] font-bold">LIVE</span>
                <span className="inline-flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5" />
                  {formatDuration(elapsedSec)}
                </span>
              </div>
            </div>
            {mode === 'viewer' && onToggleFollowHost && hostMeta.hostHandle !== currentUserHandle && (
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  onToggleFollowHost(hostMeta.hostHandle, !isFollowingHost);
                }}
                className={`ml-1 h-7 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                  isFollowingHost
                    ? 'bg-white/15 text-white'
                    : 'bg-[#FE2C55] text-white'
                }`}
              >
                {isFollowingHost ? (
                  <UserCheck className="w-3 h-3" />
                ) : (
                  <UserPlus className="w-3 h-3" />
                )}
                <span className="hidden sm:inline">
                  {isFollowingHost ? 'Suivi' : 'Suivre'}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="px-2 py-1 rounded-full bg-black/70 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 font-mono-num">
            <Eye className="w-3.5 h-3.5 text-[#25F4EE]" />
            <span>{liveSocket.activeViewerCount}</span>
          </div>

          <button
            type="button"
            onClick={handleShareLive}
            aria-label="Partager le LIVE"
            className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/20 flex items-center justify-center cursor-pointer"
          >
            {shareCopied ? (
              <Check className="w-4 h-4 text-[#25F4EE]" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
          </button>

          {mode === 'host' ? (
            <>
              {!liveEnded && activeRoomId && (
                <button
                  type="button"
                  onClick={() => setGamesDrawerOpen(true)}
                  aria-label="Jeux et sondages LIVE"
                  className="h-9 px-2.5 rounded-full bg-[#20D5EC]/20 border border-[#20D5EC]/60 text-[#25F4EE] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Jeux</span>
                </button>
              )}
              {!liveEnded && hostMeta.liveMode !== 'audio' && (
                <button
                  type="button"
                  onClick={() => void handleToggleScreenShare()}
                  aria-label={isScreenSharing ? 'Arrêter le partage d’écran' : 'Partager l’écran'}
                  title={isScreenSharing ? 'Arrêter le partage d’écran' : 'Partager l’écran'}
                  className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                    isScreenSharing
                      ? 'bg-[#20D5EC] border-[#20D5EC] text-black'
                      : 'bg-neutral-900/90 border-white/20 text-white'
                  }`}
                >
                  {isScreenSharing ? (
                    <MonitorOff className="w-4 h-4" />
                  ) : (
                    <Monitor className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={toggleHostMic}
                aria-label={micMuted ? 'Activer le micro' : 'Couper le micro'}
                className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                {micMuted ? <MicOff className="w-4 h-4 text-[#FE2C55]" /> : <Mic className="w-4 h-4" />}
              </button>
              {hostMeta.liveMode !== 'audio' && !isScreenSharing && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  aria-label="Changer de caméra"
                  className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/20 flex items-center justify-center cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
              {!liveEnded && (
                <button
                  type="button"
                  onClick={handleEndHostLive}
                  className="h-9 px-3 rounded-xl bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
                >
                  Fin
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = !viewerMuted;
                  setViewerMuted(next);
                  if (videoRef.current) videoRef.current.muted = next;
                }}
                aria-label={viewerMuted ? 'Activer le son' : 'Couper le son'}
                className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                {viewerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Quitter le LIVE"
                className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Secondary Stats Bar (Mode Badge + Likes + LIVE Gifts + Goal Bar) */}
      {!liveEnded && (
        <div className="relative z-20 px-4 pb-2 space-y-2 pointer-events-none">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 flex-wrap">
              {hostMeta.liveMode !== 'cam' && (
                <span className="px-2 py-0.5 rounded-md bg-[#20D5EC]/20 border border-[#20D5EC]/50 text-[#25F4EE] font-bold inline-flex items-center gap-1">
                  {hostMeta.liveMode === 'gaming' && <Gamepad2 className="w-3 h-3" />}
                  <span>
                    {hostMeta.liveMode === 'gaming'
                      ? hostMeta.gameCategory || 'Jeux LIVE'
                      : getLiveModeDef(hostMeta.liveMode).shortLabel}
                  </span>
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-black/60 border border-white/15 inline-flex items-center gap-1 font-mono-num">
                <Heart className="w-3 h-3 text-[#FE2C55] fill-[#FE2C55]" />
                <span>{liveSocket.activeLikesCount}</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-black/60 border border-[#25F4EE]/30 text-[#25F4EE] inline-flex items-center gap-1 font-mono-num">
                <Gift className="w-3 h-3" />
                <span>
                  {mode === 'host'
                    ? `Gains: ${formatUsdAmount(hostShareTotalUsd)}`
                    : formatUsdAmount(liveSocket.activeTotalGiftUsd)}
                </span>
              </span>
            </div>
            <span className="truncate text-white/75 max-w-[40%] hidden sm:inline">{hostTitle}</span>
          </div>

          {liveSocket.activeGoal && (
            <LiveGoalBar
              goal={liveSocket.activeGoal}
              totalGiftUsd={liveSocket.activeTotalGiftUsd}
            />
          )}
        </div>
      )}

      {/* Main Live Stage */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden bg-neutral-950"
        onClick={handleStageTap}
      >
        {liveEnded ? (
          <div className="w-full max-w-sm text-center p-6 space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#FE2C55]/20 flex items-center justify-center mx-auto">
              <Radio className="w-8 h-8 text-[#FE2C55]" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display font-bold text-2xl">
                {mode === 'host' ? 'Résumé de votre LIVE' : 'Ce LIVE est terminé'}
              </h2>
              <p className="text-xs text-neutral-400">
                {mode === 'host'
                  ? 'Vos cadeaux LIVE ont été crédités directement dans votre solde créateur (50 %).'
                  : 'Merci d’avoir regardé ce direct sur NEXORA.'}
              </p>
            </div>

            {summary && (
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="p-3.5 rounded-2xl bg-neutral-900 border border-white/10">
                  <span className="text-[11px] text-neutral-400 block">Durée</span>
                  <span className="font-mono-num font-bold text-base">
                    {formatDuration(summary.durationSec)}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-neutral-900 border border-white/10">
                  <span className="text-[11px] text-neutral-400 block">Pic spectateurs</span>
                  <span className="font-mono-num font-bold text-base text-[#25F4EE]">
                    {summary.peakViewers}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-neutral-900 border border-white/10">
                  <span className="text-[11px] text-neutral-400 block">J&apos;aime reçus</span>
                  <span className="font-mono-num font-bold text-base text-[#FE2C55]">
                    {summary.likesCount}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-neutral-900 border border-white/10">
                  <span className="text-[11px] text-neutral-400 block">
                    {mode === 'host' ? 'Vos gains (50%)' : 'Cadeaux offerts'}
                  </span>
                  <span className="font-mono-num font-bold text-base text-emerald-400">
                    {formatUsdAmount(
                      mode === 'host'
                        ? summary.totalGiftUsd * LIVE_GIFT_HOST_SHARE
                        : summary.totalGiftUsd
                    )}
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              className="w-full h-12 rounded-2xl bg-[#FE2C55] text-white text-sm font-bold cursor-pointer"
            >
              Retour au fil vidéo
            </button>
          </div>
        ) : (
          <>
            {hostMeta.liveMode === 'audio' ? (
              <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-neutral-900 via-black to-neutral-950">
                <div className="relative mb-5">
                  <div className="absolute -inset-4 rounded-full bg-[#20D5EC]/15 animate-pulse" />
                  <div className="relative w-28 h-28 rounded-full overflow-hidden border-2 border-[#20D5EC] bg-neutral-900 flex items-center justify-center shadow-2xl">
                    {hostMeta.hostAvatar ? (
                      <img
                        src={hostMeta.hostAvatar}
                        alt={hostMeta.hostName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Mic className="w-10 h-10 text-[#25F4EE]" />
                    )}
                  </div>
                </div>
                <p className="font-display font-bold text-lg text-white">{hostMeta.hostName}</p>
                <p className="text-xs text-[#25F4EE] mt-0.5">{hostTitle}</p>
                <div className="mt-4 flex items-center gap-1">
                  {[10, 18, 26, 14, 22, 12].map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}px` }}
                      className={`w-1 rounded-full bg-[#20D5EC]/80 ${
                        micMuted && mode === 'host' ? 'opacity-25' : 'animate-pulse'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted={mode === 'host' ? true : viewerMuted}
                  className={`w-full h-full ${
                    isScreenSharing || hostMeta.liveMode === 'gaming'
                      ? 'max-w-5xl object-contain bg-black'
                      : 'max-w-[520px] object-cover'
                  } ${mode === 'viewer' && !hasRemoteStream ? 'hidden' : 'block'}`}
                />

                {/* Corner Webcam PIP when Host is Screen Sharing in Jeux LIVE */}
                {mode === 'host' && isScreenSharing && (
                  <div className="absolute top-3 right-3 w-24 sm:w-32 aspect-[3/4] rounded-xl overflow-hidden border-2 border-[#20D5EC] shadow-2xl bg-black z-30">
                    <video
                      ref={pipVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                  </div>
                )}

                {mode === 'viewer' && !hasRemoteStream && (
                  fallbackFrame ? (
                    <img
                      src={fallbackFrame}
                      alt="Flux LIVE"
                      className={`w-full h-full ${
                        hostMeta.liveMode === 'gaming'
                          ? 'max-w-5xl object-contain bg-black'
                          : 'max-w-[520px] object-cover'
                      }`}
                    />
                  ) : (
                    <div className="relative w-full h-full flex flex-col items-center justify-center gap-3 text-center p-6 overflow-hidden">
                      <img
                        src="/assets/images/live-backdrop.jpg"
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover opacity-70"
                      />
                      <div className="absolute inset-0 bg-black/45" />
                      <div className="relative z-10 flex flex-col items-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-center">
                          {hostMeta.liveMode === 'gaming' ? (
                            <Gamepad2 className="w-6 h-6 text-[#25F4EE]" />
                          ) : (
                            <Camera className="w-6 h-6 text-[#25F4EE]" />
                          )}
                        </div>
                        <p className="text-sm font-semibold text-white">
                          {liveSocket.connected
                            ? 'Connexion au flux en direct…'
                            : 'Reconnexion au serveur LIVE…'}
                        </p>
                      </div>
                    </div>
                  )
                )}
              </>
            )}

            {cameraError && (
              <div className="absolute top-3 left-4 right-4 max-w-md mx-auto px-3.5 py-2.5 rounded-xl bg-black/85 backdrop-blur-md border border-[#FE2C55]/60 text-[11px] font-medium text-center">
                {cameraError}
              </div>
            )}

            {/* Sleek Horizontal Gift Toast */}
            {activeBanner && (
              <div className="absolute top-14 left-3 right-3 max-w-xs z-30 pointer-events-none">
                <div className="px-3 py-2 rounded-2xl bg-black/80 backdrop-blur-xl shadow-2xl border border-white/20 flex items-center gap-2.5 animate-gift-banner">
                  <div className="w-10 h-10 rounded-xl bg-[#FE2C55]/20 flex items-center justify-center text-2xl shrink-0">
                    {activeBanner.gift.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">
                      {activeBanner.fromName}
                    </div>
                    <div className="text-[11px] text-white/80 font-medium truncate">
                      {activeBanner.gift.label} · {formatUsdAmount(activeBanner.gift.usd)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Smooth Rising Floating Hearts */}
            <div className="pointer-events-none absolute right-2 bottom-24 w-24 h-56 overflow-hidden z-20">
              {hearts.map((h) => (
                <Heart
                  key={h.id}
                  style={{
                    right: `${h.rightOffset}px`,
                    width: `${h.size}px`,
                    height: `${h.size}px`,
                    color: h.color,
                    fill: h.color,
                  }}
                  className="absolute bottom-0 animate-live-heart"
                />
              ))}
            </div>

            {/* Live Interactive Game & Poll HUDs */}
            {(liveSocket.activeGame || liveSocket.activePoll) && (
              <div
                className="absolute top-3 left-3 z-30 flex flex-col gap-2 max-w-[calc(100%-24px)]"
                onClick={(e) => e.stopPropagation()}
              >
                {liveSocket.activeGame && activeRoomId && (
                  <LiveGameCard
                    game={liveSocket.activeGame}
                    isHost={mode === 'host'}
                    myResult={liveSocket.lastGameResult}
                    selectedOptionIndex={
                      answeredGameMap[liveSocket.activeGame.id] ?? null
                    }
                    onAnswer={(idx) => {
                      const gid = liveSocket.activeGame?.id;
                      if (!gid) return;
                      setAnsweredGameMap((prev) => ({ ...prev, [gid]: idx }));
                      liveSocket.sendRaw({
                        type: 'live:game-answer',
                        roomId: activeRoomId,
                        gameId: gid,
                        optionIndex: idx,
                      });
                    }}
                    onTapChallenge={() => {
                      const gid = liveSocket.activeGame?.id;
                      if (!gid) return;
                      spawnHearts(2);
                      liveSocket.sendRaw({
                        type: 'live:game-tap',
                        roomId: activeRoomId,
                        gameId: gid,
                        count: 1,
                      });
                    }}
                    onStopGame={() => {
                      liveSocket.sendRaw({
                        type: 'live:game-stop',
                        roomId: activeRoomId,
                      });
                    }}
                  />
                )}

                {liveSocket.activePoll && activeRoomId && (
                  <LivePollCard
                    poll={liveSocket.activePoll}
                    isHost={mode === 'host'}
                    hasVotedId={votedPollMap[liveSocket.activePoll.id] ?? null}
                    onVote={(optionId) => {
                      const pid = liveSocket.activePoll?.id;
                      if (!pid) return;
                      setVotedPollMap((prev) => ({ ...prev, [pid]: optionId }));
                      liveSocket.sendRaw({
                        type: 'live:poll-vote',
                        roomId: activeRoomId,
                        pollId: pid,
                        optionId,
                      });
                    }}
                    onClosePoll={() => {
                      liveSocket.sendRaw({
                        type: 'live:poll-close',
                        roomId: activeRoomId,
                      });
                    }}
                  />
                )}
              </div>
            )}

            {/* Live Chat Overlay & Action Bar */}
            <div
              className="absolute bottom-2 left-3 right-3 max-w-lg mx-auto z-20 space-y-2 pb-[env(safe-area-inset-bottom)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                ref={chatScrollRef}
                className="max-h-40 overflow-y-auto space-y-1.5 pr-1"
              >
                {liveSocket.chatMessages.length === 0 ? (
                  <div className="inline-block px-3 py-1.5 rounded-xl bg-black/55 text-xs text-white/80">
                    Bienvenue dans le LIVE ! Appuyez deux fois pour envoyer des cœurs.
                  </div>
                ) : (
                  liveSocket.chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`px-3 py-1.5 rounded-xl text-xs max-w-[85%] ${
                        msg.isGift
                          ? 'bg-gradient-to-r from-[#FE2C55]/90 to-[#ff6b4a]/90 text-white font-semibold border border-white/20'
                          : 'bg-black/60 text-white'
                      }`}
                    >
                      <span className={`font-bold mr-1.5 ${msg.isGift ? 'text-white' : 'text-[#25F4EE]'}`}>
                        {msg.authorName}
                      </span>
                      <span>{msg.text}</span>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendChat} className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={
                    isAuthenticated
                      ? 'Envoyer un message...'
                      : 'Connectez-vous pour discuter...'
                  }
                  className="flex-1 min-w-0 h-11 px-4 rounded-full bg-black/75 border border-white/20 text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#25F4EE]"
                />
                <button
                  type="button"
                  onClick={() => handleSendLike(1)}
                  aria-label="Envoyer un cœur"
                  className="w-11 h-11 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-[#FE2C55] shrink-0 active:scale-90 transition-transform cursor-pointer"
                >
                  <Heart className="w-5 h-5 fill-[#FE2C55]" />
                </button>
                {mode === 'viewer' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) {
                        onRequireAuth();
                        return;
                      }
                      setGiftTrayOpen(true);
                    }}
                    aria-label="Envoyer un cadeau LIVE"
                    className="h-11 px-3 rounded-full bg-black/80 border border-[#25F4EE]/70 text-[#25F4EE] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    <span className="hidden sm:inline">Cadeau</span>
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Envoyer"
                  className="w-11 h-11 rounded-full bg-[#FE2C55] flex items-center justify-center text-white shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* In-Room Gift Tray Bottom Sheet */}
            {giftTrayOpen && (
              <div
                className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] flex items-end justify-center"
                onClick={() => setGiftTrayOpen(false)}
              >
                <div
                  className="w-full max-w-lg rounded-t-3xl bg-neutral-950/95 backdrop-blur-xl border-t border-white/15 px-5 pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 animate-sheet-up"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white">
                        Cadeaux LIVE · {hostMeta.hostName}
                      </h3>
                      <p className="text-[11px] text-neutral-400">
                        50 % reversés directement au créateur dans tous les pays.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGiftTrayOpen(false)}
                      aria-label="Fermer les cadeaux"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {giftFeedback && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/10 text-xs font-semibold text-[#25F4EE]">
                      {giftFeedback}
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-2">
                    {LIVE_GIFTS.map((gift) => {
                      const isSending = sendingGiftId === gift.id;
                      return (
                        <button
                          key={gift.id}
                          type="button"
                          disabled={Boolean(sendingGiftId)}
                          onClick={() => void handleSendGift(gift)}
                          className="p-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 hover:border-[#FE2C55]/70 flex flex-col items-center gap-1 text-center transition-colors disabled:opacity-50 active:scale-95 cursor-pointer"
                        >
                          <span className="text-2xl leading-none py-0.5">{gift.emoji}</span>
                          <span className="text-[11px] font-semibold text-white truncate w-full">
                            {gift.label}
                          </span>
                          <span className="text-[10px] font-mono-num text-white/90 font-semibold">
                            {isSending
                              ? '…'
                              : formatUsdAsLocal(gift.usd, currentUserCountryCode)}
                          </span>
                          <span className="text-[9.5px] font-mono-num text-neutral-400">
                            {formatUsdAmount(gift.usd)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            {/* Host Games & Interactions Control Sheet */}
            {gamesDrawerOpen && mode === 'host' && activeRoomId && (
              <LiveInteractionDrawer
                roomId={activeRoomId}
                currentGoal={liveSocket.activeGoal}
                sendRaw={liveSocket.sendRaw}
                onClose={() => setGamesDrawerOpen(false)}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
