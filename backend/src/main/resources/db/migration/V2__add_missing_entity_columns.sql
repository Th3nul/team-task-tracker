-- ==========================================
-- V2: Add missing profile and workspace fields
-- ==========================================

ALTER TABLE public.profiles
ADD COLUMN username TEXT;

ALTER TABLE public.profiles
ADD COLUMN avatar_url TEXT;

ALTER TABLE public.workspaces
ADD COLUMN description TEXT;
