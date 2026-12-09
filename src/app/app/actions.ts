'use server';
import {redirect} from 'next/navigation';import {revalidatePath} from 'next/cache';import {ctx} from '@/lib/ctx';import {createClient} from '@/lib/supabase/server';
const fail=(p:string,m:string)=>redirect(`${p}?err=${encodeURIComponent(m)}`);
export async function signOut(){await (await createClient()).auth.signOut();redirect('/');}
export async function addProduct(fd:FormData){const {sb,bid}=await ctx();
 const {error}=await sb.from('products').insert({business_id:bid,name:fd.get('name'),price:+fd.get('price')!,cost:fd.get('cost')?+fd.get('cost')!:null,stock:+fd.get('stock')!||0,description:fd.get('description')||null});
 if(error)fail('/app/produits',error.message);revalidatePath('/app/produits');}
export async function setVisibility(fd:FormData){const {sb,bid}=await ctx();await sb.from('products').update({visibility:fd.get('v')}).eq('id',fd.get('id')).eq('business_id',bid);revalidatePath('/app/produits');}
export async function addCustomer(fd:FormData){const {sb,bid}=await ctx();
 const {error}=await sb.from('customers').insert({business_id:bid,name:fd.get('name'),handle:fd.get('handle')||null,contact:fd.get('contact')||null});
 if(error)fail('/app/clients',error.message);revalidatePath('/app/clients');}
export async function setCustomerStatus(fd:FormData){const {sb,bid}=await ctx();await sb.from('customers').update({status:fd.get('status')}).eq('id',fd.get('id')).eq('business_id',bid);revalidatePath('/app/clients');}
export async function createOrder(fd:FormData){const {sb,bid}=await ctx();
 const {data:p}=await sb.from('products').select('*').eq('id',fd.get('product')).eq('business_id',bid).single();if(!p)fail('/app/commandes','Produit introuvable');
 const qty=Math.max(1,+fd.get('qty')!||1);if(p.stock<qty)fail('/app/commandes','Stock insuffisant ('+p.stock+' restant).');
 const {data:o,error}=await sb.from('orders').insert({business_id:bid,customer_id:fd.get('customer'),total:(p.price-p.discount)*qty,payment_method:fd.get('pay')||null}).select('id').single();
 if(error)fail('/app/commandes',error.message);
 const ie=(await sb.from('order_items').insert({business_id:bid,order_id:o!.id,product_id:p.id,name:p.name,unit_price:p.price-p.discount,unit_cost:p.cost,qty})).error;if(ie){await sb.from('orders').delete().eq('id',o!.id);fail('/app/commandes',ie.message);}
 await sb.from('order_events').insert({business_id:bid,order_id:o!.id,label:'Commande créée'});revalidatePath('/app/commandes');}
export async function setOrderStatus(fd:FormData){const {sb,bid}=await ctx();const s=fd.get('status') as string;
 await sb.from('orders').update({status:s}).eq('id',fd.get('id')).eq('business_id',bid);
 await sb.from('order_events').insert({business_id:bid,order_id:fd.get('id'),label:'Statut → '+s});revalidatePath('/app/commandes');}
export async function setPayment(fd:FormData){const {sb,bid}=await ctx();const s=fd.get('ps') as string;
 await sb.from('orders').update({payment_status:s}).eq('id',fd.get('id')).eq('business_id',bid);
 await sb.from('order_events').insert({business_id:bid,order_id:fd.get('id'),label:s=='paid'?'Paiement reçu':'Paiement : '+s});revalidatePath('/app/commandes');}
export async function saveShop(fd:FormData){const {sb,bid}=await ctx();
 const color=/^#[0-9a-fA-F]{6}$/.test(String(fd.get('color')))?String(fd.get('color')):'#16C784';
 const clean=(k:string)=>String(fd.get(k)||'').trim().replace(/^@/,'').slice(0,60)||null;
 const lg=await upload(sb,bid,fd.get('logo'));if(lg=='ERR')fail('/app/boutique','Image invalide (jpg, png ou webp, 2 Mo max).');
 const {error}=await sb.from('store_settings').update({...(lg?{logo_url:lg}:{}),description:String(fd.get('description')||'').slice(0,300),banner_text:String(fd.get('banner')||'').slice(0,120)||null,color,snapchat:clean('snapchat'),telegram:clean('telegram'),snapchat_enabled:fd.get('se')=='on',telegram_enabled:fd.get('te')=='on',delivery_info:String(fd.get('delivery')||'').slice(0,200)||null}).eq('business_id',bid);
 if(error)fail('/app/boutique',error.message);
 const n=String(fd.get('name')||'').trim();if(n.length>=2)await sb.from('businesses').update({name:n.slice(0,60)}).eq('id',bid);
 revalidatePath('/app','layout');}
export async function adjustStock(fd:FormData){const {sb,bid}=await ctx();const d=+fd.get('d')!;
 const {data:p}=await sb.from('products').select('id,stock').eq('id',fd.get('id')).eq('business_id',bid).single();if(!p)return;
 const ns=Math.max(0,p.stock+d);await sb.from('products').update({stock:ns}).eq('id',p.id);
 await sb.from('inventory').insert({business_id:bid,product_id:p.id,delta:ns-p.stock,reason:'ajustement manuel'});revalidatePath('/app/stock');}
export async function toggleReview(fd:FormData){const {sb,bid}=await ctx();await sb.from('reviews').update({visible:fd.get('v')=='1'}).eq('id',fd.get('id')).eq('business_id',bid);revalidatePath('/app/avis');}
export async function toggleAuto(fd:FormData){const {sb,bid}=await ctx();await sb.from('automations').update({enabled:fd.get('v')=='1'}).eq('id',fd.get('id')).eq('business_id',bid);revalidatePath('/app/automatisations');}
export async function requestDeletion(){const {sb,bid}=await ctx();await sb.from('notifications').insert({business_id:bid,type:'rgpd',body:'Demande de suppression des données enregistrée'});redirect('/app/parametres?ok=1');}
export async function adminStatus(fd:FormData){const {sb}=await ctx();await sb.rpc('admin_set_status',{p_id:fd.get('id'),p_status:fd.get('s')});revalidatePath('/admin');}
export async function adminPlan(fd:FormData){const {sb}=await ctx();await sb.rpc('admin_set_plan',{p_id:fd.get('id'),p_plan:fd.get('plan')});revalidatePath('/admin');}

async function upload(sb:any,bid:string,f:FormDataEntryValue|null){
 if(!(f instanceof File)||f.size==0)return null;
 const ext:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
 if(!ext[f.type]||f.size>2*1024*1024)return 'ERR';
 const path=`${bid}/${crypto.randomUUID()}.${ext[f.type]}`;
 const {error}=await sb.storage.from('images').upload(path,f,{contentType:f.type});
 if(error)return 'ERR';
 return sb.storage.from('images').getPublicUrl(path).data.publicUrl as string;}
export async function saveProduct(fd:FormData){const {sb,bid}=await ctx();const back='/app/produits';const id=fd.get('id') as string|null;
 const img=await upload(sb,bid,fd.get('image'));if(img=='ERR')fail(back,'Image invalide (jpg, png ou webp, 2 Mo max).');
 const price=+fd.get('price')!;const row:any={name:String(fd.get('name')||'').trim().slice(0,80),description:String(fd.get('description')||'').slice(0,500)||null,price,discount:Math.min(Math.max(+fd.get('discount')!||0,0),price),cost:fd.get('cost')?+fd.get('cost')!:null,stock:Math.max(0,Math.floor(+fd.get('stock')!||0))};
 if(!row.name||!(price>=0))fail(back,'Nom et prix requis.');
 if(img)row.image_url=img;
 const {error}=id?await sb.from('products').update(row).eq('id',id).eq('business_id',bid):await sb.from('products').insert({...row,business_id:bid});
 if(error)fail(back,error.message);revalidatePath(back);}
export async function deleteProduct(fd:FormData){const {sb,bid}=await ctx();await sb.from('products').delete().eq('id',fd.get('id')).eq('business_id',bid);revalidatePath('/app/produits');}
import {admin} from '@/lib/admin';import {getStripe,site} from '@/lib/stripe';
export async function savePayments(fd:FormData){const {sb,bid}=await ctx();const back='/app/paiements';
 const mode=fd.get('mode')=='accounting'?'accounting':'checkout';const net=String(fd.get('network')||'');const addr=String(fd.get('address')||'').trim();
 const evm=/^0x[a-fA-F0-9]{40}$/;const R:Record<string,RegExp>={BTC:/^(bc1[a-z0-9]{25,60}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,ETH:evm,USDT_ERC20:evm,USDC_ERC20:evm,USDT_TRC20:/^T[1-9A-HJ-NP-Za-km-z]{33}$/};
 const crypto=fd.get('crypto')=='on';if(crypto&&!(R[net]&&R[net].test(addr)))fail(back,'Adresse crypto invalide pour ce réseau.');
 const {data:st}=await admin().from('store_settings').select('stripe_ready').eq('business_id',bid).single();
 const card=fd.get('card')=='on';if(card&&!st?.stripe_ready)fail(back,"Connecte d'abord ton compte Stripe.");
 const {error}=await sb.from('store_settings').update({payment_mode:mode,accept_cash:fd.get('cash')=='on',accept_card:card,accept_crypto:crypto,crypto_network:crypto?net:null,crypto_address:crypto?addr:null}).eq('business_id',bid);
 if(error)fail(back,error.message);redirect(back+'?saved=1');}
export async function connectStripe(){const {bid,user}=await ctx();const a=admin(),s=getStripe();
 const {data:st}=await a.from('store_settings').select('stripe_account_id').eq('business_id',bid).single();let acct=st?.stripe_account_id as string|null;
 if(!acct){const ac=await s.accounts.create({type:'standard',country:'FR',email:user.email,metadata:{business_id:bid}});acct=ac.id;await a.from('store_settings').update({stripe_account_id:acct}).eq('business_id',bid);}
 const l=await s.accountLinks.create({account:acct,refresh_url:site()+'/app/paiements',return_url:site()+'/app/paiements?stripe=return',type:'account_onboarding'});redirect(l.url);}
