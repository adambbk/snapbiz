-- À exécuter UNE fois dans le SQL Editor de Supabase
alter table store_settings
 add column if not exists payment_mode text not null default 'checkout' check(payment_mode in('accounting','checkout')),
 add column if not exists accept_cash bool not null default true,
 add column if not exists accept_card bool not null default false,
 add column if not exists accept_crypto bool not null default false,
 add column if not exists crypto_network text,
 add column if not exists crypto_address text,
 add column if not exists stripe_account_id text,
 add column if not exists stripe_ready bool not null default false;
alter table orders add column if not exists public_token uuid not null default gen_random_uuid(), add column if not exists payment_reference text;
create unique index if not exists orders_token_idx on orders(public_token);

-- Colonnes sensibles (adresse crypto, compte Stripe) : invisibles pour le public
revoke select on store_settings from anon;
grant select(business_id,description,logo_url,banner_text,color,snapchat,telegram,snapchat_enabled,telegram_enabled,delivery_info,payment_mode,accept_cash,accept_card,accept_crypto) on store_settings to anon;
-- Le vendeur ne peut pas écrire lui-même les champs Stripe (gérés côté serveur)
revoke update on store_settings from authenticated;
grant update(description,logo_url,banner_text,color,snapchat,telegram,snapchat_enabled,telegram_enabled,delivery_info,payment_mode,accept_cash,accept_card,accept_crypto,crypto_network,crypto_address) on store_settings to authenticated;

drop function if exists request_order(text,text,text,uuid,int);
create function request_order(p_slug text,p_name text,p_handle text,p_product uuid,p_qty int,p_method text default null) returns table(o_number bigint,o_token uuid) language plpgsql security definer set search_path=public as $$
declare b uuid;pr products;c uuid;o uuid;n bigint;t uuid;u numeric;ss store_settings;m text;
begin
 if length(trim(p_name))<2 or length(trim(p_handle))<2 or p_qty<1 or p_qty>20 then raise exception 'données invalides'; end if;
 select id into b from businesses where slug=p_slug and status='active';
 select * into pr from products where id=p_product and business_id=b and visibility='published' and stock>0;
 if b is null or pr.id is null then raise exception 'produit indisponible'; end if;
 if pr.stock<p_qty then raise exception 'Stock insuffisant'; end if;
 select * into ss from store_settings where business_id=b;
 m:=null;
 if ss.payment_mode='checkout' then
  if p_method='cash' and ss.accept_cash then m:='cash';
  elsif p_method='card' and ss.accept_card and ss.stripe_ready then m:='card';
  elsif p_method='crypto' and ss.accept_crypto and ss.crypto_address is not null then m:='crypto';
  else raise exception 'moyen de paiement indisponible'; end if;
 end if;
 u:=pr.price-pr.discount;
 select id into c from customers where business_id=b and handle=trim(p_handle) limit 1;
 if c is null then insert into customers(business_id,name,handle) values(b,trim(p_name),trim(p_handle)) returning id into c; end if;
 insert into orders(business_id,customer_id,total,payment_method) values(b,c,u*p_qty,coalesce(m,'à définir')) returning orders.id,orders.number,orders.public_token into o,n,t;
 insert into order_items(business_id,order_id,product_id,name,unit_price,unit_cost,qty) values(b,o,pr.id,pr.name,u,pr.cost,p_qty);
 insert into order_events(business_id,order_id,label) values(b,o,'Demande reçue via la boutique'||coalesce(' ('||m||')',''));
 insert into notifications(business_id,type,body) values(b,'new_order','Nouvelle demande #'||n||' : '||pr.name||' ×'||p_qty);
 return query select n,t;
end $$;
grant execute on function request_order(text,text,text,uuid,int,text) to anon,authenticated;
