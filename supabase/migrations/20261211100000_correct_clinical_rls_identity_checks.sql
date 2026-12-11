-- SHIFA HEALTH — Correct UUID identity checks in clinical RLS policies.
-- Prepared on shifa/backend-sync only. Do not apply to production until
-- multi-role and cross-organization regression tests have passed.
--
-- patients.id and professionals.id are domain identifiers. They must not be
-- compared directly with auth.uid(), which identifies auth.users/user_profiles.
-- Existing helper functions resolve the domain record through user_id.

DROP POLICY IF EXISTS appointments_professional_update ON public.appointments;
CREATE POLICY appointments_professional_update
  ON public.appointments
  FOR UPDATE
  TO public
  USING (private.owns_professional_record(professional_id))
  WITH CHECK (private.owns_professional_record(professional_id));

DROP POLICY IF EXISTS lab_results_professional_insert ON public.lab_results;
CREATE POLICY lab_results_professional_insert
  ON public.lab_results
  FOR INSERT
  TO public
  WITH CHECK (
    private.owns_professional_record(professional_id)
    AND private.belongs_to_org(organization_id)
  );

DROP POLICY IF EXISTS lab_results_professional_update ON public.lab_results;
CREATE POLICY lab_results_professional_update
  ON public.lab_results
  FOR UPDATE
  TO public
  USING (
    private.owns_professional_record(professional_id)
    AND private.belongs_to_org(organization_id)
  )
  WITH CHECK (
    private.owns_professional_record(professional_id)
    AND private.belongs_to_org(organization_id)
  );

DROP POLICY IF EXISTS health_records_patient_insert ON public.health_records;
CREATE POLICY health_records_patient_insert
  ON public.health_records
  FOR INSERT
  TO public
  WITH CHECK (
    private.owns_patient_record(patient_id)
    AND professional_id IS NULL
  );

COMMENT ON POLICY appointments_professional_update ON public.appointments IS
  'Professional may update only appointments assigned to their own active professional record.';
COMMENT ON POLICY lab_results_professional_insert ON public.lab_results IS
  'Professional may insert results only under their own active professional record and an organization they belong to.';
COMMENT ON POLICY lab_results_professional_update ON public.lab_results IS
  'Professional may update results only under their own active professional record and an organization they belong to.';
COMMENT ON POLICY health_records_patient_insert ON public.health_records IS
  'Patient may add a personal health record only to the patient row linked to their authenticated account.';

-- Patient document ownership uses patients.id, not auth.uid().
DROP POLICY IF EXISTS patient_documents_owner_all ON public.patient_documents;
CREATE POLICY patient_documents_owner_all
  ON public.patient_documents
  FOR ALL
  TO public
  USING (private.owns_patient_record(patient_id))
  WITH CHECK (private.owns_patient_record(patient_id));

COMMENT ON POLICY patient_documents_owner_all ON public.patient_documents IS
  'Patient document owner is resolved through patients.user_id; patient_id is not an auth user UUID.';

-- Keep health-record updates inside an organization the actor is authorized
-- to manage after the update as well as before it.
DROP POLICY IF EXISTS health_records_update ON public.health_records;
CREATE POLICY health_records_update
  ON public.health_records
  FOR UPDATE
  TO public
  USING (
    private.belongs_to_org(organization_id)
    AND private.user_role() = ANY (ARRAY['professional'::text, 'org_admin'::text, 'platform_admin'::text])
  )
  WITH CHECK (
    private.belongs_to_org(organization_id)
    AND private.user_role() = ANY (ARRAY['professional'::text, 'org_admin'::text, 'platform_admin'::text])
  );

COMMENT ON POLICY health_records_update ON public.health_records IS
  'Organization-scoped health-record updates; authorization is rechecked on the resulting row.';
