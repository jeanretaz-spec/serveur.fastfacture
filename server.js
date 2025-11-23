// server.js
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const stripe = require('stripe')('sk_test_TON_SECRET_KEY'); // <-- remplace par ta clé Stripe

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());

// Pack de jetons
const tokenPacks = {
  5: 500,   // 5 jetons = 5 * 0.10€ = 0,5€ => 50 centimes en cents
  10: 1000, // 10 jetons = 1€
  50: 5000, // 50 jetons = 5€
};

// ================== CREATE CHECKOUT SESSION ==================
app.post('/create-checkout-session', async (req, res) => {
  const { tokens } = req.body;
  if (!tokenPacks[tokens]) return res.status(400).json({ error: 'Pack invalide' });

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'eur',
            product_data: { name: `${tokens} jeton${tokens>1?'s':''}` },
            unit_amount: tokenPacks[tokens],
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: 'http://localhost:5500/success.html?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: 'http://localhost:5500/cancel.html',
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur création session Stripe' });
  }
});

// ================== WEBHOOK STRIPE ==================
app.post('/webhook', bodyParser.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = 'whsec_TON_WEBHOOK_SECRET'; // <-- remplace par ton webhook secret

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.log('⚠️ Webhook signature verification failed.', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    // Ici tu sais que le paiement est confirmé
    // Tu peux ajouter les jetons au compte de l'utilisateur (base de données)
    console.log(`✅ Paiement confirmé pour ${session.amount_total/100} €`);
  }

  res.status(200).json({ received: true });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
