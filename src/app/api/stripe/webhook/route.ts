import Stripe from 'stripe';import {NextResponse} from 'next/server';import {admin} from '@/lib/admin';import {getStripe} from '@/lib/stripe';
export async function POST(req:Request){
 const body=await req.text();let ev:Stripe.Event;
 try{ev=getStripe().webhooks.constructEvent(body,req.headers.get('stripe-signature')||'',process.env.STRIPE_WEBHOOK_SECRET!)}catch{return new NextResponse('signature invalide',{status:400})}
 if(ev.type=='checkout.session.completed'){const s=ev.data.object as Stripe.Checkout.Session;
  if(s.payment_status=='paid'&&s.metadata?.order_id){const sb=admin();
   const {data:o}=await sb.from('orders').select('id,number,business_id,payment_reference,payment_status').eq('id',s.metadata.order_id).maybeSingle();
   if(o&&o.payment_reference==s.id&&o.payment_status!='paid'){
    await sb.from('orders').update({payment_status:'paid'}).eq('id',o.id);
    await sb.from('order_events').insert({business_id:o.business_id,order_id:o.id,label:'Paiement par carte reçu (Stripe)'});
    await sb.from('notifications').insert({business_id:o.business_id,type:'payment',body:`Paiement carte reçu pour la commande #${o.number}`});}}}
 return NextResponse.json({received:true});}
