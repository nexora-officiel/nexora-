import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Smartphone,
  Wallet,
} from 'lucide-react';
import {
  formatUsdAsLocal,
  getCountryByCode,
  isMonetizationEligibleCountry,
} from '../data/countriesAndPayments';
import { EligibleCountryCode, UserProfile } from '../types/nexora';
import { CountryPickerSheet } from './CountryPickerSheet';
import { CreatorTiersSection } from './CreatorTiersSection';

interface PaymentsViewProps {
  profile: UserProfile;
  onBack: () => void;
  onChangeCountry: (code: EligibleCountryCode) => void;
  onSavePaymentAccount: (methodId: string, accountValue: string) => void;
  onExecuteTransaction: (
    methodId: string,
    methodName: string,
    amount: number,
    kind: 'retrait' | 'recharge'
  ) => void;
}

export function PaymentsView({
  profile,
  onBack,
  onChangeCountry,
  onSavePaymentAccount,
  onExecuteTransaction,
}: PaymentsViewProps) {
  const country = getCountryByCode(profile.countryCode);
  const monetizationEligible =
    profile.role === 'owner' || isMonetizationEligibleCountry(profile.countryCode);
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [selectedMethodId, setSelectedMethodId] = useState<string>(
    country.paymentMethods.some((m) => m.id === profile.preferredPaymentMethodId)
      ? profile.preferredPaymentMethodId
      : country.paymentMethods[0].id
  );
  const [accountDraft, setAccountDraft] = useState<string>(
    profile.linkedPaymentAccounts[
      `${country.code}_${selectedMethodId}`
    ] ?? ''
  );
  const [amountInput, setAmountInput] = useState('5000');
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeMethod =
    country.paymentMethods.find((m) => m.id === selectedMethodId) ??
    country.paymentMethods[0];

  const accountKey = `${country.code}_${activeMethod.id}`;
  const savedAccount = profile.linkedPaymentAccounts[accountKey] ?? '';

  const handleSelectCountry = (code: EligibleCountryCode) => {
    const nextCountry = getCountryByCode(code);
    onChangeCountry(code);
    const firstMethod = nextCountry.paymentMethods[0];
    setSelectedMethodId(firstMethod.id);
    setAccountDraft(
      profile.linkedPaymentAccounts[`${code}_${firstMethod.id}`] ?? ''
    );
    setFeedback(
      `Pays mis à jour : ${nextCountry.flag} ${nextCountry.name}.`
    );
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleSelectMethod = (methodId: string) => {
    setSelectedMethodId(methodId);
    setAccountDraft(
      profile.linkedPaymentAccounts[`${country.code}_${methodId}`] ?? ''
    );
  };

  const handleLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountDraft.trim()) return;
    onSavePaymentAccount(accountKey, accountDraft.trim());
    setFeedback(
      `${activeMethod.name} (${country.name}) enregistré comme moyen de paiement.`
    );
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleRunTx = (kind: 'retrait' | 'recharge') => {
    const amt = Number(amountInput);
    if (!amt || amt <= 0) return;
    const acct = savedAccount || accountDraft.trim() || activeMethod.placeholder;
    if (!savedAccount && accountDraft.trim()) {
      onSavePaymentAccount(accountKey, accountDraft.trim());
    }
    onExecuteTransaction(activeMethod.id, activeMethod.name, amt, kind);
    setFeedback(
      `${kind === 'retrait' ? 'Retrait' : 'Recharge'} de ${amt.toLocaleString('fr-FR')} ${country.currencySymbol} via ${activeMethod.name} confirmé (${acct}).`
    );
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-neutral-50 text-neutral-950 pb-24">
      <header className="sticky top-0 z-20 bg-white border-b border-neutral-200">
        <div className="max-w-3xl mx-auto h-14 px-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-neutral-100 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <h1 className="font-display font-bold text-base truncate">
            Paiements et retraits
          </h1>

          <button
            type="button"
            onClick={() => setCountryPickerOpen(true)}
            aria-label="Changer de pays"
            className="h-9 px-3 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-xs font-semibold text-neutral-900 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>{country.flag}</span>
            <span className="max-w-[90px] truncate">{country.code}</span>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
          </button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap border-b border-neutral-200/70 pb-3">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                monetizationEligible ? 'bg-emerald-500' : 'bg-[#20D5EC]'
              }`}
            />
            <span className="text-xs font-semibold text-neutral-900">
              {monetizationEligible
                ? 'Monétisation vidéo et LIVE actifs'
                : 'Cadeaux LIVE actifs (hors 15 pays éligibles)'}
            </span>
          </div>
          <span className="text-xs text-neutral-500 tabular-nums">
            {country.flag} {country.name} · Seuil {formatUsdAsLocal(10, country.code)}
          </span>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-2xl bg-neutral-950 text-white text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#25F4EE] shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Balance Card */}
        <section className="rounded-2xl bg-neutral-950 text-white p-5 sm:p-6 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-neutral-400">
              Solde créateur disponible ({country.name})
            </div>
            <div className="mt-1 font-display font-extrabold text-3xl tabular-nums">
              {profile.creatorBalanceLocal.toLocaleString('fr-FR')}{' '}
              <span className="text-lg text-[#25F4EE]">
                {country.currencySymbol}
              </span>
            </div>
            <div className="mt-1.5 text-[11px] text-neutral-400 tabular-nums">
              Seuil minimum de retrait : {formatUsdAsLocal(10, country.code)} (10 USD)
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#FE2C55]/15 text-[#FE2C55] flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
        </section>

        {/* Exclusive Payment Methods for User's Country ONLY */}
        <section className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base">
                Moyens de paiement · {country.flag} {country.name}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Choisissez votre méthode de paiement locale.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-2.5">
            {country.paymentMethods.map((method) => {
              const isSelected = method.id === activeMethod.id;
              const isLinked = Boolean(
                profile.linkedPaymentAccounts[`${country.code}_${method.id}`]
              );
              return (
                <button
                  key={method.id}
                  type="button"
                  onClick={() => handleSelectMethod(method.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#FE2C55] bg-[#FE2C55]/6 shadow-xs'
                      : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold"
                      style={{ backgroundColor: method.accentColor }}
                    >
                      {method.type === 'mobile_money' ? (
                        <Smartphone className="w-4 h-4" />
                      ) : (
                        <CreditCard className="w-4 h-4" />
                      )}
                    </span>
                    {isLinked && (
                      <Check className="w-4 h-4 text-emerald-600" />
                    )}
                  </div>
                  <div className="mt-2.5 font-bold text-sm text-neutral-950">
                    {method.name}
                  </div>
                  <div className="text-[11px] text-neutral-500 mt-0.5">
                    {method.processingTime}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Account linking & payout form for selected method */}
          <form
            onSubmit={handleLinkSubmit}
            className="pt-3 border-t border-neutral-100 space-y-3"
          >
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                {activeMethod.inputLabel}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={accountDraft}
                  onChange={(e) => setAccountDraft(e.target.value)}
                  placeholder={activeMethod.placeholder}
                  className="flex-1 h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50 text-sm focus:outline-none focus:border-[#FE2C55]"
                />
                <button
                  type="submit"
                  className="h-11 px-4 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </form>

          {/* Quick Withdraw / Recharge Action */}
          <div className="pt-3 border-t border-neutral-100 space-y-3">
            <label className="block text-xs font-semibold text-neutral-700">
              Montant ({country.currencySymbol}) via {activeMethod.name}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={1}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="flex-1 h-11 px-3.5 rounded-xl border border-neutral-300 text-sm tabular-nums font-bold"
              />
              <button
                type="button"
                onClick={() => handleRunTx('retrait')}
                className="h-11 px-5 rounded-xl bg-[#FE2C55] hover:bg-[#e8244b] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Retirer via {activeMethod.name}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRunTx('recharge')}
                className="h-11 px-4 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-950 text-xs font-bold cursor-pointer"
              >
                Recharger
              </button>
            </div>
          </div>
        </section>

        {/* Recent transactions */}
        <section className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3">
          <h3 className="font-display font-bold text-sm">
            Historique des paiements
          </h3>
          <div className="divide-y divide-neutral-100">
            {profile.transactions.length === 0 ? (
              <p className="py-4 text-xs text-neutral-500 text-center">
                Aucune transaction enregistrée pour le moment.
              </p>
            ) : (
              profile.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-neutral-950">
                      {tx.kind === 'retrait' ? 'Retrait' : 'Recharge'} ·{' '}
                      {tx.methodName}
                    </div>
                    <div className="text-neutral-500 mt-0.5">
                      {tx.accountLabel} · {tx.date}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular-nums font-bold text-neutral-950">
                      {tx.kind === 'retrait' ? '-' : '+'}
                      {tx.amount.toLocaleString('fr-FR')} {tx.currencySymbol}
                    </div>
                    <div className="text-emerald-600 font-semibold">
                      {tx.status}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <CreatorTiersSection
          profile={profile}
          country={country}
          monthlyViewsCount={profile.monthlyViewsCount}
          compact
        />
      </div>

      <CountryPickerSheet
        open={countryPickerOpen}
        selectedCode={profile.countryCode}
        onSelect={(code) => handleSelectCountry(code)}
        onClose={() => setCountryPickerOpen(false)}
      />
    </div>
  );
}
