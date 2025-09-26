import type { LoaderFunctionArgs, ActionFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { Link, useLoaderData, Form } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import { getUser, requireUser } from "../lib/session.server";
import { createPaymentIntent } from "../lib/stripe.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Button } from "../components/Button";
import { formatPrice, calculateTotal } from "../utils/price";

interface CartItemData {
  id: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    vendor: {
      name: string;
    };
    images: Array<{
      url: string;
    }>;
  };
  variant: {
    id: string;
    name: string;
  } | null;
}

interface Address {
  id: string;
  name: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

export async function loader({ request }: LoaderFunctionArgs) {
  const userId = await requireUser(request);
  
  // Get user's cart
  const cart = await prisma.cart.findFirst({
    where: { userId },
    include: {
      items: {
        include: {
          product: {
            include: {
              vendor: true,
              images: {
                take: 1,
                orderBy: { order: 'asc' }
              },
              inventory: true
            }
          },
          variant: true
        }
      }
    }
  });

  if (!cart || cart.items.length === 0) {
    return redirect("/cart");
  }

  // Get user's addresses
  const addresses = await prisma.address.findMany({
    where: { userId },
    orderBy: { isDefault: 'desc' }
  });

  // Check inventory for all items
  const inventoryCheck = cart.items.every(cartItem => {
    const inventory = cartItem.product.inventory.find(inv => 
      cartItem.variantId ? inv.variantId === cartItem.variantId : inv.variantId === null
    );
    return inventory && inventory.quantity - inventory.reservedStock >= cartItem.quantity;
  });

  if (!inventoryCheck) {
    throw new Error("Some items in your cart are no longer available");
  }

  const cartItems = cart.items.map(item => ({
    id: item.id,
    quantity: item.quantity,
    product: {
      id: item.product.id,
      name: item.product.name,
      slug: item.product.slug,
      price: item.product.price,
      vendor: {
        name: item.product.vendor.name
      },
      images: item.product.images
    },
    variant: item.variant
  }));

  const cartTotal = calculateTotal(
    cartItems.map(item => ({
      price: item.variant?.id && item.variant.price 
        ? item.variant.price 
        : item.product.price,
      quantity: item.quantity
    }))
  );

  return json({ 
    cartItems,
    cartTotal,
    addresses,
    cartId: cart.id
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const userId = await requireUser(request);
  const formData = await request.formData();
  
  // Get cart with items
  const cart = await prisma.cart.findFirst({
    where: { userId },
    include: {
      items: {
        include: {
          product: {
            include: {
              inventory: true
            }
          },
          variant: true
        }
      }
    }
  });

  if (!cart || cart.items.length === 0) {
    return json({ error: "Cart is empty" }, { status: 400 });
  }

  // Validate inventory again before creating order
  for (const cartItem of cart.items) {
    const inventory = cartItem.product.inventory.find(inv => 
      cartItem.variantId ? inv.variantId === cartItem.variantId : inv.variantId === null
    );
    
    if (!inventory || inventory.quantity - inventory.reservedStock < cartItem.quantity) {
      return json({ error: `Not enough items in stock for ${cartItem.product.name}` }, { status: 400 });
    }
  }

  // Get shipping and billing address IDs
  const shippingAddressId = formData.get("shippingAddressId") as string;
  const billingAddressId = formData.get("billingAddressId") as string;
  
  if (!shippingAddressId || !billingAddressId) {
    return json({ error: "Shipping and billing addresses are required" }, { status: 400 });
  }

  // Get addresses from DB
  const shippingAddress = await prisma.address.findUnique({
    where: { id: shippingAddressId, userId }
  });
  const billingAddress = await prisma.address.findUnique({
    where: { id: billingAddressId, userId }
  });

  if (!shippingAddress || !billingAddress) {
    return json({ error: "Invalid address selected" }, { status: 400 });
  }

  // Calculate total
  const totalAmount = calculateTotal(
    cart.items.map(item => ({
      price: item.variant?.id && item.variant.price 
        ? item.variant.price 
        : item.product.price,
      quantity: item.quantity
    }))
  );

  // Create order
  const order = await prisma.$transaction(async (tx) => {
    // Update inventory reserved stock
    for (const cartItem of cart.items) {
      const inventory = cartItem.product.inventory.find(inv => 
        cartItem.variantId ? inv.variantId === cartItem.variantId : inv.variantId === null
      );
      
      if (inventory) {
        await tx.inventory.update({
          where: { id: inventory.id },
          data: {
            reservedStock: {
              increment: cartItem.quantity
            }
          }
        });
      }
    }

    // Create the order
    const newOrder = await tx.order.create({
      data: {
        userId,
        totalAmount,
        shippingAddress: {
          name: shippingAddress.name,
          street: shippingAddress.street,
          city: shippingAddress.city,
          state: shippingAddress.state,
          zipCode: shippingAddress.zipCode,
          country: shippingAddress.country,
        },
        billingAddress: {
          name: billingAddress.name,
          street: billingAddress.street,
          city: billingAddress.city,
          state: billingAddress.state,
          zipCode: billingAddress.zipCode,
          country: billingAddress.country,
        },
        items: {
          create: cart.items.map(item => ({
            productId: item.productId,
            variantId: item.variantId || undefined,
            quantity: item.quantity,
            price: item.variant?.id && item.variant.price 
              ? item.variant.price 
              : item.product.price
          }))
        }
      },
      include: {
        items: true
      }
    });

    // Clear cart after order creation
    await tx.cartItem.deleteMany({
      where: { cartId: cart.id }
    });

    return newOrder;
  });

  // Create payment intent with Stripe
  try {
    const paymentIntent = await createPaymentIntent(
      order.id,
      order.totalAmount, // Amount in cents
      'usd'
    );

    // Return client secret for frontend to handle payment
    return json({
      clientSecret: paymentIntent.client_secret,
      orderId: order.id
    });
  } catch (error) {
    console.error("Error creating payment intent:", error);
    
    // If payment creation fails, mark order as cancelled and release inventory
    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'CANCELLED' }
    });
    
    // Release reserved stock
    for (const orderItem of order.items) {
      const inventory = await prisma.inventory.findFirst({
        where: {
          productId: orderItem.productId,
          variantId: orderItem.variantId
        }
      });
      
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
    
    return json({ error: "Payment processing failed" }, { status: 500 });
  }
}

export default function Checkout() {
  const { cartItems, cartTotal, addresses } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="sm:flex sm:items-center sm:justify-between">
            <h1 className="text-2xl font-bold text-neutral-900">Checkout</h1>
          </div>

          <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-x-12 lg:items-start">
            <div className="lg:col-span-7">
              <Form method="post" className="space-y-8">
                {/* Shipping Address */}
                <section aria-labelledby="shipping-heading">
                  <h2
                    id="shipping-heading"
                    className="text-lg font-medium text-neutral-900"
                  >
                    Shipping address
                  </h2>

                  <div className="mt-6 grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-4">
                    {addresses.map((address) => (
                      <div
                        key={address.id}
                        className="relative flex items-start rounded-lg border border-neutral-300 bg-white shadow-sm p-4 hover:border-primary-500 sm:w-full sm:p-6"
                      >
                        <div className="flex items-center h-5">
                          <input
                            id={`shipping-${address.id}`}
                            name="shippingAddressId"
                            type="radio"
                            value={address.id}
                            defaultChecked={address.isDefault}
                            className="h-4 w-4 text-primary-600 border-neutral-300 focus:ring-primary-500"
                          />
                        </div>
                        <div className="ml-3 text-sm flex-1">
                          <label
                            htmlFor={`shipping-${address.id}`}
                            className="font-medium text-neutral-900"
                          >
                            {address.name}
                          </label>
                          <p className="text-neutral-500">
                            {address.street}, {address.city}, {address.state} {address.zipCode}, {address.country}
                          </p>
                          {address.isDefault && (
                            <p className="mt-1 text-xs font-medium text-primary-500">
                              Default address
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Billing Address */}
                <section aria-labelledby="billing-heading" className="border-t border-neutral-200 pt-8">
                  <h2
                    id="billing-heading"
                    className="text-lg font-medium text-neutral-900"
                  >
                    Billing address
                  </h2>

                  <div className="mt-6 grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-4">
                    {addresses.map((address) => (
                      <div
                        key={address.id}
                        className="relative flex items-start rounded-lg border border-neutral-300 bg-white shadow-sm p-4 hover:border-primary-500 sm:w-full sm:p-6"
                      >
                        <div className="flex items-center h-5">
                          <input
                            id={`billing-${address.id}`}
                            name="billingAddressId"
                            type="radio"
                            value={address.id}
                            defaultChecked={address.isDefault}
                            className="h-4 w-4 text-primary-600 border-neutral-300 focus:ring-primary-500"
                          />
                        </div>
                        <div className="ml-3 text-sm flex-1">
                          <label
                            htmlFor={`billing-${address.id}`}
                            className="font-medium text-neutral-900"
                          >
                            {address.name}
                          </label>
                          <p className="text-neutral-500">
                            {address.street}, {address.city}, {address.state} {address.zipCode}, {address.country}
                          </p>
                          {address.isDefault && (
                            <p className="mt-1 text-xs font-medium text-primary-500">
                              Default address
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Payment */}
                <section aria-labelledby="payment-heading" className="border-t border-neutral-200 pt-8">
                  <h2
                    id="payment-heading"
                    className="text-lg font-medium text-neutral-900"
                  >
                    Payment method
                  </h2>

                  <div className="mt-6 grid grid-cols-4 gap-4">
                    <div className="col-span-4">
                      <div className="flex items-center border border-neutral-300 rounded-lg p-4">
                        <input
                          id="card"
                          name="paymentMethod"
                          type="radio"
                          className="h-4 w-4 text-primary-600 border-neutral-300 focus:ring-primary-500"
                          defaultChecked
                        />
                        <label
                          htmlFor="card"
                          className="ml-3 block text-sm font-medium text-neutral-900"
                        >
                          Credit card
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-4">
                    <div>
                      <label
                        htmlFor="card-number"
                        className="block text-sm font-medium text-neutral-700"
                      >
                        Card number
                      </label>
                      <div className="mt-1">
                        <input
                          type="text"
                          id="card-number"
                          name="card-number"
                          className="py-3 px-4 block w-full shadow-sm focus:ring-primary-500 focus:border-primary-500 border-neutral-300 rounded-md"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="card-expiry"
                        className="block text-sm font-medium text-neutral-700"
                      >
                        Expiration date (MM/YY)
                      </label>
                      <div className="mt-1">
                        <input
                          type="text"
                          id="card-expiry"
                          name="card-expiry"
                          className="py-3 px-4 block w-full shadow-sm focus:ring-primary-500 focus:border-primary-500 border-neutral-300 rounded-md"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="card-cvc"
                        className="block text-sm font-medium text-neutral-700"
                      >
                        CVC
                      </label>
                      <div className="mt-1">
                        <input
                          type="text"
                          id="card-cvc"
                          name="card-cvc"
                          className="py-3 px-4 block w-full shadow-sm focus:ring-primary-500 focus:border-primary-500 border-neutral-300 rounded-md"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="card-name"
                        className="block text-sm font-medium text-neutral-700"
                      >
                        Name on card
                      </label>
                      <div className="mt-1">
                        <input
                          type="text"
                          id="card-name"
                          name="card-name"
                          className="py-3 px-4 block w-full shadow-sm focus:ring-primary-500 focus:border-primary-500 border-neutral-300 rounded-md"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                <div className="border-t border-neutral-200 py-6">
                  <Button 
                    type="submit" 
                    variant="primary" 
                    size="lg"
                    className="w-full"
                  >
                    Complete Order
                  </Button>
                </div>
              </Form>
            </div>

            {/* Order summary */}
            <div className="mt-10 lg:mt-0 lg:col-span-5">
              <div className="bg-neutral-50 rounded-lg px-4 py-6 sm:p-6 lg:p-8">
                <h2 className="text-lg font-medium text-neutral-900">Order summary</h2>

                <ul className="divide-y divide-neutral-200">
                  {cartItems.map((item) => {
                    const itemPrice = item.variant?.id && item.variant.price 
                      ? item.variant.price 
                      : item.product.price;
                    const itemTotal = itemPrice * item.quantity;
                    const imageUrl = item.product.images.length > 0 
                      ? item.product.images[0].url 
                      : undefined;

                    return (
                      <li key={item.id} className="flex py-6">
                        <div className="flex-shrink-0 w-20 h-20 border border-neutral-200 rounded-md overflow-hidden">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt={item.product.name}
                              className="w-full h-full object-center object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-secondary-100 flex items-center justify-center">
                              <span className="text-neutral-500">No image</span>
                            </div>
                          )}
                        </div>

                        <div className="ml-4 flex-1 flex flex-col">
                          <div>
                            <div className="flex justify-between text-base font-medium text-neutral-900">
                              <h3>{item.product.name}</h3>
                              <p className="ml-4">{formatPrice(itemTotal)}</p>
                            </div>
                            <p className="mt-1 text-sm text-neutral-500">
                              {item.product.vendor.name}
                            </p>
                            {item.variant && (
                              <p className="mt-1 text-sm text-neutral-500">
                                {item.variant.name}
                              </p>
                            )}
                          </div>
                          <div className="flex-1 flex items-end justify-between text-sm">
                            <p className="text-neutral-500">Qty {item.quantity}</p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="border-t border-neutral-200 pt-6">
                  <div className="flex justify-between text-base font-medium text-neutral-900">
                    <p>Subtotal</p>
                    <p>{formatPrice(cartTotal)}</p>
                  </div>
                  <p className="mt-0.5 text-sm text-neutral-500">
                    Shipping and taxes calculated at checkout.
                  </p>
                  <div className="mt-6">
                    <div className="flex justify-between text-base font-medium text-neutral-900">
                      <p>Order total</p>
                      <p>{formatPrice(cartTotal)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}