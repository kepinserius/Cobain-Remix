import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

interface CategoryData {
  id: string;
  name: string;
  description: string | null;
  _count: {
    products: number;
  };
}

export async function loader({ request }: LoaderFunctionArgs) {
  const categories = await prisma.category.findMany({
    include: {
      _count: {
        select: { products: true }
      }
    },
    orderBy: {
      name: 'asc'
    }
  });

  return json({
    categories: categories.map(c => ({
      id: c.id,
      name: c.name,
      description: c.description,
      _count: {
        products: c._count.products
      }
    }))
  });
}

export default function Categories() {
  const { categories } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <h1 className="text-3xl font-bold text-neutral-900">Categories</h1>
          </div>
          
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <Link 
                key={category.id} 
                to={`/categories/${category.id}`}
                className="block"
              >
                <div className="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow">
                  <div className="bg-secondary-100 h-48 flex items-center justify-center">
                    <div className="text-center p-4">
                      <h2 className="text-xl font-bold text-neutral-900">{category.name}</h2>
                      <p className="mt-2 text-neutral-600">
                        {category._count.products} products
                      </p>
                      {category.description && (
                        <p className="mt-2 text-sm text-neutral-500 line-clamp-2">
                          {category.description}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          
          {categories.length === 0 && (
            <div className="text-center py-12">
              <p className="text-neutral-500">No categories available.</p>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}