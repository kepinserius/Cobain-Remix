import Stripe from 'stripe';
import { prisma } from '~/lib/db.server';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16',
  typescript: true,
});

// Create a payment intent for an order
export async function createPaymentIntent(orderId: string, amount: number, currency: string = 'usd') {
  try {
    // Create a payment intent with the order amount and currency
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount, // Amount in cents
      currency: currency,
      metadata: {
        orderId: orderId
      }
    });

    // Save payment info to database
    await prisma.payment.create({
      data: {
        orderId,
        transactionId: paymentIntent.id,
        amount,
        currency: currency.toUpperCase(),
        status: 'PENDING',
        paymentMethod: 'stripe',
        providerData: paymentIntent as any // Store the full payment intent object
      }
    });

    return paymentIntent;
  } catch (error) {
    console.error('Error creating payment intent:', error);
    throw error;
  }
}

// Confirm a payment intent
export async function confirmPaymentIntent(paymentIntentId: string) {
  try {
    const paymentIntent = await stripe.paymentIntents.confirm(paymentIntentId);
    return paymentIntent;
  } catch (error) {
    console.error('Error confirming payment intent:', error);
    throw error;
  }
}

// Handle payment webhook
export async function handlePaymentWebhook(payload: Buffer, signature: string) {
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, endpointSecret!);
  } catch (err: any) {
    console.error(`Webhook signature verification failed.`, err.message);
    throw new Error(`Webhook Error: ${err.message}`);
  }

  // Handle the event
  switch (event.type) {
    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object;
      console.log(`PaymentIntent for ${paymentIntent.amount} was successful!`);
      
      // Update the order and payment status in the database
      await updateOrderAndPaymentStatus(paymentIntent.id, 'succeeded');
      break;
    case 'payment_intent.payment_failed':
      const paymentFailedIntent = event.data.object;
      console.log(`PaymentIntent for ${paymentFailedIntent.amount} failed!`);
      
      // Update the order and payment status in the database
      await updateOrderAndPaymentStatus(paymentFailedIntent.id, 'failed');
      break;
    // ... handle other event types
    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  return event;
}

// Update order and payment status based on payment result
async function updateOrderAndPaymentStatus(transactionId: string, status: string) {
  // Find the payment record by transaction ID
  const payment = await prisma.payment.findUnique({
    where: { transactionId },
    include: { order: true }
  });

  if (!payment) {
    console.error(`Payment with transaction ID ${transactionId} not found`);
    return;
  }

  // Update payment status
  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: status === 'succeeded' ? 'SUCCEEDED' : 'FAILED',
      providerData: { ...payment.providerData, status } as any
    }
  });

  // Update order status based on payment status
  if (status === 'succeeded') {
    await prisma.order.update({
      where: { id: payment.orderId },
      data: { status: 'PAID' }
    });
    
    // Update inventory: subtract sold quantities and clear reserved stock
    const orderItems = await prisma.orderItem.findMany({
      where: { orderId: payment.orderId },
      include: {
        product: {
          include: {
            inventory: true
          }
        },
        variant: true
      }
    });
    
    for (const orderItem of orderItems) {
      const inventory = orderItem.product.inventory.find(inv => 
        orderItem.variantId ? inv.variantId === orderItem.variantId : inv.variantId === null
      );
      
      if (inventory) {
        await prisma.inventory.update({
          where: { id: inventory.id },
          data: {
            quantity: {
              decrement: orderItem.quantity
            },
            reservedStock: {
              decrement: orderItem.quantity
            }
          }
        });
      }
    }
  } else {
    // Payment failed, release reserved stock
    const orderItems = await prisma.orderItem.findMany({
      where: { orderId: payment.orderId },
      include: {
        product: {
          include: {
            inventory: true
          }
        },
        variant: true
      }
    });
    
    for (const orderItem of orderItems) {
      const inventory = orderItem.product.inventory.find(inv => 
        orderItem.variantId ? inv.variantId === orderItem.variantId : inv.variantId === null
      );
      
      if (inventory) {
        await prisma.inventory.update({
          where: { id: inventory.id },
          data: {
            reservedStock: {
              decrement: orderItem.quantity
            }
          }
        });
      }
    }
    
    // Update order status to cancelled
    await prisma.order.update({
      where: { id: payment.orderId },
      data: { status: 'CANCELLED' }
    });
  }
}