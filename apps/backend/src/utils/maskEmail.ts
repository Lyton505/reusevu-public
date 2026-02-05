/**
 * Mask personal Gmail and other non-Vanderbilt emails in contact details
 *
 * This function protects user privacy by redacting personal email addresses
 * while preserving Vanderbilt institutional emails (@vanderbilt.edu).
 *
 * Security Note: Personal emails (Gmail, Yahoo, Outlook, etc.) should NEVER
 * be displayed on the frontend to protect user privacy.
 *
 * Examples:
 * - "Contact: john@gmail.com" → "Contact: **redacted**"
 * - "Email: alice@vanderbilt.edu" → "Email: alice@vanderbilt.edu" (unchanged)
 * - "Reach me at: bob@yahoo.com or bob@vanderbilt.edu" → "Reach me at: **redacted** or bob@vanderbilt.edu"
 *
 * @param contactDetails - The contact details string that may contain emails
 * @returns Contact details with non-Vanderbilt emails masked as **redacted**
 */
export function maskPersonalEmails(
    contactDetails: string | undefined
): string | undefined {
    if (!contactDetails) {
        return contactDetails;
    }

    // Regex to match email addresses
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;

    // Replace all emails that are NOT @vanderbilt.edu with **redacted**
    return contactDetails.replace(emailRegex, (email) => {
        if (email.toLowerCase().endsWith('@vanderbilt.edu')) {
            return email; // Keep Vanderbilt emails
        }
        return '**redacted**'; // Mask all other emails
    });
}
