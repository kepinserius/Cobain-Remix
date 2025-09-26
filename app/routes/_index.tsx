import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ProductCard from "../components/ProductCard";
import { formatPrice } from "../utils/price";

interface ProductData {
  id: string;
  name: string;
  description: string;
  price: number;
  slug: string;
  vendor: {
    name: string;
  };
  images: Array<{
    url: string;
  }>;
}

export async function loader({ request }: LoaderFunctionArgs) {
  // Get featured/recommended products
  const products = await prisma.product.findMany({
    take: 8,
    include: {
      vendor: true,
      images: {
        take: 1,
        orderBy: { order: 'asc' }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  // Get popular categories
  const categories = await prisma.category.findMany({
    take: 6,
    include: {
      _count: {
        select: { products: true }
      }
    }
  });

  return json({ 
    products: products.map(p => ({
      id: p.id,
      name: p.name,
      description: p.description || '',
      price: p.price,
      slug: p.slug,
      vendor: {
        name: p.vendor.name
      },
      images: p.images
    })),
    categories 
  });
}

export default function Index() {
  const { products, categories } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        {/* Hero Section */}
        <div className="bg-gradient-to-r from-primary-500 to-primary-700 text-white">
          <div className="max-w-7xl mx-auto py-16 px-4 sm:py-24 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                Discover Amazing Products
              </h1>
              <p className="mt-6 max-w-lg mx-auto text-xl text-primary-100">
                Shop from hundreds of vendors offering unique products you won't find anywhere else
              </p>
              <div className="mt-10">
                <Link
                  to="/products"
                  className="inline-block bg-white text-primary-600 px-8 py-3 border border-transparent text-base font-medium rounded-md hover:bg-neutral-100"
                >
                  Shop Now
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Popular Categories */}
        <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
          <div className="sm:flex sm:items-baseline sm:justify-between">
            <h2 className="text-2xl font-bold text-neutral-900">Shop by Category</h2>
            <Link
              to="/categories"
              className="hidden text-sm font-medium text-primary-600 hover:text-primary-500 sm:block"
            >
              Browse all categories<span aria-hidden="true"> &rarr;</span>
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-3 xl:gap-x-8">
            {categories.map((category) => (
              <div
                key={category.id}
                className="group aspect-w-1 aspect-h-1 rounded-lg bg-gray-200 overflow-hidden"
              >
                <div className="bg-secondary-100 w-full h-full flex items-center justify-center">
                  <div className="text-center p-4">
                    <h3 className="text-lg font-medium text-neutral-900">{category.name}</h3>
                    <p className="mt-1 text-sm text-neutral-500">
                      {category._count.products} products
                    </p>
                  </div>
                </div>
                <div className="bg-white absolute inset-0 bg-gradient-to-t from-white via-white/0 opacity-0 group-hover:opacity-100 transition-opacity flex items-end">
                  <Link
                    to={`/categories/${category.id}`}
                    className="w-full bg-neutral-900 bg-opacity-25 p-4 text-center"
                  >
                    <span className="text-base font-medium text-white">Shop now</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center sm:hidden">
            <Link
              to="/categories"
              className="text-sm font-medium text-primary-600 hover:text-primary-500"
            >
              Browse all categories<span aria-hidden="true"> &rarr;</span>
            </Link>
          </div>
        </div>

        {/* Featured Products */}
        <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
          <div className="sm:flex sm:items-baseline sm:justify-between">
            <h2 className="text-2xl font-bold text-neutral-900">Featured Products</h2>
            <Link
              to="/products"
              className="hidden text-sm font-medium text-primary-600 hover:text-primary-500 sm:block"
            >
              Browse all products<span aria-hidden="true"> &rarr;</span>
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-y-10 gap-x-6 sm:grid-cols-2 lg:grid-cols-4 xl:gap-x-8">
            {products.map((product) => {
              const imageUrl = product.images.length > 0 ? product.images[0].url : undefined;
              return (
                <ProductCard
                  key={product.id}
                  id={product.id}
                  name={product.name}
                  description={product.description}
                  price={product.price}
                  slug={product.slug}
                  imageUrl={imageUrl}
                  vendorName={product.vendor.name}
                />
              );
            })}
          </div>

          <div className="mt-8 text-center sm:hidden">
            <Link
              to="/products"
              className="text-sm font-medium text-primary-600 hover:text-primary-500"
            >
              Browse all products<span aria-hidden="true"> &rarr;</span>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}