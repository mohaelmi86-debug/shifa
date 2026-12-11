-- SHIFA HEALTH — Prevent reassignment of transfer scope by ordinary members.
-- Prepared on shifa/backend-sync. Not applied to production.
--
-- RLS authorizes access to a transfer, but does not by itself make its
-- patient/source/destination identifiers immutable during an UPDATE.
-- Only a platform administrator may correct these routing identifiers.

CREATE OR REPLACE FUNCTION private.guard_patient_transfer_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT private.is_platform_admin()
     AND (
       NEW.patient_id IS DISTINCT FROM OLD.patient_id
       OR NEW.from_organization_id IS DISTINCT FROM OLD.from_organization_id
       OR NEW.to_organization_id IS DISTINCT FROM OLD.to_organization_id
       OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     )
  THEN
    RAISE EXCEPTION 'Transfer patient and organization scope cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.guard_patient_transfer_scope() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.guard_patient_transfer_scope() FROM authenticated;

DROP TRIGGER IF EXISTS guard_patient_transfer_scope
  ON public.patient_transfers;

CREATE TRIGGER guard_patient_transfer_scope
  BEFORE UPDATE ON public.patient_transfers
  FOR EACH ROW
  EXECUTE FUNCTION private.guard_patient_transfer_scope();

COMMENT ON FUNCTION private.guard_patient_transfer_scope() IS
  'Blocks non-platform-admin changes to patient and organization routing identifiers on patient transfers.';
