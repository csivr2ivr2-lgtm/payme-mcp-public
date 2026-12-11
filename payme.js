const fields = {
 'get-sales': ['sale_payme_code','transaction_id','sale_created','sale_status','sale_currency','sale_price','sale_price_after_fees','sale_paid_date','sale_release_date','sale_error_code'],
 'get-subscriptions': ['sub_payme_code','subscription_id','sub_created','sub_start_date','sub_prev_date','sub_next_date','sub_status','sub_iteration_type','sub_currency','sub_price','sub_iterations_completed','sub_iterations_left','sub_paid'],
 'get-withdrawals': ['withdrawal_payme_code','withdrawal_created','withdrawal_currency','withdrawal_total','withdrawal_source','withdrawal_is_reconciled','masav_reference_code'],
 'get-future-withdrawals': ['start_time','end_time','created_at','withdrawable','source','total']
};
const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k) && (obj[k]===null || ['string','number','boolean'].includes(typeof obj[k]))).map(k=>[k,obj[k]]));
export function project(endpoint,data){
 if(!Array.isArray(data.items)) throw Error('Unexpected PayMe result');
 if(endpoint==='get-sellers'){
  if(data.items.length!==1) throw Error('Expected exactly one seller');
  const s=data.items[0], w=s.seller_wallets?.ILS;
  if(!w || !Number.isSafeInteger(w.wallet_total) || !Number.isSafeInteger(w.wallet_releasable)) throw Error('ILS wallet unavailable');
  return {currency:'ILS',amount_unit:'agorot',total:w.wallet_total,releasable:w.wallet_releasable,pending:w.wallet_total-w.wallet_releasable,...pick(s,['seller_active','seller_approved','seller_withdrawal_plan','seller_withdrawal_date'])};
 }
 if(!fields[endpoint]) throw Error('Endpoint not allowed');
 return {amount_unit:'minor currency units',items_count:data.items_count,...(endpoint==='get-future-withdrawals'?pick(data,['currency','withdrawal_plan']):{}),items:data.items.map(x=>pick(x,fields[endpoint]))};
}
export function createPayme({seller,environment,fetcher=fetch}){
 if(!seller || !['live','sandbox'].includes(environment)) throw Error('Missing seller or explicit environment');
 const base=environment==='live'?'https://live.payme.io/api/':'https://sandbox.payme.io/api/';
 return async function query(endpoint,args={}){
  if(!Object.hasOwn(fields,endpoint) && endpoint!=='get-sellers') throw Error('Endpoint not allowed');
  const body={seller_payme_id:seller};
  if(endpoint==='get-future-withdrawals') Object.assign(body,{currency:'ILS',limit:7});
  else if(endpoint!=='get-sellers'){
   const page=args.page??1;
   if(!Number.isInteger(page)||page<1||page>1000) throw Error('Invalid page');
   const sort={'get-sales':'sale_created','get-subscriptions':'sub_created','get-withdrawals':'withdrawal_created'}[endpoint];
   Object.assign(body,{page,page_size:50,items_order_by_column:sort,items_order_by_direction:'desc'});
  }
  const r=await fetcher(base+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
  const d=await r.json();
  if(!r.ok||d.status_code!==0) throw Error('PayMe request failed: HTTP '+r.status+'; code '+(Number.isInteger(d.status_error_code)?d.status_error_code:'unknown'));
  return project(endpoint,d);
 };
}
