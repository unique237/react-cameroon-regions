// Ways to support the project, shown on the demo's Support page.
// Edit this file only: the page hides any section that is empty.

export interface MobileMoneyAccount {
  provider: string;
  /** Local number, digits only (Cameroon, +237). */
  number: string;
  accountName: string;
  /** How to send money, per language. */
  how: { en: string; fr: string };
  color: string;
}

export interface CryptoAddress {
  /** Coin and network, e.g. "USDT (TRC20)". Senders must use exactly this network. */
  label: string;
  address: string;
}

export const mobileMoney: MobileMoneyAccount[] = [
  {
    provider: 'MTN Mobile Money',
    number: '670416080',
    accountName: 'Mbame Mbame Martin James',
    how: { en: 'Dial *126# or use the MoMo app', fr: "Composez *126# ou utilisez l'application MoMo" },
    color: '#ffcc00',
  },
  {
    provider: 'Orange Money',
    number: '697720509',
    accountName: 'Edou Epse Ndong Marie Chantal',
    how: { en: 'Dial #150# or use the Orange Money app', fr: "Composez #150# ou utilisez l'application Orange Money" },
    color: '#ff7900',
  },
];

/** Binance Pay ID (free and instant between Binance users). Leave empty to hide. */
export const binancePayId = '443265505';

/** Crypto deposit addresses. Leave the list empty to hide the section. */
export const crypto: CryptoAddress[] = [
  // { label: 'USDT (TRC20)', address: 'T...' },
  // { label: 'USDT (BEP20)', address: '0x...' },
];

export const repoUrl = 'https://github.com/unique237/react-cameroon-regions';

/** "670416080" → "670 41 60 80" */
export const formatPhone = (n: string) => n.replace(/^(\d{3})(\d{2})(\d{2})(\d{2})$/, '$1 $2 $3 $4');
