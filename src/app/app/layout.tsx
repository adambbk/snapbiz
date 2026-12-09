import Link from 'next/link';import {ctx} from '@/lib/ctx';import {signOut} from './actions';
const N=[['dashboard','📊 Tableau de bord'],['clients','👥 Clients'],['commandes','🧾 Commandes'],['produits','📦 Produits'],['stock','📉 Stock'],['boutique','🛍️ Boutique'],['paiements','💰 Paiements'],['avis','⭐ Avis'],['statistiques','📈 Statistiques'],['automatisations','🔔 Automatisations'],['abonnement','💳 Abonnement'],['parametres','⚙️ Paramètres']];
export default async function L({children}:{children:React.ReactNode}){const {sb,biz}=await ctx();const {data:adm}=await sb.rpc('is_admin');
 return <div className="flex min-h-screen"><aside className="fixed inset-y-0 w-56 overflow-y-auto border-r border-line bg-[#0a0f0d] p-4 max-md:hidden"><b className="mb-6 block px-2 text-xl">Snap<span className="text-brand">Biz</span></b>
 {N.map(([h,l])=><Link key={h} href={`/app/${h}`} className="mb-1 block rounded-xl px-3 py-2 text-sm text-mu hover:bg-brand/10 hover:text-brand">{l}</Link>)}
 <a href={`/b/${biz.slug}`} target="_blank" className="mt-3 block px-3 py-2 text-sm text-brand">Ma boutique publique ↗</a>
 {adm&&<Link href="/admin" className="block px-3 py-2 text-sm text-amber-400">🛡️ Administration</Link>}
 <form action={signOut}><button className="mt-4 px-3 text-sm text-mu">Déconnexion</button></form></aside>
 <main className="min-w-0 flex-1 p-6 md:ml-56"><nav className="mb-4 flex flex-wrap gap-3 text-sm md:hidden">{N.map(([h,l])=><Link key={h} href={`/app/${h}`}>{l.split(' ')[0]}</Link>)}</nav>{children}</main></div>}
