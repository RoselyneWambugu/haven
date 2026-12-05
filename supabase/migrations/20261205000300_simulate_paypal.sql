-- The test-number payment (simulate_payment) also accepts PayPal now, so the checkout can be tried end to end with a test number.
select private.patch_function('public.simulate_payment(uuid, text, text)'::regprocedure,
  '''mpesa'', ''card''\) then return private\.fail\(''method'', ''Choose M-Pesa or card\.''\)',
  '''mpesa'', ''card'', ''paypal'') then return private.fail(''method'', ''Choose M-Pesa, card or PayPal.'')', 'Choose M-Pesa, card or PayPal.');
