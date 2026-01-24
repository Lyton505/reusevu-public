/**
 * Vanderbilt University fun facts with sources
 */

export interface FunFact {
    fact: string;
    source: string;
}

export const VANDERBILT_FUN_FACTS: FunFact[] = [
    {
        fact: 'The total enrollment at Vanderbilt University is around 13,575 students, split roughly between 7,221 undergraduates and 6,354 graduate students.',
        source: 'https://web.archive.org/web/20220225121117/https://www.vanderbilt.edu/about/quick-facts/',
    },
    {
        fact: 'Vanderbilt University and its Medical Center count six Nobel Prize winners among alumni and faculty. One day, you might be one too!',
        source: 'https://www.vanderbilt.edu/150/150-stories/notable-alumni/',
    },
    {
        fact: 'Vanderbilt University has over 147,000 active alumni',
        source: 'https://www.vanderbilt.edu/150/150-stories/notable-alumni/',
    },
    {
        fact: 'The official motto is "Crescere aude" ("Dare to grow"). If you didn\'t know, now you know',
        source: 'https://en.wikipedia.org/wiki/Vanderbilt_University',
    },
    {
        fact: "Vanderbilt's Dyer Observatory, built in 1953, supports astronomy education and outreach and is on the National Register of Historic Places.",
        source: 'https://en.wikipedia.org/wiki/Dyer_Observatory',
    },
];

/**
 * Get a random fun fact from the collection
 */
export function getRandomFunFact(): FunFact {
    const randomIndex = Math.floor(Math.random() * VANDERBILT_FUN_FACTS.length);
    return VANDERBILT_FUN_FACTS[randomIndex];
}
