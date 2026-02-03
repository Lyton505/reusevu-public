import { NextResponse } from 'next/server';
import type { Listing } from '@/types/listing';

/**
 * Mock listings data for development
 * In production, this will proxy to the backend API
 */
// const MOCK_LISTINGS: Listing[] = [
//     {
//         id: '1920933504506',
//         title: 'Mock item 1',
//         price: 45,
//         image_urls: [
//             'https://m.groupme.com/uploads/16b8ff24b84c4076a33cf06393545b7d/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/66ec7225da394440b491f97f92a2072d/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768923835,
//     },
//     {
//         id: '751448166660',
//         title: 'Mock item 2',
//         price: 10,
//         image_urls: [
//             'https://m.groupme.com/uploads/9a82ed81a63145a191d4446ec4148ba1/1206x1509.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768923326,
//     },
//     {
//         id: '340043606858',
//         title: 'Mock item 3',
//         price: 2,
//         image_urls: [
//             'https://m.groupme.com/uploads/dcaea49c44a64423846a0436f2601e94/4284x5712.original.jpeg',
//         ],
//         productCategory: ['other'],
//         condition: null,
//         status: 'active',
//         created_at: 1768923147,
//     },
//     {
//         id: '2295905114408',
//         title: 'Mock item 4',
//         price: 8,
//         image_urls: [
//             'https://m.groupme.com/uploads/e66d00786f074ec19ff5d1192a3d17ed/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/2ca4d60cdbb24c00b75585b9699d9ac3/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture', 'other'],
//         condition: 'new',
//         status: 'active',
//         created_at: 1768922998,
//     },
//     {
//         id: '1546154784357',
//         title: 'Mock item 5',
//         price: 5,
//         image_urls: [
//             'https://m.groupme.com/uploads/d73eed280a85441f9b75b00e018716d7/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/5612b9f6d992430586cb0e20a2abb201/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/e669c32bcbc149849c690bfa801542a7/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/843be5279a474df6b6fd33bd76c56906/4032x3024.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768922672,
//     },
//     {
//         id: '839130526137',
//         title: 'Mock item 6',
//         price: 2,
//         image_urls: [
//             'https://m.groupme.com/uploads/ccce1b406e464d0bba339e4d98b23159/4284x5712.original.jpeg',
//         ],
//         productCategory: ['other'],
//         condition: null,
//         status: 'active',
//         created_at: 1768922364,
//     },
//     {
//         id: '622125034489',
//         title: 'Mock item 7',
//         price: 5,
//         image_urls: [
//             'https://m.groupme.com/uploads/df14ebfd4caa4ec6b960d1918a4b1d91/5712x4284.original.jpeg',
//             'https://m.groupme.com/uploads/8da5b9c3e8374fc9ab432c4330f26440/5712x4284.original.jpeg',
//         ],
//         productCategory: ['furniture', 'appliances'],
//         condition: null,
//         status: 'active',
//         created_at: 1768922270,
//     },
//     {
//         id: '482759567545',
//         title: 'Mock item 8',
//         price: 10,
//         image_urls: [
//             'https://m.groupme.com/uploads/91a79c9d8e9b4c04bc2bc35beddedafd/5712x4284.original.jpeg',
//             'https://m.groupme.com/uploads/8287796f8b7a4c32b55a9f7bae45589f/5712x4284.original.jpeg',
//             'https://m.groupme.com/uploads/f0620d753cbb474e8175b6484cc11689/3024x4032.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: 'fair',
//         status: 'active',
//         created_at: 1768917209,
//     },
//     {
//         id: '142882755353',
//         title: 'Mock item 9',
//         price: 30,
//         image_urls: [
//             'https://m.groupme.com/uploads/b07ca9a95cf3433db0745861a458e083/3024x4032.original.jpeg',
//         ],
//         productCategory: ['clothing', 'other'],
//         condition: null,
//         status: 'active',
//         created_at: 1768859062,
//     },
//     {
//         id: '1248736504408',
//         title: 'Mock item 10',
//         price: 125,
//         image_urls: [
//             'https://m.groupme.com/uploads/abdfb2d4f6f047018823214cd1354110/4154x4058.original.jpeg',
//         ],
//         productCategory: ['electronics'],
//         condition: 'new',
//         status: 'active',
//         created_at: 1768842542,
//     },
//     {
//         id: '391730131665',
//         title: 'Mock item 11',
//         price: 8,
//         image_urls: [
//             'https://m.groupme.com/uploads/e2aca56fc02d49f88238b0e95fb6d42c/4284x5712.original.jpeg',
//         ],
//         productCategory: ['other'],
//         condition: null,
//         status: 'active',
//         created_at: 1768773170,
//     },
//     {
//         id: '17351224357',
//         title: 'Mock item 12',
//         price: 10,
//         image_urls: [
//             'https://m.groupme.com/uploads/3ef060af3e384f508efa967f2f5e720c/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/e343c70dd3b94e97a14adde6988c178a/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768773007,
//     },
//     {
//         id: '1708995289920',
//         title: 'Mock item 13',
//         price: 10,
//         image_urls: [
//             'https://m.groupme.com/uploads/e30195d1df844d15a4c5b3291529a041/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/d74d0fd621d44c1f946707a30bfa8f3c/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768772743,
//     },
//     {
//         id: '149453357955',
//         title: 'Mock item 14',
//         price: 80,
//         image_urls: [
//             'https://m.groupme.com/uploads/94f1964d233440cc8aca1ff2765c4067/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/56b08c685a5841dea43e9a81e0227124/4284x5712.original.jpeg',
//         ],
//         productCategory: ['appliances'],
//         condition: null,
//         status: 'active',
//         created_at: 1768767064,
//     },
//     {
//         id: '1745900727578',
//         title: 'Mock item 15',
//         price: 5,
//         image_urls: [
//             'https://m.groupme.com/uploads/8078ec29fe3e48a4ab3b4b6f6655ece8/3024x4032.original.jpeg',
//             'https://m.groupme.com/uploads/48e555dfeea34de69749de4623bb7c61/3024x4032.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768766759,
//     },
//     {
//         id: '1707495655673',
//         title: 'Mock item 16',
//         price: 10,
//         image_urls: [
//             'https://m.groupme.com/uploads/8ebcc6ba8941477b933806d1fd6f5cfd/5712x4284.original.jpeg',
//         ],
//         productCategory: ['furniture', 'appliances'],
//         condition: null,
//         status: 'active',
//         created_at: 1768766742,
//     },
//     {
//         id: '132940003358',
//         title: 'Mock item 17',
//         price: 20,
//         image_urls: [
//             'https://m.groupme.com/uploads/6b37728270554441add5703e571dcea4/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768766057,
//     },
//     {
//         id: '1540532377432',
//         title: 'Mock item 18',
//         price: 20,
//         image_urls: [
//             'https://m.groupme.com/uploads/2c028d9ef13648be957c36b28df2e95b/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768765669,
//     },
//     {
//         id: '951652714816',
//         title: 'Mock item 19',
//         price: 40,
//         image_urls: [
//             'https://m.groupme.com/uploads/ca8e2300306e49c199c12cf8100e8c1f/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768765413,
//     },
//     {
//         id: '477445684506',
//         title: 'Mock item 20',
//         price: 15,
//         image_urls: [
//             'https://m.groupme.com/uploads/577d75771c3d46609ef10e5ba0d8954c/4284x5712.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768765207,
//     },
//     {
//         id: '1205103846660',
//         title: 'Mock item 21',
//         price: 8,
//         image_urls: [
//             'https://m.groupme.com/uploads/c22bd33f63b24e9383bfb81ea29e304a/884x1920.original.jpeg',
//             'https://m.groupme.com/uploads/4a1d6a7f1a7b475791d0760ad634bcc4/884x1920.original.jpeg',
//         ],
//         productCategory: ['other'],
//         condition: null,
//         status: 'active',
//         created_at: 1768764523,
//     },
//     {
//         id: '1621689983358',
//         title: 'Mock item 22',
//         price: 5,
//         image_urls: [
//             'https://m.groupme.com/uploads/dacf4f90148648b4bc54e990aa9f34a2/4284x5712.original.jpeg',
//         ],
//         productCategory: ['other'],
//         condition: null,
//         status: 'active',
//         created_at: 1768763705,
//     },
//     {
//         id: '1333686955257',
//         title: 'Mock item 23',
//         price: 100,
//         image_urls: [
//             'https://m.groupme.com/uploads/bb84d3fcf19248ceb5e006b1f30b2306/4032x3024.original.jpeg',
//             'https://m.groupme.com/uploads/74c438c9132f49789bc2d96bacfb53c0/4032x3024.original.jpeg',
//             'https://m.groupme.com/uploads/bcf2f9b3200e4d49adaa25307112b781/4032x3024.original.jpeg',
//             'https://m.groupme.com/uploads/ba35b238a3b64fdd9bec9107666b9da6/5712x4284.original.jpeg',
//         ],
//         productCategory: ['electronics'],
//         condition: null,
//         status: 'active',
//         created_at: 1768762579,
//     },
//     {
//         id: '611901536858',
//         title: 'Mock item 24',
//         price: 10,
//         image_urls: [
//             'https://m.groupme.com/uploads/1d4a16535479464696822502c1ee909c/4284x5712.original.jpeg',
//             'https://m.groupme.com/uploads/576ee8ccc7bb4465adf978f959309e41/1200x1600.original.jpeg',
//         ],
//         productCategory: ['electronics'],
//         condition: null,
//         status: 'active',
//         created_at: 1768762266,
//     },
//     {
//         id: '166759888574',
//         title: 'Mock item 25',
//         price: 25,
//         image_urls: [
//             'https://m.groupme.com/uploads/c4a7ff969bbe4ae795a18e4375d2ceed/1320x2868.original.jpeg',
//         ],
//         productCategory: ['furniture'],
//         condition: null,
//         status: 'active',
//         created_at: 1768707072,
//     },
// ];

/**
 * GET /api/public/home/recent
 * Returns recent active listings for the landing page
 * Query params:
 *   - limit: number of listings to return (default 25)
 */
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '25', 10);

    // TODO: In production, proxy this request to the backend API
    // const response = await fetch(`${process.env.BACKEND_URL}/api/public/listings/recent?limit=${limit}`);
    // const data = await response.json();

    // For now, return mock data
    // const listings = MOCK_LISTINGS.slice(0, limit);

    return NextResponse.json({
        listings: [],
        total: 0,
    });
}
