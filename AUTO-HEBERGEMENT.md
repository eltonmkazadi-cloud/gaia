# GAIA chez toi : PC + VPS, plus rien sur Vercel

GAIA tourne sur tes machines et n'écoute que sur une adresse privée. Personne sur internet ne peut l'atteindre : ni la page, ni les routes Gmail, SMS ou Claude.

## 0. Avant tout

1. Récupère les valeurs de tes variables dans l'ancien projet Vercel (Settings → Environment Variables).
2. Copie `.env.example` en `.env` et remplis-le. Crée la clé `GAIA_API_KEY` avec :
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
3. Le fichier `.env` ne va jamais sur GitHub (il est déjà dans `.gitignore`).

## 1. Sur le PC (Windows)

1. Installe Node.js 18 ou plus récent.
2. Clone le dépôt, place ton `.env` à la racine.
3. Double-clique sur `lancer-gaia.cmd`.
4. Ouvre http://127.0.0.1:3717 : l'appli demande ta clé une seule fois.

Le PC ne sert GAIA qu'à lui-même. Rien n'est ouvert sur ta box.

## 2. Sur le VPS (Linux, avec Docker)

```bash
git clone https://github.com/eltonmkazadi-cloud/gaia.git && cd gaia
nano .env                      # colle tes variables
chmod 600 .env
docker compose up -d --build
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3717/api/gmail   # doit afficher 401
```

Le conteneur n'est publié que sur `127.0.0.1` du VPS : aucun port n'est ouvert vers internet.

## 3. Y accéder depuis ton téléphone ou ton PC : Tailscale

Tailscale crée un réseau privé chiffré entre tes appareils. Seuls les appareils connectés à ton compte voient GAIA.

1. Installe Tailscale sur le VPS, le PC et le téléphone, avec le même compte.
2. Sur le VPS : `sudo tailscale serve --bg 3717`
3. Ouvre l'adresse `https://<nom-du-vps>.<ton-réseau>.ts.net` depuis un de tes appareils.

Le HTTPS de Tailscale est nécessaire pour le micro et les notifications sur téléphone. N'utilise pas `tailscale funnel` : il rendrait GAIA publique.

## 4. Durcir le VPS (une fois)

- Pare-feu : `sudo ufw default deny incoming && sudo ufw allow in on tailscale0 && sudo ufw allow OpenSSH && sudo ufw enable`
- SSH par clé uniquement (`PasswordAuthentication no`), pas de connexion root.
- Mises à jour automatiques : `sudo apt install unattended-upgrades`.
- Vérifie depuis l'extérieur (4G, sans Tailscale) que `http://<IP-du-VPS>:3717` ne répond pas.

## 5. Les tâches automatiques

Sur le VPS, remplace le cron Vercel par une ligne de crontab (`crontab -e`) :

```
*/15 * * * * curl -s -H "Authorization: Bearer $(grep ^CRON_SECRET= /chemin/gaia/.env | cut -d= -f2)" http://127.0.0.1:3717/api/cron > /dev/null
```

## 6. Éteindre l'ancienne version en ligne

Dans le compte Vercel qui héberge `gaia-tau.vercel.app` : Settings → tout en bas → supprime le projet (ou mets-le en pause). Passe ensuite ce dépôt GitHub en privé.

## Mettre à jour

`git pull && docker compose up -d --build` sur le VPS ; `git pull` puis relance `lancer-gaia.cmd` sur le PC.
