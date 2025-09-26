import { Link } from "@remix-run/react";

export default function Footer() {
  return (
    <footer className="bg-white border-t border-neutral-200">
      <div className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-neutral-500 tracking-wider uppercase">
              MultiShop
            </h3>
            <p className="mt-4 text-base text-neutral-500">
              The best multi-vendor marketplace for all your shopping needs.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-neutral-500 tracking-wider uppercase">
              Products
            </h3>
            <ul className="mt-4 space-y-4">
              <li>
                <Link
                  to="/products"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Popular Products
                </Link>
              </li>
              <li>
                <Link
                  to="/products"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Newest Items
                </Link>
              </li>
              <li>
                <Link
                  to="/products"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Categories
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-neutral-500 tracking-wider uppercase">
              Company
            </h3>
            <ul className="mt-4 space-y-4">
              <li>
                <Link
                  to="/about"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Contact
                </Link>
              </li>
              <li>
                <Link
                  to="/careers"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Careers
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-neutral-500 tracking-wider uppercase">
              Support
            </h3>
            <ul className="mt-4 space-y-4">
              <li>
                <Link
                  to="/help"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Help Center
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="text-base text-neutral-500 hover:text-neutral-900"
                >
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 border-t border-neutral-200 pt-8">
          <p className="text-base text-neutral-400 text-center">
            &copy; 2023 MultiShop. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}