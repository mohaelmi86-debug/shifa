-- SHIFA HEALTH — Harden SECURITY DEFINER authorization helpers.
-- Prepared on the backend-sync branch; do not apply to production until the
-- migration is reviewed and clinical authorization regression tests pass.
--
-- These functions reference application objects with explicit schema names.
-- An empty search_path prevents shadow-object resolution in SECURITY DEFINER
-- execution without changing their signatures, grants, or authorization logic.

ALTER FUNCTION public.review_registration_request(uuid, text, text)
  SET search_path = '';

ALTER FUNCTION private.belongs_to_org(uuid)
  SET search_path = '';

ALTER FUNCTION private.can_access_consultation(uuid)
  SET search_path = '';

ALTER FUNCTION private.can_access_transfer(uuid)
  SET search_path = '';

ALTER FUNCTION private.clinical_scope_guard(uuid, uuid)
  SET search_path = '';

ALTER FUNCTION private.is_org_admin_for(uuid)
  SET search_path = '';

ALTER FUNCTION private.is_clinical_role()
  SET search_path = '';

ALTER FUNCTION private.is_org_admin()
  SET search_path = '';

ALTER FUNCTION private.professional_has_patient_consultation(uuid)
  SET search_path = '';

ALTER FUNCTION private.user_role()
  SET search_path = '';

ALTER FUNCTION private.is_platform_admin()
  SET search_path = '';

ALTER FUNCTION private.is_platform_admin_user()
  SET search_path = '';

ALTER FUNCTION private.org_admin_can_access_patient(uuid)
  SET search_path = '';

ALTER FUNCTION private.owns_patient_record(uuid)
  SET search_path = '';

ALTER FUNCTION private.owns_professional_record(uuid)
  SET search_path = '';

COMMENT ON FUNCTION public.review_registration_request(uuid, text, text) IS
  'Platform-admin-only registration review. SECURITY DEFINER with empty search_path; authorization enforced by private.is_platform_admin().';
