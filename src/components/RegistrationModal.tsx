import React, { useMemo, useState } from 'react';
import { Check, Globe, Lock, Search, ShieldCheck, User, X } from 'lucide-react';
import { ELIGIBLE_COUNTRIES, getCountryByCode } from '../data/countriesAndPayments';
import { EligibleCountryCode, UserRole } from '../types/nexora';
import { NexoraWordmark } from './NexoraLogo';
import { PWAInstallButton } from './PWAInstallButton';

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
    countryCode: EligibleCountryCode;
    is18Plus: boolean;
    ownerEmail?: string;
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
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [handle, setHandle] = useState(initialHandle);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [selectedCountry, setSelectedCountry] =
    useState<EligibleCountryCode>(initialCountry);
  const [searchQuery, setSearchQuery] = useState('');
  const [is18Plus, setIs18Plus] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifying, setVerifying] = useState(false);

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ELIGIBLE_COUNTRIES;
    return ELIGIBLE_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const activeCountry = getCountryByCode(selectedCountry);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (loginMode === 'owner') {
      const cleanEmail = ownerEmail.trim().toLowerCase();
      if (!cleanEmail) {
        setErrorMsg('Veuillez saisir votre adresse e-mail propriétaire.');
        return;
      }
      setVerifying(true);
      try {
        const res = await fetch('/api/auth/owner-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          setErrorMsg(
            data?.error ||
              'Accès refusé : cet espace est réservé au propriétaire.'
          );
          return;
        }
        const data = (await res.json()) as {
          ownerName?: string;
          countryCode?: EligibleCountryCode;
        };
        onComplete({
          role: 'owner',
          displayName: data.ownerName || 'NEXORA',
          handle: '@nexora',
          countryCode: data.countryCode || selectedCountry,
          is18Plus: true,
          ownerEmail: cleanEmail,
        });
      } catch {
        setErrorMsg('Impossible de vérifier le compte propriétaire.');
      } finally {
        setVerifying(false);
      }
      return;
    }

    if (!displayName.trim()) {
      setErrorMsg('Veuillez saisir votre nom de créateur.');
      return;
    }
    const cleanHandle = handle.trim().startsWith('@')
      ? handle.trim()
      : `@${handle.trim()}`;
    if (cleanHandle.length < 3) {
      setErrorMsg('Veuillez saisir un identifiant valide.');
      return;
    }
    onComplete({
      role: 'creator',
      displayName: displayName.trim(),
      handle: cleanHandle,
      countryCode: selectedCountry,
      is18Plus,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white text-neutral-950 rounded-3xl overflow-hidden shadow-2xl border border-neutral-200 my-auto">
        <div className="px-6 py-5 border-b border-neutral-100 flex items-center justify-between gap-2">
          <NexoraWordmark />
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            {allowClose && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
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
                  Entrez votre e-mail propriétaire pour accéder à la page privée{' '}
                  <strong className="text-black">Mes Gains - Propriétaire</strong>.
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
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="Votre e-mail propriétaire"
                  className="w-full h-12 px-4 rounded-xl border border-neutral-300 bg-neutral-50 text-sm font-medium focus:outline-none focus:border-black focus:bg-white"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-display font-bold tracking-tight text-neutral-950">
                  Inscription &amp; Pays Créateur
                </h1>
                <p className="text-sm text-neutral-600 mt-1">
                  Complétez votre profil et sélectionnez votre pays pour accéder à{' '}
                  <strong className="text-black">Mes Gains - Créateur</strong>.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-sm font-medium focus:outline-none focus:border-black"
                    placeholder="NEXORA"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-handle"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    Identifiant créateur
                  </label>
                  <input
                    id="reg-handle"
                    type="text"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-sm font-medium focus:outline-none focus:border-black"
                    placeholder="@comtenu1234"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-[#FE2C55]" />
                    <span>Sélectionnez votre pays</span>
                  </label>
                  <span className="text-xs font-semibold text-neutral-900">
                    {activeCountry.flag} {activeCountry.name}
                  </span>
                </div>

                <div className="relative mb-2.5">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un pays..."
                    className="w-full h-10 pl-10 pr-4 rounded-xl border border-neutral-200 bg-neutral-50 text-sm focus:outline-none focus:border-neutral-900"
                  />
                </div>

                {filteredCountries.length === 0 ? (
                  <div className="p-4 rounded-xl bg-neutral-100 text-center text-sm text-neutral-600">
                    Aucun pays correspondant trouvé.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-52 overflow-y-auto pr-1">
                    {filteredCountries.map((country) => {
                      const isSelected = country.code === selectedCountry;
                      return (
                        <button
                          key={country.code}
                          type="button"
                          onClick={() => setSelectedCountry(country.code)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                            isSelected
                              ? 'border-black bg-neutral-950 text-white'
                              : 'border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-base shrink-0">{country.flag}</span>
                            <span className="text-xs font-semibold truncate">
                              {country.name}
                            </span>
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-white shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-3 cursor-pointer select-none">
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
            </>
          )}

          {errorMsg && (
            <p className="text-xs font-semibold text-[#FE2C55]">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={verifying}
            className="w-full h-12 rounded-xl bg-black hover:bg-neutral-900 disabled:opacity-50 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {verifying
              ? 'Vérification...'
              : loginMode === 'owner'
                ? 'Se connecter en tant que Propriétaire'
                : 'Se connecter en tant que Créateur'}
          </button>
        </form>
      </div>
    </div>
  );
}
