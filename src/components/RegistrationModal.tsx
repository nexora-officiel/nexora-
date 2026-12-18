import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { EligibleCountryCode, IdentityDocType, UserRole } from '../types/nexora';
import { ELIGIBLE_COUNTRIES, getCountryByCode } from '../data/countriesAndPayments';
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
    email?: string;
    phone?: string;
    is18Plus: boolean;
    isProfessional?: boolean;
    proCategory?: string;
    isVerified?: boolean;
    identityVerified?: boolean;
    identityDocType?: IdentityDocType;
    identityVerifiedAt?: string;
    monetizationNotifyEnabled?: boolean;
    token?: string;
  }) => void;
}

const REGION_FILTERS = [
  { id: 'ALL', label: 'Toutes régions' },
  { id: 'Afrique de l’Ouest', label: 'Afrique de l’Ouest' },
  { id: 'Afrique Centrale', label: 'Afrique Centrale' },
  { id: 'Afrique du Nord', label: 'Afrique du Nord' },
  { id: 'Europe', label: 'Europe' },
  { id: 'AMERICAS', label: 'Amériques' },
] as const;

const MONTHS_FR = [
  { value: '01', label: 'Janvier' },
  { value: '02', label: 'Février' },
  { value: '03', label: 'Mars' },
  { value: '04', label: 'Avril' },
  { value: '05', label: 'Mai' },
  { value: '06', label: 'Juin' },
  { value: '07', label: 'Juillet' },
  { value: '08', label: 'Août' },
  { value: '09', label: 'Septembre' },
  { value: '10', label: 'Octobre' },
  { value: '11', label: 'Novembre' },
  { value: '12', label: 'Décembre' },
];

function computeAgeFromParts(yearStr: string, monthStr: string, dayStr: string): number {
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return 0;
  const now = new Date();
  let age = now.getFullYear() - year;
  const mDiff = now.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
    age -= 1;
  }
  return age;
}

function suggestHandleFromName(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
  return cleaned.length >= 2 ? `@${cleaned.slice(0, 22)}` : '@moncompte';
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
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>('email');

  const [selectedCountry, setSelectedCountry] = useState<EligibleCountryCode>(initialCountry);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);

  const [displayName, setDisplayName] = useState(
    initialDisplayName === 'Invité' ? '' : initialDisplayName
  );
  const [handle, setHandle] = useState(
    initialHandle === '@utilisateur' ? '' : initialHandle
  );
  const [email, setEmail] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');

  const [birthDay, setBirthDay] = useState('15');
  const [birthMonth, setBirthMonth] = useState('06');
  const [birthYear, setBirthYear] = useState('2000');

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerClaimed, setOwnerClaimed] = useState<boolean | null>(null);
  const [googleConfigured, setGoogleConfigured] = useState<boolean | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifying, setVerifying] = useState(false);

  const activeCountry = useMemo(
    () => getCountryByCode(selectedCountry),
    [selectedCountry]
  );

  const filteredCountries = useMemo(() => {
    if (regionFilter === 'ALL') return ELIGIBLE_COUNTRIES;
    if (regionFilter === 'AMERICAS') {
      return ELIGIBLE_COUNTRIES.filter(
        (c) => c.region === 'Amérique du Nord' || c.region === 'Amérique du Sud'
      );
    }
    return ELIGIBLE_COUNTRIES.filter((c) => c.region === regionFilter);
  }, [regionFilter]);

  const birthYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list: number[] = [];
    for (let y = currentYear - 13; y >= 1945; y -= 1) {
      list.push(y);
    }
    return list;
  }, []);

  const computedAge = useMemo(
    () => computeAgeFromParts(birthYear, birthMonth, birthDay),
    [birthYear, birthMonth, birthDay]
  );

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

    apiFetch('/api/auth/google/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (active && data && typeof data.configured === 'boolean') {
          setGoogleConfigured(data.configured);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onOAuthMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data as {
        type?: string;
        exchangeCode?: string;
        error?: string;
      } | null;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'OAUTH_AUTH_ERROR') {
        setGoogleBusy(false);
        setErrorMsg(msg.error || 'Connexion Google annulée.');
        return;
      }

      if (msg.type === 'OAUTH_AUTH_SUCCESS') {
        try {
          let authData: {
            token?: string;
            user?: {
              role: UserRole;
              displayName: string;
              handle: string;
              bio?: string;
              avatarUrl?: string;
              countryCode: EligibleCountryCode;
              email?: string;
              phone?: string;
              is18Plus: boolean;
              isProfessional?: boolean;
              proCategory?: string;
              isVerified?: boolean;
              identityVerified?: boolean;
              identityDocType?: IdentityDocType;
              identityVerifiedAt?: string;
              monetizationNotifyEnabled?: boolean;
            };
          } | null = null;

          if (msg.exchangeCode) {
            const exRes = await apiFetch('/api/auth/google/exchange', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ exchangeCode: msg.exchangeCode }),
            });
            if (exRes.ok) {
              authData = await exRes.json();
            }
          }

          if (!authData?.user || !authData?.token) {
            const statusRes = await apiFetch('/api/auth/status');
            if (statusRes.ok) {
              const sData = await statusRes.json();
              if (sData?.sessionUser && sData?.token) {
                authData = { user: sData.sessionUser, token: sData.token };
              }
            }
          }

          if (!authData?.user || !authData?.token) {
            setErrorMsg('Session Google introuvable. Réessayez.');
            return;
          }

          setAuthToken(authData.token);
          onComplete({
            role: authData.user.role === 'owner' ? 'owner' : 'creator',
            displayName: authData.user.displayName,
            handle: authData.user.handle,
            bio: authData.user.bio,
            avatarUrl: authData.user.avatarUrl,
            countryCode: authData.user.countryCode,
            email: authData.user.email,
            phone: authData.user.phone,
            is18Plus: authData.user.is18Plus,
            isProfessional: Boolean(authData.user.isProfessional),
            proCategory: authData.user.proCategory,
            isVerified: Boolean(authData.user.isVerified),
            identityVerified: Boolean(authData.user.identityVerified),
            identityDocType: authData.user.identityDocType,
            identityVerifiedAt: authData.user.identityVerifiedAt,
            monetizationNotifyEnabled: Boolean(authData.user.monetizationNotifyEnabled),
            token: authData.token,
          });
        } catch {
          setErrorMsg('Erreur lors de la finalisation de la connexion Google.');
        } finally {
          setGoogleBusy(false);
        }
      }
    };

    window.addEventListener('message', onOAuthMessage);
    return () => window.removeEventListener('message', onOAuthMessage);
  }, [onComplete]);

  const handleGoogleAuthClick = async () => {
    setErrorMsg('');
    setGoogleBusy(true);
    try {
      const res = await apiFetch(
        `/api/auth/google/url?countryCode=${encodeURIComponent(selectedCountry)}`
      );
      const data = (await res.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.url) {
        setErrorMsg(
          data?.error ||
            'Connexion Google non configurée sur ce serveur. Utilisez votre adresse e-mail ou votre téléphone.'
        );
        setGoogleBusy(false);
        return;
      }
      const popup = window.open(
        data.url,
        'nexora_google_oauth',
        'width=520,height=680,menubar=no,toolbar=no'
      );
      if (!popup) {
        setErrorMsg(
          'Impossible d’ouvrir la fenêtre Google dans ce navigateur. Utilisez votre adresse e-mail ou votre téléphone ci-dessous.'
        );
        setGoogleBusy(false);
        return;
      }
      const closeWatcher = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(closeWatcher);
          window.setTimeout(() => setGoogleBusy(false), 600);
        }
      }, 450);
    } catch {
      setErrorMsg('Impossible d’ouvrir la connexion Google.');
      setGoogleBusy(false);
    }
  };

  const handleSelectCountry = (code: EligibleCountryCode) => {
    setSelectedCountry(code);
    setCountryPickerOpen(false);
    setErrorMsg('');
  };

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

    if (password.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    if (creatorAction === 'register') {
      if (computedAge < 18) {
        setErrorMsg('Vous devez avoir au moins 18 ans pour créer un compte NEXORA.');
        return;
      }
      if (authMethod === 'email') {
        const cleanEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
          setErrorMsg('Veuillez saisir une adresse e-mail valide (ex: nom@exemple.com).');
          return;
        }
      } else {
        const digits = phoneInput.replace(/\D/g, '');
        if (digits.length < 6) {
          setErrorMsg(
            `Veuillez saisir votre numéro de téléphone (${activeCountry.dialCode}).`
          );
          return;
        }
      }
      const trimmedHandle = handle.trim();
      if (trimmedHandle) {
        const withAt = trimmedHandle.startsWith('@')
          ? trimmedHandle
          : `@${trimmedHandle}`;
        if (withAt.length < 3) {
          setErrorMsg('Identifiant trop court (minimum 2 caractères après @).');
          return;
        }
      }
    } else {
      if (authMethod === 'phone' && !phoneInput.includes('@')) {
        const digits = phoneInput.replace(/\D/g, '');
        if (digits.length < 6) {
          setErrorMsg(
            `Entrez votre numéro de téléphone (${activeCountry.dialCode}).`
          );
          return;
        }
      } else if (authMethod === 'email' && !loginIdentifier.trim()) {
        setErrorMsg('Entrez votre adresse e-mail ou votre @identifiant.');
        return;
      }
    }

    setVerifying(true);
    try {
      const endpoint =
        creatorAction === 'register' ? '/api/auth/register' : '/api/auth/login';

      const rawPhoneTrimmed = phoneInput.trim();
      const rawPhoneDigits = rawPhoneTrimmed.replace(/\D/g, '');
      const dialDigits = activeCountry.dialCode.replace(/\D/g, '');
      const formattedPhone = rawPhoneTrimmed.startsWith('+')
        ? `+${rawPhoneDigits}`
        : rawPhoneDigits.startsWith('00') && rawPhoneDigits.length > 8
          ? `+${rawPhoneDigits.slice(2)}`
          : rawPhoneDigits.startsWith(dialDigits) && rawPhoneDigits.length > dialDigits.length + 5
            ? `+${rawPhoneDigits}`
            : `${activeCountry.dialCode}${rawPhoneDigits}`;

      const fallbackDisplayName =
        displayName.trim() ||
        (authMethod === 'email'
          ? email.trim().split('@')[0]
          : `Membre ${rawPhoneDigits.slice(-4) || 'NEXORA'}`);

      const payload =
        creatorAction === 'register'
          ? {
              authMethod,
              displayName: fallbackDisplayName,
              handle: handle.trim() || undefined,
              email: authMethod === 'email' ? email.trim().toLowerCase() : undefined,
              phone: authMethod === 'phone' ? formattedPhone : undefined,
              birthDate: `${birthYear}-${birthMonth}-${birthDay}`,
              countryCode: selectedCountry,
              is18Plus: computedAge >= 18,
              password,
            }
          : {
              identifier:
                authMethod === 'phone'
                  ? rawPhoneTrimmed.includes('@')
                    ? rawPhoneTrimmed
                    : formattedPhone
                  : loginIdentifier.trim(),
              countryCode: selectedCountry,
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
          email?: string;
          phone?: string;
          is18Plus: boolean;
          isProfessional?: boolean;
          proCategory?: string;
          isVerified?: boolean;
          identityVerified?: boolean;
          identityDocType?: IdentityDocType;
          identityVerifiedAt?: string;
          monetizationNotifyEnabled?: boolean;
        };
      } | null;

      if (!res.ok || !data?.user || !data.token) {
        setErrorMsg(
          data?.error ||
            (creatorAction === 'register'
              ? 'Impossible de créer ce compte.'
              : 'E-mail, téléphone, identifiant ou mot de passe incorrect.')
        );
        return;
      }

      setAuthToken(data.token);
      onComplete({
        role: data.user.role === 'owner' ? 'owner' : 'creator',
        displayName: data.user.displayName,
        handle: data.user.handle,
        bio: data.user.bio,
        avatarUrl: data.user.avatarUrl,
        countryCode: data.user.countryCode,
        email: data.user.email,
        phone: data.user.phone,
        is18Plus: data.user.is18Plus,
        isProfessional: Boolean(data.user.isProfessional),
        proCategory: data.user.proCategory,
        isVerified: Boolean(data.user.isVerified),
        identityVerified: Boolean(data.user.identityVerified),
        identityDocType: data.user.identityDocType,
        identityVerifiedAt: data.user.identityVerifiedAt,
        monetizationNotifyEnabled: Boolean(data.user.monetizationNotifyEnabled),
        token: data.token,
      });
    } catch {
      setErrorMsg('Erreur réseau lors de la connexion.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-2xl bg-white text-neutral-950 rounded-3xl overflow-hidden shadow-2xl border border-neutral-200 max-h-[94dvh] flex flex-col">
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-neutral-100 flex items-center justify-between gap-2 shrink-0">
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

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col flex-1 min-h-0"
        >
          <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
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
                    ? 'Accès strictement réservé à l’adresse e-mail du propriétaire autorisé. Saisissez-la et choisissez un mot de passe sécurisé pour activer votre espace.'
                    : 'Accès strictement réservé à l’adresse e-mail du propriétaire autorisé. Entrez vos identifiants pour gérer la plateforme.'}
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
              {/* En-tête Inscription / Connexion */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-neutral-950">
                    {creatorAction === 'register'
                      ? 'Inscription sur NEXORA'
                      : 'Connexion à NEXORA'}
                  </h1>
                  <p className="text-xs sm:text-sm text-neutral-600 mt-0.5">
                    {creatorAction === 'register'
                      ? 'Choisissez votre région et inscrivez-vous avec Google, e-mail ou téléphone.'
                      : 'Connectez-vous avec Google, votre e-mail, votre téléphone ou votre @identifiant.'}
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

              {/* Connexion réelle avec Google */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => void handleGoogleAuthClick()}
                  className="w-full h-11 px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-950 font-bold text-sm inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.09.74-2.48 1.16-4.23 1.16-3.24 0-5.99-2.18-6.97-5.12H1.04v3.14C3.07 21.2 7.21 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.03 14.03a7.17 7.17 0 0 1 0-4.06V6.83H1.04a11.98 11.98 0 0 0 0 10.34l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.85c1.84 0 3.49.64 4.78 1.88l3.56-3.56C18.07 1.19 15.3 0 12 0 7.21 0 3.07 2.8 1.04 6.83l3.99 3.14C6.01 7.03 8.76 4.85 12 4.85Z"
                    />
                  </svg>
                  <span>
                    {googleBusy ? 'Connexion avec Google...' : 'Continuer avec Google'}
                  </span>
                </button>
                {googleConfigured === false && (
                  <p className="text-[11px] text-neutral-500 text-center">
                    Pour activer Google, ajoutez GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET dans les paramètres du serveur.
                  </p>
                )}
                <div className="flex items-center gap-3 text-[11px] text-neutral-400">
                  <span className="flex-1 h-px bg-neutral-200" />
                  <span>ou avec e-mail / téléphone</span>
                  <span className="flex-1 h-px bg-neutral-200" />
                </div>
              </div>

              {/* Sélecteur de Pays / Région façon TikTok */}
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50/80 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-800 inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#FE2C55]" />
                    Pays / Région du compte
                  </span>
                  <button
                    type="button"
                    onClick={() => setCountryPickerOpen((v) => !v)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 hover:border-black text-xs font-bold text-neutral-950 transition-colors cursor-pointer"
                  >
                    <span className="text-base leading-none">{activeCountry.flag}</span>
                    <span>{activeCountry.name}</span>
                    <span className="text-neutral-500 font-semibold">
                      ({activeCountry.dialCode})
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-neutral-500 transition-transform ${
                        countryPickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {!countryPickerOpen && (
                  <p className="text-[11px] text-neutral-500 flex items-center justify-between">
                    <span>
                      Région : <strong className="text-neutral-800">{activeCountry.region}</strong> · Devise :{' '}
                      <strong className="text-neutral-800">{activeCountry.currencySymbol}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCountryPickerOpen(true)}
                      className="text-[#FE2C55] font-bold hover:underline cursor-pointer"
                    >
                      Changer de région
                    </button>
                  </p>
                )}

                {countryPickerOpen && (
                  <div className="space-y-2.5 pt-1 border-t border-neutral-200">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {REGION_FILTERS.map((rf) => (
                        <button
                          key={rf.id}
                          type="button"
                          onClick={() => setRegionFilter(rf.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            regionFilter === rf.id
                              ? 'bg-black text-white'
                              : 'bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-400'
                          }`}
                        >
                          {rf.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                      {filteredCountries.map((country) => {
                        const isSelected = country.code === selectedCountry;
                        return (
                          <button
                            key={country.code}
                            type="button"
                            onClick={() => handleSelectCountry(country.code)}
                            className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-neutral-900 border-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="text-base leading-none shrink-0">
                                {country.flag}
                              </span>
                              <span className="text-xs font-semibold truncate">
                                {country.name}
                              </span>
                            </span>
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                isSelected ? 'text-[#25F4EE]' : 'text-neutral-500'
                              }`}
                            >
                              {country.dialCode}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Onglets TikTok : Téléphone vs E-mail */}
              <div className="border-b border-neutral-200 grid grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('phone');
                    setErrorMsg('');
                  }}
                  className={`py-2.5 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    authMethod === 'phone'
                      ? 'border-black text-black'
                      : 'border-transparent text-neutral-500 hover:text-neutral-800'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Téléphone</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('email');
                    setErrorMsg('');
                  }}
                  className={`py-2.5 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    authMethod === 'email'
                      ? 'border-black text-black'
                      : 'border-transparent text-neutral-500 hover:text-neutral-800'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>
                    {creatorAction === 'register'
                      ? 'E-mail'
                      : 'E-mail / @Identifiant'}
                  </span>
                </button>
              </div>

              {/* Champ principal Téléphone ou E-mail */}
              {authMethod === 'phone' ? (
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    Numéro de téléphone ({activeCountry.name})
                  </label>
                  <div className="flex items-stretch gap-2">
                    <button
                      type="button"
                      onClick={() => setCountryPickerOpen((v) => !v)}
                      title="Changer d’indicatif pays"
                      className="h-11 px-3 rounded-xl border border-neutral-300 bg-neutral-100 hover:bg-neutral-200 flex items-center gap-1.5 text-xs font-bold text-neutral-900 shrink-0 cursor-pointer"
                    >
                      <span className="text-base leading-none">{activeCountry.flag}</span>
                      <span>{activeCountry.dialCode}</span>
                      <ChevronDown className="w-3 h-3 text-neutral-500" />
                    </button>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="Ex: 07 00 00 00 00"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                    />
                  </div>
                </div>
              ) : creatorAction === 'register' ? (
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    Adresse e-mail
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nom@exemple.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    E-mail ou nom d’utilisateur (@identifiant)
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="nom@exemple.com ou @moncompte"
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                  />
                </div>
              )}

              {/* Champs complémentaires en mode Inscription */}
              {creatorAction === 'register' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="reg-name"
                        className="block text-xs font-semibold text-neutral-700 mb-1.5"
                      >
                        Nom affiché <span className="text-neutral-400 font-normal">(optionnel)</span>
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                        placeholder="Ex: Votre nom"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-handle"
                        className="block text-xs font-semibold text-neutral-700 mb-1.5"
                      >
                        Nom d’utilisateur @ <span className="text-neutral-400 font-normal">(optionnel)</span>
                      </label>
                      <input
                        id="reg-handle"
                        type="text"
                        autoComplete="username"
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                        placeholder={
                          displayName.trim()
                            ? suggestHandleFromName(displayName)
                            : '@moncompte'
                        }
                      />
                    </div>
                  </div>

                  {/* Date de naissance façon TikTok */}
                  <div>
                    <span className="block text-xs font-semibold text-neutral-700 mb-1.5 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-neutral-600" />
                      Quelle est ta date de naissance ?
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        aria-label="Jour de naissance"
                        value={birthDay}
                        onChange={(e) => setBirthDay(e.target.value)}
                        className="h-10 px-2.5 rounded-xl border border-neutral-300 bg-neutral-50 text-xs sm:text-sm font-medium focus:outline-none focus:border-black"
                      >
                        {Array.from({ length: 31 }, (_, idx) => {
                          const val = String(idx + 1).padStart(2, '0');
                          return (
                            <option key={val} value={val}>
                              {idx + 1}
                            </option>
                          );
                        })}
                      </select>

                      <select
                        aria-label="Mois de naissance"
                        value={birthMonth}
                        onChange={(e) => setBirthMonth(e.target.value)}
                        className="h-10 px-2.5 rounded-xl border border-neutral-300 bg-neutral-50 text-xs sm:text-sm font-medium focus:outline-none focus:border-black"
                      >
                        {MONTHS_FR.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Année de naissance"
                        value={birthYear}
                        onChange={(e) => setBirthYear(e.target.value)}
                        className="h-10 px-2.5 rounded-xl border border-neutral-300 bg-neutral-50 text-xs sm:text-sm font-medium focus:outline-none focus:border-black"
                      >
                        {birthYears.map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="text-[11px] text-neutral-500 mt-1 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-neutral-700 shrink-0" />
                      <span>
                        {computedAge >= 18
                          ? `Âge vérifié (${computedAge} ans) · Ton anniversaire ne sera pas affiché publiquement.`
                          : 'Vous devez avoir au moins 18 ans pour vous inscrire sur NEXORA.'}
                      </span>
                    </p>
                  </div>
                </>
              )}

              {/* Mot de passe */}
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
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-neutral-300 bg-neutral-50 text-base sm:text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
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
            </>
          )}

          </div>

          <div className="shrink-0 border-t border-neutral-100 bg-white px-4 sm:px-6 py-3 space-y-2.5">
            {errorMsg && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#FE2C55] bg-[#FE2C55]/10 px-3 py-2 rounded-xl"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="w-full h-12 rounded-xl bg-[#FE2C55] hover:bg-[#e52349] disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              {verifying
                ? 'Vérification...'
                : loginMode === 'owner'
                  ? ownerClaimed === false
                    ? 'Créer et activer le compte Propriétaire'
                    : 'Se connecter en tant que Propriétaire'
                  : creatorAction === 'register'
                    ? 'Créer mon compte'
                    : 'Se connecter'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
