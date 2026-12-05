'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { appConfig } from '@/lib/config';

const CONDITION_OPTIONS = [
    { value: 'new' as const, label: 'New' },
    { value: 'like-new' as const, label: 'Like New' },
    { value: 'good' as const, label: 'Good' },
];

/**
 * Add Listing page — refined form for posting an item directly to ReuseVU.
 */
export default function AddListingPage() {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);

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

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [dragActive, setDragActive] = useState(false);

    const handleFiles = (files: FileList | null) => {
        if (!files) return;

        const newFiles: File[] = [];
        const newPreviews: string[] = [];

        Array.from(files).forEach((file) => {
            if (!['image/png', 'image/jpeg', 'image/gif'].includes(file.type)) {
                setError('Only PNG, JPG, and GIF files are allowed.');
                return;
            }

            if (file.size > 10 * 1024 * 1024) {
                setError('Each image must be under 10MB.');
                return;
            }

            if (images.length + newFiles.length >= 5) {
                setError('Maximum 5 images allowed.');
                return;
            }

            newFiles.push(file);
            newPreviews.push(URL.createObjectURL(file));
        });

        setImages([...images, ...newFiles]);
        setImagePreviews([...imagePreviews, ...newPreviews]);
        if (newFiles.length > 0) setError('');
    };

    const removeImage = (index: number) => {
        URL.revokeObjectURL(imagePreviews[index]);
        setImages(images.filter((_, i) => i !== index));
        setImagePreviews(imagePreviews.filter((_, i) => i !== index));
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        handleFiles(e.dataTransfer.files);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!auth) {
            setError('Authentication not initialized.');
            return;
        }
        const user = auth.currentUser;
        if (!user) {
            setError('You must be signed in to create a listing.');
            router.push('/login');
            return;
        }

        if (!title.trim()) {
            setError('Title is required.');
            return;
        }

        if (!description.trim()) {
            setError('Description is required.');
            return;
        }

        if (!acceptOBO && !price) {
            setError('Enter a price or enable Best Offer (OBO).');
            return;
        }

        if (images.length === 0) {
            setError('At least one photo is required.');
            return;
        }

        setIsSubmitting(true);

        try {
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

            images.forEach((image) => {
                formData.append('images', image);
            });

            const token = await user.getIdToken();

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

            await response.json();
            router.push('/my-listings?created=true');
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Failed to create listing. Please try again.'
            );
            setIsSubmitting(false);
        }
    };

    return (
        <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
            <Link
                href="/"
                className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] transition-colors hover:text-[#161513]"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to marketplace
            </Link>

            <div className="rounded-2xl border border-[#e7e4dd] bg-white p-6 shadow-[0_6px_24px_rgba(22,21,19,0.04)] sm:p-8">
                <div className="mb-6 border-b border-[#e7e4dd] pb-5">
                    <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#161513]">
                        Post a listing
                    </h1>
                    <p className="mt-1 text-sm text-[#57534e]">
                        Share photos and details. Category is detected
                        automatically once submitted.
                    </p>
                </div>

                {error && (
                    <div className="mb-6 rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Photo Upload */}
                    <div>
                        <div className="mb-2 flex items-center justify-between">
                            <label className="text-sm font-medium text-[#161513]">
                                Photos
                            </label>
                            <span className="text-xs tabular-nums text-[#8a847c]">
                                {images.length} / 5
                            </span>
                        </div>

                        <div
                            className={`cursor-pointer rounded-xl border border-dashed p-7 text-center transition-colors ${
                                dragActive
                                    ? 'border-[#967028] bg-[#fbf6ea]'
                                    : 'border-[#d4cfc4] bg-[#faf9f6] hover:border-[#967028]/60 hover:bg-[#fbf6ea]/40'
                            }`}
                            onDragEnter={handleDrag}
                            onDragOver={handleDrag}
                            onDragLeave={handleDrag}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    fileInputRef.current?.click();
                                }
                            }}
                        >
                            <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-[#e7e4dd] bg-white text-[#967028]">
                                <ImagePlus className="h-5 w-5" />
                            </div>
                            <p className="text-sm font-medium text-[#161513]">
                                <span className="text-[#967028]">
                                    Choose photos
                                </span>{' '}
                                or drag and drop
                            </p>
                            <p className="mt-1 text-xs text-[#8a847c]">
                                PNG, JPG, or GIF &middot; Up to 10MB each
                            </p>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/gif"
                                multiple
                                onChange={(e) => handleFiles(e.target.files)}
                                className="hidden"
                            />
                        </div>

                        {imagePreviews.length > 0 && (
                            <div className="mt-3.5 grid grid-cols-3 gap-3 sm:grid-cols-5">
                                {imagePreviews.map((preview, index) => (
                                    <div
                                        key={index}
                                        className="relative aspect-square"
                                    >
                                        <img
                                            src={preview}
                                            alt={`Preview ${index + 1}`}
                                            className="h-full w-full rounded-xl border border-[#e7e4dd] object-cover"
                                        />
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeImage(index);
                                            }}
                                            className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#161513] text-white shadow-sm transition-colors hover:bg-[#b42318]"
                                            aria-label={`Remove photo ${index + 1}`}
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Title */}
                    <div>
                        <div className="mb-1.5 flex items-center justify-between">
                            <label
                                htmlFor="title"
                                className="text-sm font-medium text-[#161513]"
                            >
                                Title
                            </label>
                            <span className="text-xs tabular-nums text-[#8a847c]">
                                {title.length}/60
                            </span>
                        </div>
                        <input
                            type="text"
                            id="title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. IKEA Desk Lamp, TI-84 Plus Calculator"
                            maxLength={60}
                            className="w-full rounded-xl border border-[#d4cfc4] bg-white px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8a847c] focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25"
                            required
                        />
                    </div>

                    {/* Price & Condition */}
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="price"
                                className="mb-1.5 block text-sm font-medium text-[#161513]"
                            >
                                Price
                            </label>
                            <div className="relative">
                                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#8a847c]">
                                    $
                                </span>
                                <input
                                    type="number"
                                    id="price"
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    placeholder="0.00"
                                    step="0.01"
                                    min="0"
                                    disabled={acceptOBO}
                                    className="w-full rounded-xl border border-[#d4cfc4] bg-white py-2.5 pl-8 pr-3.5 text-sm tabular-nums text-[#161513] placeholder:text-[#8a847c] focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25 disabled:bg-[#f3f1ec] disabled:text-[#8a847c]"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const next = !acceptOBO;
                                    setAcceptOBO(next);
                                    if (next) setPrice('');
                                }}
                                aria-pressed={acceptOBO}
                                className={`mt-2.5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                                    acceptOBO
                                        ? 'border-[#161513] bg-[#161513] text-white'
                                        : 'border-[#e7e4dd] bg-[#faf9f6] text-[#57534e] hover:border-[#d4cfc4]'
                                }`}
                            >
                                Accept Best Offer (OBO)
                            </button>
                        </div>

                        <div>
                            <span className="mb-1.5 block text-sm font-medium text-[#161513]">
                                Condition
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {CONDITION_OPTIONS.map((opt) => {
                                    const isSelected = condition === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() =>
                                                setCondition(
                                                    isSelected ? '' : opt.value
                                                )
                                            }
                                            aria-pressed={isSelected}
                                            className={`rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                                                isSelected
                                                    ? 'border-[#161513] bg-[#161513] text-white'
                                                    : 'border-[#e7e4dd] bg-white text-[#57534e] hover:border-[#d4cfc4] hover:text-[#161513]'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Description */}
                    <div>
                        <div className="mb-1.5 flex items-center justify-between">
                            <label
                                htmlFor="description"
                                className="text-sm font-medium text-[#161513]"
                            >
                                Description
                            </label>
                            <span className="text-xs tabular-nums text-[#8a847c]">
                                {description.length}/2000
                            </span>
                        </div>
                        <textarea
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Include dimensions, condition details, defects if any, and preferred campus pickup spot..."
                            rows={4}
                            maxLength={2000}
                            className="w-full resize-none rounded-xl border border-[#d4cfc4] bg-white px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8a847c] focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25"
                            required
                        />
                    </div>

                    {/* Contact Details */}
                    <div>
                        <label
                            htmlFor="contactDetails"
                            className="mb-1.5 block text-sm font-medium text-[#161513]"
                        >
                            Contact note{' '}
                            <span className="font-normal text-[#8a847c]">
                                (optional)
                            </span>
                        </label>
                        <input
                            type="text"
                            id="contactDetails"
                            value={contactDetails}
                            onChange={(e) => setContactDetails(e.target.value)}
                            placeholder="Preferred contact method (e.g. Vandy email, Instagram, Discord)"
                            maxLength={500}
                            className="w-full rounded-xl border border-[#d4cfc4] bg-white px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8a847c] focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25"
                        />
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col-reverse gap-3 border-t border-[#e7e4dd] pt-5 sm:flex-row">
                        <button
                            type="button"
                            onClick={() => router.back()}
                            disabled={isSubmitting}
                            className="flex-1 rounded-full border border-[#d4cfc4] bg-white px-6 py-3 text-sm font-medium text-[#161513] transition-colors hover:bg-[#faf9f6] disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#161513] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#2a2825] disabled:opacity-50"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Posting...
                                </>
                            ) : (
                                <>
                                    Post listing
                                    <ArrowRight className="h-4 w-4" />
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
