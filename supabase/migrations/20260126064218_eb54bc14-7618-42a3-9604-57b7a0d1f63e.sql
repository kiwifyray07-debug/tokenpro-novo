-- Block anonymous access to coupons table
-- This prevents competitors from scraping coupon codes

CREATE POLICY "Deny anonymous access to coupons" 
ON public.coupons 
FOR SELECT 
TO anon 
USING (false);

-- Also add policy for authenticated users to validate coupons (for checkout)
CREATE POLICY "Authenticated users can validate coupons" 
ON public.coupons 
FOR SELECT 
TO authenticated 
USING (is_active = true);