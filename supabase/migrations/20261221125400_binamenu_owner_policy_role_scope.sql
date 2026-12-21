alter policy "owner write categories" on public.categories to authenticated;
alter policy "owner write items" on public.menu_items to authenticated;
alter policy "owner write tables" on public.dining_tables to authenticated;
alter policy "owner update outlet" on public.outlets to authenticated;
alter policy "staff read company" on public.companies to authenticated;
alter policy "read own memberships" on public.memberships to authenticated;
alter policy "staff read orders" on public.orders to authenticated;
alter policy "staff update orders" on public.orders to authenticated;
alter policy "staff read order items" on public.order_items to authenticated;