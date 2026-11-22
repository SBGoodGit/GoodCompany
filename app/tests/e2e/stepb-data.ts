// Step B test data: a client and a contractor with one closed contract (fee transferred) and one running
// contract with an open dispute.
import { createUser } from './helpers'
import { call, creditBalance, escrowAction, signedContract, superuserDb, tokenFor } from './api'

export async function buildStepBData() {
  const client = await createUser('Bea Client', 'client')
  const contractor = await createUser('Cas Contractor', 'contractor')
  await creditBalance(client.email, '50000')
  const c = { token: await tokenFor(client), password: client.password, id: client.id }
  const k = { token: await tokenFor(contractor), password: contractor.password, id: contractor.id }

  // Contract 1: taken through final approval with a 0-day warranty, so it closes and the fee is transferred.
  const first = await signedContract(client, contractor, { warranty: 0 })
  await escrowAction(c, first, 'fund')
  const ms = (await call(c.token, 'GET', `/api/contracts/${first}/escrow`)).milestones
  await escrowAction(k, first, 'claim_advance', { milestone_id: ms[0].id })
  for (const m of ms.slice(1)) {
    await escrowAction(k, first, 'request_completion', { milestone_id: m.id, evidence_text: 'done' })
    const r = (await call(c.token, 'GET', `/api/contracts/${first}/escrow`)).requests.find((x: any) => x.status === 'open')
    await escrowAction(c, first, 'approve', { completion_request_id: r.id })
  }
  // Contract 2: running, with a dispute (the client objects to the work milestone).
  const second = await signedContract(client, contractor, { warranty: 30 })
  await escrowAction(c, second, 'fund')
  const ms2 = (await call(c.token, 'GET', `/api/contracts/${second}/escrow`)).milestones
  await escrowAction(k, second, 'claim_advance', { milestone_id: ms2[0].id })
  await escrowAction(k, second, 'request_completion', { milestone_id: ms2[1].id, evidence_text: 'done' })
  const open = (await call(c.token, 'GET', `/api/contracts/${second}/escrow`)).requests.find((x: any) => x.status === 'open')
  await escrowAction(c, second, 'object', { completion_request_id: open.id, disputed_amount: '2800', reason: 'Doors misaligned' })

  const sql = superuserDb()
  const [e] = await sql`select fee_transferred, principal_total - client_surplus as value from escrow_accounts where contract_id = ${first}`
  await sql.end()
  const fee = Number(e.fee_transferred)
  if (!(fee > 0)) throw new Error('No fee was transferred')
  return { client, contractor, c, k, first, second, fee, e }
}
