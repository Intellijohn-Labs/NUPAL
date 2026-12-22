# Nupal Ayurveda – website and admin panel

Online store, doctor consultation booking and admin panel for Nupal Ayurveda, Kochi.

**This guide is for the server team.** It explains how to host the site on AWS. Follow the steps in order.

## 1. What you are hosting

It is **one Node.js app**. The website, the admin panel (`/admin`) and the APIs all run together on one port. There is no separate backend, and no PHP, WordPress or MySQL.

```
Visitor → Cloudflare (DNS) → Nginx (80/443) → Next.js app (port 3000, PM2) → PostgreSQL 17
                                    └→ /uploads/  (photos, video and PDF on the server disk)
```

| Part | Technology |
| --- | --- |
| App | Next.js 15, React 19, TypeScript |
| Runtime | Node.js 22 |
| Database | PostgreSQL 17, through Prisma 6 |
| Files | `uploads/` folder inside the app folder |
| Web server | Nginx with a Let's Encrypt certificate |
| Process manager | PM2 |

Today the site runs on Vercel, with its database and files on Supabase. Both move to AWS.

## 2. AWS server needed

| Item | Recommended |
| --- | --- |
| Service | One **EC2** instance |
| Region | Mumbai (`ap-south-1`) |
| Size | 2 vCPU, 4 GB RAM (for example `t3.medium`) |
| System | Ubuntu 24.04 LTS, x86_64 |
| Disk | 40 GB gp3, encrypted |
| IP | Elastic IP, so the address never changes |

**Security group, incoming:**

| Port | Allow from |
| --- | --- |
| 22 (SSH) | Only the server team's and Leadsndeals' IP addresses |
| 80 and 443 | Everyone |
| 3000 and 5432 | **Nobody.** Keep these closed |

**Outgoing:** allow HTTPS (443) and Gmail SMTP (465). The app talks to PayU, Shiprocket, Google and a pincode lookup service.

The data is small today: the database is about 13 MB and the files about 32 MB.

> **Not suitable:** AWS Lambda, Amplify, or containers without a permanent disk. Uploaded photos are saved on the server disk and would be lost. The app cannot save files to S3 without a code change.
>
> Amazon RDS for PostgreSQL 17 also works if you prefer it. It is optional.

## 3. What Leadsndeals will give you

1. Read access to this GitHub repository.
2. `nupal-db.sql`: a copy of the database.
3. `nupal-uploads.tar.gz`: all photos, the video and the PDF.
4. The values for the `.env` file.

Items 2 to 4 contain customer details or passwords. They are shared privately. **Never add them to GitHub, email or WhatsApp.**

## 4. Set up the server

### Step 1: Install the software

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx git curl ca-certificates certbot python3-certbot-nginx

# Node.js 22 and PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2

# PostgreSQL 17 (Ubuntu's own package is version 16, which is too old for our database copy)
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt install -y postgresql-17
```

Check: `node -v` shows 22, and `psql --version` shows 17.

### Step 2: Create the database

Make a password with `openssl rand -hex 24`. It has only letters and numbers, so it is safe inside the connection address.

```bash
sudo -u postgres createuser --pwprompt nupal
sudo -u postgres createdb --owner=nupal nupal
```

Load the copy we give you:

```bash
psql -v ON_ERROR_STOP=1 -h localhost -U nupal -d nupal -f nupal-db.sql
psql -h localhost -U nupal -d nupal -c '\dt'      # should list 23 tables
```

### Step 3: Get the code

The repository is private. Create a read-only key on the server and send us the **public** part. We will add it to GitHub as a deploy key.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
```

After we confirm:

```bash
sudo mkdir -p /var/www/nupal && sudo chown $USER:$USER /var/www/nupal
git clone git@github.com:Intellijohn-Labs/NUPAL.git /var/www/nupal
cd /var/www/nupal
```

### Step 4: Add the photos and files

```bash
tar -xzf ~/nupal-uploads.tar.gz -C /var/www/nupal/uploads
ls uploads      # alopecia  banners  doctors  pages  products  results  videos
```

Git ignores this folder, so updating the code does not touch it. **Never delete it**, and include it in backups.

### Step 5: Add the settings

```bash
cp .env.example .env
chmod 600 .env
nano .env
```

| Setting | Value on AWS |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The address of this copy, without a `/` at the end |
| `DATABASE_URL` | `postgresql://nupal:PASSWORD@localhost:5432/nupal?schema=public` |
| `DIRECT_URL` | Same as `DATABASE_URL` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | **Leave empty.** Photos are then saved in `uploads/` |
| `AUTH_SECRET` | From Leadsndeals |
| `PAYU_*` | From Leadsndeals (online payments) |
| `SHIPROCKET_*` | From Leadsndeals (courier) |
| `SMTP_*` | From Leadsndeals (order and booking emails) |
| `GOOGLE_*` | From Leadsndeals (customer sign-in, doctors' calendar, Meet links) |

> **On the test copy, leave the PayU, Shiprocket, SMTP and Google values empty.** This stops real payments, shipments and emails while testing. Add them on the day of the switch.

### Step 6: Build and start

The database must be running and `.env` must be filled in first.

```bash
npm ci
npm run build
pm2 start npm --name nupal -- start -- -H 127.0.0.1 -p 3000
pm2 save
pm2 startup      # run the command it prints
```

- Use plain `npm ci`. Do **not** use `--omit=dev`: the build needs those packages.
- Run one copy only, not PM2 cluster mode.
- Check: `curl -I http://127.0.0.1:3000` returns `200`.

### Step 7: Nginx and HTTPS

Create `/etc/nginx/sites-available/nupal`. For the test copy, use the test address as `server_name`.

```nginx
server {
    listen 80;
    server_name nupalremedies.com www.nupalremedies.com;

    client_max_body_size 20m;

    # Photos, video and PDF, straight from the disk
    location /uploads/ {
        alias /var/www/nupal/uploads/;
        expires 30d;
        add_header X-Content-Type-Options nosniff;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 60s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/nupal /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d nupalremedies.com -d www.nupalremedies.com
```

- Certbot works only after the address points to this server.
- Keep the `X-Forwarded` lines. The PayU return page depends on them.
- In Cloudflare, set SSL/TLS mode to **Full (strict)**.

## 5. Test first, then switch

1. **Test copy:** set everything up on `new.nupalremedies.com`. Leadsndeals and Nupal check the shop, photos and admin panel there.
2. **Agree a time** for the switch, preferably late at night.
3. **Pause the current site**, so no order is lost during the copy.
4. **Load fresh data:** we give you a new `nupal-db.sql` and `nupal-uploads.tar.gz`. Load them into an **empty** database and `uploads/` folder:

   ```bash
   pm2 stop nupal
   sudo -u postgres dropdb nupal          # removes the TEST data only
   sudo -u postgres createdb --owner=nupal nupal
   # then repeat steps 2 and 4 of section 4 with the new files
   ```

5. **Update `.env`:** set `NEXT_PUBLIC_SITE_URL="https://nupalremedies.com"` and add the live PayU, Shiprocket, SMTP and Google values.
6. **Rebuild:** `npm run build && pm2 restart nupal`. The site address is built into the app, so a restart alone is not enough.
7. **Change DNS in Cloudflare:** point the A records for `nupalremedies.com` and `www` to the Elastic IP. Note the old values first, so you can switch back.
8. **Turn on HTTPS** for the main address with Certbot (section 4, step 7).
9. **Tell us straight away.** We then update the PayU, Shiprocket and Google addresses and test a payment.

> **Do not change** the MX, SPF, DKIM or DMARC records, or `google-site-verification`. Nupal's email depends on them.

## 6. Everyday work

**Update the site** when we tell you a new version is ready:

```bash
cd /var/www/nupal
git pull && npm ci && npm run build && pm2 restart nupal
```

If we say the database has changed too, wait for our instructions first.

**Daily backup.** Back up the database **and** the `uploads/` folder, and keep the copies outside this server, for example in a private S3 bucket. Turn on daily EBS snapshots as well. Test a restore once.

```bash
sudo -u postgres pg_dump -Fc nupal > nupal-$(date +%F).dump
tar -czf nupal-uploads-$(date +%F).tar.gz -C /var/www/nupal/uploads .
```

**Never run these on the live server:**

| Command | Why |
| --- | --- |
| `npm run db:seed`, `npm run db:setup` | Adds sample data to the live shop |
| `npm run db:push`, `npm run db:migrate` | Changes the live database tables |

**If something is wrong:**

| Problem | Check |
| --- | --- |
| 502 error | `pm2 status`, then `pm2 logs nupal` |
| Site opens but photos are missing | Files are in `/var/www/nupal/uploads`, and Nginx can read them |
| Database error | `systemctl status postgresql`, and `DATABASE_URL` in `.env` |
| Emails not sent | Outgoing port 465, and lines starting `[mail]` in `pm2 logs nupal` |
| Links show the wrong address | `NEXT_PUBLIC_SITE_URL`, then build again |

## 7. For developers

```bash
npm install
cp .env.example .env      # use a separate test database, never the live one
npm run db:setup          # creates the tables and sample data
npm run dev               # http://localhost:3000, admin at /admin
```

Main folders: `src/app/(store)` (website), `src/app/admin` (admin panel), `src/app/api` (PayU, Shiprocket and Google routes), `src/lib` (shared code), `prisma/schema.prisma` (database).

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
