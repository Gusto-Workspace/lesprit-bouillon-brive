# Réservations · L’Esprit Bouillon

Projet Next.js en Pages Router pour le sous-domaine `lesprit-bouillon.gusto-manager.com`.

## Installation

```sh
npm ci
cp .env.example .env.local
npm run dev -- --port 8006
```

Le script `npm run dev` utilise le port standard 8003 des sites clients. Pour tester la redirection d’empreinte sur le backend Gusto actuel, démarrer le site sur 8006 et configurer le restaurant fictif avec `reservationOrigin=https://localhost:8006` sur un backend local en mode développement ou test.

| Variable | Recette locale | Production future |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8012/api` | URL publique de l’API Gusto terminée par `/api` |
| `NEXT_PUBLIC_RESTAURANT_ID` | Identifiant du restaurant fictif dans MongoDB local | Identifiant Gusto de L’Esprit Bouillon |
| `NEXT_PUBLIC_BASE_URL` | `http://localhost:8006` | `https://lesprit-bouillon.gusto-manager.com` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Clé publique Stripe Test du restaurant lors de la recette bancaire | Clé publique du compte Stripe associé au restaurant |

Configurer le site principal dans le champ `website` du restaurant et le sous-domaine Gusto dans `reservationOrigin`. Les variables `NEXT_PUBLIC_*` sont intégrées au build. Les secrets Stripe restent dans Gusto Manager.

## Vérification

```sh
npm test
npm run lint
npm run build
```

L’habillage partagé se trouve dans `src/components/_shared`. Les routes et composants de réservation dialoguent avec l’API Gusto. Le logo et la photo de salle proviennent du site officiel du restaurant et sont inclus localement pour la maquette. La police du site de référence est Rocky (Adobe Fonts). Cette version utilise une police système de substitution en attendant les droits de réutilisation web de Rocky et la validation des ressources visuelles pour publication.
