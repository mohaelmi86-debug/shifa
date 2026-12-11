import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
declare const Deno:{env:{get(k:string):string|undefined}};
const C={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const escape=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const TYPES=new Set(['password_reset','welcome','appointment_confirmation','appointment_reminder','appointment_cancelled','lab_result_ready','lab_result_notification','prescription_dispensed','shifa_card_shipped','access_verification_log','consultation_invitation']);
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:C});
 if(req.method!=='POST')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:C});
 try{
  const url=Deno.env.get('SUPABASE_URL')!,service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,anon=Deno.env.get('SUPABASE_ANON_KEY')||'',auth=req.headers.get('Authorization')||'',apikey=req.headers.get('apikey')||'';
  const isService=auth===('Bearer '+service)||apikey===service;let userEmail:string|null=null;
  if(!isService){
   if(!auth.startsWith('Bearer '))return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:C});
   const client=createClient(url,anon);const {data:{user},error}=await client.auth.getUser(auth.slice(7));
   if(error||!user?.email)return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:C});
   userEmail=user.email;
  }
  const rawBody=await req.text();
  if(rawBody.length>16384)return new Response(JSON.stringify({error:'Request payload too large'}),{status:413,headers:C});
  let body:unknown;
  try{body=JSON.parse(rawBody);}catch{return new Response(JSON.stringify({error:'Invalid JSON body'}),{status:400,headers:C});}
  if(!body||typeof body!=='object'||Array.isArray(body))return new Response(JSON.stringify({error:'Invalid request body'}),{status:400,headers:C});
  const {type,to,data={}}=body as Record<string,unknown>;
  if(typeof type!=='string'||!TYPES.has(type))return new Response(JSON.stringify({error:'Unsupported email template'}),{status:400,headers:C});
  if(!data||typeof data!=='object'||Array.isArray(data))return new Response(JSON.stringify({error:'Invalid template data'}),{status:400,headers:C});
  const requestedRecipients=isService?(Array.isArray(to)?to:[to]):[userEmail];
  if(!requestedRecipients.length||requestedRecipients.length>10||requestedRecipients.some((x:unknown)=>typeof x!=='string'||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.trim())))return new Response(JSON.stringify({error:'Invalid recipient'}),{status:400,headers:C});
  const recipients=[...new Set(requestedRecipients.map((x)=>String(x).trim().toLowerCase()))];
  if(!recipients.length||recipients.length>10)return new Response(JSON.stringify({error:'Invalid recipient'}),{status:400,headers:C});
  const labels:Record<string,string>={password_reset:'Réinitialisation de mot de passe',welcome:'Bienvenue sur SHIFA',appointment_confirmation:'Confirmation de rendez-vous',appointment_reminder:'Rappel de rendez-vous',appointment_cancelled:'Annulation de rendez-vous',lab_result_ready:'Résultats disponibles',lab_result_notification:'Résultats disponibles',prescription_dispensed:'Ordonnance dispensée',shifa_card_shipped:'SHIFA Card expédiée',access_verification_log:'Accès à votre dossier SHIFA',consultation_invitation:'Invitation à une consultation'};
  const subject=labels[type];const safeName=escape(data.name||data.patientName||'');
  const safeFields:Record<string,string>={appointmentDate:'Date',appointmentTime:'Heure',practitionerName:'Professionnel',facilityName:'Établissement',reference:'Référence',status:'Statut'};
  const detail=Object.entries(safeFields).filter(([key])=>Object.prototype.hasOwnProperty.call(templateData,key)).map(([key,label])=>{const value=templateData[key];if(typeof value!=='string'&&typeof value!=='number')return '';return '<li><b>'+escape(label)+'</b>: '+escape(String(value).slice(0,160))+'</li>';}).filter(Boolean).join('');
  const html='<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px"><h1>SHIFA Health OS</h1><h2>'+escape(subject)+'</h2><p>Bonjour '+safeName+',</p><p>'+escape(subject)+'.</p><ul>'+detail+'</ul><p>Connectez-vous à votre espace SHIFA pour consulter les informations sécurisées.</p></div>';
  const key=Deno.env.get('RESEND_API_KEY');if(!key)throw new Error('Email provider not configured');
  const resp=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({from:Deno.env.get('RESEND_FROM_EMAIL')||'onboarding@resend.dev',to:recipients,subject,html})});
  if(!resp.ok){console.error('Resend error',resp.status);return new Response(JSON.stringify({error:'Email delivery failed'}),{status:502,headers:C});}
  const result=await resp.json();return new Response(JSON.stringify({success:true,id:result.id}),{headers:C});
 }catch(e){console.error('send email error',e);return new Response(JSON.stringify({error:'Email service error'}),{status:500,headers:C});}
});