import type { LoaderFunctionArgs, ActionFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { Link, useLoaderData, Form } from "@remix-run/react";
import { prisma } from "../lib/db.server";
import { requireAdmin } from "../lib/session.server";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Button } from "../components/Button";

interface VendorData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  userId: string;
  user: {
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
  createdAt: Date;
}

export async function loader({ request }: LoaderFunctionArgs) {
  await requireAdmin(request);
  
  const vendors = await prisma.vendor.findMany({
    include: {
      user: {
        select: {
          email: true,
          firstName: true,
          lastName: true
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  return json({
    vendors: vendors.map(v => ({
      id: v.id,
      name: v.name,
      slug: v.slug,
      description: v.description,
      userId: v.userId,
      user: {
        email: v.user.email,
        firstName: v.user.firstName,
        lastName: v.user.lastName
      },
      createdAt: v.createdAt
    }))
  });
}

export async function action({ request }: ActionFunctionArgs) {
  await requireAdmin(request);
  const formData = await request.formData();
  const intent = formData.get("intent") as string;
  const vendorId = formData.get("vendorId") as string;
  
  if (intent === "approve" && vendorId) {
    // In a real application, you might want to update a status field
    // For now, we'll just redirect since vendors are created directly in this demo
    return redirect("/admin/vendors");
  }
  
  return json({ error: "Invalid action" }, { status: 400 });
}

export default function AdminVendors() {
  const { vendors } = useLoaderData<typeof loader>();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-6 sm:px-0">
            <div className="flex justify-between items-center">
              <h1 className="text-3xl font-bold text-neutral-900">Vendor Management</h1>
              <Button variant="primary">
                <Link to="/admin/vendors/new">Add New Vendor</Link>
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
                            Vendor
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Owner
                          </th>
                          <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-neutral-900">
                            Created
                          </th>
                          <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 bg-white">
                        {vendors.map((vendor) => (
                          <tr key={vendor.id}>
                            <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-neutral-900 sm:pl-6">
                              <div className="flex items-center">
                                <div>
                                  <div className="font-medium text-neutral-900">{vendor.name}</div>
                                  <div className="text-neutral-500">{vendor.slug}</div>
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                              <div className="text-neutral-900">
                                {vendor.user.firstName} {vendor.user.lastName}
                              </div>
                              <div className="text-neutral-500">{vendor.user.email}</div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-neutral-500">
                              {new Date(vendor.createdAt).toLocaleDateString()}
                            </td>
                            <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                              <div className="flex space-x-2">
                                <Button variant="outline" size="sm">
                                  <Link to={`/admin/vendors/${vendor.id}`}>
                                    View
                                  </Link>
                                </Button>
                                <Button variant="outline" size="sm">
                                  <Link to={`/vendors/${vendor.slug}`}>
                                    Shop
                                  </Link>
                                </Button>
                              </div>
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