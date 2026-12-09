import {notFound,redirect} from 'next/navigation';import {admin} from '@/lib/admin';import {getStripe,site} from '@/lib/stripe';import {eur} from '@/lib/ui';
const I="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm outline-none";
async function load(token:string,slug:string){if(!/^[0-9a-f-]{36}$/.test(token))return null;const a=admin();
 const {data:o}:any=await a.from('orders').select('id,number,total,payment_status,payment_method,payment_reference,business_id,businesses(slug,name)').eq('public_token',token).maybeSingle();
 if(!o||o.businesses?.slug!=slug)return null;const {data:s}:any=await a.from('store_settings').select('color,crypto_network,crypto_address,stripe_account_id').eq('business_id',o.business_id).single();return {a,o,s};}
async function payByCard(fd:FormData){'use server';const token=String(fd.get('token')),slug=String(fd.get('slug'));const r=await load(token,slug);
 if(!r||r.o.payment_method!='card'||r.o.payment_status=='paid'||!r.s.stripe_account_id)redirect(`/b/${slug}/commande/${token}`);
 const sess=await getStripe().checkout.sessions.create({mode:'payment',line_items:[{quantity:1,price_data:{currency:'eur',unit_amount:Math.round(Number(r.o.total)*100),product_data:{name:`Commande #${r.o.number} — ${r.o.businesses.name}`}}}],metadata:{order_id:r.o.id},success_url:`${site()}/b/${slug}/commande/${token}?paid=1`,cancel_url:`${site()}/b/${slug}/commande/${token}`},{stripeAccount:r.s.stripe_account_id});
 await r.a.from('orders').update({payment_reference:sess.id}).eq('id',r.o.id);redirect(sess.url!);}
async function declareCrypto(fd:FormData){'use server';const token=String(fd.get('token')),slug=String(fd.get('slug')),ref=String(fd.get('ref')||'').trim();const r=await load(token,slug);
 if(r&&r.o.payment_method=='crypto'&&r.o.payment_status!='paid'&&/^[A-Za-z0-9]{10,100}$/.test(ref)){
  await r.a.from('orders').update({payment_reference:ref}).eq('id',r.o.id);
  await r.a.from('order_events').insert({business_id:r.o.business_id,order_id:r.o.id,label:'Le client déclare avoir payé en crypto (réf. '+ref+')'});
  await r.a.from('notifications').insert({business_id:r.o.business_id,type:'payment',body:`Paiement crypto déclaré pour #${r.o.number} : à vérifier`});}
 redirect(`/b/${slug}/commande/${token}?d=1`);}
export default async function Page({params:p0,searchParams:s0}:{params:Promise<{slug:string;token:string}>;searchParams:Promise<{paid?:string;d?:string}>}){
 const {slug,token}=await p0;const sp=await s0;const r=await load(token,slug);if(!r)notFound();const {o,s}=r;const col=/^#[0-9a-fA-F]{6}$/.test(s.color||'')?s.color:'#16C784';const paid=o.payment_status=='paid';
 return <main className="mx-auto max-w-md p-5"><div className="rounded-2xl border border-white/10 bg-card p-5">
 <p className="text-sm text-mu">{o.businesses.name}</p><h1 className="text-2xl font-bold">Commande #{o.number}</h1><p className="text-3xl font-extrabold" style={{color:col}}>{eur(o.total)}</p>
 {paid?<p className="mt-4 rounded-xl border p-3 text-sm" style={{borderColor:col,color:col}}>✅ Paiement reçu. Merci !</p>:<>
 {o.payment_method=='cash'&&<p className="mt-4 text-sm">💶 Tu paieras <b>en espèces à la remise</b>. Le vendeur te contactera pour organiser la remise.</p>}
 {o.payment_method=='card'&&<form action={payByCard} className="mt-4"><input type="hidden" name="token" value={token}/><input type="hidden" name="slug" value={slug}/>{sp.paid&&<p className="mb-2 text-sm text-mu">Paiement en cours de confirmation…</p>}<button className="w-full rounded-xl py-3 font-bold text-black" style={{background:col}}>💳 Payer par carte</button><p className="mt-2 text-xs text-mu">Paiement sécurisé par Stripe, versé directement au vendeur.</p></form>}
 {o.payment_method=='crypto'&&<div className="mt-4 space-y-3 text-sm"><p>₿ Envoie l'équivalent de <b>{eur(o.total)}</b> en <b>{String(s.crypto_network||'').replace('_',' ')}</b> à cette adresse :</p><p className="break-all rounded-xl bg-black/40 p-3 font-mono text-xs select-all">{s.crypto_address}</p><p className="text-xs text-amber-400">Vérifie le réseau et l'adresse avant d'envoyer. Convertis le montant au cours du moment ou demande-le au vendeur.</p>
 {sp.d?<p style={{color:col}}>Merci, le vendeur va vérifier ton paiement.</p>:<form action={declareCrypto} className="space-y-2"><input type="hidden" name="token" value={token}/><input type="hidden" name="slug" value={slug}/><input name="ref" required placeholder="Identifiant de transaction (hash)" className={I}/><button className="w-full rounded-xl py-2.5 font-bold text-black" style={{background:col}}>J'ai payé</button></form>}</div>}</>}
 </div><p className="mt-4 text-center text-xs text-mu">Garde ce lien pour suivre ta commande.</p></main>}
