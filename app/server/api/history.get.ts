// History (step B, backlog item 6): what is finished, in one place — closed workspaces with their outcome,
// closed and unfinished contracts, settled or withdrawn disputes. Filters are applied in the page.
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const sql = db()
  const me = user.id
  const workspaces = await sql`
    select w.id, w.outcome as status, w.last_activity_at as at, j.title,
           case when w.client_id = ${me} then 'client' else 'contractor' end as my_party, p.display_name as other_party_name
      from negotiation_workspaces w join jobs j on j.id = w.job_id
      join profiles p on p.user_id = case when w.client_id = ${me} then w.contractor_id else w.client_id end
     where (w.client_id = ${me} or w.contractor_id = ${me}) and w.stage = 'closed' and w.outcome <> 'accepted'`
  const contracts = await sql`
    select c.id, c.status, coalesce(c.closed_at, c.completed_at, c.updated_at) as at, c.snapshot->'job'->>'title' as title,
           c.currency, e.principal_total - e.client_surplus as value,
           case when c.client_id = ${me} then 'client' else 'contractor' end as my_party, p.display_name as other_party_name
      from contracts c left join escrow_accounts e on e.contract_id = c.id
      join profiles p on p.user_id = case when c.client_id = ${me} then c.contractor_id else c.client_id end
     where (c.client_id = ${me} or c.contractor_id = ${me}) and c.status in ('closed','ended_unfinished')`
  const disputes = await sql`
    select d.id, d.contract_id, d.status, d.updated_at as at, c.snapshot->'job'->>'title' as title, d.disputed_amount, c.currency,
           case when c.client_id = ${me} then 'client' else 'contractor' end as my_party, p.display_name as other_party_name
      from dispute_cases d join contracts c on c.id = d.contract_id
      join profiles p on p.user_id = case when c.client_id = ${me} then c.contractor_id else c.client_id end
     where (c.client_id = ${me} or c.contractor_id = ${me}) and d.status in ('settled','withdrawn')`
  const rows = [
    ...workspaces.map((r: any) => ({ ...r, type: 'workspace', link: `/workspaces/${r.id}` })),
    ...contracts.map((r: any) => ({ ...r, value: r.value === null ? null : Number(r.value), type: 'contract', link: `/contracts/${r.id}` })),
    ...disputes.map((r: any) => ({ ...r, disputed_amount: Number(r.disputed_amount), type: 'dispute', link: `/disputes/${r.id}` })),
  ].sort((a: any, b: any) => +new Date(b.at) - +new Date(a.at))
  return { rows }
})
