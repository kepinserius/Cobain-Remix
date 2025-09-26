import { sendOrderConfirmationEmail, sendOrderStatusUpdateEmail, sendVendorNewOrderEmail } from './email.server';
import { prisma } from '../lib/db.server';

// Types for job data
interface Job {
  id: string;
  type: string;
  data: any;
  createdAt: Date;
  processedAt?: Date;
  failedAt?: Date;
  error?: string;
}

// Process email jobs
export async function processEmailJob(job: Job): Promise<boolean> {
  try {
    switch (job.type) {
      case 'order_confirmation':
        if (job.data.userEmail && job.data.orderId) {
          await sendOrderConfirmationEmail(
            job.data.userEmail,
            job.data.orderId,
            job.data.orderItems,
            job.data.totalAmount
          );
        }
        break;
        
      case 'order_status_update':
        if (job.data.userEmail && job.data.orderId && job.data.status) {
          await sendOrderStatusUpdateEmail(
            job.data.userEmail,
            job.data.orderId,
            job.data.status,
            job.data.message
          );
        }
        break;
        
      case 'vendor_new_order':
        if (job.data.vendorEmail && job.data.orderId) {
          await sendVendorNewOrderEmail(
            job.data.vendorEmail,
            job.data.orderId,
            job.data.customerName,
            job.data.orderItems,
            job.data.totalEarnings
          );
        }
        break;
        
      default:
        console.warn(`Unknown job type: ${job.type}`);
        return false;
    }
    
    // Mark job as processed
    await prisma.job.update({
      where: { id: job.id },
      data: { processedAt: new Date() }
    });
    
    console.log(`Processed job ${job.id} of type ${job.type}`);
    return true;
  } catch (error) {
    console.error(`Error processing job ${job.id}:`, error);
    
    // Mark job as failed
    await prisma.job.update({
      where: { id: job.id },
      data: { 
        failedAt: new Date(),
        error: (error as Error).message
      }
    });
    
    return false;
  }
}

// Add a job to the queue
export async function addJob(type: string, data: any): Promise<string> {
  const job = await prisma.job.create({
    data: {
      type,
      data: data as any, // Store as JSON
      createdAt: new Date()
    }
  });
  
  console.log(`Added job ${job.id} of type ${type}`);
  return job.id;
}

// Process pending jobs
export async function processPendingJobs(limit: number = 10): Promise<number> {
  const pendingJobs = await prisma.job.findMany({
    where: {
      processedAt: null,
      failedAt: null
    },
    take: limit,
    orderBy: { createdAt: 'asc' }
  });
  
  let processedCount = 0;
  for (const job of pendingJobs) {
    const success = await processEmailJob(job);
    if (success) {
      processedCount++;
    }
  }
  
  return processedCount;
}

// Background job processor function (would run as a separate process in production)
export async function startBackgroundProcessor(): Promise<void> {
  console.log('Starting background job processor...');
  
  // Process jobs periodically
  setInterval(async () => {
    try {
      const processedCount = await processPendingJobs(5);
      if (processedCount > 0) {
        console.log(`Processed ${processedCount} jobs`);
      }
    } catch (error) {
      console.error('Error in background processor:', error);
    }
  }, 30000); // Process every 30 seconds
}