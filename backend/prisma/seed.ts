import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { generateInsights } from '../src/services/ai';

type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
type Status = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

type SeedIssue = {
  title: string;
  description: string;
  priority: Priority;
  category: string;
  status: Status;
  ageHours?: number;
};

const ISSUES: SeedIssue[] = [
  {
    title: 'Login broken on Safari 17',
    description:
      'Users cannot log in via Safari 17. The login button is unresponsive after click. Affects all customers on macOS Sonoma since this morning.',
    priority: 'HIGH',
    category: 'auth',
    status: 'OPEN',
    ageHours: 3,
  },
  {
    title: 'Customers charged twice for monthly plan',
    description:
      'Several customers report duplicate payment charges for their May billing cycle. Stripe webhook may have fired twice for the renewal job.',
    priority: 'CRITICAL',
    category: 'billing',
    status: 'OPEN',
    ageHours: 36,
  },
  {
    title: 'Dashboard slow for large accounts',
    description:
      'Reports page takes over 30 seconds to load for accounts with more than 10,000 records. Browser shows performance warnings and intermittent timeouts.',
    priority: 'MEDIUM',
    category: 'performance',
    status: 'IN_PROGRESS',
    ageHours: 12,
  },
  {
    title: 'App crashes when user signs out on iOS',
    description:
      'The mobile app crashes with a fatal error when the user taps sign-out on iOS 17. Stack trace points to the keychain clear step. Reproducible on TestFlight.',
    priority: 'HIGH',
    category: 'mobile',
    status: 'RESOLVED',
    ageHours: 72,
  },
  {
    title: 'Customer data missing after CSV import',
    description:
      'A batch of customer records appears lost after the Tuesday overnight CSV import. Affected accounts cannot find their imported contacts in the data view.',
    priority: 'LOW',
    category: 'data',
    status: 'OPEN',
    ageHours: 6,
  },
];

async function main() {
  console.log('Clearing existing issues...');
  await prisma.issue.deleteMany({});

  for (const seed of ISSUES) {
    const insights = await generateInsights(seed.description, seed.priority, seed.category);
    const createdAt =
      seed.ageHours !== undefined
        ? new Date(Date.now() - seed.ageHours * 60 * 60 * 1000)
        : undefined;

    const created = await prisma.issue.create({
      data: {
        title: seed.title,
        description: seed.description,
        priority: seed.priority,
        category: seed.category,
        status: seed.status,
        summary: insights.summary,
        nextAction: insights.nextAction,
        aiSource: insights.source,
        ...(createdAt ? { createdAt, updatedAt: createdAt } : {}),
      },
    });

    const ageNote = seed.ageHours ? ` [${seed.ageHours}h old]` : '';
    console.log(`  + ${created.title} (via ${insights.source})${ageNote}`);
  }

  const count = await prisma.issue.count();
  console.log(`\nSeeded ${count} issues.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
