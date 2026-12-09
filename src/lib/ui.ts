export const inp='w-full rounded-xl border border-line bg-[#0c120f] px-3 py-2.5 text-sm outline-none focus:border-brand';
export const btn='inline-block cursor-pointer rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-[#04120b] hover:brightness-110';
export const btn2='inline-block cursor-pointer rounded-xl border border-line px-3 py-2 text-sm hover:border-brand';
export const card='rounded-2xl border border-line bg-card p-5';
export const eur=(n:number)=>Number(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
export const ORDER_ST:Record<string,string>={pending:'En attente',confirmed:'Confirmée',preparing:'En préparation',shipped:'Expédiée',done:'Terminée',cancelled:'Annulée'};
export const CUST_ST:Record<string,string>={new:'Nouveau client',regular:'Client régulier',vip:'Client VIP',inactive:'Client inactif',follow:'À suivre'};
