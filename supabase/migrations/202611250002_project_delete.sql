-- The existing own_projects policy limits deletion to the authenticated owner.
grant delete on public.projects to authenticated;
