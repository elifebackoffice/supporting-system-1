ALTER TABLE public.job_private_details
  ADD COLUMN contacts jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.job_private_details
SET contacts = jsonb_build_array(
  jsonb_build_object(
    'name', contact_person_name,
    'phone', contact_phone_number
  )
)
WHERE jsonb_array_length(contacts) = 0;

ALTER TABLE public.job_private_details
  ADD CONSTRAINT job_private_details_contacts_is_array
  CHECK (jsonb_typeof(contacts) = 'array');