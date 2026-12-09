import {redirect} from 'next/navigation';import {createClient} from './supabase/server';
const slugify=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'boutique';
export async function ctx(){
 const sb=await createClient();
 const {data:{user}}=await sb.auth.getUser();
 if(!user)redirect('/connexion');
 const r=await sb.from('memberships').select('business_id').eq('user_id',user.id).limit(1).maybeSingle();
 if(r.error)throw new Error('memberships: '+r.error.message);
 let bid:string|null=r.data?.business_id??null;
 if(!bid){
  const name=user.user_metadata?.business_name||(user.email||'Mon business').split('@')[0];
  const c=await sb.rpc('ensure_business',{p_name:name,p_slug:slugify(name)+'-'+Math.random().toString(36).slice(2,6)});
  if(c.error)throw new Error('ensure_business: '+c.error.message+' (as-tu exécuté supabase/00_TOUT_EN_UN.sql ?)');
  bid=c.data as string;
  if(user.user_metadata?.payment_mode=='accounting')await sb.from('store_settings').update({payment_mode:'accounting'}).eq('business_id',bid);
 }
 const b=await sb.from('businesses').select('name,slug').eq('id',bid).maybeSingle();
 if(b.error||!b.data)throw new Error('businesses: '+(b.error?.message||'entreprise introuvable'));
 return {sb,user,bid:bid as string,biz:b.data as any};
}
