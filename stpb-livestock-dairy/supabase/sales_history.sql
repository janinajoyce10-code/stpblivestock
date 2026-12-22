-- Organization B presentation database only. Adds ordinary completed invoices.
-- Run the whole script in one SQL Editor tab. No changes to existing rows or schema.
begin;
set local time zone 'Asia/Manila';
do $seed$
declare
  org constant uuid := '11111111-1111-4111-8111-111111111111';
  marker constant text := 'STPB-PRESENTATION-HISTORY-V1';
  d date := (date_trunc('month',current_date) - interval '3 months')::date;
  n int; idx int; qty int; items int; ticket uuid; paid numeric;
  ts timestamptz; online boolean; delivery boolean; fee numeric; method text;
  buyer text; ref text; subtotal_value numeric; basket jsonb; p record;
begin
  perform pg_advisory_xact_lock(733194711);
  if not exists (select 1 from public.organizations where id=org and slug='stpb-livestock-dairy') then
    raise exception 'Expected Organization B was not found. Check the project.';
  end if;
  if exists(select 1 from public.sales_orders where organization_id=org and notes=marker) then
    raise notice 'History already loaded. No changes made.';
    return;
  end if;
  if exists (select 1 from pg_trigger where tgrelid in ('public.sales_orders'::regclass,
    'public.sales_order_items'::regclass,'public.order_fulfillments'::regclass)
    and not tgisinternal and tgenabled <> 'D' and (tgtype::int & 4) <> 0) then
    raise exception 'Review existing INSERT triggers before adding history. No data added.';
  end if;
  if not exists(select 1 from public.products where organization_id=org and not is_archived and unit_price>0) then
    raise exception 'No active priced products found for Organization B.';
  end if;
  while d < current_date loop
    n := 3 + floor(random()*4)::int + case when extract(isodow from d)>=6 then 2 else 0 end;
    for idx in 1..n loop
      ticket := gen_random_uuid();
      ref := 'INV-'||to_char(d,'YYYYMMDD')||'-'||lpad((700+idx)::text,4,'0');
      ts := d + time '07:00' + (idx-1+random()) * interval '85 minutes';
      online := case when idx=1 then false when idx=2 then true else random()<0.38 end;
      delivery := online and random()<0.55;
      fee := case when delivery then 65 else 0 end;
      method := case when online or random()<0.25 then 'GCash' else 'Cash' end;
      buyer := case when not online and random()<0.7 then 'Walk-in Counter Buyer' else
        (array['Hillside Kitchen','Meadow Market','Orchard Corner Cafe','Sunrise Food Hub',
               'Valley Pantry','Greenway Grill','Riverside Bistro','Harvest Canteen'])[1+floor(random()*8)::int] end;
      subtotal_value := 0;
      basket := '[]'::jsonb;
      items := 1 + floor(random()*3)::int;
      for p in select id,name,unit_price from public.products
          where organization_id=org and not is_archived and unit_price>0
          order by random() limit items loop
        qty := 1 + floor(random()*case when buyer='Walk-in Counter Buyer' then 3 else 12 end)::int;
        subtotal_value := subtotal_value + p.unit_price * qty;
        basket := basket || jsonb_build_array(jsonb_build_object('pid',p.id,'title',p.name,'units',qty,'price',p.unit_price));
      end loop;
      if subtotal_value<=0 then raise exception 'Empty basket'; end if;
      paid := subtotal_value+fee;
      insert into public.sales_orders(id,organization_id,invoice_number,customer_name,order_channel,
        fulfillment_type,delivery_address,pickup_schedule,delivery_fee,payment_method,amount_tendered,
        change_due,subtotal,discount,total_amount,payment_status,status,cashier_name,notes,sold_at,created_at)
      values(ticket,org,ref,buyer,case when online then 'online' else 'over_the_counter' end,
        case when delivery then 'delivery' when online then 'pickup_later' else 'counter_immediate' end,
        case when delivery then 'Market District, Davao City' else '' end,
        case when online and not delivery then to_char(ts+interval '45 minutes','YYYY-MM-DD HH24:MI') else '' end,
        fee,method,paid,0,subtotal_value,0,paid,'Paid','Completed',
        case when online then 'Online Store' else 'Counter POS' end,marker,ts,ts);
      insert into public.sales_order_items(order_id,product_id,product_name,quantity,unit_price,line_total)
        select ticket,pid,title,units,price,units*price
        from jsonb_to_recordset(basket) as x(pid uuid,title text,units int,price numeric);
      if online then
        insert into public.order_fulfillments(organization_id,order_id,fulfillment_type,driver_or_dock,
          dispatch_status,scheduled_at,completed_at,notes,updated_at)
        values(org,ticket,case when delivery then 'delivery' else 'pickup_later' end,
          case when delivery then 'Cold-Van #1' else 'Pickup counter' end,
          case when delivery then 'Delivered' else 'Picked Up' end,
          to_char(ts+interval '45 minutes','YYYY-MM-DD HH24:MI'),ts+interval '45 minutes',marker,ts+interval '45 minutes');
      end if;
    end loop;
    d := d+1;
  end loop;
end
$seed$;
commit;

select to_char(sold_at at time zone 'Asia/Manila','YYYY-MM') as month,
       order_channel,count(*) as invoices,sum(total_amount) as sales
from public.sales_orders where notes='STPB-PRESENTATION-HISTORY-V1'
and organization_id='11111111-1111-4111-8111-111111111111'
group by 1,2 order by 1,2;
