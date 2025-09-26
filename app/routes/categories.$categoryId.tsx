import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ProductCard from "../components/ProductCard";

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

interface CategoryData {
  id: string;
  name: string;
  description: string | null;
}

export async function loader({ params, request }: LoaderFunctionArgs) {
  const { categoryId } = params;
  
  if (!categoryId) {
    throw new Error("Category ID is required");
  }

  const url = new URL(request.url);
  const search = url.searchParams.get("search");
  
  // Build where clause based on filters
  const whereClause: any = {
    categoryId: categoryId
  };
  if (search) {
    whereClause.name = {
      contains: search,
      mode: 'insensitive'
    };
  }

  // Get category info
  const category = await prisma.category.findUnique({
    where: { id: categoryId }
  });

  if (!category) {
    throw new Response("Category not found", { status: 404 });
  }

  // Get products in this category
  const products = await prisma.product.findMany({
    where: whereClause,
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

  return json({ 
    category: {
      id: category.id,
      name: category.name,
      description: category.description
    },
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
    searchQuery: search || ""
  });
}

export default function CategoryPage() {
  const { category, products, searchQuery } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <h1 className="text-3xl font-bold text-neutral-900">{category.name}</h1>
            {category.description && (
              <p className="mt-2 text-neutral-600">{category.description}</p>
            )}
          </div>
          
          <div className="flex flex-col md:flex-row gap-6">
            {/* Filters Sidebar */}
            <aside className="md:w-1/4">
              <div className="bg-white p-4 rounded-lg shadow">
                <h2 className="text-lg font-medium text-neutral-900 mb-4">Filters</h2>
                
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-medium text-neutral-900 mb-2">Categories</h3>
                    <ul className="space-y-2">
                      <li>
                        <Link 
                          to="/products" 
                          className="block px-2 py-1 text-sm text-neutral-500 hover:text-neutral-800"
                        >
                          All Products
                        </Link>
                      </li>
                      <li>
                        <span className="block px-2 py-1 text-sm font-medium text-primary-600">
                          {category.name}
                        </span>
                      </li>
                    </ul>
                  </div>
                  
                  <div>
                    <h3 className="text-sm font-medium text-neutral-900 mb-2">Price Range</h3>
                    <div className="space-y-2">
                      <div className="flex items-center">
                        <input 
                          type="checkbox" 
                          id="price-range-1" 
                          className="h-4 w-4 text-primary-600 border-neutral-300 rounded"
                        />
                        <label htmlFor="price-range-1" className="ml-2 text-sm text-neutral-500">
                          Under $25
                        </label>
                      </div>
                      <div className="flex items-center">
                        <input 
                          type="checkbox" 
                          id="price-range-2" 
                          className="h-4 w-4 text-primary-600 border-neutral-300 rounded"
                        />
                        <label htmlFor="price-range-2" className="ml-2 text-sm text-neutral-500">
                          $25 to $50
                        </label>
                      </div>
                      <div className="flex items-center">
                        <input 
                          type="checkbox" 
                          id="price-range-3" 
                          className="h-4 w-4 text-primary-600 border-neutral-300 rounded"
                        />
                        <label htmlFor="price-range-3" className="ml-2 text-sm text-neutral-500">
                          Over $50
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
            
            {/* Product Grid */}
            <div className="md:w-3/4">
              <div className="mb-4">
                <form method="GET" className="flex">
                  <input
                    type="text"
                    name="search"
                    placeholder="Search products in this category..."
                    defaultValue={searchQuery}
                    className="flex-grow px-4 py-2 border border-neutral-300 rounded-l-lg focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                  />
                  <button 
                    type="submit"
                    className="bg-primary-500 text-white px-4 py-2 rounded-r-lg hover:bg-primary-600"
                  >
                    Search
                  </button>
                </form>
              </div>
              
              <div className="grid grid-cols-1 gap-y-10 gap-x-6 sm:grid-cols-2 lg:grid-cols-3 xl:gap-x-8">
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
              
              {products.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-neutral-500">No products found in this category.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}