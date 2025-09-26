import type { LoaderFunctionArgs, ActionFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { Link, useLoaderData, Form } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import { getUser, requireUser } from "../lib/session.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Button } from "../components/Button";
import { formatPrice } from "../utils/price";

interface ProductData {
  id: string;
  name: string;
  description: string;
  price: number;
  vendor: {
    id: string;
    name: string;
    slug: string;
  };
  category: {
    id: string;
    name: string;
  } | null;
  images: Array<{
    id: string;
    url: string;
    altText: string | null;
  }>;
  variants: Array<{
    id: string;
    name: string;
    price: number | null;
  }>;
  inventory: Array<{
    id: string;
    variantId: string | null;
    quantity: number;
    reservedStock: number;
  }>;
}

export async function loader({ params }: LoaderFunctionArgs) {
  const { productId } = params;
  
  if (!productId) {
    throw new Error("Product ID is required");
  }

  const product = await prisma.product.findUnique({
    where: { 
      slug: productId 
    },
    include: {
      vendor: true,
      category: true,
      images: {
        orderBy: { order: 'asc' }
      },
      variants: true,
      inventory: true
    }
  });

  if (!product) {
    throw new Response("Product not found", { status: 404 });
  }

  return json({ 
    product: {
      id: product.id,
      name: product.name,
      description: product.description || '',
      price: product.price,
      vendor: {
        id: product.vendor.id,
        name: product.vendor.name,
        slug: product.vendor.slug,
      },
      category: product.category ? {
        id: product.category.id,
        name: product.category.name,
      } : null,
      images: product.images.map(img => ({
        id: img.id,
        url: img.url,
        altText: img.altText
      })),
      variants: product.variants.map(v => ({
        id: v.id,
        name: v.name,
        price: v.price
      })),
      inventory: product.inventory.map(inv => ({
        id: inv.id,
        variantId: inv.variantId,
        quantity: inv.quantity,
        reservedStock: inv.reservedStock
      }))
    }
  });
}

export async function action({ request, params }: ActionFunctionArgs) {
  const userId = await requireUser(request);
  const { productId } = params;
  
  if (!productId) {
    return json({ error: "Product ID is required" }, { status: 400 });
  }

  const formData = await request.formData();
  const variantId = formData.get("variantId") as string | null;
  const quantity = parseInt(formData.get("quantity") as string) || 1;

  // Get the product and inventory
  const product = await prisma.product.findUnique({
    where: { slug: productId },
    include: {
      inventory: {
        where: variantId ? { variantId } : { variantId: null }
      }
    }
  });

  if (!product) {
    return json({ error: "Product not found" }, { status: 404 });
  }

  // Check inventory
  const inventory = product.inventory[0];
  if (!inventory || inventory.quantity - inventory.reservedStock < quantity) {
    return json({ error: "Not enough items in stock" }, { status: 400 });
  }

  // Get or create user's cart
  let cart = await prisma.cart.findFirst({
    where: { userId }
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        userId,
        items: {
          create: {
            productId: product.id,
            variantId: variantId || undefined,
            quantity
          }
        }
      }
    });
  } else {
    // Check if item already exists in cart
    const existingCartItem = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: product.id,
        variantId: variantId || null
      }
    });

    if (existingCartItem) {
      // Update existing item quantity
      const newQuantity = existingCartItem.quantity + quantity;
      
      // Check inventory again
      if (inventory.quantity - inventory.reservedStock < newQuantity) {
        return json({ error: "Not enough items in stock" }, { status: 400 });
      }
      
      await prisma.cartItem.update({
        where: { id: existingCartItem.id },
        data: { quantity: newQuantity }
      });
    } else {
      // Create new cart item
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: product.id,
          variantId: variantId || undefined,
          quantity
        }
      });
    }
  }

  return redirect("/cart");
}

export default function ProductPage() {
  const { product } = useLoaderData<typeof loader>();
  const user = getUser({} as Request); // We can't get user in the component without passing the request, so we'll handle it differently

  // Calculate available stock
  const calculateAvailableStock = (variantId: string | null) => {
    const inventory = product.inventory.find(inv => inv.variantId === variantId);
    if (!inventory) return 0;
    return inventory.quantity - inventory.reservedStock;
  };

  // Format price based on product or variant
  const formatVariantPrice = (price: number | null) => {
    if (price === null) return formatPrice(product.price);
    return formatPrice(price);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center space-x-2">
              <li>
                <Link to="/" className="text-neutral-500 hover:text-neutral-700">
                  Home
                </Link>
              </li>
              <li>
                <span className="text-neutral-400">/</span>
              </li>
              <li>
                <Link 
                  to={product.category ? `/categories/${product.category.id}` : "/products"} 
                  className="text-neutral-500 hover:text-neutral-700"
                >
                  {product.category?.name || "Products"}
                </Link>
              </li>
              <li>
                <span className="text-neutral-400">/</span>
              </li>
              <li className="text-neutral-800">{product.name}</li>
            </ol>
          </nav>

          <div className="lg:grid lg:grid-cols-2 lg:gap-x-8 lg:items-start">
            {/* Image gallery */}
            <div className="flex flex-col-reverse">
              {/* Image selector */}
              <div className="hidden mt-6 w-full max-w-2xl mx-auto sm:block lg:max-w-none">
                <div className="grid grid-cols-4 gap-6">
                  {product.images.map((image) => (
                    <div key={image.id} className="relative h-24 bg-white rounded-md flex items-center justify-center text-sm font-medium uppercase text-neutral-200 cursor-pointer hover:bg-neutral-50">
                      <img
                        src={image.url}
                        alt={image.altText || product.name}
                        className="w-full h-full object-center object-cover rounded-md"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="w-full aspect-w-1 aspect-h-1 rounded-lg sm:overflow-hidden lg:aspect-none lg:h-96">
                {product.images.length > 0 ? (
                  <img
                    src={product.images[0].url}
                    alt={product.images[0].altText || product.name}
                    className="w-full h-full object-center object-cover lg:w-full lg:h-full"
                  />
                ) : (
                  <div className="w-full h-full bg-secondary-100 flex items-center justify-center">
                    <span className="text-neutral-500">No image available</span>
                  </div>
                )}
              </div>
            </div>

            {/* Product info */}
            <div className="mt-10 px-4 sm:px-0 sm:mt-16 lg:mt-0">
              <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900">{product.name}</h1>

              <div className="mt-3">
                <h2 className="sr-only">Product information</h2>
                <p className="text-3xl text-neutral-900">{formatPrice(product.price)}</p>
              </div>

              {/* Reviews */}
              <div className="mt-3">
                <h3 className="sr-only">Reviews</h3>
                <div className="flex items-center">
                  <div className="flex items-center">
                    {[0, 1, 2, 3, 4].map((rating) => (
                      <svg
                        key={rating}
                        className={`h-5 w-5 flex-shrink-0 ${rating < 4 ? 'text-yellow-400' : 'text-neutral-300'}`}
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                  </div>
                  <p className="sr-only">4 out of 5 stars</p>
                  <a href="#" className="ml-3 text-sm font-medium text-primary-600 hover:text-primary-500">
                    128 reviews
                  </a>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="sr-only">Description</h3>
                <div className="space-y-6 text-neutral-700">
                  <p>{product.description}</p>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-medium text-neutral-900">Vendor</h3>
                <p className="mt-1">
                  <Link 
                    to={`/vendors/${product.vendor.slug}`} 
                    className="text-primary-600 hover:text-primary-500"
                  >
                    {product.vendor.name}
                  </Link>
                </p>
              </div>

              <div className="mt-10 flex flex-col sm:flex-row sm:items-center sm:space-x-4">
                <Form method="post" className="w-full">
                  {/* Product Variants */}
                  {product.variants.length > 0 && (
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-neutral-700 mb-1">Variants</label>
                      <div className="flex flex-wrap gap-2">
                        {product.variants.map((variant) => {
                          const availableStock = calculateAvailableStock(variant.id);
                          return (
                            <div key={variant.id} className="flex items-center mr-4">
                              <input
                                type="radio"
                                id={`variant-${variant.id}`}
                                name="variantId"
                                value={variant.id}
                                className="h-4 w-4 text-primary-600 border-neutral-300 focus:ring-primary-500"
                                defaultChecked={!product.variants[0].id} // Default to first variant
                              />
                              <label htmlFor={`variant-${variant.id}`} className="ml-2 block text-sm text-neutral-700">
                                {variant.name} - {formatVariantPrice(variant.price)} 
                                {availableStock > 0 ? ` (${availableStock} in stock)` : ' (Out of stock)'}
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {product.variants.length === 0 && (
                    <div className="mt-4">
                      <p className="text-sm text-neutral-700">
                        Available: {calculateAvailableStock(null)} in stock
                      </p>
                    </div>
                  )}

                  {/* Quantity Selector */}
                  <div className="mt-4">
                    <label htmlFor="quantity" className="block text-sm font-medium text-neutral-700">
                      Quantity
                    </label>
                    <select
                      id="quantity"
                      name="quantity"
                      className="mt-1 block w-full max-w-xs pl-3 pr-10 py-2 text-base border-neutral-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md"
                    >
                      {[...Array(Math.min(10, calculateAvailableStock(null) || 10))].map((_, i) => (
                        <option key={i + 1} value={i + 1}>
                          {i + 1}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-6 flex flex-col sm:flex-row sm:space-x-3 space-y-3 sm:space-y-0">
                    <Button 
                      type="submit" 
                      variant="primary" 
                      className="w-full sm:w-auto"
                    >
                      Add to Cart
                    </Button>
                    
                    <Button 
                      variant="outline" 
                      className="w-full sm:w-auto"
                    >
                      Buy Now
                    </Button>
                  </div>
                </Form>
              </div>
            </div>
          </div>

          {/* Product Details Section */}
          <div className="mt-12 border-t border-neutral-200 pt-12">
            <h2 className="text-xl font-bold text-neutral-900">Product Details</h2>
            <div className="mt-4 prose prose-neutral max-w-none">
              <p>
                This product is carefully crafted with attention to detail. It features premium materials and construction 
                that ensure durability and satisfaction. Our products go through rigorous quality checks to meet the highest standards.
              </p>
              <p>
                Please note that colors may vary slightly from the images shown on your screen due to differences in device displays.
              </p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}