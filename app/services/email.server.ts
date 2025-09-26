import nodemailer from 'nodemailer';
import { prisma } from '../lib/db.server';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

// Create a transporter for sending emails
const transporter = nodemailer.createTransporter({
  // This configuration would be replaced with your actual email service provider
  // For development, you can use Ethereal or other testing services
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Function to send order confirmation email
export async function sendOrderConfirmationEmail(
  userEmail: string,
  orderId: string,
  orderItems: Array<{ name: string; quantity: number; price: number }>,
  totalAmount: number
) {
  const htmlContent = `
    <h1>Order Confirmation</h1>
    <p>Thank you for your order! Your order ID is: <strong>${orderId}</strong></p>
    <h2>Order Summary</h2>
    <ul>
      ${orderItems.map(item => `
        <li>${item.name} x${item.quantity} - ${formatCurrency(item.price * item.quantity)}</li>
      `).join('')}
    </ul>
    <p><strong>Total: ${formatCurrency(totalAmount)}</strong></p>
    <p>You can track your order status in your account dashboard.</p>
  `;
  
  const textContent = `
    Order Confirmation
    Thank you for your order! Your order ID is: ${orderId}
    
    Order Summary:
    ${orderItems.map(item => `${item.name} x${item.quantity} - ${formatCurrency(item.price * item.quantity)}`).join('\n')}
    
    Total: ${formatCurrency(totalAmount)}
    
    You can track your order status in your account dashboard.
  `;

  const mailOptions: EmailOptions = {
    to: userEmail,
    subject: \`Order Confirmation - ${orderId}\`,
    html: htmlContent,
    text: textContent
  };

  return sendEmail(mailOptions);
}

// Function to send order status update email
export async function sendOrderStatusUpdateEmail(
  userEmail: string,
  orderId: string,
  status: string,
  message?: string
) {
  const statusMessages: Record<string, string> = {
    'PENDING': 'Your order has been received and is being processed.',
    'PAID': 'Your payment has been confirmed. We are preparing your order.',
    'PROCESSING': 'Your order is being prepared for shipment.',
    'SHIPPED': 'Your order has been shipped and is on its way to you.',
    'COMPLETED': 'Your order has been delivered. Thank you for shopping with us!',
    'CANCELLED': 'Your order has been cancelled.'
  };

  const htmlContent = `
    <h1>Order Status Update</h1>
    <p>Your order <strong>${orderId}</strong> status has been updated to: <strong>${status}</strong></p>
    <p>${message || statusMessages[status] || 'Your order status has been updated.'}</p>
    <p>You can track your order status in your account dashboard.</p>
  `;

  const mailOptions: EmailOptions = {
    to: userEmail,
    subject: \`Order Status Update - ${orderId} (${status})\`,
    html: htmlContent
  };

  return sendEmail(mailOptions);
}

// Function to send vendor notification email about new order
export async function sendVendorNewOrderEmail(
  vendorEmail: string,
  orderId: string,
  customerName: string,
  orderItems: Array<{ name: string; quantity: number; vendorEarnings: number }>,
  totalEarnings: number
) {
  const htmlContent = `
    <h1>New Order for Your Products</h1>
    <p>Order ID: <strong>${orderId}</strong></p>
    <p>Customer: <strong>${customerName}</strong></p>
    <h2>Items Sold</h2>
    <ul>
      ${orderItems.map(item => `
        <li>${item.name} x${item.quantity} - Earnings: ${formatCurrency(item.vendorEarnings)}</li>
      `).join('')}
    </ul>
    <p><strong>Total Earnings: ${formatCurrency(totalEarnings)}</strong></p>
    <p>Please prepare these items for shipment.</p>
  `;

  const mailOptions: EmailOptions = {
    to: vendorEmail,
    subject: \`New Order - ${orderId}\`,
    html: htmlContent
  };

  return sendEmail(mailOptions);
}

// General purpose email sending function
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || '"MultiShop" <noreply@multishop.com>',
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text
    });

    console.log('Email sent: ', info.messageId);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
}

// Helper function to format currency
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount / 100);
}