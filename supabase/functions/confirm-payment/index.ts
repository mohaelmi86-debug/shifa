import Stripe from 'https://esm.sh/stripe@14.21.0';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
declare const Deno:{env:{get(k:string):string|undefined};serve(h:(r:Request)=>Promise<Response>):void};
const stripe=new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const C={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json'};
const PLAN:Record<string,{plan:string;cycle:'monthly'|'annual';days:number}>={pro_monthly:{plan:'pro',cycle:'monthly',days:30},pro_annual:{plan:'pro',cycle:'annual',days:365},org_base:{plan:'starter',cycle:'monthly',days:30},org_pro:{plan:'enterprise',cycle:'monthly',days:30}};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:C});
 if(req.method!=='POST')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:C});
 try{
  const h=req.headers.get('Authorization')||'';if(!h.startsWith('Bearer '))return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:C});
  const {data:{user},error}=await db.auth.getUser(h.slice(7));if(error||!user)return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:C});
  const rawBody=await req.text();
  if(rawBody.length>8192)return new Response(JSON.stringify({error:'Request payload too large'}),{status:413,headers:C});
  let body:unknown;
  try{body=JSON.parse(rawBody);}catch{return new Response(JSON.stringify({error:'Invalid JSON body'}),{status:400,headers:C});}
  if(!body||typeof body!=='object'||Array.isArray(body))return new Response(JSON.stringify({error:'Invalid request body'}),{status:400,headers:C});
  const paymentIntentId=(body as Record<string,unknown>).paymentIntentId;
  if(typeof paymentIntentId!=='string'||!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId))return new Response(JSON.stringify({error:'Invalid paymentIntentId'}),{status:400,headers:C});
  const pi=await stripe.paymentIntents.retrieve(paymentIntentId);
  if(pi.metadata?.user_id!==user.id)return new Response(JSON.stringify({error:'Payment ownership verification failed'}),{status:403,headers:C});
  const {data:payment,error:payErr}=await db.from('payments').select('*').eq('payment_intent_id',pi.id).eq('user_id',user.id).eq('provider','stripe').maybeSingle();
  if(payErr||!payment)return new Response(JSON.stringify({error:'Payment record not found'}),{status:404,headers:C});
  const paymentMetadata=(payment.metadata&&typeof payment.metadata==='object')?payment.metadata as Record<string,unknown>:{};
  if(!Number.isFinite(Number(payment.amount))||Math.round(Number(payment.amount)*100)!==pi.amount||String(payment.currency).toLowerCase()!==pi.currency.toLowerCase()||pi.metadata.price_amount!==String(pi.amount)||pi.metadata.price_currency!==pi.currency||!pi.metadata.price_id||pi.metadata.price_id!==paymentMetadata.price_id||!pi.metadata.plan_id||pi.metadata.plan_id!==paymentMetadata.plan_id)
   return new Response(JSON.stringify({error:'Payment metadata, amount or currency integrity check failed'}),{status:409,headers:C});
  if(pi.customer&&typeof pi.customer==='string'){
   const {data:customerProfile,error:customerProfileErr}=await db.from('user_profiles').select('stripe_customer_id').eq('id',user.id).maybeSingle();
   if(customerProfileErr||!customerProfile?.stripe_customer_id||customerProfile.stripe_customer_id!==pi.customer)
    return new Response(JSON.stringify({error:'Stripe customer ownership verification failed'}),{status:403,headers:C});
  }
  if(pi.status!=='succeeded')return new Response(JSON.stringify({success:false,status:pi.status}),{headers:C});
  const {data:profile,error:profileErr}=await db.from('user_profiles').select('organization_id,full_name,email,role').eq('id',user.id).maybeSingle();
  if(profileErr||!profile)return new Response(JSON.stringify({error:'User profile could not be verified'}),{status:403,headers:C});
  const now=new Date().toISOString();
  const planId=String(pi.metadata.plan_id||'');const p=PLAN[planId];
  if(!p)return new Response(JSON.stringify({error:'Unknown subscription plan'}),{status:409,headers:C});
  if(planId.startsWith('org_')&&(!profile.organization_id||!['org_admin','platform_admin'].includes(profile.role)))
   return new Response(JSON.stringify({error:'Organization administrator access required'}),{status:403,headers:C});
  if(pi.metadata.organization_id!==String(profile.organization_id||''))
   return new Response(JSON.stringify({error:'Organization ownership verification failed'}),{status:403,headers:C});
  if(payment.status==='completed'){
   let {data:invoice,error:invoiceLookupErr}=await db.from('invoices').select('id,invoice_number').eq('payment_id',payment.id).maybeSingle();
   if(invoiceLookupErr)return new Response(JSON.stringify({error:'Invoice status could not be checked; retry confirmation'}),{status:503,headers:C});
   if(!invoice){
    const amount=Number(payment.amount);
    const {data:createdInvoice,error:invErr}=await db.from('invoices').insert({invoice_number:'SH-'+crypto.randomUUID().slice(0,8).toUpperCase(),user_id:user.id,organization_id:profile?.organization_id||null,payment_id:payment.id,status:'paid',subtotal:amount,tax_amount:0,discount_amount:0,total:amount,currency:payment.currency,paid_at:now,country_code:'FR',language_code:'fr',billing_name:profile?.full_name||'',line_items:[{description:'Abonnement SHIFA '+planId,quantity:1,unit_price:amount,total:amount}],notes:'Facture SHIFA Health — régime fiscal à confirmer.',legal_disclaimer:'Montant facturé; traitement TVA à valider selon le pays, le statut du client et le régime applicable.'}).select('id,invoice_number').single();
    invoice=createdInvoice;
    if(invErr||!invoice){
     const {data:recoveredInvoice}=await db.from('invoices').select('id,invoice_number').eq('payment_id',payment.id).maybeSingle();
     if(!recoveredInvoice)return new Response(JSON.stringify({success:false,status:'completed',invoicePending:true,error:'Invoice creation is pending; retry confirmation'}),{status:503,headers:C});
     invoice=recoveredInvoice;
    }
   }
   if(p){
    const {data:existingSubscription,error:subLookupErr}=await db.from('subscriptions').select('id').eq('user_id',user.id).contains('metadata',{payment_intent_id:pi.id}).maybeSingle();
    if(subLookupErr)return new Response(JSON.stringify({success:false,status:'completed',subscriptionPending:true,error:'Subscription status could not be checked; retry confirmation'}),{status:503,headers:C});
    if(!existingSubscription){
     const start=new Date();const end=new Date(start.getTime()+p.days*86400000);
     const {error:subErr}=await db.from('subscriptions').upsert({user_id:user.id,organization_id:profile?.organization_id||null,plan:p.plan,status:'active',billing_cycle:p.cycle,amount:Number(payment.amount),currency:payment.currency,current_period_start:start.toISOString(),current_period_end:end.toISOString(),metadata:{plan_id:planId,payment_intent_id:pi.id},updated_at:now},{onConflict:'user_id'});
     if(subErr)return new Response(JSON.stringify({success:false,status:'completed',subscriptionPending:true,error:'Subscription activation is pending; retry confirmation'}),{status:503,headers:C});
    }
   }
   return new Response(JSON.stringify({success:true,status:'completed',invoiceId:invoice.id,invoiceNumber:invoice.invoice_number,subscriptionActivated:!!p,idempotent:true}),{headers:C});
  }
  const {data:updated,error:updateErr}=await db.from('payments').update({status:'completed',stripe_charge_id:typeof pi.latest_charge==='string'?pi.latest_charge:null,processed_at:now,updated_at:now}).eq('id',payment.id).eq('status','pending').select('id').maybeSingle();
  if(updateErr||!updated)return new Response(JSON.stringify({error:'Payment state conflict; contact support'}),{status:409,headers:C});
  const amount=Number(payment.amount),subtotal=amount,tax=0;
  const {data:invoice,error:invErr}=await db.from('invoices').insert({invoice_number:'SH-'+crypto.randomUUID().slice(0,8).toUpperCase(),user_id:user.id,organization_id:profile?.organization_id||null,payment_id:payment.id,status:'paid',subtotal,tax_amount:tax,discount_amount:0,total:amount,currency:payment.currency,paid_at:now,country_code:'FR',language_code:'fr',billing_name:profile?.full_name||'',line_items:[{description:'Abonnement SHIFA '+planId,quantity:1,unit_price:subtotal,total:subtotal}],notes:'Facture SHIFA Health — régime fiscal à confirmer.',legal_disclaimer:'Montant facturé; traitement TVA à valider selon le pays, le statut du client et le régime applicable.'}).select('id,invoice_number').single();
  if(invErr){console.error('invoice insert failed',invErr);return new Response(JSON.stringify({success:false,status:'completed',invoicePending:true,error:'Invoice creation is pending; retry confirmation'}),{status:503,headers:C});}
  if(p){
   const start=new Date();const end=new Date(start.getTime()+p.days*86400000);
   const {error:subErr}=await db.from('subscriptions').upsert({user_id:user.id,organization_id:profile?.organization_id||null,plan:p.plan,status:'active',billing_cycle:p.cycle,amount,currency:payment.currency,current_period_start:start.toISOString(),current_period_end:end.toISOString(),metadata:{plan_id:planId,payment_intent_id:pi.id},updated_at:now},{onConflict:'user_id'});
   if(subErr){console.error('subscription activation error',subErr);return new Response(JSON.stringify({success:false,status:'completed',subscriptionPending:true,error:'Subscription activation is pending; retry confirmation'}),{status:503,headers:C});}
  }
  return new Response(JSON.stringify({success:true,status:'completed',invoiceId:invoice.id,invoiceNumber:invoice.invoice_number,subscriptionActivated:!!p}),{headers:C});
 }catch(e){console.error('confirm-payment error',e);return new Response(JSON.stringify({error:'Payment confirmation failed'}),{status:500,headers:C});}
});