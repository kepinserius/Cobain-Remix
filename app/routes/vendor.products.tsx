import type { LoaderFunctionArgs, ActionFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { Link, useLoaderData, Form } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import { requireVendor } from "../lib/session.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Button } from "../components/Button";
import { formatPrice } from "../utils/price";

interface ProductData {
  id: string;
  name: string;
  slug: string;
  price: number;
  description: string | null;
  inventory: Array<{
    id: string;
    quantity: number;
    reservedStock: number;
    variantId: string | null;
    variant: {
      name: string;
    } | null;
  }>;
  variants: Array<{
    id: string;
    name: string;
  }>;
  images: Array<{
    url: string;
  }>;
}

export async function loader({ request }: LoaderFunctionArgs) {
  const userId = await requireVendor(request);
  
  // Get vendor's products
  const vendor = await prisma.vendor.findUnique({
    where: { userId },
    include: {
      products: {
        include: {
          inventory: {
            include: {
              variant: true
            }
          },
          variants: true,
          images: {
            take: 1
          }
        }
      }
    }
  });

  if (!vendor) {
    throw new Response("Vendor not found", { status: 404 });
  }
  
  const products = vendor.products.map(p => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    description: p.description,
    inventory: p.inventory.map(inv => ({
      id: inv.id,
      quantity: inv.quantity,
      reservedStock: inv.reservedStock,
      variantId: inv.variantId,
      variant: inv.variant
    })),
    variants: p.variants,
    images: p.images
  }));

  return json({ 
    products,
    vendorId: vendor.id
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const userId = await requireVendor(request);
  const formData = await request.formData();
  const intent = formData.get("intent") as string;
  const productId = formData.get("productId") as string;
  
  if (intent === "delete" && productId) {
    // Check if the product belongs to this vendor
    const product = await prisma.product.findFirst({
      where: {
        id: productId,
        vendor: {
          userId
        }
      }
    });
    
    if (!product) {
      return json({ error: "Product not found or doesn't belong to you" }, { status: 404 });
    }
    
    // Delete the product
    await prisma.product.delete({
      where: { id: productId }
    });
  }
  
  return redirect("/vendor/products");
}

export default function VendorProducts() {
  const { products } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <div className="flex justify-between items-center">
              <h1 className="text-3xl font-bold text-neutral-900">Manage Products</h1>
              <Button variant="primary">
                <Link to="/vendor/products/new">Add Product</Link>
              </Button>
            </div>
            
            <div className="mt-8 flex flex-col">
              <div className="-my-2 -mx-4 overflow-x-auto sm:-mx-6 lg:-mx-8">
                <div className="inline-block min-w-full py-2 align-middle md:px-6 lg:px-8">
                  <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
                    <table className="min-w-full divide-y divide-neutral-300">
                      <thead className="bg-neutral-50">
                        <tr>
                          <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-neutral-900 sm:pl-6">
                            Product
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Price
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Inventory
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Variants
                          </th>
                          <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 bg-white">
                        {products.map((product) => {
                          const imageUrl = product.images.length > 0 
                            ? product.images[0].url 
                            : undefined;
                          const totalInventory = product.inventory.reduce(
                            (sum, inv) => sum + (inv.quantity - inv.reservedStock), 
                            0
                          );
                          
                          return (
                            <tr key={product.id}>
                              <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-neutral-900 sm:pl-6">
                                <div className="flex items-center">
                                  {imageUrl ? (
                                    <img 
                                      src={imageUrl} 
                                      alt={product.name} 
                                      className="h-10 w-10 rounded-md object-cover"
                                    />
                                  ) : (
                                    <div className="h-10 w-10 rounded-md bg-secondary-100 flex items-center justify-center">
                                      <span className="text-neutral-500">No image</span>
                                    </div>
                                  )}
                                  <div className="ml-4">
                                    <div className="font-medium text-neutral-900">{product.name}</div>
                                    <div className="text-neutral-500">{product.slug}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                                {formatPrice(product.price)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                                {totalInventory} available
                              </td>
                              <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                                {product.variants.length} variants
                              </td>
                              <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                                <div className="flex space-x-2">
                                  <Button variant="outline" size="sm">
                                    <Link to={`/products/${product.slug}`}>
                                      View
                                    </Link>
                                  </Button>
                                  <Button variant="outline" size="sm">
                                    <Link to={`/vendor/products/${product.id}/edit`}>
                                      Edit
                                    </Link>
                                  </Button>
                                  <Form method="post" className="inline">
                                    <input type="hidden" name="productId" value={product.id} />
                                    <input type="hidden" name="intent" value="delete" />
                                    <Button type="submit" variant="outline" size="sm" className="text-red-600 hover:text-red-900">
                                      Delete
                                    </Button>
                                  </Form>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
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