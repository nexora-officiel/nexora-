import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  Gift,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LiveChatMessage, LiveRoomSummary } from '../types/nexora';
import { VerifiedBadge } from './NexoraLogo';

interface LiveSocketBridge {
  connected: boolean;
  clientId: string | null;
  chatMessages: LiveChatMessage[];
  activeViewerCount: number;
  sendRaw: (payload: Record<string, unknown>) => boolean;
  subscribeSignal: (
    handler: (msg: {
      type:
        | 'rtc:offer'
        | 'rtc:answer'
        | 'rtc:ice'
        | 'live:viewer-joined'
        | 'live:viewer-left'
        | 'live:state'
        | 'live:ended'
        | 'live:frame';
      roomId: string;
      fromId?: string;
      targetId?: string;
      sdp?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
      viewerCount?: number;
      chatHistory?: LiveChatMessage[];
      previewFrame?: string;
      frameDataUrl?: string;
      hostName?: string;
      hostHandle?: string;
      title?: string;
    }) => void
  ) => () => void;
  resetChat: () => void;
}

interface LiveRoomModalProps {
  mode: 'host' | 'viewer';
  roomId: string | null;
  roomSummary?: LiveRoomSummary | null;
  initialTitle?: string;
  currentUserHandle: string;
  currentUserName: string;
  currentUserVerified?: boolean;
  isAuthenticated: boolean;
  liveSocket: LiveSocketBridge;
  onRequireAuth: () => void;
  onOpenGift: () => void;
  onClose: () => void;
}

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

export function LiveRoomModal({
  mode,
  roomId: initialRoomId,
  roomSummary,
  initialTitle,
  currentUserHandle,
  currentUserVerified,
  isAuthenticated,
  liveSocket,
  onRequireAuth,
  onOpenGift,
  onClose,
}: LiveRoomModalProps) {
  const [activeRoomId, setActiveRoomId] = useState<string | null>(initialRoomId);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [micMuted, setMicMuted] = useState(false);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveEnded, setLiveEnded] = useState(false);
  const [fallbackFrame, setFallbackFrame] = useState<string | undefined>(
    roomSummary?.previewFrame
  );
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [chatText, setChatText] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const viewerPeerRef = useRef<RTCPeerConnection | null>(null);
  const activeRoomIdRef = useRef<string | null>(initialRoomId);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const iceServers = useMemo(() => buildIceServers(), []);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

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
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  };

  // Host camera initialization + periodic lightweight frame broadcast
  useEffect(() => {
    if (mode !== 'host') return;
    let cancelled = false;
    let frameTimer: number | null = null;

    const startHostBroadcast = async () => {
      setCameraError(null);
      liveSocket.resetChat();

      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode,
              width: { ideal: 720 },
              height: { ideal: 1280 },
            },
            audio: true,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        } catch {
          setCameraError(
            'Caméra ou micro bloqué. Activez l’autorisation dans Chrome pour diffuser en vidéo.'
          );
        }
      } else {
        setCameraError('Diffusion caméra non supportée sur ce navigateur.');
      }

      liveSocket.sendRaw({
        type: 'live:start',
        title: initialTitle || 'LIVE en direct sur NEXORA !',
      });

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
      if (frameTimer !== null) window.clearInterval(frameTimer);
      liveSocket.sendRaw({ type: 'live:stop' });
      stopAllPeers();
      stopLocalMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Switch host camera facing mode cleanly
  const handleSwitchCamera = async () => {
    if (mode !== 'host' || !navigator.mediaDevices?.getUserMedia) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: true,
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

  // Viewer join & WebRTC signaling subscription
  useEffect(() => {
    if (mode === 'viewer' && initialRoomId) {
      liveSocket.resetChat();
      setActiveRoomId(initialRoomId);
      liveSocket.sendRaw({ type: 'live:join', roomId: initialRoomId });
    }

    const unsubscribe = liveSocket.subscribeSignal(async (msg) => {
      if (msg.type === 'live:state' && msg.roomId) {
        setActiveRoomId(msg.roomId);
        activeRoomIdRef.current = msg.roomId;
        if (msg.previewFrame) {
          setFallbackFrame(msg.previewFrame);
        }
      }

      if (msg.type === 'live:frame' && msg.roomId === activeRoomIdRef.current && msg.frameDataUrl) {
        setFallbackFrame(msg.frameDataUrl);
      }

      if (msg.type === 'live:ended' && (!msg.roomId || msg.roomId === activeRoomIdRef.current)) {
        setLiveEnded(true);
        stopAllPeers();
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

  const handleCloseModal = () => {
    if (mode === 'host') {
      liveSocket.sendRaw({ type: 'live:stop' });
    } else {
      liveSocket.sendRaw({ type: 'live:leave' });
    }
    stopAllPeers();
    stopLocalMedia();
    onClose();
  };

  const hostTitle =
    initialTitle || roomSummary?.title || 'Diffusion en direct sur NEXORA';
  const hostDisplay =
    roomSummary?.hostName || 'Diffusion en direct';

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col">
      {/* Top LIVE Header */}
      <header className="relative z-20 px-3 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2 bg-gradient-to-b from-black/90 to-transparent">
        <div className="flex items-center gap-2 min-w-0">
          <div className="px-2.5 py-1 rounded-md bg-[#FE2C55] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>EN DIRECT</span>
          </div>
          <div className="px-2.5 py-1 rounded-md bg-black/70 border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 font-mono-num">
            <Eye className="w-3.5 h-3.5 text-[#25F4EE]" />
            <span>{liveSocket.activeViewerCount}</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate inline-flex items-center gap-1 max-w-full">
              <span className="truncate">{hostDisplay}</span>
              {(roomSummary?.hostVerified ||
                roomSummary?.hostHandle === '@nexora' ||
                (mode === 'host' &&
                  (currentUserVerified || currentUserHandle.toLowerCase() === '@nexora'))) && (
                <VerifiedBadge size={13} />
              )}
            </p>
            <p className="text-[11px] text-white/70 truncate">{hostTitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mode === 'host' ? (
            <>
              <button
                type="button"
                onClick={toggleHostMic}
                aria-label={micMuted ? 'Activer le micro' : 'Couper le micro'}
                className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                {micMuted ? <MicOff className="w-4 h-4 text-[#FE2C55]" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleSwitchCamera}
                aria-label="Changer de caméra"
                className="w-9 h-9 rounded-full bg-neutral-900/90 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                className="h-9 px-3 rounded-xl bg-[#FE2C55] text-white text-xs font-bold cursor-pointer"
              >
                Terminer
              </button>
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

      {/* Main Live Stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-neutral-950">
        {liveEnded ? (
          <div className="text-center p-6 space-y-4">
            <Radio className="w-12 h-12 text-[#FE2C55] mx-auto" />
            <h2 className="font-display font-bold text-xl">Ce LIVE est terminé</h2>
            <p className="text-xs text-neutral-400">
              Le créateur a mis fin à la diffusion en direct.
            </p>
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-5 py-2.5 rounded-xl bg-[#FE2C55] text-white text-sm font-bold cursor-pointer"
            >
              Retour au fil vidéo
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted={mode === 'host' ? true : viewerMuted}
              className={`w-full h-full max-w-[520px] object-cover ${
                mode === 'viewer' && !hasRemoteStream ? 'hidden' : 'block'
              }`}
            />

            {mode === 'viewer' && !hasRemoteStream && (
              fallbackFrame ? (
                <img
                  src={fallbackFrame}
                  alt="Flux LIVE"
                  className="w-full h-full max-w-[520px] object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-center p-6">
                  <Camera className="w-10 h-10 text-[#25F4EE] animate-pulse" />
                  <p className="text-sm font-semibold">
                    Connexion au flux vidéo en direct...
                  </p>
                </div>
              )
            )}

            {cameraError && (
              <div className="absolute top-4 left-4 right-4 max-w-md mx-auto p-3 rounded-xl bg-black/85 border border-[#FE2C55] text-xs text-center">
                {cameraError}
              </div>
            )}

            {/* Live Chat Overlay */}
            <div className="absolute bottom-2 left-3 right-3 max-w-lg mx-auto z-20 space-y-2 pb-[env(safe-area-inset-bottom)]">
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {liveSocket.chatMessages.length === 0 ? (
                  <div className="inline-block px-3 py-1.5 rounded-xl bg-black/55 text-xs text-white/80">
                    Bienvenue dans le chat en direct NEXORA !
                  </div>
                ) : (
                  liveSocket.chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`px-3 py-1.5 rounded-xl text-xs max-w-[85%] ${
                        msg.isGift
                          ? 'bg-[#FE2C55]/85 text-white font-semibold'
                          : 'bg-black/60 text-white'
                      }`}
                    >
                      <span className="font-bold text-[#25F4EE] mr-1.5">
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
                      ? 'Envoyer un message en direct...'
                      : 'Connectez-vous pour discuter...'
                  }
                  className="flex-1 h-11 px-4 rounded-full bg-black/75 border border-white/20 text-sm text-white placeholder:text-white/55 focus:outline-none focus:border-[#25F4EE]"
                />
                {mode === 'viewer' && (
                  <button
                    type="button"
                    onClick={onOpenGift}
                    aria-label="Envoyer un cadeau LIVE"
                    className="h-11 px-3.5 rounded-full bg-black/80 border border-[#25F4EE]/60 text-[#25F4EE] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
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
          </>
        )}
      </div>
    </div>
  );
}
