import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { EligibleCountryCode, IdentityDocType, UserRole } from '../types/nexora';
import { ELIGIBLE_COUNTRIES, getCountryByCode } from '../data/countriesAndPayments';
import { NexoraAvatarCrest, NexoraWordmark } from './NexoraLogo';
import { apiFetch, setAuthToken } from '../utils/apiClient';
import { useBackHandler } from '../utils/backNavigation';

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

type AuthScreen = 'landing' | 'phone_login' | 'email_login' | 'register' | 'owner';

const LAST_AUTH_STORAGE_KEY = 'nexora_last_auth_method';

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

function formatNormalizedPhone(raw: string, dialCode: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  const dialDigits = dialCode.replace(/\D/g, '');
  if (!digits) return '';
  if (trimmed.startsWith('+')) return `+${digits}`;
  if (digits.startsWith('00') && digits.length > 8) return `+${digits.slice(2)}`;
  if (digits.startsWith(dialDigits) && digits.length > dialDigits.length + 5) {
    return `+${digits}`;
  }
  return `${dialCode}${digits}`;
}

export function RegistrationModal({
  initialDisplayName,
  initialHandle,
  initialCountry,
  allowClose = false,
  onClose,
  onComplete,
}: RegistrationModalProps) {
  const [screen, setScreen] = useState<AuthScreen>('landing');
  const [regMethod, setRegMethod] = useState<'email' | 'phone'>('email');

  const [selectedCountry, setSelectedCountry] = useState<EligibleCountryCode>(initialCountry);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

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
  const [lastAuthMethod, setLastAuthMethod] = useState<string>(() => {
    try {
      return localStorage.getItem(LAST_AUTH_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [verifying, setVerifying] = useState(false);

  useBackHandler(countryPickerOpen, () => setCountryPickerOpen(false));
  useBackHandler(helpOpen, () => setHelpOpen(false));
  useBackHandler(screen !== 'landing', () => {
    setErrorMsg('');
    setInfoMsg('');
    setScreen('landing');
  });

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

  const saveLastMethod = (method: string) => {
    setLastAuthMethod(method);
    try {
      localStorage.setItem(LAST_AUTH_STORAGE_KEY, method);
    } catch {
      // ignore storage errors
    }
  };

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
    if (screen !== 'owner') return;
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
  }, [screen]);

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

          saveLastMethod('google');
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
          'Impossible d’ouvrir la fenêtre Google dans ce navigateur. Utilisez votre adresse e-mail ou votre téléphone.'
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

  const handleLandingPhoneContinue = () => {
    setErrorMsg('');
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 6) {
      setErrorMsg(`Saisissez votre numéro de téléphone (${activeCountry.dialCode}).`);
      return;
    }
    setPassword('');
    setScreen('phone_login');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (screen === 'owner') {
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
            proCategory?: string;
          };
        } | null;
        if (!res.ok || !data?.token) {
          setErrorMsg(
            data?.error ||
              'Accès refusé : seul l’e-mail du propriétaire autorisé peut accéder à cet espace.'
          );
          return;
        }
        saveLastMethod('owner');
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

    if (screen === 'register') {
      if (computedAge < 18) {
        setErrorMsg('Vous devez avoir au moins 18 ans pour créer un compte NEXORA.');
        return;
      }
      if (regMethod === 'email') {
        const cleanEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
          setErrorMsg('Veuillez saisir une adresse e-mail valide (ex: nom@exemple.com).');
          return;
        }
      } else {
        const digits = phoneInput.replace(/\D/g, '');
        if (digits.length < 6) {
          setErrorMsg(`Veuillez saisir votre numéro de téléphone (${activeCountry.dialCode}).`);
          return;
        }
      }
      const trimmedHandle = handle.trim();
      if (trimmedHandle) {
        const withAt = trimmedHandle.startsWith('@') ? trimmedHandle : `@${trimmedHandle}`;
        if (withAt.length < 3) {
          setErrorMsg('Identifiant trop court (minimum 2 caractères après @).');
          return;
        }
      }
    } else if (screen === 'phone_login') {
      const digits = phoneInput.replace(/\D/g, '');
      if (digits.length < 6) {
        setErrorMsg(`Entrez votre numéro de téléphone (${activeCountry.dialCode}).`);
        return;
      }
    } else if (screen === 'email_login') {
      if (!loginIdentifier.trim()) {
        setErrorMsg('Entrez votre adresse e-mail ou votre @identifiant.');
        return;
      }
    }

    setVerifying(true);
    try {
      const formattedPhone = formatNormalizedPhone(phoneInput, activeCountry.dialCode);
      const rawPhoneDigits = phoneInput.replace(/\D/g, '');

      const endpoint = screen === 'register' ? '/api/auth/register' : '/api/auth/login';
      const fallbackDisplayName =
        displayName.trim() ||
        (regMethod === 'email'
          ? email.trim().split('@')[0]
          : `Membre ${rawPhoneDigits.slice(-4) || 'NEXORA'}`);

      const payload =
        screen === 'register'
          ? {
              authMethod: regMethod,
              displayName: fallbackDisplayName,
              handle: handle.trim() || undefined,
              email: regMethod === 'email' ? email.trim().toLowerCase() : undefined,
              phone: regMethod === 'phone' ? formattedPhone : undefined,
              birthDate: `${birthYear}-${birthMonth}-${birthDay}`,
              countryCode: selectedCountry,
              is18Plus: computedAge >= 18,
              password,
            }
          : {
              identifier:
                screen === 'phone_login' ? formattedPhone : loginIdentifier.trim(),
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
        ownerReserved?: boolean;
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
        if (data?.ownerReserved && screen === 'register') {
          setOwnerEmail(email.trim().toLowerCase());
          setInfoMsg(
            data.error ||
              'Votre compte Propriétaire NEXORA inclut déjà toutes les fonctionnalités Créateur. Connectez-vous avec votre mot de passe.'
          );
          setScreen('owner');
          return;
        }
        setErrorMsg(
          data?.error ||
            (screen === 'register'
              ? 'Impossible de créer ce compte.'
              : 'Identifiant ou mot de passe incorrect.')
        );
        return;
      }

      saveLastMethod(
        screen === 'phone_login' || (screen === 'register' && regMethod === 'phone')
          ? 'phone'
          : 'email'
      );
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
    <div className="fixed inset-0 z-50 bg-white text-neutral-950 flex flex-col">
      {/* Top Bar matching TikTok login screenshot */}
      <header className="shrink-0 h-14 px-4 pt-[env(safe-area-inset-top)] flex items-center justify-between">
        {screen !== 'landing' ? (
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setInfoMsg('');
              setScreen('landing');
            }}
            aria-label="Retour"
            className="w-10 h-10 -ml-2 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-6 h-6 text-neutral-900" />
          </button>
        ) : allowClose && onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-10 h-10 -ml-2 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6 text-neutral-900" />
          </button>
        ) : (
          <div className="w-10" aria-hidden="true" />
        )}

        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          aria-label="Aide connexion"
          className="w-10 h-10 -mr-2 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
        >
          <HelpCircle className="w-6 h-6 text-neutral-900 stroke-[1.75]" />
        </button>
      </header>

      {/* Main Content */}
      {screen === 'landing' ? (
        <div className="flex-1 overflow-y-auto px-6 flex flex-col justify-between pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="w-full max-w-sm mx-auto pt-8 sm:pt-14 flex flex-col items-center">
            {/* NEXORA Centered Brand Lockup */}
            <div className="flex items-center justify-center gap-3 mb-10">
              <NexoraAvatarCrest size={42} />
              <span className="font-display font-extrabold text-[34px] tracking-tight text-neutral-950 leading-none">
                NEXORA
              </span>
            </div>

            {/* Rounded Pill Phone Input (CI +225 | Numéro de téléphone) */}
            <div className="w-full h-13 rounded-full bg-neutral-100 flex items-center px-2 mb-3.5">
              <button
                type="button"
                onClick={() => setCountryPickerOpen(true)}
                className="h-9 px-3 flex items-center gap-1 text-sm font-semibold text-neutral-950 shrink-0 cursor-pointer"
              >
                <span>{activeCountry.code}</span>
                <span>{activeCountry.dialCode}</span>
                <ChevronDown className="w-4 h-4 text-neutral-600" />
              </button>
              <span className="w-px h-5 bg-neutral-300 mx-1 shrink-0" />
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleLandingPhoneContinue();
                }}
                placeholder="Numéro de téléphone"
                className="flex-1 min-w-0 h-full bg-transparent px-3 text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
              />
            </div>

            {/* Primary Black Pill Button: Connexion */}
            <button
              type="button"
              onClick={handleLandingPhoneContinue}
              className="w-full h-13 rounded-full bg-black hover:bg-neutral-900 active:scale-[0.99] text-white font-bold text-[15px] transition-colors cursor-pointer"
            >
              Connexion
            </button>

            {errorMsg && (
              <p
                role="alert"
                className="w-full mt-3 text-xs font-semibold text-[#FE2C55] bg-[#FE2C55]/10 px-3.5 py-2.5 rounded-2xl text-center"
              >
                {errorMsg}
              </p>
            )}

            {/* Divider "ou" */}
            <div className="w-full flex items-center gap-4 my-6">
              <span className="flex-1 h-px bg-neutral-200" />
              <span className="text-xs font-semibold text-neutral-500">ou</span>
              <span className="flex-1 h-px bg-neutral-200" />
            </div>

            {/* Auth Method Pill Buttons */}
            <div className="w-full space-y-3">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setPassword('');
                  setScreen('email_login');
                }}
                className="relative w-full h-13 px-5 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-950 font-semibold text-[14px] flex items-center justify-center cursor-pointer"
              >
                <Mail className="w-5 h-5 text-neutral-900 absolute left-5 shrink-0" />
                <span className="truncate px-7">
                  Continuer avec l&apos;e-mail / le nom d&apos;utilisateur
                </span>
                {lastAuthMethod === 'email' && (
                  <span className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full bg-[#20D5EC] text-white text-[10px] font-bold shadow-xs">
                    Dernière connexion
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={googleBusy}
                onClick={() => void handleGoogleAuthClick()}
                className="relative w-full h-13 px-5 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-950 font-semibold text-[14px] flex items-center justify-center cursor-pointer disabled:opacity-60"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 absolute left-5 shrink-0"
                  aria-hidden="true"
                >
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
                <span className="truncate px-7">
                  {googleBusy ? 'Connexion avec Google...' : 'Continuer avec Google'}
                </span>
                {lastAuthMethod === 'google' && (
                  <span className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full bg-[#20D5EC] text-white text-[10px] font-bold shadow-xs">
                    Dernière connexion
                  </span>
                )}
              </button>

              {googleConfigured === false && (
                <p className="text-[11px] text-neutral-500 text-center px-2">
                  Google OAuth prêt à activer dès ajout des identifiants Google serveur.
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setPassword('');
                  setScreen('owner');
                }}
                className="w-full h-11 px-4 rounded-full text-neutral-600 hover:text-black hover:bg-neutral-50 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Espace Propriétaire</span>
              </button>
            </div>
          </div>

          {/* Bottom Create Account Link & Legal Copy */}
          <div className="w-full max-w-sm mx-auto pt-8 text-center space-y-4">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setPassword('');
                setRegMethod('email');
                setScreen('register');
              }}
              className="text-[15px] font-medium text-neutral-700 hover:text-black underline underline-offset-4 cursor-pointer"
            >
              Créer un compte
            </button>

            <p className="text-[11px] leading-relaxed text-neutral-500">
              En continuant avec un compte situé dans le pays suivant :{' '}
              <button
                type="button"
                onClick={() => setCountryPickerOpen(true)}
                className="font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                {activeCountry.code}
              </button>
              , tu acceptes nos{' '}
              <span className="font-semibold text-neutral-800">
                Conditions d&apos;utilisation
              </span>{' '}
              et notre{' '}
              <span className="font-semibold text-neutral-800">
                politique de confidentialité
              </span>
              .
            </p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 min-h-0 flex flex-col"
        >
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
            <div className="w-full max-w-md mx-auto space-y-5">
              <div className="flex items-center justify-between gap-2">
                <NexoraWordmark />
                <button
                  type="button"
                  onClick={() => setCountryPickerOpen(true)}
                  className="h-9 px-3 rounded-full bg-neutral-100 text-xs font-bold text-neutral-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{activeCountry.flag}</span>
                  <span>{activeCountry.code} {activeCountry.dialCode}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
                </button>
              </div>

              {screen === 'owner' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-display font-bold tracking-tight text-neutral-950">
                      Connexion Propriétaire
                    </h1>
                    <p className="text-sm text-neutral-600 mt-1">
                      {ownerClaimed === false
                        ? 'Accès strictement réservé à l’adresse e-mail du propriétaire autorisé. Choisissez un mot de passe pour activer cet espace.'
                        : 'Accès strictement réservé à l’adresse e-mail du propriétaire autorisé.'}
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
                      className="w-full h-12 px-4 rounded-2xl bg-neutral-100 text-[15px] text-neutral-950 focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="owner-password"
                      className="block text-xs font-semibold text-neutral-700 mb-1.5"
                    >
                      {ownerClaimed === false
                        ? 'Créer votre mot de passe (min. 6 caractères)'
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
                        className="w-full h-12 pl-4 pr-12 rounded-2xl bg-neutral-100 text-[15px] text-neutral-950 focus:outline-none focus:ring-2 focus:ring-black"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label="Afficher ou masquer"
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-neutral-500 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {screen === 'phone_login' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-display font-bold tracking-tight text-neutral-950">
                      Connexion par téléphone
                    </h1>
                    <p className="text-sm text-neutral-600 mt-1">
                      Entrez votre mot de passe pour vous connecter avec{' '}
                      <strong className="text-neutral-950">
                        {formatNormalizedPhone(phoneInput, activeCountry.dialCode)}
                      </strong>
                    </p>
                  </div>
                  <div className="h-12 rounded-2xl bg-neutral-100 flex items-center px-2">
                    <button
                      type="button"
                      onClick={() => setCountryPickerOpen(true)}
                      className="h-8 px-2.5 flex items-center gap-1 text-xs font-bold shrink-0 cursor-pointer"
                    >
                      <span>{activeCountry.code}</span>
                      <span>{activeCountry.dialCode}</span>
                    </button>
                    <span className="w-px h-5 bg-neutral-300 mx-1" />
                    <input
                      type="tel"
                      inputMode="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent px-2 text-[15px] focus:outline-none"
                    />
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mot de passe"
                      className="w-full h-12 pl-4 pr-12 rounded-2xl bg-neutral-100 text-[15px] focus:outline-none focus:ring-2 focus:ring-black"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Afficher ou masquer"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-neutral-500 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setRegMethod('phone');
                      setScreen('register');
                    }}
                    className="text-xs font-semibold text-[#FE2C55] hover:underline cursor-pointer"
                  >
                    Pas encore de compte avec ce numéro ? Créer un compte
                  </button>
                </div>
              )}

              {screen === 'email_login' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-display font-bold tracking-tight text-neutral-950">
                      Connexion
                    </h1>
                    <p className="text-sm text-neutral-600 mt-1">
                      Utilisez votre adresse e-mail ou votre @nom d&apos;utilisateur.
                    </p>
                  </div>
                  <input
                    type="text"
                    autoComplete="username"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="E-mail ou @identifiant"
                    className="w-full h-12 px-4 rounded-2xl bg-neutral-100 text-[15px] focus:outline-none focus:ring-2 focus:ring-black"
                  />
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mot de passe"
                      className="w-full h-12 pl-4 pr-12 rounded-2xl bg-neutral-100 text-[15px] focus:outline-none focus:ring-2 focus:ring-black"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Afficher ou masquer"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-neutral-500 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setRegMethod('email');
                      setScreen('register');
                    }}
                    className="text-xs font-semibold text-[#FE2C55] hover:underline cursor-pointer"
                  >
                    Pas encore de compte ? Créer un compte
                  </button>
                </div>
              )}

              {screen === 'register' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-display font-bold tracking-tight text-neutral-950">
                      Créer un compte
                    </h1>
                    <p className="text-sm text-neutral-600 mt-1">
                      Inscrivez-vous en quelques secondes avec votre e-mail ou votre numéro.
                    </p>
                  </div>

                  {/* Email vs Téléphone tabs */}
                  <div className="grid grid-cols-2 border-b border-neutral-200">
                    <button
                      type="button"
                      onClick={() => {
                        setRegMethod('email');
                        setErrorMsg('');
                      }}
                      className={`py-2.5 text-sm font-bold border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        regMethod === 'email'
                          ? 'border-black text-black'
                          : 'border-transparent text-neutral-500'
                      }`}
                    >
                      <Mail className="w-4 h-4" />
                      <span>E-mail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRegMethod('phone');
                        setErrorMsg('');
                      }}
                      className={`py-2.5 text-sm font-bold border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        regMethod === 'phone'
                          ? 'border-black text-black'
                          : 'border-transparent text-neutral-500'
                      }`}
                    >
                      <Phone className="w-4 h-4" />
                      <span>Téléphone</span>
                    </button>
                  </div>

                  {regMethod === 'email' ? (
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Adresse e-mail (ex: nom@exemple.com)"
                      className="w-full h-12 px-4 rounded-2xl bg-neutral-100 text-[15px] focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  ) : (
                    <div className="h-12 rounded-2xl bg-neutral-100 flex items-center px-2">
                      <button
                        type="button"
                        onClick={() => setCountryPickerOpen(true)}
                        className="h-8 px-2.5 flex items-center gap-1 text-xs font-bold shrink-0 cursor-pointer"
                      >
                        <span>{activeCountry.code}</span>
                        <span>{activeCountry.dialCode}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
                      </button>
                      <span className="w-px h-5 bg-neutral-300 mx-1" />
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="Numéro de téléphone"
                        className="flex-1 min-w-0 bg-transparent px-2 text-[15px] focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Nom affiché (optionnel)"
                      className="w-full h-12 px-4 rounded-2xl bg-neutral-100 text-[15px] focus:outline-none focus:ring-2 focus:ring-black"
                    />
                    <input
                      type="text"
                      autoComplete="username"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      placeholder={
                        displayName.trim()
                          ? `${suggestHandleFromName(displayName)} (opt.)`
                          : '@identifiant (optionnel)'
                      }
                      className="w-full h-12 px-4 rounded-2xl bg-neutral-100 text-[15px] focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  </div>

                  {/* Date de naissance */}
                  <div>
                    <span className="text-xs font-semibold text-neutral-700 mb-1.5 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Date de naissance
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        aria-label="Jour de naissance"
                        value={birthDay}
                        onChange={(e) => setBirthDay(e.target.value)}
                        className="h-11 px-2.5 rounded-xl bg-neutral-100 text-sm font-medium focus:outline-none"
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
                        className="h-11 px-2.5 rounded-xl bg-neutral-100 text-sm font-medium focus:outline-none"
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
                        className="h-11 px-2.5 rounded-xl bg-neutral-100 text-sm font-medium focus:outline-none"
                      >
                        {birthYears.map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="text-[11px] text-neutral-500 mt-1.5 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-neutral-700 shrink-0" />
                      <span>
                        {computedAge >= 18
                          ? `Âge vérifié (${computedAge} ans) · Non affiché publiquement.`
                          : 'Vous devez avoir au moins 18 ans pour vous inscrire.'}
                      </span>
                    </p>
                  </div>

                  {/* Mot de passe */}
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mot de passe (minimum 6 caractères)"
                      className="w-full h-12 pl-4 pr-12 rounded-2xl bg-neutral-100 text-[15px] focus:outline-none focus:ring-2 focus:ring-black"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Afficher ou masquer"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-neutral-500 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Submit Footer */}
          <div className="shrink-0 border-t border-neutral-100 bg-white px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <div className="w-full max-w-md mx-auto space-y-2.5">
              {infoMsg && (
                <p
                  role="status"
                  className="text-xs font-semibold text-cyan-800 bg-[#20D5EC]/15 px-3.5 py-2.5 rounded-2xl"
                >
                  {infoMsg}
                </p>
              )}
              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#FE2C55] bg-[#FE2C55]/10 px-3.5 py-2.5 rounded-2xl"
                >
                  {errorMsg}
                </p>
              )}
              <button
                type="submit"
                disabled={verifying}
                className="w-full h-13 rounded-full bg-black hover:bg-neutral-900 disabled:opacity-50 text-white font-bold text-[15px] transition-colors cursor-pointer"
              >
                {verifying
                  ? 'Vérification...'
                  : screen === 'owner'
                    ? ownerClaimed === false
                      ? 'Activer le compte Propriétaire'
                      : 'Se connecter en tant que Propriétaire'
                    : screen === 'register'
                      ? 'Créer mon compte'
                      : 'Connexion'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Country / Region Picker Modal */}
      {countryPickerOpen && (
        <div
          onClick={() => setCountryPickerOpen(false)}
          className="fixed inset-0 z-[60] bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 max-h-[82dvh] flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#FE2C55]" />
                <span>Pays / Région</span>
              </h2>
              <button
                type="button"
                onClick={() => setCountryPickerOpen(false)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
              {REGION_FILTERS.map((rf) => (
                <button
                  key={rf.id}
                  type="button"
                  onClick={() => setRegionFilter(rf.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                    regionFilter === rf.id
                      ? 'bg-black text-white'
                      : 'bg-neutral-100 text-neutral-700'
                  }`}
                >
                  {rf.label}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto space-y-1 pr-1 flex-1 min-h-0">
              {filteredCountries.map((country) => {
                const isSelected = country.code === selectedCountry;
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => {
                      setSelectedCountry(country.code);
                      setCountryPickerOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm cursor-pointer ${
                      isSelected
                        ? 'bg-black text-white font-bold'
                        : 'hover:bg-neutral-100 text-neutral-900 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="text-lg">{country.flag}</span>
                      <span>{country.name}</span>
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        isSelected ? 'text-[#20D5EC]' : 'text-neutral-500'
                      }`}
                    >
                      {country.code} {country.dialCode}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Help Modal (?) */}
      {helpOpen && (
        <div
          onClick={() => setHelpOpen(false)}
          className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-3xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base">Aide à la connexion</h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-neutral-600 leading-relaxed">
              <li>• Choisissez votre pays (ex : <strong>CI +225</strong>) pour vous inscrire ou vous connecter par téléphone.</li>
              <li>• Utilisez <strong>Continuer avec l&apos;e-mail / le nom d&apos;utilisateur</strong> ou <strong>Google</strong> pour un accès rapide.</li>
              <li>• Appuyez sur <strong>Créer un compte</strong> pour ouvrir un nouveau compte créateur NEXORA.</li>
              <li>• L&apos;<strong>Espace Propriétaire</strong> est réservé uniquement à l&apos;e-mail du propriétaire autorisé.</li>
            </ul>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-full h-10 rounded-full bg-black text-white text-xs font-bold cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
