import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { EligibleCountryCode, UserRole } from '../types/nexora';
import { NexoraWordmark } from './NexoraLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { apiFetch, setAuthToken } from '../utils/apiClient';

interface RegistrationModalProps {
  initialDisplayName: string;
  initialHandle: string;
  initialCountry: EligibleCountryCode;
  allowClose?: boolean;
  onClose?: () => void;
  onComplete: (data: {
    role: UserRole;
    displayName: string;
    handle: string;
    bio?: string;
    avatarUrl?: string;
    countryCode: EligibleCountryCode;
    is18Plus: boolean;
    isProfessional?: boolean;
    proCategory?: string;
    isVerified?: boolean;
    token?: string;
  }) => void;
}

export function RegistrationModal({
  initialDisplayName,
  initialHandle,
  initialCountry,
  allowClose = false,
  onClose,
  onComplete,
}: RegistrationModalProps) {
  const [loginMode, setLoginMode] = useState<'creator' | 'owner'>('creator');
  const [creatorAction, setCreatorAction] = useState<'register' | 'login'>('register');
  const [displayName, setDisplayName] = useState(
    initialDisplayName === 'NEXORA' ? '' : initialDisplayName
  );
  const [handle, setHandle] = useState(
    initialHandle === '@comtenu1234' ? '' : initialHandle
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerClaimed, setOwnerClaimed] = useState<boolean | null>(null);
  const [selectedCountry] = useState<EligibleCountryCode>(initialCountry);
  const [is18Plus, setIs18Plus] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/api/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ownerClaimed?: boolean } | null) => {
        if (active && data && typeof data.ownerClaimed === 'boolean') {
          setOwnerClaimed(data.ownerClaimed);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (loginMode === 'owner') {
      const cleanEmail = ownerEmail.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        setErrorMsg('Veuillez saisir votre adresse e-mail propriétaire.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Veuillez saisir un mot de passe d’au moins 6 caractères.');
        return;
      }
      setVerifying(true);
      try {
        const res = await apiFetch('/api/auth/owner-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const data = (await res.json().catch(() => null)) as {
          error?: string;
          token?: string;
          ownerName?: string;
          countryCode?: EligibleCountryCode;
          user?: {
            displayName: string;
            handle: string;
            bio?: string;
            avatarUrl?: string;
            countryCode: EligibleCountryCode;
            isProfessional?: boolean;
            proCategory?: string;
            isVerified?: boolean;
          };
        } | null;

        if (!res.ok || !data?.token) {
          setErrorMsg(
            data?.error ||
              'Accès refusé : e-mail ou mot de passe propriétaire incorrect.'
          );
          return;
        }

        setAuthToken(data.token);
        onComplete({
          role: 'owner',
          displayName: data.user?.displayName || data.ownerName || 'NEXORA',
          handle: data.user?.handle || '@nexora',
          bio: data.user?.bio,
          avatarUrl: data.user?.avatarUrl,
          countryCode: data.user?.countryCode || data.countryCode || selectedCountry,
          is18Plus: true,
          isProfessional: true,
          proCategory: data.user?.proCategory || 'Propriétaire & Fondateur',
          isVerified: true,
          token: data.token,
        });
      } catch {
        setErrorMsg('Impossible de contacter le serveur d’authentification.');
      } finally {
        setVerifying(false);
      }
      return;
    }

    const rawHandle = handle.trim();
    const cleanHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    if (cleanHandle.length < 3) {
      setErrorMsg('Veuillez saisir un identifiant valide (ex: @moncompte).');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    if (creatorAction === 'register') {
      if (!displayName.trim()) {
        setErrorMsg('Veuillez saisir votre nom affiché.');
        return;
      }
      if (!is18Plus) {
        setErrorMsg('Vous devez confirmer avoir au moins 18 ans.');
        return;
      }
    }

    setVerifying(true);
    try {
      const endpoint =
        creatorAction === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        creatorAction === 'register'
          ? {
              displayName: displayName.trim(),
              handle: cleanHandle,
              password,
              countryCode: selectedCountry,
              is18Plus,
            }
          : {
              handle: cleanHandle,
              password,
            };

      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        token?: string;
        user?: {
          role: UserRole;
          displayName: string;
          handle: string;
          bio?: string;
          avatarUrl?: string;
          countryCode: EligibleCountryCode;
          is18Plus: boolean;
          isProfessional?: boolean;
          proCategory?: string;
          isVerified?: boolean;
        };
      } | null;

      if (!res.ok || !data?.user || !data.token) {
        setErrorMsg(
          data?.error ||
            (creatorAction === 'register'
              ? 'Impossible de créer ce compte.'
              : 'Identifiant ou mot de passe incorrect.')
        );
        return;
      }

      setAuthToken(data.token);
      onComplete({
        role: 'creator',
        displayName: data.user.displayName,
        handle: data.user.handle,
        bio: data.user.bio,
        avatarUrl: data.user.avatarUrl,
        countryCode: data.user.countryCode,
        is18Plus: data.user.is18Plus,
        isProfessional: Boolean(data.user.isProfessional),
        proCategory: data.user.proCategory,
        isVerified: Boolean(data.user.isVerified),
        token: data.token,
      });
    } catch {
      setErrorMsg('Erreur réseau lors de la connexion.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white text-neutral-950 rounded-3xl overflow-hidden shadow-2xl border border-neutral-200 my-auto">
        <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-neutral-100 flex items-center justify-between gap-2">
          <NexoraWordmark />
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            {allowClose && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="w-9 h-9 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 sm:space-y-5">
          {/* Sélecteur de type de compte : Créateur vs Propriétaire */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-neutral-100">
            <button
              type="button"
              onClick={() => {
                setLoginMode('creator');
                setErrorMsg('');
              }}
              className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                loginMode === 'creator'
                  ? 'bg-black text-white'
                  : 'text-neutral-700 hover:text-black'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Compte Créateur</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode('owner');
                setErrorMsg('');
              }}
              className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                loginMode === 'owner'
                  ? 'bg-black text-white'
                  : 'text-neutral-700 hover:text-black'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Propriétaire</span>
            </button>
          </div>

          {loginMode === 'owner' ? (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-display font-bold tracking-tight text-neutral-950">
                  Connexion Propriétaire
                </h1>
                <p className="text-sm text-neutral-600 mt-1">
                  {ownerClaimed === false
                    ? 'Première configuration : saisissez votre e-mail et choisissez un mot de passe sécurisé pour verrouiller l’espace Propriétaire.'
                    : 'Entrez votre e-mail et votre mot de passe propriétaire pour accéder à la gestion de la plateforme.'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="owner-email"
                  className="block text-xs font-semibold text-neutral-700 mb-1.5"
                >
                  E-mail du propriétaire
                </label>
                <input
                  id="owner-email"
                  type="email"
                  autoComplete="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="nom@exemple.com"
                  className="w-full h-11 px-4 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="owner-password"
                  className="block text-xs font-semibold text-neutral-700 mb-1.5"
                >
                  {ownerClaimed === false
                    ? 'Créer votre mot de passe propriétaire (min. 6 caractères)'
                    : 'Mot de passe propriétaire'}
                </label>
                <div className="relative">
                  <input
                    id="owner-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-4 pr-11 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Afficher ou masquer le mot de passe"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-neutral-500 hover:text-black cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-neutral-950">
                    {creatorAction === 'register'
                      ? 'Créer un compte Créateur'
                      : 'Connexion Créateur'}
                  </h1>
                  <p className="text-xs sm:text-sm text-neutral-600 mt-0.5">
                    Publiez des vidéos, lancez des LIVE et gérez vos publications en sécurité.
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-neutral-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCreatorAction('register');
                      setErrorMsg('');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      creatorAction === 'register'
                        ? 'bg-white text-black shadow-xs'
                        : 'text-neutral-600'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Inscription</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatorAction('login');
                      setErrorMsg('');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      creatorAction === 'login'
                        ? 'bg-white text-black shadow-xs'
                        : 'text-neutral-600'
                    }`}
                  >
                    Connexion
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {creatorAction === 'register' && (
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-xs font-semibold text-neutral-700 mb-1.5"
                    >
                      Nom affiché
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black"
                      placeholder="Ex: Moussa Foot"
                    />
                  </div>
                )}

                <div className={creatorAction === 'login' ? 'sm:col-span-2' : ''}>
                  <label
                    htmlFor="reg-handle"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    Identifiant créateur
                  </label>
                  <input
                    id="reg-handle"
                    type="text"
                    autoComplete="username"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black"
                    placeholder="@moncompte"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold text-neutral-700 mb-1.5"
                >
                  {creatorAction === 'register'
                    ? 'Mot de passe (minimum 6 caractères)'
                    : 'Mot de passe'}
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      creatorAction === 'register' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Afficher ou masquer le mot de passe"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-neutral-500 hover:text-black cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {creatorAction === 'register' && (
                <label className="flex items-center gap-3 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={is18Plus}
                    onChange={(e) => setIs18Plus(e.target.checked)}
                    className="w-4 h-4 accent-black rounded"
                  />
                  <span className="text-xs text-neutral-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-neutral-900 shrink-0" />
                    Je confirme avoir au moins 18 ans.
                  </span>
                </label>
              )}
            </>
          )}

          {errorMsg && (
            <p className="text-xs font-semibold text-[#FE2C55] bg-[#FE2C55]/10 px-3 py-2 rounded-xl">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying}
            className="w-full h-12 rounded-xl bg-black hover:bg-neutral-900 disabled:opacity-50 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {verifying
              ? 'Vérification...'
              : loginMode === 'owner'
                ? ownerClaimed === false
                  ? 'Créer et activer le compte Propriétaire'
                  : 'Se connecter en tant que Propriétaire'
                : creatorAction === 'register'
                  ? 'Créer mon compte Créateur'
                  : 'Se connecter en tant que Créateur'}
          </button>
        </form>
      </div>
    </div>
  );
}
