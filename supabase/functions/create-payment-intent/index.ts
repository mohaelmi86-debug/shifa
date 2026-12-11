import Stripe from 'https://esm.sh/stripe@14.21.0';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
declare const Deno: { env: { get(key: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void };
const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json'};
const PLAN_PRICE_ENV: Record<string,string> = {pro_monthly:'STRIPE_PRICE_PRO_MONTHLY',pro_annual:'STRIPE_PRICE_PRO_ANNUAL',org_base:'STRIPE_PRICE_ORG_BASE',org_pro:'STRIPE_PRICE_ORG_PRO'};
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:CORS});
 if(req.method!=='POST') return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:CORS});
 try {
  const auth=req.headers.get('Authorization')||'';
  if(!auth.startsWith('Bearer ')) return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:CORS});
  const {data:{user},error}=await db.auth.getUser(auth.slice(7));
  if(error||!user) return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:CORS});
  const {data:profile}=await db.from('user_profiles').select('role,organization_id,full_name,email,stripe_customer_id').eq('id',user.id).maybeSingle();
  if(!profile) return new Response(JSON.stringify({error:'Profile missing'}),{status:403,headers:CORS});
  const rawBody=await req.text();
  if(rawBody.length>8192) return new Response(JSON.stringify({error:'Request payload too large'}),{status:413,headers:CORS});
  let body:unknown;
  try { body=JSON.parse(rawBody); } catch { return new Response(JSON.stringify({error:'Invalid JSON body'}),{status:400,headers:CORS}); }
  if(!body||typeof body!=='object'||Array.isArray(body)) return new Response(JSON.stringify({error:'Invalid request body'}),{status:400,headers:CORS});
  const planId=(body as Record<string,unknown>).planId;
  if(typeof planId!=='string'||!Object.prototype.hasOwnProperty.call(PLAN_PRICE_ENV,planId)) return new Response(JSON.stringify({error:'Invalid plan'}),{status:400,headers:CORS});
  if(planId.startsWith('org_') && (!profile.organization_id || !['org_admin','platform_admin'].includes(profile.role))) return new Response(JSON.stringify({error:'Organization administrator access required'}),{status:403,headers:CORS});
  const envName=PLAN_PRICE_ENV[planId]; const priceId=envName?Deno.env.get(envName):undefined;
  if(!priceId) return new Response(JSON.stringify({error:'Plan unavailable or Stripe price not configured'}),{status:400,headers:CORS});
  const price=await stripe.prices.retrieve(priceId);
  if(!price.active||!price.unit_amount||price.unit_amount<50||!price.currency) return new Response(JSON.stringify({error:'Invalid server price configuration'}),{status:503,headers:CORS});
  let customerId=profile.stripe_customer_id;
  if(customerId){ await stripe.customers.update(customerId,{name:profile.full_name||user.email||'SHIFA User',email:profile.email||user.email||undefined}); }
  else {
   const customer=await stripe.customers.create({name:profile.full_name||user.email||'SHIFA User',email:profile.email||user.email||undefined,metadata:{supabase_user_id:user.id}});
   customerId=customer.id;
   const {error:saveErr}=await db.from('user_profiles').update({stripe_customer_id:customerId}).eq('id',user.id);
   if(saveErr){await stripe.customers.del(customerId);throw new Error('Unable to persist Stripe customer');}
  }
  const pi=await stripe.paymentIntents.create({amount:price.unit_amount,currency:price.currency,customer:customerId,automatic_payment_methods:{enabled:true},description:'SHIFA '+planId,metadata:{user_id:user.id,plan_id:planId,price_id:price.id,organization_id:profile.organization_id||'',price_amount:String(price.unit_amount),price_currency:price.currency}});
  const ref='PAY-'+crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase();
  const {data:record,error:insertErr}=await db.from('payments').insert({reference:ref,user_id:user.id,organization_id:profile.organization_id||null,amount:price.unit_amount/100,currency:price.currency.toUpperCase(),payment_method:'card',status:'pending',provider:'stripe',payment_intent_id:pi.id,description:planId+' subscription',metadata:{plan_id:planId,price_id:price.id,stripe_customer_id:customerId}}).select('id').single();
  if(insertErr){await stripe.paymentIntents.cancel(pi.id).catch(()=>{});throw new Error('Payment record could not be saved; checkout cancelled');}
  return new Response(JSON.stringify({clientSecret:pi.client_secret,paymentIntentId:pi.id,paymentRecordId:record.id,stripeCustomerId:customerId,amount:price.unit_amount,currency:price.currency}),{headers:CORS});
 }catch(e){console.error('create-payment-intent:',e);return new Response(JSON.stringify({error:'Payment initialization failed'}),{status:500,headers:CORS});}
});