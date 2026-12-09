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
