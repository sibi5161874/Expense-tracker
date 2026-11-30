-- Enforce that foreign keys pointing to accounts and categories belong to the same user_id as the record.
-- Prevents cross-tenant denial-of-service where referencing another user's account prevents deletion.

create or replace function public.validate_transaction_account_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.from_account_id is not null then
    if not exists (select 1 from public.accounts where id = new.from_account_id and user_id = new.user_id) then
      raise exception 'Permission denied: from_account_id must belong to the same user';
    end if;
  end if;

  if new.to_account_id is not null then
    if not exists (select 1 from public.accounts where id = new.to_account_id and user_id = new.user_id) then
      raise exception 'Permission denied: to_account_id must belong to the same user';
    end if;
  end if;

  if new.category_id is not null then
    if not exists (select 1 from public.categories where id = new.category_id and user_id = new.user_id) then
      raise exception 'Permission denied: category_id must belong to the same user';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_transaction_account_ownership on public.transactions;
create trigger trg_validate_transaction_account_ownership
  before insert or update on public.transactions
  for each row execute function public.validate_transaction_account_ownership();

create or replace function public.validate_investment_account_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.linked_account_id is not null then
    if not exists (select 1 from public.accounts where id = new.linked_account_id and user_id = new.user_id) then
      raise exception 'Permission denied: linked_account_id must belong to the same user';
    end if;
  end if;

  if new.account_id is not null then
    if not exists (select 1 from public.accounts where id = new.account_id and user_id = new.user_id) then
      raise exception 'Permission denied: account_id must belong to the same user';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_investment_account_ownership on public.investment_log;
create trigger trg_validate_investment_account_ownership
  before insert or update on public.investment_log
  for each row execute function public.validate_investment_account_ownership();

create or replace function public.validate_cashbook_account_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.account_used_id is not null then
    if not exists (select 1 from public.accounts where id = new.account_used_id and user_id = new.user_id) then
      raise exception 'Permission denied: account_used_id must belong to the same user';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_cashbook_account_ownership on public.cashbook;
create trigger trg_validate_cashbook_account_ownership
  before insert or update on public.cashbook
  for each row execute function public.validate_cashbook_account_ownership();
