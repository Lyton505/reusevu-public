/** @type {import('next-sitemap').IConfig} */
module.exports = {
    siteUrl: 'https://reusevu.com',
    generateRobotsTxt: true,
    generateIndexSitemap: false,
    exclude: ['/profile/*', '/settings/*'],
    robotsTxtOptions: {
        policies: [
            {
                userAgent: '*',
                allow: '/',
                disallow: ['/api/', '/admin/'],
            },
        ],
    },
};
