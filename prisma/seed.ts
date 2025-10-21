import { PrismaClient, FeedType, TruthType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // Create admin user
  const adminUser = await prisma.user.upsert({
    where: { handle: 'admin' },
    update: {},
    create: {
      handle: 'admin',
      email: 'admin@feedoflies.com',
      stats: {
        create: {
          totalGuesses: 0,
          correctGuesses: 0,
          bestStreak: 0,
          currentStreak: 0,
          xp: 0,
          elo: 1000,
        },
      },
      inventory: {
        create: {
          lootBoxes: 0,
          tokens: 1000,
        },
      },
    },
  });

  console.log('✅ Created admin user:', adminUser.handle);

  // Create test users
  const testUsers = [];
  for (let i = 1; i <= 10; i++) {
    const user = await prisma.user.upsert({
      where: { handle: `testuser${i}` },
      update: {},
      create: {
        handle: `testuser${i}`,
        email: `testuser${i}@example.com`,
        stats: {
          create: {
            totalGuesses: Math.floor(Math.random() * 100),
            correctGuesses: Math.floor(Math.random() * 80),
            bestStreak: Math.floor(Math.random() * 20),
            currentStreak: Math.floor(Math.random() * 10),
            xp: Math.floor(Math.random() * 1000),
            elo: 1000 + Math.floor(Math.random() * 500),
          },
        },
        inventory: {
          create: {
            lootBoxes: Math.floor(Math.random() * 5),
            tokens: Math.floor(Math.random() * 500),
          },
        },
      },
    });
    testUsers.push(user);
  }

  console.log('✅ Created test users');

  // Create loot boxes
  const lootBoxes = [
    {
      name: 'Common Loot Box',
      description: 'Contains common rewards',
      rarity: 'common',
      xpReward: 25,
      tokenReward: 10,
      probability: 0.7,
    },
    {
      name: 'Rare Loot Box',
      description: 'Contains rare rewards',
      rarity: 'rare',
      xpReward: 75,
      tokenReward: 35,
      probability: 0.2,
    },
    {
      name: 'Epic Loot Box',
      description: 'Contains epic rewards',
      rarity: 'epic',
      xpReward: 150,
      tokenReward: 75,
      probability: 0.08,
    },
    {
      name: 'Legendary Loot Box',
      description: 'Contains legendary rewards',
      rarity: 'legendary',
      xpReward: 500,
      tokenReward: 250,
      probability: 0.02,
    },
  ];

  for (const lootBox of lootBoxes) {
    await prisma.lootBox.upsert({
      where: { name: lootBox.name },
      update: {},
      create: lootBox,
    });
  }

  console.log('✅ Created loot boxes');

  // Create feed items
  const feedItems = [];

  // Real news items
  const realNewsItems = [
    {
      type: 'NEWS' as FeedType,
      title: 'Bitcoin Reaches New All-Time High',
      text: 'Bitcoin has reached a new all-time high of $100,000, marking a significant milestone in cryptocurrency adoption.',
      sourceUrl: 'https://example.com/bitcoin-news',
      author: 'Crypto News',
      truth: 'REAL' as TruthType,
      difficulty: 2,
      categories: ['crypto', 'finance'],
    },
    {
      type: 'NEWS' as FeedType,
      title: 'Major Tech Company Announces AI Breakthrough',
      text: 'A leading technology company has announced a major breakthrough in artificial intelligence that could revolutionize the industry.',
      sourceUrl: 'https://example.com/ai-news',
      author: 'Tech Reporter',
      truth: 'REAL' as TruthType,
      difficulty: 3,
      categories: ['technology', 'ai'],
    },
    {
      type: 'TWEET' as FeedType,
      text: 'Just witnessed the most incredible sunset from my balcony. Nature never fails to amaze me! 🌅',
      author: 'NatureLover',
      truth: 'REAL' as TruthType,
      difficulty: 1,
      categories: ['lifestyle'],
    },
    {
      type: 'NEWS' as FeedType,
      title: 'Scientists Discover New Planet in Habitable Zone',
      text: 'Astronomers have discovered a new exoplanet in the habitable zone of a nearby star, potentially capable of supporting life.',
      sourceUrl: 'https://example.com/space-news',
      author: 'Space News',
      truth: 'REAL' as TruthType,
      difficulty: 4,
      categories: ['science', 'space'],
    },
    {
      type: 'NEWS' as FeedType,
      title: 'Renewable Energy Surpasses Fossil Fuels',
      text: 'For the first time in history, renewable energy sources have generated more electricity than fossil fuels in a major country.',
      sourceUrl: 'https://example.com/energy-news',
      author: 'Energy Reporter',
      truth: 'REAL' as TruthType,
      difficulty: 3,
      categories: ['environment', 'energy'],
    },
  ];

  // Fake news items
  const fakeNewsItems = [
    {
      type: 'NEWS' as FeedType,
      title: 'Elon Musk Announces Plans to Colonize Mars Next Month',
      text: 'In a surprise announcement, Elon Musk revealed that SpaceX will begin colonizing Mars starting next month, with the first 100 volunteers already selected.',
      author: 'SpaceX Insider',
      truth: 'FAKE' as TruthType,
      difficulty: 2,
      categories: ['space', 'technology'],
    },
    {
      type: 'NEWS' as FeedType,
      title: 'Scientists Create Time Machine Using Quantum Physics',
      text: 'A team of physicists has successfully created a working time machine that can transport objects 24 hours into the past, according to a peer-reviewed study.',
      sourceUrl: 'https://fake-news.com/time-machine',
      author: 'Dr. Time Travel',
      truth: 'FAKE' as TruthType,
      difficulty: 4,
      categories: ['science', 'technology'],
    },
    {
      type: 'TWEET' as FeedType,
      text: 'Just had coffee with the President. He told me the real reason behind the recent policy changes. Can\'t share details but wow! 🤐',
      author: 'InsiderSource',
      truth: 'FAKE' as TruthType,
      difficulty: 3,
      categories: ['politics'],
    },
    {
      type: 'NEWS' as FeedType,
      title: 'New Study Proves That Reading This Article Makes You 50% Smarter',
      text: 'A groundbreaking study from Harvard University has proven that simply reading this article increases your IQ by 50 points permanently.',
      sourceUrl: 'https://fake-study.com/iq-boost',
      author: 'Dr. Smart',
      truth: 'FAKE' as TruthType,
      difficulty: 1,
      categories: ['science', 'education'],
    },
    {
      type: 'NEWS' as FeedType,
      title: 'Local Cat Elected Mayor of Small Town',
      text: 'In an unprecedented election result, a local cat named Whiskers has been elected mayor of a small town, receiving 98% of the vote.',
      author: 'Local News',
      truth: 'FAKE' as TruthType,
      difficulty: 2,
      categories: ['politics', 'lifestyle'],
    },
  ];

  // Pending items for moderation
  const pendingItems = [
    {
      type: 'NEWS' as FeedType,
      title: 'Breaking: Major Social Media Platform Announces New Feature',
      text: 'A major social media platform has announced a revolutionary new feature that will change how users interact with content.',
      author: 'Tech Insider',
      truth: 'PENDING' as TruthType,
      difficulty: 3,
      categories: ['technology', 'social media'],
    },
    {
      type: 'TWEET' as FeedType,
      text: 'Just saw a UFO while walking my dog. It was definitely not a plane or drone. Has anyone else seen anything strange tonight?',
      author: 'UFO Watcher',
      truth: 'PENDING' as TruthType,
      difficulty: 4,
      categories: ['paranormal', 'lifestyle'],
    },
  ];

  // Combine all items
  const allItems = [...realNewsItems, ...fakeNewsItems, ...pendingItems];

  // Create feed items
  for (const item of allItems) {
    const feedItem = await prisma.feedItem.create({
      data: {
        ...item,
        totalGuesses: Math.floor(Math.random() * 50),
        correctRate: Math.random(),
      },
    });
    feedItems.push(feedItem);
  }

  console.log('✅ Created feed items');

  // Create some sample guesses
  for (let i = 0; i < 50; i++) {
    const user = testUsers[Math.floor(Math.random() * testUsers.length)];
    const feedItem = feedItems[Math.floor(Math.random() * feedItems.length)];
    
    if (feedItem.truth !== 'PENDING') {
      const isCorrect = Math.random() > 0.3; // 70% accuracy
      const answer = isCorrect ? feedItem.truth : (feedItem.truth === 'REAL' ? 'FAKE' : 'REAL');
      
      await prisma.guess.create({
        data: {
          userId: user.id,
          feedItemId: feedItem.id,
          answer,
          isCorrect,
          latencyMs: Math.floor(Math.random() * 7000) + 500,
          mode: ['solo', 'battle', 'drop'][Math.floor(Math.random() * 3)],
          xpGained: Math.floor(Math.random() * 50) + 10,
        },
      });
    }
  }

  console.log('✅ Created sample guesses');

  // Create some sample battles
  for (let i = 0; i < 10; i++) {
    const playerA = testUsers[Math.floor(Math.random() * testUsers.length)];
    const playerB = testUsers[Math.floor(Math.random() * testUsers.length)];
    
    if (playerA.id !== playerB.id) {
      await prisma.battle.create({
        data: {
          aId: playerA.id,
          bId: playerB.id,
          stake: Math.random() > 0.5 ? Math.floor(Math.random() * 100) : 0,
          status: ['pending', 'active', 'settled'][Math.floor(Math.random() * 3)],
          aScore: Math.floor(Math.random() * 100),
          bScore: Math.floor(Math.random() * 100),
          winnerId: Math.random() > 0.5 ? playerA.id : playerB.id,
        },
      });
    }
  }

  console.log('✅ Created sample battles');

  // Create some user loot boxes
  for (const user of testUsers) {
    const lootBoxCount = Math.floor(Math.random() * 3);
    for (let i = 0; i < lootBoxCount; i++) {
      const lootBox = lootBoxes[Math.floor(Math.random() * lootBoxes.length)];
      await prisma.userLootBox.create({
        data: {
          userId: user.id,
          lootBoxId: (await prisma.lootBox.findFirst({ where: { name: lootBox.name } }))!.id,
        },
      });
    }
  }

  console.log('✅ Created user loot boxes');

  console.log('🎉 Seed completed successfully!');
  console.log(`📊 Created:`);
  console.log(`   - 1 admin user`);
  console.log(`   - ${testUsers.length} test users`);
  console.log(`   - ${lootBoxes.length} loot boxes`);
  console.log(`   - ${feedItems.length} feed items`);
  console.log(`   - 50 sample guesses`);
  console.log(`   - 10 sample battles`);
  console.log(`   - User loot boxes`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
