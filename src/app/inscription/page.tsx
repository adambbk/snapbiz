'use client';
import {useState} from 'react';import {useRouter} from 'next/navigation';import Link from 'next/link';
import {createClient} from '@/lib/supabase/client';import {btn,inp,card} from '@/lib/ui';
export default function Page(){
 const signup=true;const r=useRouter();const [msg,setMsg]=useState('');
 async function go(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);const sb=createClient();const email=f.get('email') as string,password=f.get('password') as string;
  const res=signup?await sb.auth.signUp({email,password,options:{data:{business_name:f.get('biz'),payment_mode:f.get('mode')}}}):await sb.auth.signInWithPassword({email,password});
  if(res.error)return setMsg(res.error.message);
  if(signup&&!res.data.session)return setMsg('Compte créé. Confirme ton email puis connecte-toi.');
  r.push('/app/dashboard');r.refresh();}
 return <main className="grid min-h-screen place-items-center p-4"><form onSubmit={go} className={card+' w-full max-w-sm space-y-3'}><Link href="/" className="text-xl font-bold">Snap<span className="text-brand">Biz</span></Link><h1 className="text-lg font-semibold">Créer mon compte</h1>
 {signup&&<input name="biz" required minLength={3} placeholder="Nom de ton business" className={inp}/>}
 {signup&&<div className="space-y-2 text-sm"><label className="flex gap-2 rounded-xl border border-line p-3"><input type="radio" name="mode" value="checkout" defaultChecked/><span><b>Boutique avec paiement</b><br/><span className="text-mu">Espèces, carte, crypto</span></span></label><label className="flex gap-2 rounded-xl border border-line p-3"><input type="radio" name="mode" value="accounting"/><span><b>Dashboard / comptabilité seulement</b><br/><span className="text-mu">Pas de paiement en ligne</span></span></label></div>}
 <input name="email" type="email" required placeholder="Email" className={inp}/><input name="password" type="password" required minLength={8} placeholder="Mot de passe (8+)" className={inp}/>
 {msg&&<p className="text-sm text-amber-400">{msg}</p>}<button className={btn+' w-full'}>Continuer</button>
 <p className="text-center text-sm text-mu">{signup?<Link href="/connexion">Déjà inscrit ?</Link>:<Link href="/inscription">Créer un compte</Link>}</p></form></main>}
