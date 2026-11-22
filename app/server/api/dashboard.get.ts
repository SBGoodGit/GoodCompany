// Dashboard (§11, v2 §9): active negotiations, contracts, escrow snapshot, deadlines of open
// requests and cases, Community Bank snapshot. All balances simulated.
// Step B: KPI tiles, contribution to the Community Bank (shared/contribution.ts), contracts by status,
// job overview (client), money tiles (client: own deposits only, contractor: escrow and payouts).
import { contribution } from '../../shared/contribution'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const sql = db()
  const workspaces = await sql`select w.id, w.stage, j.title, w.last_activity_at from negotiation_workspaces w join jobs j on j.id = w.job_id
                                where (w.client_id = ${user.id} or w.contractor_id = ${user.id}) and w.stage <> 'closed' order by w.last_activity_at desc`
  const contracts = await sql`
    select c.id, c.status, c.currency, c.snapshot->'job'->>'title' as title, case when c.client_id = ${user.id} then 'client' else 'contractor' end as my_party,
           case when c.contractor_id = ${user.id} then coalesce(e.principal_total - e.paid_to_contractor - e.paid_to_suppliers - e.refunded_to_client - e.fee_transferred, 0) end as in_escrow, -- hidden from the client (supplier payments, §7.3)
           coalesce(e.disputed_amount, 0) as disputed
      from contracts c left join escrow_accounts e on e.contract_id = c.id
     where (c.client_id = ${user.id} or c.contractor_id = ${user.id}) order by c.signed_at desc`
  const deadlines = await sql`
    select 'request' as kind, r.contract_id, null::uuid as dispute_id, c.snapshot->'job'->>'title' as title, r.response_due_at as due, r.payment_deadline_at as deadline, r.awaiting_party
      from completion_requests r join contracts c on c.id = r.contract_id
     where r.status = 'open' and r.response_due_at is not null and (c.client_id = ${user.id} or c.contractor_id = ${user.id})
    union all
    select 'case', d.contract_id, d.id, c.snapshot->'job'->>'title', d.mediator_due_at, null, null
      from dispute_cases d join contracts c on c.id = d.contract_id
     where d.status in ('between_parties','mediator_active','advice_issued') and (c.client_id = ${user.id} or c.contractor_id = ${user.id} or (c.mediator_id = ${user.id} and d.mediator_activated_at is not null))
     order by due nulls last`
  const [bal] = await sql`select balance from simulated_balances where user_id = ${user.id}`
  const [bank] = await sql`select coalesce(sum(balance) filter (where type <> 'organization'), 0)::bigint as reserves from reserves`
  const [health] = await sql`select computed_score from community_health_score_snapshots order by computed_at desc limit 1`
  const [votes] = await sql`select count(*)::int as n from vote_invitations where voter_id = ${user.id} and status = 'pending'`
  const notifications = await sql`select * from notifications where user_id = ${user.id} order by created_at desc limit 10`

  // Step B
  const money = await sql`
    select c.status, case when c.client_id = ${user.id} then 'client' else 'contractor' end as my_party,
           coalesce(e.fee_transferred, 0)::bigint as fee_transferred, coalesce(e.principal_total - e.client_surplus, 0)::bigint as value,
           coalesce(e.principal_total, 0)::bigint as deposited, coalesce(e.paid_to_contractor, 0)::bigint as paid_to_contractor,
           coalesce(e.principal_total - e.paid_to_contractor - e.paid_to_suppliers - e.refunded_to_client - e.fee_transferred, 0)::bigint as in_escrow
      from contracts c left join escrow_accounts e on e.contract_id = c.id
     where c.client_id = ${user.id} or c.contractor_id = ${user.id}`
  const mine = money.map((m: any) => ({ ...m, fee_transferred: Number(m.fee_transferred), value: Number(m.value) }))
  const byStatus = { awaiting_funding: 0, active: 0, in_warranty: 0, closed: 0, ended_unfinished: 0 }
  for (const m of mine) byStatus[(m.status === 'completed' ? 'in_warranty' : m.status) as keyof typeof byStatus]++
  const clientRows = mine.filter((m: any) => m.my_party === 'client')
  const contractorRows = mine.filter((m: any) => m.my_party === 'contractor')
  const [jobs] = await sql`select count(*) filter (where status = 'open')::int as open, count(*) filter (where status = 'dormant')::int as paused,
                                  count(*) filter (where status = 'closed')::int as closed,
                                  (select count(*)::int from job_responses r join jobs jj on jj.id = r.job_id where jj.client_id = ${user.id}) as responses
                             from jobs where client_id = ${user.id}`
  const reserves = await sql`select type, balance, target_percentage from reserves where type <> 'organization' order by case type when 'safety' then 1 when 'credit' then 2 when 'legal' then 3 else 4 end`
  const open = deadlines.filter((x: any) => x.due)
  const [openCases] = await sql`select count(*)::int as n from dispute_cases d join contracts c on c.id = d.contract_id
                                 where d.status in ('between_parties','mediator_active','advice_issued') and (c.client_id = ${user.id} or c.contractor_id = ${user.id})`
  const kpis = {
    negotiations: workspaces.length,
    active_contracts: byStatus.awaiting_funding + byStatus.active + byStatus.in_warranty,
    open_deadlines: deadlines.length,
    nearest_due: open.map((x: any) => x.due).sort()[0] ?? null,
    open_cases: openCases.n,
    // Visible to its own user only (D10: the public fee-batch list has no link to contracts or people).
    contribution: contribution(mine.map((m: any) => ({ fee_transferred: m.fee_transferred, value: m.value, my_party: m.my_party }))),
  }
  const contractorMoney = {
    in_escrow: contractorRows.filter((m: any) => m.status === 'active').reduce((a: number, m: any) => a + Number(m.in_escrow), 0),
    paid_out: contractorRows.reduce((a: number, m: any) => a + Number(m.paid_to_contractor), 0),
  }
  // The client sees what they deposited, never an escrow balance or an amount from which supplier payments follow (D12).
  const clientMoney = { deposited: clientRows.reduce((a: number, m: any) => a + Number(m.deposited), 0) }
  return {
    kpis, contracts_by_status: byStatus, jobs: jobs.open + jobs.paused + jobs.closed > 0 ? jobs : null,
    contractor_money: contractorRows.length ? contractorMoney : null, client_money: clientRows.length ? clientMoney : null,
    reserve_bars: reserves.map((r: any) => ({ type: r.type, balance: Number(r.balance), target_percentage: Number(r.target_percentage) })),
    simulated: true, my_simulated_balance: Number(bal?.balance ?? 0), workspaces, contracts, deadlines,
    community_bank: { reserves: Number(bank.reserves), health_score: health?.computed_score ?? null, pending_votes: votes.n },
    notifications,
  }
})
