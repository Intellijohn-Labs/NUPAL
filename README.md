# Nupal Ayurveda – website and admin panel

Online store, doctor consultation booking and admin panel for Nupal Ayurveda, Kochi.

**This guide is for the server team.** It explains how to host the site on the Leadsndeals VPS. Follow the steps in order.

## 1. What you are hosting

It is **one Node.js app**. The website, the admin panel (`/admin`) and the APIs all run together on one port. There is no separate backend, and no PHP, WordPress or MySQL.

```
Visitor → Cloudflare → Nginx (80/443) → Next.js app (127.0.0.1:3040, PM2) → PostgreSQL
                              └→ /uploads/  (photos, video and PDF on the server disk)
```

| Part | Technology |
| --- | --- |
| App | Next.js 15, React 19, TypeScript |
| Runtime | Node.js 22 |
| Database | PostgreSQL 16 or 17, through Prisma 6. Supabase is **not** needed on the server |
| Files | `uploads/` folder inside the app folder |

Today the site runs on Vercel, with its database and files on Supabase. Both move to the VPS. The database is about 2 MB and the files about 33 MB.

## 2. What the server admin (root) does once

| Item | Value |
| --- | --- |
| Linux user | `nupal`, SSH login by key only |
| App folder | `/home/nupal/NUPAL` |
| Port | `3040`, listening on 127.0.0.1 only. Tell us if it is taken |
| Database | name `nupal`, owner `nupal`, on the server's own PostgreSQL |
| Free space | At least 3 GB disk. Keep swap on: the build needs extra memory |

```bash
sudo adduser --disabled-password --gecos "" nupal      # then add our public key to /home/nupal/.ssh/authorized_keys
sudo -u postgres createuser --pwprompt nupal           # make the password with: openssl rand -hex 24
sudo -u postgres createdb --owner=nupal nupal
```

Send us the database password privately. **Never by GitHub, email or WhatsApp.** Port 5432 must stay closed to the internet.

## 3. Set up the app (user `nupal`)

### Step 1: Get the code

The repository is private. Create a read-only key and add its **public** part to GitHub as a deploy key.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
git clone git@github.com:Intellijohn-Labs/NUPAL.git ~/NUPAL
cd ~/NUPAL
npm ci
```

Use plain `npm ci`, **not** `--omit=dev`: the build needs those packages.

### Step 2: Settings

```bash
cp .env.example .env && chmod 600 .env && nano .env
```

| Setting | Value on the VPS |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The address of this copy, without a `/` at the end |
| `DATABASE_URL`, `DIRECT_URL` | `postgresql://nupal:PASSWORD@localhost:5432/nupal?schema=public` (both the same) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | **Leave empty.** Uploads are then saved in `uploads/` |
| `AUTH_SECRET` | From Leadsndeals |
| `PAYU_*`, `SHIPROCKET_*`, `SMTP_*`, `GOOGLE_*` | From Leadsndeals |

> **On the test copy, leave the PayU, Shiprocket, SMTP and Google values empty.** This stops real payments, shipments and emails while testing. Add them on switch day.

### Step 3: Copy the database and files

Make a second file, `.env.source`, with the **old** Supabase values. It is only read from, and Git ignores it.

```
SOURCE_DATABASE_URL="..."          # Supabase, port 5432
SUPABASE_URL="..."
SUPABASE_SERVICE_ROLE_KEY="..."
SUPABASE_BUCKET="nupal"
```

```bash
chmod 600 .env.source
npx prisma db push                               # creates the empty tables
node scripts/copy-to-own-server.mjs files        # downloads all photos, videos and PDFs
node scripts/copy-to-own-server.mjs db           # copies every row
node scripts/copy-to-own-server.mjs check        # must end with: ALL GOOD
```

The script never changes Supabase, and stops if the new database already has data. It also changes the photo links to `/uploads/...` and carries on the order numbers.

### Step 4: Build and start

The build needs about 1.1 GB of memory for 2–3 minutes. Other live sites share this server, so run it with a limit:

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
systemd-run --user --wait --pipe --collect -p MemoryMax=1200M -p MemorySwapMax=400M -p CPUQuota=120% -p Nice=15 \
  -p WorkingDirectory=$HOME/NUPAL -E PATH=$PATH -E NODE_OPTIONS=--max-old-space-size=1000 npm run build
```

```bash
pm2 start npm --name nupal -- start -- -H 127.0.0.1 -p 3040
pm2 save
pm2 startup          # the server admin runs the command it prints
curl -I http://127.0.0.1:3040        # should say 200
```

Run one copy only, not PM2 cluster mode. Use the same limited build command wherever this guide says `npm run build`.

## 4. Nginx and HTTPS (server admin)

Create `/etc/nginx/sites-available/nupal`. For the test copy, use `new.nupalremedies.com` as `server_name`.

```nginx
server {
    listen 80;
    server_name nupalremedies.com www.nupalremedies.com;

    client_max_body_size 60m;            # admin video uploads go up to 50 MB

    location / {
        proxy_pass http://127.0.0.1:3040;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_request_buffering off;
        proxy_read_timeout 120s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/nupal /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d nupalremedies.com -d www.nupalremedies.com
```

- Keep the `Host` and `X-Forwarded` lines. Admin login, Google sign-in and the PayU return page use them to know the website address.
- The app serves `/uploads/` itself, so Nginx needs no access to the `nupal` home folder.
- Certbot works only after the address points to this server.

## 5. Test first, then switch

1. **Test copy** on `new.nupalremedies.com`. Leadsndeals and Nupal check the shop, photos and admin panel.
2. **Agree a time**, preferably late at night, and pause orders on the current site.
3. **Copy fresh data.** This removes the TEST data only:

   ```bash
   pm2 stop nupal
   sudo -u postgres dropdb nupal && sudo -u postgres createdb --owner=nupal nupal     # server admin
   npx prisma db push
   node scripts/copy-to-own-server.mjs files
   node scripts/copy-to-own-server.mjs db
   node scripts/copy-to-own-server.mjs check
   ```

4. **Update `.env`:** `NEXT_PUBLIC_SITE_URL="https://nupalremedies.com"`, and the live PayU, Shiprocket, SMTP and Google values.
5. **Rebuild:** `npm run build && pm2 restart nupal`. The address is built into the app, so a restart alone is not enough.
6. **Point the website to the VPS** in Cloudflare: the A records for `nupalremedies.com` and `www` → `178.105.119.153`, and remove the other A and AAAA records for these two names. Save the old values first.
7. **Turn on HTTPS** for the main address (section 4).
8. **Tell us straight away.** We then update PayU, Shiprocket and Google, and test a payment.
9. **Delete `.env.source`** once everything is confirmed.

> **Do not change** the MX, SPF, DKIM or DMARC records, or `google-site-verification`. Nupal's email depends on them. If the nameserver will also change, do it on a **different day**, with all records copied first.

## 6. Everyday work

**Update the site:**

```bash
cd ~/NUPAL && git pull && npm ci && npm run build && pm2 restart nupal
```

If we say the database has changed too, wait for our instructions first.

**Daily backup** of the database **and** the `uploads/` folder, kept outside this server. Test a restore once.

```bash
pg_dump -Fc -h localhost -U nupal nupal > nupal-$(date +%F).dump
tar -czf nupal-uploads-$(date +%F).tar.gz -C ~/NUPAL/uploads .
```

Git ignores `uploads/`, so updating the code does not touch it. **Never delete it.**

**Never run these on the live server:**

| Command | Why |
| --- | --- |
| `npm run db:seed`, `npm run db:setup` | Adds sample data to the live shop |
| `npm run db:push`, `npm run db:migrate` | Changes the live database tables (only for the empty database in step 3) |

## 7. If something is wrong

| Problem | Check |
| --- | --- |
| 502 error | `pm2 status`, then `pm2 logs nupal` |
| Build stops or says "Killed" | Not enough memory. Check `free -m` and that swap is on |
| Photos are missing | `node scripts/copy-to-own-server.mjs check`, before `.env.source` is deleted |
| Database error | `systemctl status postgresql`, and `DATABASE_URL` in `.env` |
| Video upload fails | `client_max_body_size` in Nginx |
| Emails not sent | Outgoing port 465, and lines starting `[mail]` in `pm2 logs nupal` |
| Links show the wrong address | `NEXT_PUBLIC_SITE_URL`, then build again |

## 8. For developers

```bash
npm install
cp .env.example .env      # use a separate test database, never the live one
npm run db:setup          # creates the tables and sample data
npm run dev               # http://localhost:3000, admin at /admin
```

Main folders: `src/app/(store)` (website), `src/app/admin` (admin panel), `src/app/api` (PayU, Shiprocket and Google routes), `src/lib` (shared code; `old-links.ts` forwards the old WordPress addresses), `prisma/schema.prisma` (database).

A push to `main` publishes to the current Vercel site automatically.

**Admin roles**

| Role | Can use |
| --- | --- |
| Owner | Everything, including staff logins |
| Admin | Everything except staff logins |
| Doctor | Own consultations and timings |
| Order staff | Dashboard and orders |
| Content staff | Dashboard, products, concerns, banners and pages |

---

Developed by [Leadsndeals Intelligent Automations](https://leadsndeals.com).
