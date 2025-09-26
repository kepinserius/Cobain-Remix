import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import { requireAdmin } from "../lib/session.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { formatPrice } from "../utils/price";

interface OrderItemData {
  id: string;
  quantity: number;
  price: number;
  product: {
    name: string;
    slug: string;
  };
}

interface OrderData {
  id: string;
  status: string;
  totalAmount: number;
  createdAt: Date;
  user: {
    firstName: string | null;
    lastName: string | null;
    email: string;
  };
  items: OrderItemData[];
}

export async function loader({ request }: LoaderFunctionArgs) {
  await requireAdmin(request);
  
  const orders = await prisma.order.findMany({
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
          email: true
        }
      },
      items: {
        include: {
          product: {
            select: {
              name: true,
              slug: true
            }
          }
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  return json({
    orders: orders.map(order => ({
      id: order.id,
      status: order.status,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
      user: {
        firstName: order.user.firstName,
        lastName: order.user.lastName,
        email: order.user.email
      },
      items: order.items.map(item => ({
        id: item.id,
        quantity: item.quantity,
        price: item.price,
        product: {
          name: item.product.name,
          slug: item.product.slug
        }
      }))
    }))
  });
}

export default function AdminOrders() {
  const { orders } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <h1 className="text-3xl font-bold text-neutral-900">Order Management</h1>
            
            <div className="mt-8 flex flex-col">
              <div className="-my-2 -mx-4 overflow-x-auto sm:-mx-6 lg:-mx-8">
                <div className="inline-block min-w-full py-2 align-middle md:px-6 lg:px-8">
                  <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
                    <table className="min-w-full divide-y divide-neutral-300">
                      <thead className="bg-neutral-50">
                        <tr>
                          <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-neutral-900 sm:pl-6">
                            Order
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Customer
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Status
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Items
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Total
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Date
                          </th>
                          <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 bg-white">
                        {orders.map((order) => (
                          <tr key={order.id}>
                            <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-neutral-900 sm:pl-6">
                              <Link to={`/admin/orders/${order.id}`} className="text-primary-600 hover:text-primary-900">
                                {order.id.substring(0, 8)}...
                              </Link>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                              <div className="text-neutral-900">
                                {order.user.firstName} {order.user.lastName}
                              </div>
                              <div className="text-neutral-500">{order.user.email}</div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                              <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${
                                order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                                order.status === 'PAID' ? 'bg-blue-100 text-blue-800' :
                                order.status === 'PROCESSING' ? 'bg-indigo-100 text-indigo-800' :
                                order.status === 'SHIPPED' ? 'bg-purple-100 text-purple-800' :
                                order.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {order.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                              {order.items.length}
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                              {formatPrice(order.totalAmount)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </td>
                            <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                              <Link 
                                to={`/admin/orders/${order.id}`} 
                                className="text-primary-600 hover:text-primary-900"
                              >
                                View
                                <span className="sr-only">, {order.id}</span>
                              </Link>
                            </td>
                          </tr>
                        ))}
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