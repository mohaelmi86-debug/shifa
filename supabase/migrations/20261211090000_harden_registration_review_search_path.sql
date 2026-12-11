-- SHIFA HEALTH — Harden registration approval SECURITY DEFINER function.
-- This migration is prepared for review and must be applied only after the
-- deployment window and regression checks are approved.
--
-- Every application object referenced by this function is schema-qualified
-- (public.*, private.*, auth.*). An empty search_path prevents object shadowing
-- while preserving the existing authenticated-role EXECUTE grant and the
-- in-function private.is_platform_admin() authorization check.
ALTER FUNCTION public.review_registration_request(uuid, text, text)
  SET search_path = '';

COMMENT ON FUNCTION public.review_registration_request(uuid, text, text) IS
  'Platform-admin-only registration review. SECURITY DEFINER with empty search_path; authorization enforced by private.is_platform_admin().';
