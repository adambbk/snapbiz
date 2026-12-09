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
