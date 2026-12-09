import {ctx} from '@/lib/ctx';import {card,eur} from '@/lib/ui';
export default async function P(){const {sb,bid}=await ctx();
 const {data:os=[]}:any=await sb.from('orders').select('status,payment_status,total,customers(name),order_items(name,qty,unit_price)').eq('business_id',bid);
 const ok=os.filter((o:any)=>o.status!='cancelled'),top:Record<string,number>={},cl:Record<string,number>={};
 ok.forEach((o:any)=>{o.order_items.forEach((i:any)=>top[i.name]=(top[i.name]||0)+i.unit_price*i.qty);const n=o.customers?.name||'—';cl[n]=(cl[n]||0)+Number(o.total)});
 const sort=(m:Record<string,number>)=>Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,5);const can=os.filter((o:any)=>o.status=='cancelled').length;
 const K=[['Commandes',os.length],['Taux d\'annulation',os.length?Math.round(can/os.length*100)+'%':'0%'],['Payées',os.filter((o:any)=>o.payment_status=='paid').length],['Non payées',ok.filter((o:any)=>o.payment_status!='paid').length]];
 const L=(t:string,m:Record<string,number>)=><div className={card}><h2 className="mb-2 font-semibold">{t}</h2>{sort(m).map(([k,v])=><p key={k} className="my-2 flex justify-between text-sm">{k}<b className="text-brand">{eur(v)}</b></p>)||null}{!Object.keys(m).length&&<p className="text-sm text-mu">Pas encore de données.</p>}</div>;
 return <div><h1 className="mb-4 text-2xl font-bold">Statistiques</h1><div className="mb-4 grid gap-4 sm:grid-cols-4">{K.map(([t,v])=><div key={t as string} className={card}><div className="text-sm text-mu">{t}</div><div className="text-2xl font-bold">{v}</div></div>)}</div><div className="grid gap-4 md:grid-cols-2">{L('CA par produit',top)}{L('Meilleurs clients',cl)}</div></div>}
