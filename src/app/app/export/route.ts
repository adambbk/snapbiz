import {ctx} from '@/lib/ctx';
export async function GET(){const {sb,bid}=await ctx();const {data=[]}:any=await sb.from('customers').select('name,handle,contact,status,notes').eq('business_id',bid);
 const esc=(v:any)=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const csv='\ufeff'+['Nom;Pseudo;Contact;Statut;Notes',...data.map((c:any)=>[c.name,c.handle,c.contact,c.status,c.notes].map(esc).join(';'))].join('\n');
 return new Response(csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="clients.csv"'}});}
