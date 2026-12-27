-- Server-side RPC for SMS forwarder webhook ingestion.
-- Validates the hashed device token against non-revoked sms_devices rows
-- without requiring a service-role key or a Supabase user JWT, while keeping
-- RLS and anon table revocations intact.

create or replace function public.ingest_sms_webhook(
  p_token_hash text,
  p_sender text,
  p_amount numeric,
  p_transaction_type text,
  p_merchant text,
  p_transaction_date timestamptz,
  p_reference_id text,
  p_account_identifier text,
  p_fingerprint text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device record;
  v_now timestamptz := now();
  v_processed boolean := false;
  v_duplicate boolean := false;
begin
  select id, user_id, revoked_at
  into v_device
  from public.sms_devices
  where token_hash = p_token_hash
  limit 1;

  if not found or v_device.revoked_at is not null then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DEVICE');
  end if;

  if p_transaction_type is not null
     and p_transaction_type <> 'unknown'
     and p_amount is not null then
    begin
      insert into public.sms_transactions (
        user_id,
        device_id,
        sender,
        amount,
        transaction_type,
        merchant,
        transaction_date,
        reference_id,
        account_identifier,
        fingerprint
      )
      values (
        v_device.user_id,
        v_device.id,
        p_sender,
        p_amount,
        p_transaction_type,
        p_merchant,
        p_transaction_date,
        p_reference_id,
        p_account_identifier,
        p_fingerprint
      );
      v_processed := true;
    exception
      when unique_violation then
        v_duplicate := true;
    end;
  end if;

  update public.sms_devices
  set
    last_received_at = v_now,
    last_processed_at = case when v_processed then v_now else last_processed_at end
  where id = v_device.id;

  return jsonb_build_object(
    'ok', true,
    'processed', v_processed,
    'duplicate', v_duplicate
  );
end;
$$;

revoke all on function public.ingest_sms_webhook(
  text, text, numeric, text, text, timestamptz, text, text, text
) from public;

grant execute on function public.ingest_sms_webhook(
  text, text, numeric, text, text, timestamptz, text, text, text
) to anon, authenticated;
