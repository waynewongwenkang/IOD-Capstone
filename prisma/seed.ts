import { PrismaClient } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

const prisma = new PrismaClient();

/**
 * Seed the database with sample patent data for testing and development
 */
async function main() {
  console.log('Starting seed...');

  // Clear existing data
  await prisma.patentsRaw.deleteMany({});
  await prisma.ingestMetrics.deleteMany({});
  await prisma.validationErrorLog.deleteMany({});
  await prisma.datasetMetadata.deleteMany({});

  // Sample patent data
  const samplePatents = [
    {
      patentId: 'US10123456B2',
      title: 'Method for Processing Digital Documents',
      abstract:
        'A method and system for efficiently processing large volumes of digital documents using machine learning techniques.',
      publicationYear: 2023,
      assignees: ['Technology Corp Inc.'],
      inventors: ['Alice Johnson'],
      payload: {
        patent_id: 'US10123456B2',
        title: 'Method for Processing Digital Documents',
        abstract:
          'A method and system for efficiently processing large volumes of digital documents using machine learning techniques.',
        publication_year: 2023,
        assignees: ['Technology Corp Inc.'],
        inventors: ['Alice Johnson'],
      },
      source: 'seed',
      requestId: uuidv4(),
      validated: true,
    },
    {
      patentId: 'US10234567B2',
      title: 'System and Apparatus for Data Analytics',
      abstract:
        'An innovative system and apparatus designed for real-time data analytics with advanced visualization capabilities.',
      publicationYear: 2022,
      assignees: ['Data Systems LLC', 'Analytics International'],
      inventors: ['Bob Smith', 'Carol White'],
      payload: {
        patent_id: 'US10234567B2',
        title: 'System and Apparatus for Data Analytics',
        abstract:
          'An innovative system and apparatus designed for real-time data analytics with advanced visualization capabilities.',
        publication_year: 2022,
        assignees: ['Data Systems LLC', 'Analytics International'],
        inventors: ['Bob Smith', 'Carol White'],
      },
      source: 'seed',
      requestId: uuidv4(),
      validated: true,
    },
    {
      patentId: 'US10345678B2',
      title: 'Improved Compression Algorithm',
      abstract:
        'A novel compression algorithm that achieves superior compression ratios while maintaining processing speed.',
      publicationYear: 2021,
      assignees: ['Software Innovations Inc.'],
      inventors: ['David Lee'],
      payload: {
        patent_id: 'US10345678B2',
        title: 'Improved Compression Algorithm',
        abstract:
          'A novel compression algorithm that achieves superior compression ratios while maintaining processing speed.',
        publication_year: 2021,
        assignees: ['Software Innovations Inc.'],
        inventors: ['David Lee'],
      },
      source: 'seed',
      requestId: uuidv4(),
      validated: true,
    },
    {
      patentId: 'US10456789B2',
      title: 'Cloud Computing Infrastructure',
      abstract:
        'A scalable cloud computing infrastructure with distributed processing and fault tolerance mechanisms.',
      publicationYear: 2023,
      assignees: ['Cloud Systems Inc.'],
      inventors: ['Emma Davis', 'Frank Wilson'],
      payload: {
        patent_id: 'US10456789B2',
        title: 'Cloud Computing Infrastructure',
        abstract:
          'A scalable cloud computing infrastructure with distributed processing and fault tolerance mechanisms.',
        publication_year: 2023,
        assignees: ['Cloud Systems Inc.'],
        inventors: ['Emma Davis', 'Frank Wilson'],
      },
      source: 'seed',
      requestId: uuidv4(),
      validated: true,
    },
    {
      patentId: 'US10567890B2',
      title: 'Machine Learning Model Optimization',
      abstract:
        'Methods and systems for optimizing machine learning models for deployment in resource-constrained environments.',
      publicationYear: 2023,
      assignees: ['AI Research Corp'],
      inventors: ['Grace Chen'],
      payload: {
        patent_id: 'US10567890B2',
        title: 'Machine Learning Model Optimization',
        abstract:
          'Methods and systems for optimizing machine learning models for deployment in resource-constrained environments.',
        publication_year: 2023,
        assignees: ['AI Research Corp'],
        inventors: ['Grace Chen'],
      },
      source: 'seed',
      requestId: uuidv4(),
      validated: true,
    },
  ];

  // Insert sample patents
  for (const patent of samplePatents) {
    await prisma.patentsRaw.create({
      data: patent as any,
    });
  }

  console.log(`✓ Seeded ${samplePatents.length} patents`);

  // Create sample metrics
  const sampleMetrics = [
    {
      requestId: uuidv4(),
      source: 'seed',
      totalRecords: 100,
      successCount: 98,
      failureCount: 2,
      latencyMs: 1234,
    },
    {
      requestId: uuidv4(),
      source: 'seed',
      totalRecords: 50,
      successCount: 50,
      failureCount: 0,
      latencyMs: 856,
    },
  ];

  for (const metric of sampleMetrics) {
    await prisma.ingestMetrics.create({
      data: metric,
    });
  }

  console.log(`✓ Seeded ${sampleMetrics.length} metrics`);

  // Create dataset metadata for Story 01 Phase 1
  const datasetMetadata = {
    source: 'PatentView',
    provenance: 'United States Patent and Trademark Office',
    timeCoverageStart: 1976,
    timeCoverageEnd: 2024,
    fieldsUsed: ['title', 'abstract', 'publicationYear'],
    recordCount: 5000000,
  };

  const createdMetadata = await prisma.datasetMetadata.create({
    data: datasetMetadata,
  });

  console.log(`✓ Seeded dataset metadata for ${createdMetadata.source}`);

  console.log('✓ Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
