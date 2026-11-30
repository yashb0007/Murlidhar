# 13. External Integrations

## 13.1 Meta WhatsApp Business Cloud API
- **Sender Identity:** Use a dedicated WhatsApp Cloud API number—never send automated blasts from `+91 95618 45472`.
- **Approved Template Example (`murlidhar_winback_21d`):**
  > *"Namaste {{1}}! It's been 3 weeks since your last visit to Murlidhar Taste Of Indore. Show this message at the counter this week for ₹50 off on any Thali or Main Course (min bill ₹150). Call +91 95618 45472 for takeaway."*
- **Guardrails:** Only send to `opt_in_whatsapp = true` AND `visit_count >= 2`; enforce 30-day `cooldown_until`; cap at 25 messages/day.

## 13.2 Google Maps & Review Flow
- **Shop Listing URL:** `https://share.google/CcPtltjmIQ6ZlYMM4`
- **Policy Compliance:** Unlock the 5th-stamp ₹50 reward unconditionally on approval. Display the Google Maps review button separately on `/card` so rewards are never gated behind reviews.

## 13.3 Click-to-Call Takeaway
- Wire `tel:+919561845472` into the menu header and stamp card footer for direct phone orders.
