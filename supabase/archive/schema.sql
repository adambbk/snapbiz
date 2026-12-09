-- SnapBiz : schéma + sécurité (à exécuter dans Supabase > SQL Editor)
create extension if not exists pgcrypto;

create table plans(code text primary key,max_products int,max_customers int,max_orders int);
insert into plans values('free',5,20,10),('starter',30,500,null),('pro',300,5000,null),('business',3000,50000,null);

create table businesses(id uuid primary key default gen_random_uuid(),name text not null,slug text unique not null check(slug ~ '^[a-z0-9-]{3,40}$'),status text not null default 'active' check(status in('active','suspended')),created_at timestamptz default now());
create table memberships(business_id uuid references businesses on delete cascade,user_id uuid references auth.users on delete cascade,role text not null default 'owner' check(role in('owner','admin','member')),primary key(business_id,user_id));
create table platform_admins(user_id uuid primary key references auth.users on delete cascade);
create table subscriptions(business_id uuid primary key references businesses on delete cascade,plan text not null default 'free' references plans,status text default 'active',stripe_customer_id text,stripe_subscription_id text,current_period_end timestamptz);
create table categories(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,name text not null,position int default 0);
create table products(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,category_id uuid references categories on delete set null,name text not null,description text,price numeric(10,2) not null check(price>=0),cost numeric(10,2) check(cost>=0),stock int not null default 0 check(stock>=0),image_url text,visibility text not null default 'published' check(visibility in('published','hidden','archived')),created_at timestamptz default now());
create table customers(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,name text not null,handle text,contact text,status text not null default 'new' check(status in('new','regular','vip','inactive','follow')),notes text,created_at timestamptz default now());
create table orders(id uuid primary key default gen_random_uuid(),number bigint generated always as identity,business_id uuid not null references businesses on delete cascade,customer_id uuid references customers on delete set null,status text not null default 'pending' check(status in('pending','confirmed','preparing','shipped','done','cancelled')),payment_status text not null default 'unpaid' check(payment_status in('unpaid','paid','refunded')),payment_method text,total numeric(10,2) not null default 0,delivery_address text,notes text,created_at timestamptz default now());
create table order_items(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,order_id uuid not null references orders on delete cascade,product_id uuid references products on delete set null,name text not null,unit_price numeric(10,2) not null,unit_cost numeric(10,2),qty int not null check(qty>0));
create table order_events(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,order_id uuid not null references orders on delete cascade,label text not null,created_at timestamptz default now());
create table inventory(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,product_id uuid not null references products on delete cascade,delta int not null,reason text,created_at timestamptz default now());
create table store_settings(business_id uuid primary key references businesses on delete cascade,description text,logo_url text,banner_text text,color text default '#16C784',snapchat text,telegram text,snapchat_enabled bool default true,telegram_enabled bool default true,delivery_info text);
create table reviews(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,author text not null,rating int not null check(rating between 1 and 5),body text,visible bool default false,created_at timestamptz default now());
create table notifications(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,type text,body text,read bool default false,created_at timestamptz default now());
create table automations(id uuid primary key default gen_random_uuid(),business_id uuid not null references businesses on delete cascade,trigger text not null,enabled bool default true,unique(business_id,trigger));
create table reports(id uuid primary key default gen_random_uuid(),business_id uuid references businesses on delete cascade,reason text not null,status text default 'open',created_at timestamptz default now());
create table audit_logs(id bigserial primary key,business_id uuid,user_id uuid,action text not null,details jsonb,created_at timestamptz default now());
create index on products(business_id);create index on customers(business_id);create index on orders(business_id,created_at);create index on order_items(order_id);

-- Helpers
create function is_member(b uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from memberships where business_id=b and user_id=auth.uid()) $$;

-- RLS : isolation stricte par business_id
do $$ declare t text; begin
foreach t in array array['categories','products','customers','orders','order_items','order_events','inventory','store_settings','reviews','notifications','automations'] loop
 execute format('alter table %I enable row level security',t);
 execute format('create policy "%1$s_member" on %1$I for all to authenticated using(is_member(business_id)) with check(is_member(business_id))',t);
end loop; end $$;
alter table businesses enable row level security;alter table memberships enable row level security;alter table subscriptions enable row level security;alter table plans enable row level security;alter table audit_logs enable row level security;alter table reports enable row level security;alter table platform_admins enable row level security;
create policy biz_read on businesses for select using(status='active' or is_member(id));
create policy biz_upd on businesses for update to authenticated using(is_member(id));
create policy mem_read on memberships for select to authenticated using(user_id=auth.uid());
create policy sub_read on subscriptions for select to authenticated using(is_member(business_id));
create policy plans_read on plans for select using(true);
create policy audit_read on audit_logs for select to authenticated using(is_member(business_id));
-- Lecture publique de la boutique (visiteurs sans compte)
create policy pub_products on products for select to anon using(visibility='published');
create policy pub_settings on store_settings for select to anon using(true);
create policy pub_reviews on reviews for select to anon using(visible);
create policy pub_categories on categories for select to anon using(true);

-- Quotas appliqués côté base (impossible à contourner depuis le navigateur)
create function enforce_quota() returns trigger language plpgsql security definer set search_path=public as $$
declare p plans; n int; lim int;
begin
 select pl.* into p from subscriptions s join plans pl on pl.code=s.plan where s.business_id=new.business_id;
 if tg_table_name='products' then select count(*) into n from products where business_id=new.business_id and visibility<>'archived'; lim:=p.max_products;
 elsif tg_table_name='customers' then select count(*) into n from customers where business_id=new.business_id; lim:=p.max_customers;
 else select count(*) into n from orders where business_id=new.business_id and created_at>=date_trunc('month',now()); lim:=p.max_orders; end if;
 if lim is not null and n>=lim then raise exception 'Limite du plan atteinte (% max). Passe à un plan supérieur.',lim; end if;
 return new;
end $$;
create trigger q_products before insert on products for each row execute function enforce_quota();
create trigger q_customers before insert on customers for each row execute function enforce_quota();
create trigger q_orders before insert on orders for each row execute function enforce_quota();

-- Création d'une entreprise (appelée à l'inscription)
create function create_business(p_name text,p_slug text) returns uuid language plpgsql security definer set search_path=public as $$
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
create function request_order(p_slug text,p_name text,p_handle text,p_product uuid,p_qty int) returns bigint language plpgsql security definer set search_path=public as $$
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
grant execute on function request_order to anon,authenticated;
grant execute on function create_business to authenticated;
-- Pour devenir admin SnapBiz : insert into platform_admins values('<ton user id>');
