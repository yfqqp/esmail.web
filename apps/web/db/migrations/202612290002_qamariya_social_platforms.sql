ALTER TABLE qamariya_social_links
  DROP CONSTRAINT IF EXISTS qamariya_social_links_platform_check;

ALTER TABLE qamariya_social_links
  ADD CONSTRAINT qamariya_social_links_platform_check
  CHECK (platform IN ('github','instagram','linkedin','telegram','youtube','x','tiktok','vk','tellonym','website','other'));
