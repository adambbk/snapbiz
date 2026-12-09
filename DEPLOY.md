# Mise en ligne (front + back liés)
L'application Next.js contient le front ET le back (server actions, routes /api). Elle se déploie d'un bloc sur Vercel et parle à Supabase (base, auth, images) via les variables d'environnement.
1. Crée un dépôt GitHub PRIVÉ et envoie le projet (le fichier .env.local ne doit PAS être envoyé : il est dans .gitignore).
2. vercel.com > Add New > Project > importe le dépôt.
3. Settings > Environment Variables : copie les 6 variables de .env.example (NEXT_PUBLIC_SITE_URL = ton adresse Vercel, ex. https://snapbiz.vercel.app).
4. Deploy.
5. Supabase > Authentication > URL Configuration : Site URL = ton adresse Vercel ; ajoute-la aussi dans Redirect URLs.
6. Stripe > Developers > Webhooks > Add endpoint : https://TON-SITE/api/stripe/webhook, option « Écouter les événements sur les comptes connectés », événement checkout.session.completed. Copie le « Signing secret » (whsec_…) dans STRIPE_WEBHOOK_SECRET sur Vercel, puis Redeploy.
7. Stripe : active Connect (Settings > Connect) pour permettre aux vendeurs de connecter leur compte.
