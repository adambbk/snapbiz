import {notFound,redirect} from 'next/navigation';import {createClient} from '@/lib/supabase/server';import {eur} from '@/lib/ui';
async function request(fd:FormData){'use server';const slug=String(fd.get('slug'));const method=String(fd.get('method')||'')||null;
 const {data,error}=await (await createClient()).rpc('request_order',{p_slug:slug,p_name:fd.get('name'),p_handle:fd.get('handle'),p_product:fd.get('pid'),p_qty:+fd.get('qty')!||1,p_method:method});
 if(error)redirect(`/b/${slug}?err=${error.message.toLowerCase().includes('stock')?'stock':'1'}`);
 const row:any=Array.isArray(data)?data[0]:data;if(method&&row?.o_token)redirect(`/b/${slug}/commande/${row.o_token}`);redirect(`/b/${slug}?ok=1`);}
async function review(fd:FormData){'use server';const slug=String(fd.get('slug'));await (await createClient()).rpc('submit_review',{p_slug:slug,p_author:fd.get('author'),p_rating:+fd.get('rating')!,p_body:fd.get('body')});redirect(`/b/${slug}?rv=1`);}
const I="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-white/40";
export default async function Shop({params:p0,searchParams:s0}:{params:Promise<{slug:string}>;searchParams:Promise<{ok?:string;err?:string;rv?:string}>}){
 const params=await p0;const sp=await s0;const sb=await createClient();
 const {data:b}=await sb.from('businesses').select('id,name').eq('slug',params.slug).eq('status','active').maybeSingle();if(!b)notFound();
 const [{data:s},{data:ps=[]},{data:rv=[]}]:any=await Promise.all([sb.from('store_settings').select('color,logo_url,description,banner_text,snapchat,telegram,snapchat_enabled,telegram_enabled,delivery_info,payment_mode,accept_cash,accept_card,accept_crypto').eq('business_id',b.id).single(),sb.from('products').select('id,name,description,price,discount,stock,image_url,created_at').eq('business_id',b.id).eq('visibility','published').order('created_at',{ascending:false}),sb.from('reviews').select('*').eq('business_id',b.id).eq('visible',true).order('created_at',{ascending:false})]);
 const col=/^#[0-9a-fA-F]{6}$/.test(s?.color||'')?s.color:'#16C784';const M:[string,string][]=s?.payment_mode=='checkout'?([...(s.accept_cash?[['cash','💶 Espèces à la remise']]:[]),...(s.accept_card?[['card','💳 Carte bancaire']]:[]),...(s.accept_crypto?[['crypto','₿ Crypto']]:[])] as any):[];const avg=rv.length?rv.reduce((a:number,r:any)=>a+r.rating,0)/rv.length:0;
 return <main className="min-h-screen pb-16">
 <div className="h-36" style={{background:`linear-gradient(135deg,${col},#07110d 85%)`}}/>
 <div className="mx-auto max-w-3xl px-4">
 <div className="-mt-14 text-center">{s?.logo_url?<img src={s.logo_url} alt="" className="mx-auto size-28 rounded-full border-4 border-bg object-cover shadow-xl"/>:<div className="mx-auto grid size-28 place-items-center rounded-full border-4 border-bg text-4xl font-extrabold text-black shadow-xl" style={{background:col}}>{b.name[0]}</div>}
 <h1 className="mt-3 text-3xl font-extrabold">{b.name}</h1>
 {rv.length>0&&<p className="text-sm" style={{color:col}}>{'★'.repeat(Math.round(avg))} <span className="text-mu">{avg.toFixed(1)} · {rv.length} avis</span></p>}
 {s?.description&&<p className="mx-auto mt-2 max-w-md text-mu">{s.description}</p>}
 <div className="mt-4 flex justify-center gap-2 text-sm font-semibold">{s?.snapchat_enabled&&s.snapchat&&<a className="rounded-full bg-[#FFFC00] px-5 py-2 text-black" href={`https://snapchat.com/add/${s.snapchat}`}>👻 Snapchat</a>}{s?.telegram_enabled&&s.telegram&&<a className="rounded-full bg-[#229ED9] px-5 py-2 text-white" href={`https://t.me/${s.telegram}`}>✈️ Telegram</a>}</div></div>
 {s?.banner_text&&<div className="mt-5 rounded-2xl p-3 text-center text-sm font-semibold text-black" style={{background:col}}>{s.banner_text}</div>}
 {sp.ok&&<p className="mt-5 rounded-xl border p-3 text-center text-sm" style={{borderColor:col,color:col}}>✅ Demande envoyée ! Le vendeur te contactera très vite.</p>}
 {sp.err&&<p className="mt-5 rounded-xl border border-amber-500/40 p-3 text-center text-sm text-amber-400">{sp.err=='stock'?'Stock insuffisant pour cette quantité.':'Demande impossible, réessaie.'}</p>}
 <h2 className="mb-3 mt-8 text-lg font-bold">Catalogue <span className="text-sm font-normal text-mu">({ps.length})</span></h2>
 <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{ps.map((p:any)=>{const eff=p.price-p.discount;return <div key={p.id} className="overflow-hidden rounded-2xl border border-white/10 bg-card">
 <div className="relative">{p.image_url?<img src={p.image_url} alt={p.name} className="aspect-square w-full object-cover"/>:<div className="grid aspect-square place-items-center text-5xl font-bold text-black/60" style={{background:`linear-gradient(135deg,${col}55,#0c120f)`}}>{p.name[0]}</div>}
 {p.discount>0&&<span className="absolute left-2 top-2 rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">-{eur(p.discount)}</span>}
 {p.stock>0&&p.stock<=3&&<span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-xs text-amber-300">Plus que {p.stock}</span>}
 {p.stock<=0&&<div className="absolute inset-0 grid place-items-center bg-black/60 font-bold">Rupture</div>}</div>
 <div className="p-3"><b className="block leading-tight">{p.name}</b>{p.description&&<p className="mt-1 line-clamp-2 text-xs text-mu">{p.description}</p>}
 <p className="mt-2"><b className="text-lg" style={{color:col}}>{eur(eff)}</b> {p.discount>0&&<span className="text-xs text-mu line-through">{eur(p.price)}</span>}</p>
 {p.stock>0&&<details className="mt-2"><summary className="cursor-pointer list-none rounded-xl py-2 text-center text-sm font-bold text-black" style={{background:col}}>Commander</summary>
 <form action={request} className="mt-2 space-y-2"><input type="hidden" name="slug" value={params.slug}/><input type="hidden" name="pid" value={p.id}/>
 <input name="name" required minLength={2} placeholder="Ton nom" className={I}/><input name="handle" required minLength={2} placeholder="@pseudo Snap / Telegram" className={I}/>
 {M.length>0&&<select name="method" required className={I}>{M.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}<select name="qty" className={I}>{Array.from({length:Math.min(p.stock,10)},(_,i)=>i+1).map(n=><option key={n} value={n}>Quantité : {n}</option>)}</select>
 <button className="w-full rounded-xl py-2 text-sm font-bold text-black" style={{background:col}}>Envoyer la demande</button></form></details>}</div></div>})}</div>
 {ps.length==0&&<p className="py-10 text-center text-mu">Aucun produit pour le moment.</p>}
 {s?.delivery_info&&<div className="mt-8 rounded-2xl border border-white/10 bg-card p-4 text-sm text-mu">🚚 {s.delivery_info}</div>}
 {rv.length>0&&<><h2 className="mb-3 mt-8 text-lg font-bold">Avis clients</h2><div className="space-y-2">{rv.map((r:any)=><div key={r.id} className="rounded-2xl border border-white/10 bg-card p-3 text-sm"><b>{r.author}</b> <span style={{color:col}}>{'★'.repeat(r.rating)}</span><p className="text-mu">{r.body}</p></div>)}</div></>}
 {sp.rv&&<p className="mt-4 text-sm" style={{color:col}}>Merci ! Ton avis sera publié après validation.</p>}
 <form action={review} className="mt-6 space-y-2 rounded-2xl border border-white/10 bg-card p-4 text-sm"><b>Laisser un avis</b><input type="hidden" name="slug" value={params.slug}/><input name="author" required minLength={2} placeholder="Ton prénom" className={I}/><select name="rating" className={I}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{'★'.repeat(n)}</option>)}</select><textarea name="body" maxLength={500} placeholder="Ton commentaire" className={I}/><button className="rounded-xl px-4 py-2 font-bold text-black" style={{background:col}}>Envoyer</button></form>
 <p className="mt-10 text-center text-xs text-mu">Boutique créée avec <b>Snap<span style={{color:col}}>Biz</span></b></p></div></main>}
