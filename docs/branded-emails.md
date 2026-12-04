# Branded emails from civitasus.com

Right now sign-up and password emails come from Supabase's shared sender and use its plain default text. Supabase also caps that shared sender at a few emails per hour, so a busy sign-up day can silently drop confirmation emails. This guide moves them to `hello@civitasus.com` with Civitas styling.

About 20 minutes of clicking, plus DNS wait time. Nothing in the app's code changes.

## 1. Create a Resend account and add the domain

1. Sign up at https://resend.com (the free tier covers this volume).
2. **Domains → Add domain** → enter `civitasus.com`.
   - Region: **us-east-1**, the same region as the Supabase project.
3. Resend shows a few DNS records (an MX record, a TXT/SPF record, and a DKIM TXT record, usually on a `send` subdomain). Leave this tab open.

## 2. Add the DNS records at Namecheap

1. Namecheap → **Domain List** → `civitasus.com` → **Manage** → **Advanced DNS**.
2. Add each record Resend listed, exactly as shown. Namecheap adds `.civitasus.com` to the host by itself, so for a host of `send.civitasus.com` enter just `send`.
3. Don't touch the existing Vercel records (the `A` / `CNAME` records for `@` and `www`).
4. Back in Resend, click **Verify**. It can take anywhere from a few minutes to a few hours.

Recommended: also add a DMARC record so Gmail trusts the mail:
`TXT` · host `_dmarc` · value `v=DMARC1; p=none; rua=mailto:hello@civitasus.com`

## 3. Create an API key

Resend → **API Keys → Create** → permission **Sending access**, domain `civitasus.com`. Copy the key. You'll only see it once.

## 4. Point Supabase at Resend

Supabase project `mhcupdxtgvhmxnddshhd` → **Authentication** → (under Notifications) **Email** → **SMTP Settings** → enable custom SMTP:

| Field | Value |
|---|---|
| Sender email | `hello@civitasus.com` |
| Sender name | `Civitas` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | the API key from step 3 |

Save. (Values from Resend's Supabase guide: https://resend.com/docs/send-with-supabase-smtp)

After this, raise the email rate limit under **Authentication → Rate Limits** (for example 30/hour). The default is very low.

## 5. Paste in the branded templates

Supabase → **Authentication** → **Email** → **Templates**. For each one, paste the matching file from `supabase/email-templates/` into the body and set the subject:

| Supabase template | File | Subject |
|---|---|---|
| Confirm signup | `confirm-signup.html` | Confirm your Civitas account |
| Reset password | `reset-password.html` | Reset your Civitas password |
| Magic link | `magic-link.html` | Your Civitas sign-in link |
| Change email address | `change-email.html` | Confirm your new Civitas email |
| Invite user | `invite.html` | You're invited to Civitas |

The `{{ .ConfirmationURL }}`, `{{ .Email }}` and `{{ .NewEmail }}` placeholders are Supabase's own. Leave them as they are.

## 6. Test

1. Sign up on civitasus.com with a throwaway address (a Gmail `+alias` works) and check that the email arrives from `Civitas <hello@civitasus.com>`.
2. In Gmail, open **⋮ → Show original** and confirm SPF, DKIM and DMARC all say **PASS**.
3. Use "Forgot password" on that account and check the reset email too.
