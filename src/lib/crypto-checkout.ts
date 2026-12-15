export const coins = {
  USDT: { label: "USDT on Ethereum", chain: "ethereum", decimals: 6 },
  BTC: { label: "Bitcoin (BTC) on Bitcoin", chain: "bitcoin", decimals: 8 },
  USDC: { label: "USDC on Ethereum", chain: "ethereum", decimals: 6 },
};
export type Coin = keyof typeof coins;

export function isCoin(value: string): value is Coin {
  return Object.prototype.hasOwnProperty.call(coins, value);
}

export function coinAmount(units: number, coin: Coin) {
  const places = coins[coin].decimals;
  const digits = String(units).padStart(places + 1, "0");
  return `${digits.slice(0, -places)}.${digits.slice(-places)} ${coin}`;
}
