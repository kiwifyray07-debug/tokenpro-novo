-- Drop the restrictive deny policy that blocks all access
DROP POLICY IF EXISTS "Deny anonymous access to profiles" ON public.profiles;

-- The existing "Admins can view all profiles" policy should work now
-- Let's verify admins can see all profiles by ensuring the policy is permissive
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;

CREATE POLICY "Admins can view all profiles" 
ON public.profiles 
FOR SELECT 
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));