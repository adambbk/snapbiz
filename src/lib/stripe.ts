import Stripe from 'stripe';
export const getStripe=()=>new Stripe(process.env.STRIPE_SECRET_KEY!);
export const site=()=>process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000';
