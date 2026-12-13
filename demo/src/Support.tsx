import { useState } from 'react';
import type { Lang } from 'react-cameroon-regions';
import { binancePayId, crypto, formatPhone, mobileMoney, repoUrl } from './supportConfig';

const T = {
  en: {
    title: 'Support this project',
    intro:
      'react-cameroon-regions is free and open source. I keep the data up to date (new subdivisions, quarters, spelling fixes) in my spare time, and next I want to add African languages alongside English and French. If this project saves you time, you can support it with Mobile Money.',
    mobile: 'Mobile Money',
    name: 'Account name',
    copy: 'Copy number',
    copyAddress: 'Copy',
    copied: 'Copied',
    cryptoTitle: 'Crypto',
    cryptoNote: 'Send only on the network shown. Coins sent on another network are lost.',
    payId: 'Binance Pay ID',
    free: 'Other ways to help, for free',
    star: 'Star the repository on GitHub',
    report: 'Report a wrong or missing quarter or subdivision',
    share: 'Tell other developers about it',
    thanks: 'Thank you!',
    banner: 'Free and open source. Find it useful?',
    bannerLink: 'Support the project',
  },
  fr: {
    title: 'Soutenir ce projet',
    intro:
      "react-cameroon-regions est gratuit et open source. Je tiens les données à jour (nouveaux arrondissements, quartiers, corrections d'orthographe) sur mon temps libre, et je veux ensuite ajouter des langues africaines en plus du français et de l'anglais. Si ce projet vous fait gagner du temps, vous pouvez le soutenir par Mobile Money.",
    mobile: 'Mobile Money',
    name: 'Nom du compte',
    copy: 'Copier le numéro',
    copyAddress: 'Copier',
    copied: 'Copié',
    cryptoTitle: 'Crypto',
    cryptoNote: "Envoyez uniquement sur le réseau indiqué. Des fonds envoyés sur un autre réseau sont perdus.",
    payId: 'Binance Pay ID',
    free: 'Aider gratuitement',
    star: 'Mettre une étoile au dépôt GitHub',
    report: 'Signaler un quartier ou un arrondissement erroné ou manquant',
    share: "En parler à d'autres développeurs",
    thanks: 'Merci !',
    banner: 'Gratuit et open source. Utile pour vous ?',
    bannerLink: 'Soutenir le projet',
  },
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers or non-secure contexts.
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    el.remove();
    return ok;
  }
}

function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="copy"
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }
      }}
    >
      {copied ? `✓ ${done}` : label}
    </button>
  );
}

export function SupportBanner({ lang }: { lang: Lang }) {
  const t = T[lang];
  return (
    <aside className="support-banner">
      <span>{t.banner}</span>
      <a href="#/support">{t.bannerLink} →</a>
    </aside>
  );
}

export function SupportPage({ lang }: { lang: Lang }) {
  const t = T[lang];
  return (
    <>
      <section className="card">
        <h2>{t.title}</h2>
        <p className="lead">{t.intro}</p>

        <h3 className="subhead">{t.mobile}</h3>
        <div className="momo">
          {mobileMoney.map((m) => (
            <div key={m.provider} className="momo-card" style={{ borderTopColor: m.color }}>
              <div className="momo-provider">{m.provider}</div>
              <div className="momo-number">
                <a href={`tel:+237${m.number}`}>{formatPhone(m.number)}</a>
              </div>
              <div className="momo-name">
                <span>{t.name}</span> {m.accountName}
              </div>
              <div className="momo-how">{m.how[lang]}</div>
              <CopyButton text={m.number} label={t.copy} done={t.copied} />
            </div>
          ))}
        </div>

        {(binancePayId || crypto.length > 0) && (
          <>
            <h3 className="subhead">{t.cryptoTitle}</h3>
            <ul className="crypto">
              {binancePayId && (
                <li>
                  <span className="crypto-label">{t.payId}</span>
                  <code>{binancePayId}</code>
                  <CopyButton text={binancePayId} label={t.copyAddress} done={t.copied} />
                </li>
              )}
              {crypto.map((c) => (
                <li key={c.label + c.address}>
                  <span className="crypto-label">{c.label}</span>
                  <code>{c.address}</code>
                  <CopyButton text={c.address} label={t.copyAddress} done={t.copied} />
                </li>
              ))}
            </ul>
            {crypto.length > 0 && <p className="note">{t.cryptoNote}</p>}
          </>
        )}
      </section>

      <section className="card">
        <h2>{t.free}</h2>
        <ul className="free">
          <li>
            <a href={repoUrl} target="_blank" rel="noreferrer">
              ★ {t.star}
            </a>
          </li>
          <li>
            <a href={`${repoUrl}/issues`} target="_blank" rel="noreferrer">
              {t.report}
            </a>
          </li>
          <li>{t.share}</li>
        </ul>
        <p className="thanks">{t.thanks}</p>
      </section>
    </>
  );
}
