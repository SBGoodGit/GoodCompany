// Disputes overview (step B, backlog item 7): all open and closed cases on the user's contracts, open first.
// A Mediator keeps using Cases (/mediator).
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return db()`
    select d.id, d.contract_id, d.status, d.opened_by, d.trigger, d.scope, d.disputed_amount::bigint as disputed_amount, d.mediator_due_at, d.created_at,
           c.snapshot->'job'->>'title' as title, c.currency, p.display_name as other_party_name,
           case when c.client_id = ${user.id} then 'client' else 'contractor' end as my_party,
           d.status in ('between_parties','mediator_active','advice_issued') as is_open
      from dispute_cases d join contracts c on c.id = d.contract_id
      join profiles p on p.user_id = case when c.client_id = ${user.id} then c.contractor_id else c.client_id end
     where c.client_id = ${user.id} or c.contractor_id = ${user.id}
     order by is_open desc, d.created_at desc`
})
