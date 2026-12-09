import {ctx} from '@/lib/ctx';import {card,btn2} from '@/lib/ui';import {requestDeletion} from '../actions';
export default async function P({searchParams:sp0}:{searchParams:Promise<{ok?:string}>}){const searchParams=await sp0;const {user,biz}=await ctx();
 return <div><h1 className="mb-4 text-2xl font-bold">Paramètres</h1><div className={card+' max-w-lg space-y-2 text-sm'}><p><span className="text-mu">Email :</span> {user.email}</p><p><span className="text-mu">Entreprise :</span> {biz.name}</p>
 <h2 className="pt-3 font-semibold">Mes données (RGPD)</h2><a href="/app/export" className={btn2}>Exporter mes clients (CSV)</a>
 <form action={requestDeletion}><button className={btn2+' mt-2'}>Demander la suppression de mes données</button></form>{searchParams.ok&&<p className="text-brand">Demande enregistrée.</p>}</div></div>}
