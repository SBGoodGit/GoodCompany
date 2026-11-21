export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return db()`
    select c.id, c.status, c.signed_at, c.currency, c.snapshot->'quote'->>'total_amount' as total_amount,
           coalesce(e.principal_total, 0)::bigint as deposited, coalesce(e.client_surplus, 0)::bigint as surplus, c.activated_at,
           (select count(*)::int from dispute_cases d where d.contract_id = c.id and d.status in ('between_parties','mediator_active','advice_issued')) as open_cases, j.title as job_title,
           case when c.client_id = ${user.id} then 'client' else 'contractor' end as my_party,
           p.display_name as other_party_name
      from contracts c join jobs j on j.id = c.job_id left join escrow_accounts e on e.contract_id = c.id
      join profiles p on p.user_id = case when c.client_id = ${user.id} then c.contractor_id else c.client_id end
     where c.client_id = ${user.id} or c.contractor_id = ${user.id}
     order by c.signed_at desc`
})
