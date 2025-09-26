import type { ActionFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { handlePaymentWebhook } from "../lib/stripe.server";

// Use Node's native buffer functionality
async function getRawBody(request: Request): Promise<Buffer> {
  const chunks = [];
  for await (const chunk of request.body as any) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function action({ request }: ActionFunctionArgs) {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, { status: 405 });
  }

  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!endpointSecret) {
    console.error('Missing Stripe webhook secret');
    return json({ error: 'Webhook secret not configured' }, { status: 500 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    console.error('Missing stripe signature');
    return json({ error: 'Missing stripe signature' }, { status: 400 });
  }

  try {
    // Get raw body for signature verification
    const bodyBuffer = await request.arrayBuffer().then(buf => Buffer.from(buf));
    
    // Handle the webhook event
    await handlePaymentWebhook(bodyBuffer, signature);
    
    return json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err);
    return json({ error: 'Webhook handler failed' }, { status: 400 });
  }
}

// Export a default function to satisfy Remix's requirements
export default function WebhookRoute() {
  return null;
}