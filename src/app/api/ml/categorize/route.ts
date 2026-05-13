import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { db } from '@/lib/db';
import { suggestCategory } from '@/lib/naiveBayes';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { description, type = 'expense' } = body;

    if (!description || typeof description !== 'string') {
      return NextResponse.json(
        { error: 'description is required' },
        { status: 400 },
      );
    }

    // @ts-ignore
    const userId = session.user.id;
    const transactions = db.getTransactions(userId);
    const categories = db.getCategories(userId);

    const suggestion = suggestCategory(description, transactions, categories, type);

    return NextResponse.json(suggestion);
  } catch (error) {
    console.error('Categorize error:', error);
    return NextResponse.json(
      { error: 'Failed to categorize' },
      { status: 500 },
    );
  }
}
