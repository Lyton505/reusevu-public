'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/firebase';
import { appConfig } from '@/lib/config';

/**
 * Add Listing page - Create new marketplace listing
 * Allows users to post items for sale with images, details, and contact info
 */
export default function AddListingPage() {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Form state
    const [title, setTitle] = useState('');
    const [price, setPrice] = useState('');
    const [acceptOBO, setAcceptOBO] = useState(false);
    const [condition, setCondition] = useState<
        'new' | 'like-new' | 'good' | ''
    >('');
    const [description, setDescription] = useState('');
    const [contactDetails, setContactDetails] = useState('');
    const [images, setImages] = useState<File[]>([]);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);

    // UI state
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [dragActive, setDragActive] = useState(false);

    /**
     * Handle file selection via input or drag-drop
     */
    const handleFiles = (files: FileList | null) => {
        if (!files) return;

        const newFiles: File[] = [];
        const newPreviews: string[] = [];

        Array.from(files).forEach((file) => {
            // Validate file type
            if (!['image/png', 'image/jpeg', 'image/gif'].includes(file.type)) {
                setError('Only PNG, JPG, and GIF files are allowed');
                return;
            }

            // Validate file size (10MB)
            if (file.size > 10 * 1024 * 1024) {
                setError('Each image must be under 10MB');
                return;
            }

            // Check total count
            if (images.length + newFiles.length >= 5) {
                setError('Maximum 5 images allowed');
                return;
            }

            newFiles.push(file);
            newPreviews.push(URL.createObjectURL(file));
        });

        setImages([...images, ...newFiles]);
        setImagePreviews([...imagePreviews, ...newPreviews]);
        setError('');
    };

    /**
     * Remove an image
     */
    const removeImage = (index: number) => {
        URL.revokeObjectURL(imagePreviews[index]);
        setImages(images.filter((_, i) => i !== index));
        setImagePreviews(imagePreviews.filter((_, i) => i !== index));
    };

    /**
     * Handle drag events
     */
    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    /**
     * Handle drop event
     */
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        handleFiles(e.dataTransfer.files);
    };

    /**
     * Submit the form
     */
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        // Validate user is logged in
        if (!auth) {
            setError('Authentication not initialized');
            return;
        }
        const user = auth.currentUser;
        if (!user) {
            setError('You must be logged in to create a listing');
            router.push('/login');
            return;
        }

        // Validate form
        if (!title.trim()) {
            setError('Title is required');
            return;
        }

        if (!description.trim()) {
            setError('Description is required');
            return;
        }

        if (!acceptOBO && !price) {
            setError('Please enter a price or check "Accept Best Offer"');
            return;
        }

        if (images.length === 0) {
            setError('At least one image is required');
            return;
        }

        setIsSubmitting(true);

        try {
            // Create FormData for multipart upload
            const formData = new FormData();
            formData.append('title', title.trim());
            formData.append('description', description.trim());

            if (acceptOBO) {
                formData.append('acceptOBO', 'true');
            } else if (price) {
                formData.append('price', price);
            }

            if (condition) {
                formData.append('condition', condition);
            }

            if (contactDetails.trim()) {
                formData.append('contact_details', contactDetails.trim());
            }

            // Append all images
            images.forEach((image) => {
                formData.append('images', image);
            });

            // Get auth token
            const token = await user.getIdToken();

            // Submit to backend
            const response = await fetch(
                `${appConfig.backendBaseUrl}/listings`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                }
            );

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(
                    errorData.message ||
                        errorData.error ||
                        'Failed to create listing'
                );
            }

            const data = await response.json();

            // Redirect to my listings page
            router.push('/my-listings?created=true');
        } catch (err) {
            // console.error('Error creating listing:', err);
            setError(
                err instanceof Error
                    ? err.message
                    : 'Failed to create listing. Please try again.'
            );
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 py-8 px-4">
            <div className="max-w-2xl mx-auto">
                <div className="bg-white rounded-lg shadow-sm p-6">
                    {/* Header */}
                    <div className="mb-6">
                        <h1 className="text-2xl font-bold text-gray-900">
                            Create New Listing
                        </h1>
                        <p className="text-gray-600 mt-1">
                            Post an item to the Vanderbilt marketplace.
                        </p>
                    </div>

                    {/* Error Display */}
                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-red-800 text-sm">{error}</p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Image Upload */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Item Photos
                            </label>
                            <div
                                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                                    dragActive
                                        ? 'border-[#a07a2f] bg-yellow-50'
                                        : 'border-gray-300 hover:border-gray-400'
                                }`}
                                onDragEnter={handleDrag}
                                onDragOver={handleDrag}
                                onDragLeave={handleDrag}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                role="button"
                                tabIndex={0}
                            >
                                <div className="flex flex-col items-center">
                                    <svg
                                        className="w-12 h-12 text-gray-400 mb-3"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                                        />
                                    </svg>
                                    <p className="text-[#a07a2f] font-medium mb-1">
                                        Upload a file{' '}
                                        <span className="text-gray-600">
                                            or drag and drop
                                        </span>
                                    </p>
                                    <p className="text-sm text-gray-500">
                                        PNG, JPG, GIF up to 10MB
                                    </p>
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/png,image/jpeg,image/gif"
                                    multiple
                                    onChange={(e) =>
                                        handleFiles(e.target.files)
                                    }
                                    className="hidden"
                                />
                            </div>

                            {/* Image Previews */}
                            {imagePreviews.length > 0 && (
                                <div className="mt-4 grid grid-cols-5 gap-3">
                                    {imagePreviews.map((preview, index) => (
                                        <div
                                            key={index}
                                            className="relative group"
                                        >
                                            <img
                                                src={preview}
                                                alt={`Preview ${index + 1}`}
                                                className="w-full h-20 object-cover rounded-lg border border-gray-200"
                                            />
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    removeImage(index);
                                                }}
                                                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Title */}
                        <div>
                            <label
                                htmlFor="title"
                                className="block text-sm font-medium text-gray-700 mb-2"
                            >
                                Listing Title
                            </label>
                            <input
                                type="text"
                                id="title"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g. Calculated Industries 2018 Calculator"
                                maxLength={60}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#a07a2f] focus:border-transparent"
                                required
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                {title.length}/60 characters
                            </p>
                        </div>

                        {/* Price and Condition Row */}
                        <div className="grid grid-cols-2 gap-6">
                            {/* Price */}
                            <div>
                                <label
                                    htmlFor="price"
                                    className="block text-sm font-medium text-gray-700 mb-2"
                                >
                                    Price
                                </label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">
                                        $
                                    </span>
                                    <input
                                        type="number"
                                        id="price"
                                        value={price}
                                        onChange={(e) =>
                                            setPrice(e.target.value)
                                        }
                                        placeholder="0.00"
                                        step="0.01"
                                        min="0"
                                        disabled={acceptOBO}
                                        className="w-full pl-8 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#a07a2f] focus:border-transparent disabled:bg-gray-100"
                                    />
                                </div>
                                <label className="flex items-center mt-2">
                                    <input
                                        type="checkbox"
                                        checked={acceptOBO}
                                        onChange={(e) => {
                                            setAcceptOBO(e.target.checked);
                                            if (e.target.checked) setPrice('');
                                        }}
                                        className="w-4 h-4 text-[#a07a2f] border-gray-300 rounded focus:ring-[#a07a2f]"
                                    />
                                    <span className="ml-2 text-sm text-gray-700">
                                        Accept Best Offer (OBO)
                                    </span>
                                </label>
                            </div>

                            {/* Condition */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Condition
                                </label>
                                <div className="space-y-2">
                                    {[
                                        { value: 'new', label: 'New' },
                                        {
                                            value: 'like-new',
                                            label: 'Like New',
                                        },
                                        { value: 'good', label: 'Good' },
                                    ].map((opt) => (
                                        <label
                                            key={opt.value}
                                            className="flex items-center"
                                        >
                                            <input
                                                type="radio"
                                                name="condition"
                                                value={opt.value}
                                                checked={
                                                    condition === opt.value
                                                }
                                                onChange={(e) =>
                                                    setCondition(
                                                        e.target.value as any
                                                    )
                                                }
                                                className="w-4 h-4 text-[#a07a2f] border-gray-300 focus:ring-[#a07a2f]"
                                            />
                                            <span className="ml-2 text-sm text-gray-700">
                                                {opt.label}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Description */}
                        <div>
                            <label
                                htmlFor="description"
                                className="block text-sm font-medium text-gray-700 mb-2"
                            >
                                Description
                            </label>
                            <textarea
                                id="description"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Describe the item's details, defects (if any), and reason for selling..."
                                rows={5}
                                maxLength={2000}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#a07a2f] focus:border-transparent resize-none"
                                required
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                {description.length}/2000 characters
                            </p>
                        </div>

                        {/* Contact Details */}
                        <div>
                            <label
                                htmlFor="contactDetails"
                                className="block text-sm font-medium text-gray-700 mb-2"
                            >
                                Contact Details (Optional)
                            </label>
                            <input
                                type="text"
                                id="contactDetails"
                                value={contactDetails}
                                onChange={(e) =>
                                    setContactDetails(e.target.value)
                                }
                                placeholder="Phone number, email, or preferred contact method"
                                maxLength={500}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#a07a2f] focus:border-transparent"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                How should buyers contact you? (e.g., phone,
                                email, Discord)
                            </p>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-4 pt-4">
                            <button
                                type="button"
                                onClick={() => router.back()}
                                disabled={isSubmitting}
                                className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="flex-1 px-6 py-3 bg-[#a07a2f] text-white rounded-lg font-medium hover:bg-[#8c6e28] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <svg
                                            className="animate-spin h-5 w-5"
                                            viewBox="0 0 24 24"
                                        >
                                            <circle
                                                className="opacity-25"
                                                cx="12"
                                                cy="12"
                                                r="10"
                                                stroke="currentColor"
                                                strokeWidth="4"
                                                fill="none"
                                            />
                                            <path
                                                className="opacity-75"
                                                fill="currentColor"
                                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                            />
                                        </svg>
                                        Creating...
                                    </>
                                ) : (
                                    <>
                                        Post Listing
                                        <svg
                                            className="w-5 h-5"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M14 5l7 7m0 0l-7 7m7-7H3"
                                            />
                                        </svg>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
