import test from 'node:test';
import assert from 'node:assert/strict';
import {project,createPayme} from '../payme.js';
test('balance uses agorot and excludes private details',()=>{
 const r=project('get-sellers',{items:[{seller_wallets:{ILS:{wallet_total:5327,wallet_releasable:3794}},seller_withdrawal_plan:1,seller_business_details:{secret:1}}]});
 assert.deepEqual(r,{currency:'ILS',amount_unit:'agorot',total:5327,releasable:3794,pending:1533,seller_withdrawal_plan:1});
});
test('missing wallet cannot appear as zero',()=>assert.throws(()=>project('get-sellers',{items:[{}]})));
test('sales exclude card data and merchant keys',()=>{
 const r=project('get-sales',{items:[{sale_price:900,seller_payme_id:'secret',sale_buyer_details:{buyer_card_mask:'secret'}}]});
 assert.deepEqual(r.items,[{sale_price:900}]);
});
test('only read endpoints; seller cannot be overridden',async()=>{
 const query=createPayme({seller:'mock',environment:'sandbox',fetcher:async(url,opts)=>{
  assert.equal(url,'https://sandbox.payme.io/api/get-withdrawals');
  assert.equal(JSON.parse(opts.body).seller_payme_id,'mock');
  return {ok:true,json:async()=>({status_code:0,items_count:0,items:[]})};
 }});
 await query('get-withdrawals',{seller_payme_id:'other'});
 await assert.rejects(query('withdraw-balance'));
});
test('failed provider request is not treated as a balance',async()=>{
 const query=createPayme({seller:'mock',environment:'sandbox',fetcher:async()=>({ok:true,status:200,json:async()=>({status_code:1,status_error_code:109})})});
 await assert.rejects(query('get-sellers'),/109/);
});
