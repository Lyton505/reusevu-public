/** @type {import('next-sitemap').IConfig} */
module.exports = {
    siteUrl: 'https://reusevu.com',
    generateRobotsTxt: true,
    generateIndexSitemap: false,
    exclude: ['/profile/*', '/settings/*'],

    // Explicitly define routes for the landing page
    additionalPaths: async (config) => {
        return [
            {
                loc: '/',
                changefreq: 'daily',
                priority: 1.0,
                lastmod: new Date().toISOString(),
            },
        ];
    },

    // Customize all auto-detected paths
    transform: async (config, path) => {
        return {
            loc: path,
            changefreq: 'daily',
            priority: 1.0,
            lastmod: new Date().toISOString(),
        };
    },

    robotsTxtOptions: {
        policies: [
            {
                userAgent: '*',
                allow: '/',
                disallow: ['/api/', '/admin/'],
            },
        ],
        additionalSitemaps: ['https://reusevu.com/sitemap.xml'],
    },
};
