import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { generateDirectListingId } from '@reusevu/shared-types';
import type { DirectListingJobPayload } from '@reusevu/shared-types';
import type { PublicListingItem } from '../types/archive';
import type { MultipartFile } from '@fastify/multipart';

/**
 * Form data validation schema
 */
const createListingSchema = z.object({
    title: z.string().min(1).max(60, 'Title must be 60 characters or less'),
    description: z
        .string()
        .min(1)
        .max(2000, 'Description must be 2000 characters or less'),
    price: z.string().optional(), // Will be parsed to number
    acceptOBO: z.string().optional(), // "true" or undefined
    condition: z.enum(['new', 'like-new', 'good', 'fair', 'poor']).optional(),
    contact_details: z.string().max(500).optional(),
});

/**
 * Create a new direct listing
 * Accepts multipart form data with images and listing details
 * Creates a pending listing and enqueues for async processing
 *
 * @param req - Fastify request object
 * @param reply - Fastify reply object
 */
export async function createDirectListing(
    req: FastifyRequest,
    reply: FastifyReply
) {
    const { mongo } = req.server;

    try {
        // Get authenticated user
        const user = req.user;
        if (!user) {
            return reply.code(401).send({
                error: 'Unauthorized',
                message: 'You must be logged in to create a listing',
            });
        }

        // Parse multipart form data using Fastify's multipart
        const parts = req.parts();
        const formFields: Record<string, any> = {};
        const imageFiles: Array<{
            buffer: Buffer;
            filename: string;
            mimetype: string;
        }> = [];

        for await (const part of parts) {
            if (part.type === 'file') {
                // Validate file type
                const allowedMimeTypes = [
                    'image/jpeg',
                    'image/png',
                    'image/gif',
                ];
                if (!allowedMimeTypes.includes(part.mimetype)) {
                    return reply.code(400).send({
                        error: 'Invalid file type. Only PNG, JPG, and GIF are allowed.',
                    });
                }

                // Read file buffer
                const buffer = await part.toBuffer();
                imageFiles.push({
                    buffer,
                    filename: part.filename,
                    mimetype: part.mimetype,
                });
            } else {
                // Regular form field
                formFields[part.fieldname] = part.value;
            }
        }

        // Validate at least one image is uploaded
        if (imageFiles.length === 0) {
            return reply.code(400).send({
                error: 'At least one image is required',
            });
        }

        // Validate form data
        const validationResult = createListingSchema.safeParse(formFields);
        if (!validationResult.success) {
            return reply.code(400).send({
                error: 'Invalid form data',
                details: validationResult.error.issues,
            });
        }

        const formData = validationResult.data;

        // Parse price
        let price: number | null = null;
        if (formData.acceptOBO === 'true') {
            price = null; // OBO = null
        } else if (formData.price) {
            const parsedPrice = parseFloat(formData.price);
            if (isNaN(parsedPrice) || parsedPrice < 0) {
                return reply.code(400).send({
                    error: 'Invalid price. Must be a positive number.',
                });
            }
            price = parsedPrice;
        } else {
            return reply.code(400).send({
                error: 'Price or OBO must be specified',
            });
        }

        // Generate unique listing ID (starts with 98)
        const listingId = generateDirectListingId();
        const sourceId = listingId;

        // Get user profile from database for display name and avatar
        const usersCollection = mongo.db?.collection('users');
        const userProfile = await usersCollection?.findOne({
            firebaseUid: user.uid,
        });

        const userName =
            userProfile?.name || user.email?.split('@')[0] || 'Anonymous';
        const userAvatarUrl = userProfile?.picture || undefined;

        // Create pending listing document
        const now = Math.floor(Date.now() / 1000); // Unix timestamp in seconds
        const listingsCollection =
            mongo.db?.collection<PublicListingItem>('listings');

        const pendingListing: Partial<PublicListingItem> = {
            _id: `direct:${sourceId}`,
            source: 'direct_listing',
            source_id: sourceId,
            title: formData.title,
            description: formData.description,
            price,
            condition: formData.condition || null,
            productCategory: [], // Will be filled by LLM
            status: 'pending',
            created_at: now,
            user_id: user.uid,
            user_name: userName,
            user_avatar_url: userAvatarUrl,
            image_urls: [], // Will be filled after image upload
            listing_img_s3_keys: [], // Will be filled after image upload
            contact_details: formData.contact_details,
            intent: 'sell',
            llm_model: '', // Will be filled by worker
            llm_prompt_version: '', // Will be filled by worker
            original_text: formData.description,
            ingested_at: new Date().toISOString(),
        };

        // Insert pending listing
        await listingsCollection?.insertOne(
            pendingListing as PublicListingItem
        );

        // Prepare image buffers for job payload
        const imageBuffers = imageFiles.map((file) => ({
            buffer: file.buffer,
            filename: file.filename,
            mimetype: file.mimetype,
        }));

        // Enqueue job for async processing
        const jobPayload: DirectListingJobPayload = {
            listing_id: listingId,
            source_id: sourceId,
            user_id: user.uid,
            user_name: userName,
            user_avatar_url: userAvatarUrl,
            title: formData.title,
            description: formData.description,
            price,
            condition: formData.condition,
            contact_details: formData.contact_details,
            image_buffers: imageBuffers,
            source: 'direct_listing',
        };

        // Get the ingestion queue (need to access it from server)
        const ingestionQueue = (req.server as any).ingestionQueue;
        if (!ingestionQueue) {
            req.server.log.error('Ingestion queue not available');
            return reply.code(500).send({
                error: 'Processing queue unavailable',
            });
        }

        // Add job to queue
        await ingestionQueue.addDirectListing(
            `direct-listing-${listingId}`,
            jobPayload,
            { jobId: `direct-${listingId}` }
        );

        req.server.log.info(
            {
                listing_id: listingId,
                user_id: user.uid,
            },
            'Direct listing created and queued for processing'
        );

        // Return success response with listing ID
        return reply.code(201).send({
            success: true,
            listing_id: listingId,
            status: 'pending',
            message: 'Listing created successfully and is being processed',
        });
    } catch (error) {
        req.server.log.error(error, 'Error creating direct listing');
        return reply.code(500).send({
            error: 'Failed to create listing',
            message: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}
