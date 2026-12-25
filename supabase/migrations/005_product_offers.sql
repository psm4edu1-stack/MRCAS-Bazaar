-- The existing price remains the original price. Both dates are inclusive (IST).
ALTER TABLE public.products
  ADD COLUMN offer_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN offer_price numeric(10,2),
  ADD COLUMN offer_start_date date,
  ADD COLUMN offer_end_date date,
  ADD CONSTRAINT valid_product_offer CHECK (
    (NOT offer_enabled AND offer_price IS NULL AND offer_start_date IS NULL AND offer_end_date IS NULL)
    OR (product_type <> 'service' AND offer_price IS NOT NULL AND offer_price >= 0
        AND offer_price < price AND offer_start_date IS NOT NULL AND offer_end_date IS NOT NULL
        AND offer_start_date <= offer_end_date)
  );
