-- =====================================================================
-- SnapBiz : INSTALLATION COMPLÈTE EN UN SEUL FICHIER
-- Supabase > SQL Editor > New query > colle TOUT ce fichier > Run (une seule fois)
-- (regroupe schema + extra + update2 + update3 + correctifs/droits)
-- =====================================================================
-- 1) SCHEMA
-- SnapBiz : schéma + sécurité (à exécuter dans Supabase > SQL Editor)
create extension if not exists pgcrypto;

create table if not exists plans(code text primary key,max_products int,max_customers int,max_orders int);
insert into plans values('free',5,20,10),('starter',30,500,null),('pro',300,5000,null),('business',3000,50000,null)
 on conflict(code) do nothing;

create table if not exists businesses(id uuid primary key default gen_random_uuid(),name text not null,slug text unique not null check(slug ~ '^[a-z0-9-]{3,40}$'),status text not null default 'active' check(status in('active','suspended')),created_at timestamptz default now());
create table if not exists memberships(business_id uuid references businesses on delete cascade,user_id uuid references auth.users on delete cascade,role text not null default 'owner' check(role in('owner','admin','member')),primary key(business_id,user_id));
create table if not exists platform_admins(user_id uuid primary key references auth.users on delete cascade);
create table if not exists subscriptions(business_id uuid primary key references businesses on delete cascade,plan text not null default 'free' references plans,status text default 'active',stripe_customer_id text,stripe_subscription_id text,current_period_end timestamptz);
create table if not exists categories(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,name text not null,position int default 0);
create table if not exists products(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,category_id uuid references categories on delete set null,name text not null,description text,price numeric(10,2) not null check(price>=0),cost numeric(10,2) check(cost>=0),stock int not null default 0 check(stock>=0),image_url text,visibility text not null default 'published' check(visibility in('published','hidden','archived')),created_at timestamptz default now());
create table if not exists customers(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,name text not null,handle text,contact text,status text not null default 'new' check(status in('new','regular','vip','inactive','follow')),notes text,created_at timestamptz default now());
create table if not exists orders(id uuid primary key default gen_random_uuid(),number bigint generated always as identity,business_id uuid not null references businesses on delete cascade,customer_id uuid references customers on delete set null,status text not null default 'pending' check(status in('pending','confirmed','preparing','shipped','done','cancelled')),payment_status text not null default 'unpaid' check(payment_status in('unpaid','paid','refunded')),payment_method text,total numeric(10,2) not null default 0,delivery_address text,notes text,created_at timestamptz default now());
create table if not exists order_items(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,order_id uuid not null references orders on delete cascade,product_id uuid references products on delete set null,name text not null,unit_price numeric(10,2) not null,unit_cost numeric(10,2),qty int not null check(qty>0));
create table if not exists order_events(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,order_id uuid not null references orders on delete cascade,label text not null,created_at timestamptz default now());
create table if not exists inventory(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,product_id uuid not null references products on delete cascade,delta int not null,reason text,created_at timestamptz default now());
create table if not exists store_settings(business_id uuid primary key references businesses on delete cascade,description text,logo_url text,banner_text text,color text default '#16C784',snapchat text,telegram text,snapchat_enabled bool default true,telegram_enabled bool default true,delivery_info text);
create table if not exists reviews(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,author text not null,rating int not null check(rating between 1 and 5),body text,visible bool default false,created_at timestamptz default now());
create table if not exists notifications(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,type text,body text,read bool default false,created_at timestamptz default now());
create table if not exists automations(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,trigger text not null,enabled bool default true,unique(business_id,trigger));
create table if not exists reports(id uuid primary key default gen_random_uuid(),business_id uuid references businesses on delete cascade,reason text not null,status text default 'open',created_at timestamptz default now());
create table if not exists audit_logs(id bigserial primary key,business_id uuid,user_id uuid,action text not null,details jsonb,created_at timestamptz default now());
create index if not exists products_biz_idx on products(business_id);create index if not exists customers_biz_idx on customers(business_id);create index if not exists orders_biz_created_idx on orders(business_id,created_at);create index if not exists order_items_order_idx on order_items(order_id);

-- Helpers
create or replace function is_member(b uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from memberships where business_id=b and user_id=auth.uid()) $$;

-- RLS : isolation stricte par business_id
do $$ declare t text; begin
foreach t in array array['categories','products','customers','orders','order_items','order_events','inventory','store_settings','reviews','notifications','automations'] loop
 execute format('alter table %I enable row level security',t);
 execute format('drop policy if exists "%1$s_member" on %1$I',t);
 execute format('create policy "%1$s_member" on %1$I for all to authenticated using(is_member(business_id)) with check(is_member(business_id))',t);
end loop; end $$;
alter table businesses enable row level security;alter table memberships enable row level security;alter table subscriptions enable row level security;alter table plans enable row level security;alter table audit_logs enable row level security;alter table reports enable row level security;alter table platform_admins enable row level security;
drop policy if exists biz_read on businesses;
create policy biz_read on businesses for select using(status='active' or is_member(id));
drop policy if exists biz_upd on businesses;
create policy biz_upd on businesses for update to authenticated using(is_member(id));
drop policy if exists mem_read on memberships;
create policy mem_read on memberships for select to authenticated using(user_id=auth.uid());
drop policy if exists sub_read on subscriptions;
create policy sub_read on subscriptions for select to authenticated using(is_member(business_id));
drop policy if exists plans_read on plans;
create policy plans_read on plans for select using(true);
drop policy if exists audit_read on audit_logs;
create policy audit_read on audit_logs for select to authenticated using(is_member(business_id));
-- Lecture publique de la boutique (visiteurs sans compte)
drop policy if exists pub_products on products;
create policy pub_products on products for select to anon using(visibility='published');
drop policy if exists pub_settings on store_settings;
create policy pub_settings on store_settings for select to anon using(true);
drop policy if exists pub_reviews on reviews;
create policy pub_reviews on reviews for select to anon using(visible);
drop policy if exists pub_categories on categories;
create policy pub_categories on categories for select to anon using(true);

-- Quotas appliqués côté base (impossible à contourner depuis le navigateur)
create or replace function enforce_quota() returns trigger language plpgsql security definer set search_path=public as $$
declare p plans; n int; lim int;
begin
 select pl.* into p from subscriptions s join plans pl on pl.code=s.plan where s.business_id=new.business_id;
 if tg_table_name='products' then select count(*) into n from products where business_id=new.business_id and visibility<>'archived'; lim:=p.max_products;
 elsif tg_table_name='customers' then select count(*) into n from customers where business_id=new.business_id; lim:=p.max_customers;
 else select count(*) into n from orders where business_id=new.business_id and created_at>=date_trunc('month',now()); lim:=p.max_orders; end if;
 if lim is not null and n>=lim then raise exception 'Limite du plan atteinte (% max). Passe à un plan supérieur.',lim; end if;
 return new;
end $$;
drop trigger if exists q_products on products;
create trigger q_products before insert on products for each row execute function enforce_quota();
drop trigger if exists q_customers on customers;
create trigger q_customers before insert on customers for each row execute function enforce_quota();
drop trigger if exists q_orders on orders;
create trigger q_orders before insert on orders for each row execute function enforce_quota();

-- Création d'une entreprise (appelée à l'inscription)
create or replace function create_business(p_name text,p_slug text) returns uuid language plpgsql security definer set search_path=public as $$
declare b uuid;
begin
 if auth.uid() is null then raise exception 'non authentifié'; end if;
 insert into businesses(name,slug) values(p_name,p_slug) returning id into b;
 insert into memberships values(b,auth.uid(),'owner');
 insert into subscriptions(business_id) values(b);
 insert into store_settings(business_id,description) values(b,'Bienvenue sur ma boutique !');
 insert into automations(business_id,trigger) select b,unnest(array['new_order','order_confirmed','order_shipped','low_stock','unanswered','new_review']);
 insert into audit_logs(business_id,user_id,action) values(b,auth.uid(),'business_created');
 return b;
end $$;

-- Demande de commande depuis la boutique publique (visiteur anonyme)
drop function if exists request_order(text,text,text,uuid,int,text);
create or replace function request_order(p_slug text,p_name text,p_handle text,p_product uuid,p_qty int) returns bigint language plpgsql security definer set search_path=public as $$
declare b uuid;pr products;c uuid;o uuid;n bigint;
begin
 if length(trim(p_name))<2 or length(trim(p_handle))<2 or p_qty<1 or p_qty>20 then raise exception 'données invalides'; end if;
 select id into b from businesses where slug=p_slug and status='active';
 select * into pr from products where id=p_product and business_id=b and visibility='published' and stock>0;
 if b is null or pr.id is null then raise exception 'produit indisponible'; end if;
 select id into c from customers where business_id=b and handle=trim(p_handle) limit 1;
 if c is null then insert into customers(business_id,name,handle) values(b,trim(p_name),trim(p_handle)) returning id into c; end if;
 insert into orders(business_id,customer_id,total,payment_method) values(b,c,pr.price*p_qty,'à définir') returning id,number into o,n;
 insert into order_items(business_id,order_id,product_id,name,unit_price,unit_cost,qty) values(b,o,pr.id,pr.name,pr.price,pr.cost,p_qty);
 insert into order_events(business_id,order_id,label) values(b,o,'Demande reçue via la boutique');
 insert into notifications(business_id,type,body) values(b,'new_order','Nouvelle demande #'||n||' : '||pr.name||' ×'||p_qty);
 return n;
end $$;
grant execute on function request_order(text,text,text,uuid,int) to anon,authenticated;
grant execute on function create_business(text,text) to authenticated;
-- Pour devenir admin SnapBiz : insert into platform_admins values('<ton user id>');

-- 2) EXTRA (fonctions admin + avis)
-- À exécuter UNE fois dans le SQL Editor (après schema.sql)
create or replace function is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from platform_admins where user_id=auth.uid()) $$;
create or replace function admin_list() returns table(id uuid,name text,slug text,status text,plan text,orders bigint) language plpgsql security definer set search_path=public as $$
begin if not is_admin() then raise exception 'interdit'; end if;
 return query select b.id,b.name,b.slug,b.status,s.plan,(select count(*) from orders o where o.business_id=b.id) from businesses b left join subscriptions s on s.business_id=b.id order by b.created_at desc; end $$;
create or replace function admin_set_status(p_id uuid,p_status text) returns void language plpgsql security definer set search_path=public as $$
begin if not is_admin() then raise exception 'interdit'; end if;
 if p_status not in('active','suspended') then raise exception 'statut invalide'; end if;
 update businesses set status=p_status where id=p_id; insert into audit_logs(business_id,user_id,action,details) values(p_id,auth.uid(),'admin_status',jsonb_build_object('status',p_status)); end $$;
create or replace function admin_set_plan(p_id uuid,p_plan text) returns void language plpgsql security definer set search_path=public as $$
begin if not is_admin() then raise exception 'interdit'; end if;
 update subscriptions set plan=p_plan where business_id=p_id; insert into audit_logs(business_id,user_id,action,details) values(p_id,auth.uid(),'admin_plan',jsonb_build_object('plan',p_plan)); end $$;
-- Avis publics : déposés masqués, le vendeur décide de les afficher
create or replace function submit_review(p_slug text,p_author text,p_rating int,p_body text) returns void language plpgsql security definer set search_path=public as $$
declare b uuid;
begin select id into b from businesses where slug=p_slug and status='active';
 if b is null or length(trim(p_author))<2 or p_rating not between 1 and 5 or length(coalesce(p_body,''))>500 then raise exception 'avis invalide'; end if;
 insert into reviews(business_id,author,rating,body,visible) values(b,left(trim(p_author),60),p_rating,p_body,false);
 insert into notifications(business_id,type,body) values(b,'new_review','Nouvel avis de '||left(trim(p_author),60)); end $$;
revoke execute on function is_admin(),admin_list(),admin_set_status(uuid,text),admin_set_plan(uuid,text) from public,anon;
grant execute on function is_admin(),admin_list(),admin_set_status(uuid,text),admin_set_plan(uuid,text) to authenticated;
grant execute on function submit_review(text,text,int,text) to anon,authenticated;
-- Pour t'ajouter comme admin : insert into platform_admins select id from auth.users where email='TON_EMAIL';

-- 3) UPDATE 2 (stock, réductions, images)
-- À exécuter UNE fois dans le SQL Editor de Supabase
alter table products add column if not exists discount numeric(10,2) not null default 0 check(discount>=0);
alter table products drop constraint if exists products_discount_ok;
alter table products add constraint products_discount_ok check(discount<=price);

-- Stock mis à jour automatiquement à chaque commande
create or replace function apply_stock() returns trigger language plpgsql security definer set search_path=public as $$
declare s int; st text;
begin
 select status into st from orders where id=new.order_id;
 if st='cancelled' or new.product_id is null then return new; end if;
 update products set stock=stock-new.qty where id=new.product_id and stock>=new.qty returning stock into s;
 if s is null then raise exception 'Stock insuffisant pour %',new.name; end if;
 insert into inventory(business_id,product_id,delta,reason) values(new.business_id,new.product_id,-new.qty,'commande');
 return new;
end $$;
drop trigger if exists t_stock_items on order_items;
drop trigger if exists t_stock_items on order_items;
create trigger t_stock_items after insert on order_items for each row execute function apply_stock();

-- Annulation = stock remis ; réactivation = stock retiré à nouveau
create or replace function restock_on_status() returns trigger language plpgsql security definer set search_path=public as $$
declare r record; s int;
begin
 if new.status=old.status then return new; end if;
 if new.status='cancelled' then
  for r in select * from order_items where order_id=new.id and product_id is not null loop
   update products set stock=stock+r.qty where id=r.product_id;
   insert into inventory(business_id,product_id,delta,reason) values(r.business_id,r.product_id,r.qty,'annulation #'||new.number);
  end loop;
 elsif old.status='cancelled' then
  for r in select * from order_items where order_id=new.id and product_id is not null loop
   s:=null;
   update products set stock=stock-r.qty where id=r.product_id and stock>=r.qty returning stock into s;
   if s is null then raise exception 'Stock insuffisant pour réactiver la commande'; end if;
   insert into inventory(business_id,product_id,delta,reason) values(r.business_id,r.product_id,-r.qty,'réactivation #'||new.number);
  end loop;
 end if;
 return new;
end $$;
drop trigger if exists t_stock_status on orders;
create trigger t_stock_status after update of status on orders for each row execute function restock_on_status();

-- Demande de commande : prix après réduction + contrôle du stock
create or replace function request_order(p_slug text,p_name text,p_handle text,p_product uuid,p_qty int) returns bigint language plpgsql security definer set search_path=public as $$
declare b uuid;pr products;c uuid;o uuid;n bigint;u numeric;
begin
 if length(trim(p_name))<2 or length(trim(p_handle))<2 or p_qty<1 or p_qty>20 then raise exception 'données invalides'; end if;
 select id into b from businesses where slug=p_slug and status='active';
 select * into pr from products where id=p_product and business_id=b and visibility='published' and stock>0;
 if b is null or pr.id is null then raise exception 'produit indisponible'; end if;
 if pr.stock<p_qty then raise exception 'Stock insuffisant'; end if;
 u:=pr.price-pr.discount;
 select id into c from customers where business_id=b and handle=trim(p_handle) limit 1;
 if c is null then insert into customers(business_id,name,handle) values(b,trim(p_name),trim(p_handle)) returning id into c; end if;
 insert into orders(business_id,customer_id,total,payment_method) values(b,c,u*p_qty,'à définir') returning id,number into o,n;
 insert into order_items(business_id,order_id,product_id,name,unit_price,unit_cost,qty) values(b,o,pr.id,pr.name,u,pr.cost,p_qty);
 insert into order_events(business_id,order_id,label) values(b,o,'Demande reçue via la boutique');
 insert into notifications(business_id,type,body) values(b,'new_order','Nouvelle demande #'||n||' : '||pr.name||' ×'||p_qty);
 return n;
end $$;

-- Images (produits + photo de profil) : bucket public, écriture limitée à son entreprise
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('images','images',true,2097152,array['image/jpeg','image/png','image/webp'])
 on conflict(id) do update set public=true,file_size_limit=2097152,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists img_read on storage.objects;drop policy if exists img_insert on storage.objects;drop policy if exists img_update on storage.objects;drop policy if exists img_delete on storage.objects;
create policy img_read on storage.objects for select to anon,authenticated using(bucket_id='images');
create policy img_insert on storage.objects for insert to authenticated with check(bucket_id='images' and is_member(((storage.foldername(name))[1])::uuid));
create policy img_update on storage.objects for update to authenticated using(bucket_id='images' and is_member(((storage.foldername(name))[1])::uuid));
create policy img_delete on storage.objects for delete to authenticated using(bucket_id='images' and is_member(((storage.foldername(name))[1])::uuid));

-- 4) UPDATE 3 (paiements)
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
create or replace function request_order(p_slug text,p_name text,p_handle text,p_product uuid,p_qty int,p_method text default null) returns table(o_number bigint,o_token uuid) language plpgsql security definer set search_path=public as $$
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

-- =====================================================================
-- 5) CORRECTIFS + DROITS (remplace la section « Dépannage » du README)
-- =====================================================================

-- Création de boutique SANS doublon : même si deux pages la demandent en même temps
-- (au 1er login le layout et la page appellent le serveur en parallèle), une seule boutique est créée.
create or replace function ensure_business(p_name text,p_slug text) returns uuid language plpgsql security definer set search_path=public as $$
declare b uuid;
begin
 if auth.uid() is null then raise exception 'non authentifié'; end if;
 perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
 select business_id into b from memberships where user_id=auth.uid() order by business_id limit 1;
 if b is not null then return b; end if;
 return create_business(p_name,p_slug);
end $$;
revoke execute on function create_business(text,text) from public,anon;
revoke execute on function ensure_business(text,text) from public,anon;
grant execute on function ensure_business(text,text) to authenticated;

-- Droits explicites (indispensables sur les projets Supabase récents : sinon « permission denied for table … »)
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- Lecture publique de la boutique (visiteurs sans compte)
grant select on businesses, categories, reviews, plans to anon;
-- Produits : le public voit tout SAUF le prix d'achat (cost)
grant select(id,business_id,category_id,name,description,price,discount,stock,image_url,visibility,created_at) on products to anon;
grant select(business_id,description,logo_url,banner_text,color,snapchat,telegram,snapchat_enabled,telegram_enabled,delivery_info,payment_mode,accept_cash,accept_card,accept_crypto) on store_settings to anon;
-- Le vendeur ne modifie que ce qui lui appartient (pas le statut « suspendu », pas les champs Stripe, pas les plans)
revoke update on businesses from authenticated;
grant update(name) on businesses to authenticated;
revoke update on store_settings from authenticated;
grant update(description,logo_url,banner_text,color,snapchat,telegram,snapchat_enabled,telegram_enabled,delivery_info,payment_mode,accept_cash,accept_card,accept_crypto,crypto_network,crypto_address) on store_settings to authenticated;
revoke insert, update, delete on plans, subscriptions, audit_logs, platform_admins from authenticated;
revoke select on platform_admins from authenticated;

-- Fin. Pour devenir admin SnapBiz (après t'être inscrit) :
-- insert into platform_admins select id from auth.users where email='TON_EMAIL';
