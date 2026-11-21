// "Your contribution to the Community Bank" (step B, decided by Sander).
// The platform fee actually transferred on a contract is shared equally by all parties to the contract
// (today client and contractor). In cents the remainder goes to the client (the first party).
// Turnover is shown separately: the sum of the contract values of the contracts with a transferred fee.
// It is NOT derived from the contribution (with a 50/50 split that would give half the turnover).

export type PartyRole = 'client' | 'contractor'
export interface ContributionInput { fee_transferred: number; value: number; my_party: PartyRole; parties?: number }

/** Share of one transferred fee for one party. `parties` = number of parties (client first). */
export function feeShare(fee: number, party: PartyRole, parties = 2): number {
  if (fee <= 0 || parties < 1) return 0
  const base = Math.floor(fee / parties)
  const remainder = fee - base * parties
  return party === 'client' ? base + remainder : base
}

export function contribution(items: ContributionInput[]) {
  let total = 0, turnover = 0, contracts = 0
  for (const i of items) {
    if (!(i.fee_transferred > 0)) continue // only fees actually transferred
    total += feeShare(i.fee_transferred, i.my_party, i.parties ?? 2)
    turnover += i.value
    contracts++
  }
  return { contribution: total, turnover, contracts }
}
