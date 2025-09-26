# Multi-Vendor E-Commerce Platform

A comprehensive multi-vendor e-commerce platform built with Remix JS, TypeScript, and MySQL. This application allows customers to shop from multiple vendors, vendors to manage their products and orders, and administrators to oversee the platform.

## Features

### 🛍️ Customer Features
- Browse products from multiple vendors
- Search and filter products by category, price, and name
- Add products to cart with real-time inventory validation
- Complete checkout process with secure payment processing
- Track order status and history
- User account management

### 🏪 Vendor Features
- Dashboard to manage products and inventory
- Real-time sales analytics and reporting
- Order management system
- Product variant management
- Inventory tracking with reserved stock

### 🛠️ Admin Features
- Vendor approval and management
- Order oversight and dispute resolution
- Platform-wide analytics
- User management
- Category management

### 🔐 Security & Authentication
- Secure session management with httpOnly cookies
- Role-based access control (Customer, Vendor, Admin)
- Input validation and CSRF protection
- Secure payment processing

### 💳 Payment & Orders
- Stripe integration for payment processing
- Real-time inventory validation
- Order status tracking
- Email notifications for order updates

## Tech Stack

- **Frontend**: React, Remix JS
- **Styling**: Tailwind CSS
- **Backend**: Node.js
- **Database**: MySQL (via Prisma ORM)
- **Authentication**: Secure session management
- **Payments**: Stripe
- **Email**: NodeMailer
- **Background Jobs**: Custom job queue system

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- MySQL database
- Stripe account for payment processing

### Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd multi-vendor-ecommerce
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
Create a `.env` file in the root directory with the following variables:

```env
# Database
DATABASE_URL="mysql://username:password@localhost:3306/multivendor_ecommerce"

# Session
SESSION_SECRET="your-super-secret-session-key-here-change-this-in-production"

# Stripe
STRIPE_PUBLISHABLE_KEY="pk_test_..."
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

# SMTP/Email
SMTP_HOST="smtp.example.com"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="your-email@example.com"
SMTP_PASS="your-app-password"
SMTP_FROM="noreply@multishop.com"

# Node environment
NODE_ENV="development"
```

4. **Set up the database**
```bash
# Run database migrations
npx prisma migrate dev

# Generate Prisma client
npx prisma generate
```

5. **Run the development server**
```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

## Project Structure

```
app/
├── routes/                 # Application routes (with nested routing)
│   ├── _index.tsx         # Home page
│   ├── products.tsx       # Product listing
│   ├── products.$productId.tsx # Product detail
│   ├── vendors.$vendorSlug.tsx # Vendor page
│   ├── cart.tsx           # Shopping cart
│   ├── checkout.tsx       # Checkout process
│   ├── account/           # User account routes
│   │   ├── index.tsx
│   │   └── orders.tsx
│   └── admin/             # Admin routes
│       ├── vendors.tsx
│       └── orders.tsx
├── components/            # Reusable UI components
│   ├── Navbar.tsx
│   ├── Footer.tsx
│   ├── ProductCard.tsx
│   └── Button.tsx
├── lib/                   # Core application libraries
│   ├── db.server.ts       # Prisma database client
│   ├── session.server.ts  # Session management
│   └── stripe.server.ts   # Stripe integration
├── services/              # Business logic services
│   ├── email.server.ts    # Email service
│   └── jobs.server.ts     # Background job processing
├── styles/                # Styling files
│   └── tailwind.css       # Tailwind configuration
├── utils/                 # Utility functions
│   └── price.ts           # Price formatting utilities
└── entry.client.tsx       # Client-side entry point
└── entry.server.tsx       # Server-side entry point
└── root.tsx               # Root component
```

## Database Schema

The application uses the following main models:

- **User**: Customer, Vendor, or Admin accounts
- **Vendor**: Store information for vendors
- **Product**: Product information with variants
- **Inventory**: Stock tracking for products and variants
- **Order**: Order information and status
- **OrderItem**: Individual items in an order
- **Payment**: Payment processing information
- **Category**: Product categorization
- **Address**: User addresses
- **Job**: Background job queue

## Key Functionality

### Authentication System
- Secure session-based authentication
- Role-based access control
- Protected routes for vendors and admins

### Product Management
- Detailed product pages with variants
- Vendor-specific product management
- Category-based organization

### Cart & Checkout
- Real-time inventory validation
- Secure payment processing via Stripe
- Order status tracking

### Email Notifications
- Order confirmations
- Status updates
- Vendor notifications

## Deployment

### Prerequisites for Production
1. SSL certificate for secure connections
2. Production database
3. Stripe live keys
4. Production email service
5. Environment variables configured for production

### Building for Production
```bash
npm run build
npm start
```

## Environment Variables

Required environment variables:

- `DATABASE_URL`: MySQL database connection string
- `SESSION_SECRET`: Secret key for session encryption
- `STRIPE_PUBLISHABLE_KEY`: Stripe publishable key
- `STRIPE_SECRET_KEY`: Stripe secret key
- `STRIPE_WEBHOOK_SECRET`: Stripe webhook secret
- `SMTP_HOST`: Email server host
- `SMTP_PORT`: Email server port
- `SMTP_USER`: Email server user
- `SMTP_PASS`: Email server password
- `SMTP_FROM`: From address for emails

## API Endpoints

### Public Routes
- `/` - Home page
- `/products` - Product listing
- `/products/:productId` - Product detail
- `/vendors/:vendorSlug` - Vendor store
- `/cart` - Shopping cart
- `/checkout` - Checkout process
- `/categories` - Category listing
- `/categories/:categoryId` - Category products
- `/search` - Search functionality

### Protected Routes
- `/account` - User dashboard
- `/account/orders` - Order history
- `/admin/*` - Admin dashboard
- `/vendor/*` - Vendor dashboard

### API Routes
- `/webhook/stripe` - Stripe webhook for payment processing

## Development Notes

### Adding New Routes
1. Create a new file in the `app/routes/` directory
2. Follow Remix's file-based routing convention
3. Export required loader and action functions if needed

### Component Creation
1. Create components in the `app/components/` directory
2. Use Tailwind CSS for styling
3. Follow consistent naming conventions

### Database Migrations
1. Update the Prisma schema in `prisma/schema.prisma`
2. Run `npx prisma migrate dev` to create and apply migration
3. Run `npx prisma generate` to update client

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Commit your changes (`git commit -m 'Add amazing feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

If you encounter any issues or have questions, please open an issue in the repository.