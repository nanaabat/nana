-- Second-reader identity so bands stick only after calibration (Esi law).

alter table public.esi_performance_reviews
  add column if not exists calibrated_by text;

alter table public.esi_performance_reviews
  drop constraint if exists esi_performance_reviews_calibrated_by_len;

alter table public.esi_performance_reviews
  add constraint esi_performance_reviews_calibrated_by_len check (
    calibrated_by is null or char_length(calibrated_by) between 3 and 200
  );

comment on column public.esi_performance_reviews.calibrated_by is
  'Second reader (founder/peer admin) who confirmed the band. Required when calibrated=true.';
