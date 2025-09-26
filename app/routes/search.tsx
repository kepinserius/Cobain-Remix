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

export async function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const query = url.searchParams.get("q");
  
  if (!query) {
    return json({ 
      products: [],
      categories: [],
      searchQuery: ""
    });
  }
  
  // Search products by name
  const products = await prisma.product.findMany({
    where: {
      name: {
        contains: query,
        mode: 'insensitive'
      }
    },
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
  
  // Search categories by name
  const categories = await prisma.category.findMany({
    where: {
      name: {
        contains: query,
        mode: 'insensitive'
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
    categories,
    searchQuery: query
  });
}

export default function SearchResults() {
  const { products, categories, searchQuery } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <h1 className="text-3xl font-bold text-neutral-900">Search Results</h1>
            <p className="mt-2 text-neutral-600">
              {searchQuery ? `Results for "${searchQuery}"` : "Enter a search term"}
            </p>
          </div>
          
          {searchQuery && (
            <div className="flex flex-col md:flex-row gap-6">
              {/* Categories Results */}
              {categories.length > 0 && (
                <aside className="md:w-1/4">
                  <div className="bg-white p-4 rounded-lg shadow">
                    <h2 className="text-lg font-medium text-neutral-900 mb-4">Categories</h2>
                    <ul className="space-y-2">
                      {categories.map(category => (
                        <li key={category.id}>
                          <Link 
                            to={`/categories/${category.id}`} 
                            className="block px-2 py-1 text-sm text-neutral-500 hover:text-neutral-800 hover:bg-neutral-50 rounded"
                          >
                            {category.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>
              )}
              
              {/* Product Grid */}
              <div className={`${categories.length > 0 ? 'md:w-3/4' : 'w-full'}`}>
                <div className="mb-6">
                  <form method="GET" className="flex">
                    <input
                      type="text"
                      name="q"
                      placeholder="Search products..."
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
                
                <h2 className="text-xl font-bold text-neutral-900 mb-4">
                  Products ({products.length})
                </h2>
                
                {products.length > 0 ? (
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
                ) : (
                  <div className="text-center py-12">
                    <p className="text-neutral-500">No products found matching your search.</p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {!searchQuery && (
            <div className="text-center py-12">
              <p className="text-neutral-500">Please enter a search term above.</p>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}