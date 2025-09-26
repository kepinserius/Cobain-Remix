import { Link } from "@remix-run/react";
import { Button } from "./Button";

interface ProductCardProps {
  id: string;
  name: string;
  description: string;
  price: number; // price in cents
  imageUrl?: string;
  vendorName?: string;
  slug: string;
}

export default function ProductCard({
  id,
  name,
  description,
  price,
  imageUrl,
  vendorName,
  slug,
}: ProductCardProps) {
  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(price / 100);

  return (
    <div className="product-card">
      <div className="aspect-w-3 aspect-h-4 w-full overflow-hidden rounded-md bg-gray-200">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            className="h-60 w-full object-cover object-center"
          />
        ) : (
          <div className="h-60 w-full bg-secondary-100 flex items-center justify-center">
            <span className="text-neutral-500">No image</span>
          </div>
        )}
      </div>
      <div className="mt-4">
        <h3 className="text-lg font-medium text-neutral-900">
          <Link to={`/products/${slug}`}>
            <span aria-hidden="true" className="absolute inset-0" />
            {name}
          </Link>
        </h3>
        {vendorName && (
          <p className="mt-1 text-sm text-neutral-500">by {vendorName}</p>
        )}
        <p className="mt-1 text-sm text-neutral-500 line-clamp-2">{description}</p>
        <div className="mt-2 flex items-center justify-between">
          <p className="text-lg font-medium text-primary-500">{formattedPrice}</p>
          <Button variant="outline" size="sm">
            Add to Cart
          </Button>
        </div>
      </div>
    </div>
  );
}