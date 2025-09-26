import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import { requireVendor } from "../lib/session.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { formatPrice } from "../utils/price";

interface ProductData {
  id: string;
  name: string;
  slug: string;
  price: number;
  inventory: Array<{
    quantity: number;
    reservedStock: number;
  }>;
  _count: {
    orderItems: number;
  };
}

interface OrderItemData {
  id: string;
  quantity: number;
  price: number;
  order: {
    id: string;
    status: string;
    createdAt: Date;
    user: {
      firstName: string | null;
      lastName: string | null;
    };
  };
}

export async function loader({ request }: LoaderFunctionArgs) {
  const userId = await requireVendor(request);
  
  // Get vendor info
  const vendor = await prisma.vendor.findUnique({
    where: { userId },
    include: {
      products: {
        include: {
          inventory: true,
          _count: {
            select: { orderItems: true }
          }
        }
      }
    }
  });

  if (!vendor) {
    throw new Response("Vendor not found", { status: 404 });
  }

  // Get recent orders for this vendor's products
  const orderItems = await prisma.orderItem.findMany({
    where: {
      product: {
        vendorId: vendor.id
      }
    },
    include: {
      order: {
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true
            }
          }
        }
      }
    },
    take: 10,
    orderBy: {
      createdAt: 'desc'
    }
  });

  return json({
    vendor: {
      id: vendor.id,
      name: vendor.name,
      slug: vendor.slug,
    },
    products: vendor.products.map(p => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: p.price,
      inventory: p.inventory.map(inv => ({
        quantity: inv.quantity,
        reservedStock: inv.reservedStock
      })),
      _count: {
        orderItems: p._count.orderItems
      }
    })),
    orders: orderItems.map(oi => ({
      id: oi.id,
      quantity: oi.quantity,
      price: oi.price,
      order: {
        id: oi.order.id,
        status: oi.order.status,
        createdAt: oi.order.createdAt,
        user: {
          firstName: oi.order.user.firstName,
          lastName: oi.order.user.lastName
        }
      }
    }))
  });
}

export default function VendorDashboard() {
  const { vendor, products, orders } = useLoaderData<typeof loader>();

  // Calculate stats
  const totalProducts = products.length;
  const totalRevenue = orders
    .filter(order => order.order.status === 'COMPLETED')
    .reduce((sum, order) => sum + (order.price * order.quantity), 0);
  const pendingOrders = orders.filter(order => 
    order.order.status === 'PENDING' || 
    order.order.status === 'PAID' || 
    order.order.status === 'PROCESSING'
  ).length;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <h1 className="text-3xl font-bold text-neutral-900">Vendor Dashboard</h1>
            
            {/* Stats */}
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-primary-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-primary-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-neutral-500 truncate">Total Products</dt>
                        <dd className="flex items-baseline">
                          <div className="text-2xl font-semibold text-neutral-900">{totalProducts}</div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-primary-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-primary-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-neutral-500 truncate">Total Revenue</dt>
                        <dd className="flex items-baseline">
                          <div className="text-2xl font-semibold text-neutral-900">{formatPrice(totalRevenue)}</div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-primary-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-primary-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-neutral-500 truncate">Pending Orders</dt>
                        <dd className="flex items-baseline">
                          <div className="text-2xl font-semibold text-neutral-900">{pendingOrders}</div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white overflow-hidden shadow rounded-lg">
                <div className="px-4 py-5 sm:p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 bg-primary-100 rounded-md p-3">
                      <svg className="h-6 w-6 text-primary-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                      </svg>
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-neutral-500 truncate">Total Sales</dt>
                        <dd className="flex items-baseline">
                          <div className="text-2xl font-semibold text-neutral-900">{orders.length}</div>
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Products Table */}
              <div className="bg-white shadow overflow-hidden sm:rounded-lg">
                <div className="px-4 py-5 border-b border-neutral-200 sm:px-6">
                  <h3 className="text-lg leading-6 font-medium text-neutral-900">Your Products</h3>
                  <p className="mt-1 text-sm text-neutral-500">Manage your products and inventory</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-neutral-200">
                    <thead className="bg-neutral-50">
                      <tr>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Product
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Price
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Inventory
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Orders
                        </th>
                        <th scope="col" className="relative px-6 py-3">
                          <span className="sr-only">Edit</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-neutral-200">
                      {products.map((product) => {
                        const availableStock = product.inventory.reduce(
                          (sum, inv) => sum + (inv.quantity - inv.reservedStock), 
                          0
                        );
                        
                        return (
                          <tr key={product.id}>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-medium text-neutral-900">{product.name}</div>
                              <div className="text-sm text-neutral-500">{product.slug}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500">
                              {formatPrice(product.price)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500">
                              {availableStock} available
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500">
                              {product._count.orderItems}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <Link to={`/products/${product.slug}`} className="text-primary-600 hover:text-primary-900 mr-4">
                                View
                              </Link>
                              <Link to={`/vendor/products/${product.id}/edit`} className="text-primary-600 hover:text-primary-900">
                                Edit
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="bg-neutral-50 px-4 py-3 sm:px-6">
                  <Link 
                    to={`/vendor/products/new`} 
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                  >
                    Add Product
                  </Link>
                </div>
              </div>

              {/* Recent Orders */}
              <div className="bg-white shadow overflow-hidden sm:rounded-lg">
                <div className="px-4 py-5 border-b border-neutral-200 sm:px-6">
                  <h3 className="text-lg leading-6 font-medium text-neutral-900">Recent Orders</h3>
                  <p className="mt-1 text-sm text-neutral-500">Orders for your products</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-neutral-200">
                    <thead className="bg-neutral-50">
                      <tr>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Order
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Customer
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wider">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-neutral-200">
                      {orders.map((orderItem) => (
                        <tr key={orderItem.id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-neutral-900">
                            <Link 
                              to={`/vendor/orders/${orderItem.order.id}`}
                              className="text-primary-600 hover:text-primary-900"
                            >
                              {orderItem.order.id.substring(0, 8)}...
                            </Link>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500">
                            {orderItem.order.user.firstName} {orderItem.order.user.lastName}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500">
                            <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${
                              orderItem.order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                              orderItem.order.status === 'PAID' ? 'bg-blue-100 text-blue-800' :
                              orderItem.order.status === 'PROCESSING' ? 'bg-indigo-100 text-indigo-800' :
                              orderItem.order.status === 'SHIPPED' ? 'bg-purple-100 text-purple-800' :
                              orderItem.order.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {orderItem.order.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500">
                            {new Date(orderItem.order.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500">
                            {formatPrice(orderItem.price * orderItem.quantity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="bg-neutral-50 px-4 py-3 sm:px-6">
                  <Link 
                    to={`/vendor/orders`} 
                    className="text-sm font-medium text-primary-600 hover:text-primary-900"
                  >
                    View all orders
                  </Link>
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