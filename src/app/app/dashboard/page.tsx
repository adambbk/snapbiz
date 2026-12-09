import Link from 'next/link';import {ctx} from '@/lib/ctx';import {card,eur,ORDER_ST} from '@/lib/ui';
export default async function P({searchParams:sp0}:{searchParams:Promise<{p?:string}>}){const searchParams=await sp0;
 const {sb,bid}=await ctx();const days=+(searchParams.p||30);
 const {data:os=[]}:any=await sb.from('orders').select('id,number,status,payment_status,total,created_at,customers(name),order_items(unit_price,unit_cost,qty)').eq('business_id',bid).gte('created_at',new Date(Date.now()-days*864e5).toISOString()).order('created_at',{ascending:false});
 const {count}=await sb.from('customers').select('*',{count:'exact',head:true}).eq('business_id',bid);
 const ok=os.filter((o:any)=>o.status!='cancelled'),paid=ok.filter((o:any)=>o.payment_status=='paid');
 const ca=ok.reduce((s:number,o:any)=>s+Number(o.total),0),enc=paid.reduce((s:number,o:any)=>s+Number(o.total),0);
 const ben=paid.reduce((s:number,o:any)=>s+o.order_items.reduce((x:number,i:any)=>x+(i.unit_price-(i.unit_cost||0))*i.qty,0),0);
 const K=[['CA commandé',eur(ca)],['CA encaissé',eur(enc)],['Bénéfice estimé',eur(ben)],['Commandes',ok.length],['En attente',os.filter((o:any)=>o.status=='pending').length],['Clients',count||0],['Panier moyen',eur(ok.length?ca/ok.length:0)]];
 return <div><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Tableau de bord</h1><div className="flex gap-2 text-sm">{[[1,"Aujourd'hui"],[7,'7 jours'],[30,'30 jours']].map(([n,l])=><Link key={n} href={`?p=${n}`} className={`rounded-lg border px-3 py-1.5 ${days==n?'border-brand text-brand':'border-line text-mu'}`}>{l}</Link>)}</div></div>
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{K.map(([t,v])=><div key={t as string} className={card}><div className="text-sm text-mu">{t}</div><div className="text-2xl font-bold">{v}</div></div>)}</div>
 <div className={card+' mt-4 overflow-x-auto'}><h2 className="mb-3 font-semibold">Dernières commandes</h2><table className="w-full text-sm"><tbody>{os.slice(0,6).map((o:any)=><tr key={o.id} className="border-t border-line"><td className="py-2">#{o.number}</td><td>{o.customers?.name}</td><td>{eur(o.total)}</td><td className="text-mu">{ORDER_ST[o.status]}</td></tr>)}</tbody></table></div></div>}
