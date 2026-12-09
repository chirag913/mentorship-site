// Vercel Node function. Secrets and paid files never belong in public source.
const {createHmac, timingSafeEqual, randomUUID}=require('node:crypto');
const PRICE=199900, PRODUCT='blueprint-prompts-1', TERMS='2026-12-09';
const required=['RAZORPAY_KEY_ID','RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','DOWNLOAD_TOKEN_SECRET','RESEND_API_KEY','EMAIL_FROM','SITE_URL'];
const env=()=>process.env;
const configured=()=>required.every(k=>env()[k])&&env().DOWNLOAD_TOKEN_SECRET.length>=32;
const ready=()=>env().CHECKOUT_ENABLED==='true'&&configured();
const sign=(s,key=env().DOWNLOAD_TOKEN_SECRET)=>createHmac('sha256',key).update(s).digest('hex');
function equal(a,b){return typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));}
function error(message,status=400){const e=new Error(message);e.status=status;throw e;}
function token(order,now=Date.now()){const body=Buffer.from(JSON.stringify({order,exp:Math.floor(now/1000)+604800,product:PRODUCT})).toString('base64url');return body+'.'+sign(body);}
function readToken(value,now=Date.now()){if(typeof value!=='string'||value.length>2000)error('Invalid access link. Use Recover access.',401);const [b,s,...rest]=value.split('.');if(rest.length||!equal(sign(b),s))error('Invalid access link. Use Recover access.',401);let p;try{p=JSON.parse(Buffer.from(b,'base64url').toString())}catch{error('Invalid access link.',401)}if(p.product!==PRODUCT||!Number.isFinite(p.exp)||p.exp<now/1000||!/^order_[a-zA-Z0-9]+$/.test(p.order))error('This access link expired or is invalid. Use Recover access.',401);return p;}
const email=(s)=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s.trim().toLowerCase():error('Enter a valid email address.');
async function remote(url,options={}){const r=await fetch(url,{...options,signal:AbortSignal.timeout(15000)});if(!r.ok){console.error('blueprint_upstream_failure',JSON.stringify({host:new URL(url).hostname,status:r.status}));error('A service is temporarily unavailable. Please retry or contact support.',503);}return r;}
async function db(path,options={}){const r=await remote(env().SUPABASE_URL+'/rest/v1/'+path,{...options,headers:{apikey:env().SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env().SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json',Prefer:'return=representation',...options.headers}});return r.status===204?null:r.json();}
async function razor(path,options={}){return(await remote('https://api.razorpay.com/v1/'+path,{...options,headers:{Authorization:'Basic '+Buffer.from(env().RAZORPAY_KEY_ID+':'+env().RAZORPAY_KEY_SECRET).toString('base64'),'Content-Type':'application/json'}})).json();}
async function orderRecord(id){if(!/^order_[a-zA-Z0-9]+$/.test(id||''))error('Invalid order reference.');const rows=await db('blueprint_orders?order_id=eq.'+encodeURIComponent(id)+'&limit=1');if(!rows[0])error('Order not found. Contact support if you were charged.',404);return rows[0];}
async function updateOrder(id,data){await db('blueprint_orders?order_id=eq.'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify(data)});}
function paidMatches(p,o){return p.order_id===o.order_id&&p.amount===o.amount&&p.currency===o.currency&&p.status==='captured'&&p.captured===true&&(p.amount_refunded||0)===0&&o.product===PRODUCT;}
async function mailAccess(o,key){const issued=key.startsWith('blueprint-recover-')?Math.floor(Date.now()/600000)*600000:Date.parse(o.created_at);const access=token(o.order_id,issued);await remote('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env().RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:env().EMAIL_FROM,to:[o.email],reply_to:'chiragsharmadm@gmail.com',subject:'Your AI Dropshipping Automation is ready',text:'Thank you for purchasing AI Dropshipping Automation by Chirag Sharma.\n\nOpen your interactive guide and downloads:\n'+env().SITE_URL+'/aiblueprint/joined/#'+access+'\n\nThis link is valid for seven days from checkout (or this recovery request). Save your downloaded files. To request a fresh link, visit '+env().SITE_URL+'/aiblueprint/joined/\n\nOpen your toolkit from the access page. Choose international or India workflows, complete the optional assessment and copy a personalised prompt into the named AI tool, and use the PDF playbooks and profitability/COD tools when needed. No supplier is required to start. The PDFs are marked with your purchase-specific licence code. For offline use, unzip the download and open START-HERE.html.\n\nPersonal-use licence: do not share access links or redistribute this content. Unauthorised distribution may result in access revocation and legal action under applicable law. Private use with your AI tools for your own business is permitted.\n\nAccess support: chiragsharmadm@gmail.com\nChirag Sharma'})});await updateOrder(o.order_id,{email_sent_at:new Date().toISOString()});}
async function capture(o,p){if(!paidMatches(p,o))error('Payment is not captured or does not match this product. If charged, use Recover access shortly.',409);if(o.status==='revoked')error('Access has been revoked. Contact support.',403);await updateOrder(o.order_id,{status:'paid',payment_id:p.id});return {...o,status:'paid',payment_id:p.id};}
async function limit(req,scope,max=8){const raw=(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();const key=sign(scope+':'+raw);const allowed=await db('rpc/blueprint_rate_limit',{method:'POST',body:JSON.stringify({p_key:key,p_limit:max,p_seconds:600})});if(allowed!==true)error('Too many requests. Please wait ten minutes and try again.',429);}
async function body(req){if(req.body!==undefined){if(Buffer.isBuffer(req.body))return req.body;if(typeof req.body==='string')return Buffer.from(req.body);return Buffer.from(JSON.stringify(req.body));}const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>32768)error('Request is too large.',413);chunks.push(c)}return Buffer.concat(chunks);}
async function handler(req,res){res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');const action=new URL(req.url,'https://local.invalid').searchParams.get('action');const send=(s,d)=>{res.statusCode=s;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(d));};try{
 if(action==='retired-media')return send(404,{error:'This media is not part of the prompt product.'});
 if(action==='config'&&req.method==='GET')return send(200,{ready:ready(),price:PRICE,currency:'INR'});
 if(req.method!=='POST')return send(405,{error:'Method not allowed.'});
 if(!configured()||(action==='order'&&!ready()))return send(503,{error:'Checkout is not open yet. Please try again later or contact support.'});
 if(action!=='webhook'&&req.headers.origin!==new URL(env().SITE_URL).origin)error('Request origin is not allowed.',403);
 const raw=await body(req);if(raw.length>32768)error('Request is too large.',413);
 if(action==='webhook'){
  if(!equal(sign(raw,env().RAZORPAY_WEBHOOK_SECRET),req.headers['x-razorpay-signature']))error('Invalid webhook signature.',401);
  let event;try{event=JSON.parse(raw.toString())}catch{error('Invalid request.');}
  if(event.event==='payment.captured'){
   const p=event.payload?.payment?.entity;if(!p?.order_id)return send(200,{received:true});
   let o;try{o=await orderRecord(p.order_id)}catch(e){if(e.status===404)return send(200,{received:true});throw e;}
   // Fetch the current payment, so an old replay cannot restore refunded access.
   const current=await razor('payments/'+encodeURIComponent(p.id));
   if((current.amount_refunded||0)>0||o.status==='revoked')return send(200,{received:true});
   o=await capture(o,current);await mailAccess(o,'blueprint-delivery-'+p.id);
  }else if(['refund.created','refund.processed'].includes(event.event)){
   const id=event.payload?.refund?.entity?.payment_id;if(id)await db('blueprint_orders?payment_id=eq.'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status:'revoked'})});
  }
  return send(200,{received:true});
 }
 let data;try{data=JSON.parse(raw.toString())}catch{error('Invalid request.');}
 if(action==='order'){
  await limit(req,'order');const address=email(data.email);if(data.acceptedTerms!==true)error('Accept the purchase terms to continue.');
  const o=await razor('orders',{method:'POST',body:JSON.stringify({amount:PRICE,currency:'INR',payment:{capture:'automatic',capture_options:{automatic_expiry_period:4320,manual_expiry_period:4320,refund_speed:'normal'}},receipt:'bp_'+randomUUID().replaceAll('-',''),notes:{product:PRODUCT}})});
  if(o.amount!==PRICE||o.currency!=='INR'||!/^order_[a-zA-Z0-9]+$/.test(o.id))error('Unexpected checkout response.',503);
  await db('blueprint_orders',{method:'POST',body:JSON.stringify({order_id:o.id,email:address,amount:PRICE,currency:'INR',product:PRODUCT,status:'pending',terms_version:TERMS})});
  return send(200,{order_id:o.id,amount:PRICE,key:env().RAZORPAY_KEY_ID});
 }
 if(action==='verify'){
  await limit(req,'verify',30);let o=await orderRecord(data.razorpay_order_id);if(!/^pay_[a-zA-Z0-9]+$/.test(data.razorpay_payment_id||''))error('Invalid payment reference.');
  const expected=sign(o.order_id+'|'+data.razorpay_payment_id,env().RAZORPAY_KEY_SECRET);if(!equal(expected,data.razorpay_signature))error('Payment verification failed.',401);
  o=await capture(o,await razor('payments/'+encodeURIComponent(data.razorpay_payment_id)));
  let emailSent=true;try{await mailAccess(o,'blueprint-delivery-'+o.payment_id)}catch{emailSent=false;}
  return send(200,{token:token(o.order_id),emailSent});
 }
 if(action==='download'||action==='guide'){
  await limit(req,action,30);const access=readToken(data.token);const o=await orderRecord(access.order);if(o.status!=='paid'||!o.payment_id)error('Access is not active. Use Recover access or contact support.',403);
  if(!paidMatches(await razor('payments/'+encodeURIComponent(o.payment_id)),o))error('This payment no longer has active download access. Contact support.',403);
  const object=action==='guide'?'blueprint-guide-v4.json':'blueprint-v4.zip';
  const file=await remote(env().SUPABASE_URL+'/storage/v1/object/authenticated/blueprint-private/'+object,{headers:{apikey:env().SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env().SUPABASE_SERVICE_ROLE_KEY}});
  if(action==='guide'){const guide=await file.json();if(guide.version!==2||['india','international'].some(m=>!Array.isArray(guide.paths?.[m]?.steps)||guide.paths[m].steps.length!==14))error('The guide is unavailable. Contact support.',503);return send(200,await require('./watermark.cjs').guide(guide,'CS-'+sign(o.order_id).slice(0,16).toUpperCase()));}
  const bytes=Buffer.from(await file.arrayBuffer());if(bytes.length<4||bytes.readUInt32LE(0)!==0x04034b50)error('The download file is unavailable. Contact support.',503);
  res.statusCode=200;res.setHeader('Content-Type','application/zip');res.setHeader('Content-Disposition','attachment; filename="AI-Dropshipping-Blueprint-Prompt-Pack.zip"');return res.end(await require('./watermark.cjs').zip(bytes,'CS-'+sign(o.order_id).slice(0,16).toUpperCase()));
 }
 if(action==='recover'){
  await limit(req,'recover',5);const address=email(data.email);const allowed=await db('rpc/blueprint_rate_limit',{method:'POST',body:JSON.stringify({p_key:sign('recover-email:'+address),p_limit:2,p_seconds:600})});
  if(allowed===true){const rows=await db('blueprint_orders?email=eq.'+encodeURIComponent(address)+'&status=eq.paid&order=created_at.desc&limit=1');if(rows[0]){try{const o=rows[0];if(paidMatches(await razor('payments/'+encodeURIComponent(o.payment_id)),o))await mailAccess(o,'blueprint-recover-'+o.order_id+'-'+Math.floor(Date.now()/600000));}catch{ /* Generic response avoids exposing whether an email has purchased. */ }}}
  return send(200,{message:'If a completed purchase matches, an access link will be emailed.'});
 }
 return send(404,{error:'Unknown action.'});
 }catch(e){return send(e.status||500,{error:e.status?e.message:'Unable to complete this request. Please retry or contact support.'});}}
module.exports=handler;
module.exports._test={sign,equal,token,readToken,paidMatches,PRODUCT,PRICE};

