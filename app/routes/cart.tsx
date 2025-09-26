import type { LoaderFunctionArgs, ActionFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { Link, useLoaderData, Form } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import { getUser, requireUser } from "../lib/session.server";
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

export async function loader({ request }: LoaderFunctionArgs) {
  const userId = await requireUser(request);
  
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
              }
            }
          },
          variant: true
        }
      }
    }
  });

  if (!cart) {
    return json({ cartItems: [], cartTotal: 0 });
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
    cartId: cart.id
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const userId = await requireUser(request);
  const formData = await request.formData();
  const intent = formData.get("intent") as string;
  
  // Get user's cart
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

  if (!cart) {
    return json({ error: "Cart not found" }, { status: 404 });
  }

  switch (intent) {
    case "update": {
      const itemId = formData.get("itemId") as string;
      const newQuantity = parseInt(formData.get("quantity") as string) || 0;
      
      if (newQuantity <= 0) {
        // Remove item from cart
        await prisma.cartItem.delete({
          where: { id: itemId }
        });
      } else {
        // Find the cart item to update
        const cartItem = cart.items.find(item => item.id === itemId);
        if (!cartItem) {
          return json({ error: "Cart item not found" }, { status: 404 });
        }

        // Check inventory for the specific variant or product
        const inventory = cartItem.product.inventory.find(inv => 
          cartItem.variantId ? inv.variantId === cartItem.variantId : inv.variantId === null
        );

        if (!inventory || inventory.quantity - inventory.reservedStock < newQuantity) {
          return json({ error: "Not enough items in stock" }, { status: 400 });
        }

        // Update quantity
        await prisma.cartItem.update({
          where: { id: itemId },
          data: { quantity: newQuantity }
        });
      }
      
      return redirect("/cart");
    }

    case "remove": {
      const itemId = formData.get("itemId") as string;
      
      await prisma.cartItem.delete({
        where: { id: itemId }
      });
      
      return redirect("/cart");
    }

    case "clear": {
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id }
      });
      
      return redirect("/cart");
    }

    default:
      return json({ error: "Invalid intent" }, { status: 400 });
  }
}

export default function Cart() {
  const { cartItems, cartTotal } = useLoaderData<typeof loader>();
  
  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-grow">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-neutral-900">Your cart is empty</h1>
              <p className="mt-2 text-neutral-500">
                Looks like you haven't added anything to your cart yet.
              </p>
              <div className="mt-6">
                <Link
                  to="/products"
                  className="inline-block bg-primary-500 text-white px-6 py-3 rounded-md hover:bg-primary-600"
                >
                  Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="sm:flex sm:items-center sm:justify-between">
            <h1 className="text-2xl font-bold text-neutral-900">Shopping Cart</h1>
          </div>

          <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-x-12 lg:items-start">
            <div className="lg:col-span-7">
              <form className="mt-6">
                <h2 className="sr-only">Items in your shopping cart</h2>
                <ul className="border border-neutral-200 rounded-lg divide-y divide-neutral-200">
                  {cartItems.map((item) => {
                    const itemPrice = item.variant?.id && item.variant.price 
                      ? item.variant.price 
                      : item.product.price;
                    const itemTotal = itemPrice * item.quantity;
                    const imageUrl = item.product.images.length > 0 
                      ? item.product.images[0].url 
                      : undefined;

                    return (
                      <li key={item.id} className="flex py-6 px-4 sm:px-6">
                        <div className="flex-shrink-0 w-24 h-24 border border-neutral-200 rounded-md overflow-hidden">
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

                        <div className="ml-4 flex-1 flex flex-col sm:ml-6">
                          <div>
                            <div className="flex justify-between">
                              <h3 className="text-base font-medium text-neutral-900">
                                <Link to={`/products/${item.product.slug}`}>
                                  {item.product.name}
                                </Link>
                              </h3>
                              <p className="ml-4 text-base font-medium text-neutral-900">
                                {formatPrice(itemTotal)}
                              </p>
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

                          <div className="mt-4 flex-1 flex items-end justify-between text-sm">
                            <Form method="post" className="flex items-center">
                              <label htmlFor={`quantity-${item.id}`} className="sr-only">
                                Quantity
                              </label>
                              <input
                                type="hidden"
                                name="itemId"
                                value={item.id}
                              />
                              <input
                                type="hidden"
                                name="intent"
                                value="update"
                              />
                              <select
                                id={`quantity-${item.id}`}
                                name="quantity"
                                value={item.quantity}
                                onChange={(e) => {
                                  const form = e.target.form;
                                  if (form) {
                                    form.submit();
                                  }
                                }}
                                className="max-w-full rounded-md border border-neutral-300 py-1.5 text-base leading-5 font-medium text-neutral-700 text-center w-16"
                              >
                                {[...Array(10)].map((_, i) => (
                                  <option key={i + 1} value={i + 1}>
                                    {i + 1}
                                  </option>
                                ))}
                              </select>
                            </Form>

                            <div className="flex">
                              <Form method="post" className="ml-4">
                                <input
                                  type="hidden"
                                  name="itemId"
                                  value={item.id}
                                />
                                <input
                                  type="hidden"
                                  name="intent"
                                  value="remove"
                                />
                                <button
                                  type="submit"
                                  className="text-neutral-500 hover:text-neutral-700"
                                >
                                  <span>Remove</span>
                                </button>
                              </Form>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </form>

              <Form method="post" className="mt-6">
                <input type="hidden" name="intent" value="clear" />
                <button
                  type="submit"
                  className="text-sm font-medium text-red-600 hover:text-red-500"
                >
                  Remove all items
                </button>
              </Form>
            </div>

            {/* Order summary */}
            <div className="mt-10 lg:mt-0 lg:col-span-5">
              <div className="bg-neutral-50 rounded-lg px-4 py-6 sm:p-6 lg:p-8">
                <h2 className="text-lg font-medium text-neutral-900">Order summary</h2>

                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <dt className="text-base font-medium text-neutral-900">Subtotal</dt>
                    <dd className="ml-4 text-base font-medium text-neutral-900">
                      {formatPrice(cartTotal)}
                    </dd>
                  </div>
                </div>

                <div className="mt-6">
                  <Link
                    to="/checkout"
                    className="w-full bg-primary-500 border border-transparent rounded-md shadow-sm py-3 px-4 text-base font-medium text-white hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                  >
                    Checkout
                  </Link>
                </div>

                <div className="mt-6 flex justify-center text-sm text-neutral-500">
                  <p>
                    or{' '}
                    <Link to="/products" className="text-primary-600 font-medium hover:text-primary-500">
                      Continue Shopping
                      <span aria-hidden="true"> &rarr;</span>
                    </Link>
                  </p>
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