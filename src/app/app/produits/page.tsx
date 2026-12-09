import {ctx} from '@/lib/ctx';import {card,inp,btn,btn2,eur} from '@/lib/ui';import {saveProduct,setVisibility,deleteProduct} from '../actions';import ConfirmButton from '@/components/ConfirmButton';
const Fields=({p}:{p?:any})=><>
 {p&&<input type="hidden" name="id" value={p.id}/>}
 <input name="name" required defaultValue={p?.name} placeholder="Nom du produit" className={inp+' sm:col-span-2'}/>
 <input name="price" type="number" step="0.01" min="0" required defaultValue={p?.price} placeholder="Prix €" className={inp}/>
 <input name="discount" type="number" step="0.01" min="0" defaultValue={p?.discount||''} placeholder="Réduction (montant €)" className={inp}/>
 <input name="cost" type="number" step="0.01" min="0" defaultValue={p?.cost??''} placeholder="Coût d'achat €" className={inp}/>
 <input name="stock" type="number" min="0" defaultValue={p?.stock??''} placeholder="Stock" className={inp}/>
 <textarea name="description" rows={2} defaultValue={p?.description||''} placeholder="Description" className={inp+' sm:col-span-4'}/>
 <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={inp+' sm:col-span-3'}/>
</>;
export default async function P({searchParams:sp0}:{searchParams:Promise<{err?:string}>}){const searchParams=await sp0;
 const {sb,bid}=await ctx();const {data:ps=[]}:any=await sb.from('products').select('*').eq('business_id',bid).order('created_at',{ascending:false});
 return <div><h1 className="mb-4 text-2xl font-bold">Produits</h1>{searchParams.err&&<p className="mb-3 rounded-xl border border-amber-500/40 p-3 text-sm text-amber-400">{searchParams.err}</p>}
 <form action={saveProduct} className={card+' mb-5 grid gap-3 sm:grid-cols-4'}><Fields/><button className={btn}>Ajouter</button></form>
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ps.map((p:any)=>{const eff=p.price-p.discount;return <div key={p.id} className={card+' overflow-hidden !p-0'}>
 {p.image_url?<img src={p.image_url} alt="" className="h-40 w-full object-cover"/>:<div className="grid h-40 place-items-center bg-[#0c120f] text-4xl text-mu">📦</div>}
 <div className="p-4"><b>{p.name}</b> <span className="text-xs text-mu">{p.visibility}</span>
 <p className="text-sm text-mu">Stock {p.stock}{p.stock<=3&&' ⚠️'}</p>
 <p><b className="text-brand">{eur(eff)}</b> {p.discount>0&&<><span className="text-sm text-mu line-through">{eur(p.price)}</span> <span className="rounded bg-red-500/20 px-1.5 text-xs text-red-300">-{eur(p.discount)}</span></>} <span className="text-sm text-mu">marge {eur(eff-(p.cost||0))}</span></p>
 <div className="mt-3 flex flex-wrap gap-2">{['published','hidden','archived'].filter(v=>v!=p.visibility).map(v=><form key={v} action={setVisibility}><input type="hidden" name="id" value={p.id}/><input type="hidden" name="v" value={v}/><button className={btn2}>{v=='published'?'Publier':v=='hidden'?'Masquer':'Archiver'}</button></form>)}
 <form action={deleteProduct}><input type="hidden" name="id" value={p.id}/><ConfirmButton msg={`Supprimer « ${p.name} » définitivement ?`} className={btn2+' !border-red-500/40 text-red-400'}>🗑 Supprimer</ConfirmButton></form></div>
 <details className="mt-3"><summary className="cursor-pointer text-sm text-brand">Modifier</summary><form action={saveProduct} className="mt-3 grid gap-2 sm:grid-cols-2"><Fields p={p}/><button className={btn+' sm:col-span-2'}>Enregistrer</button></form></details></div></div>})}</div></div>}
