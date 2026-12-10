import { Router, Response } from 'express';
import { DashboardStats } from '@digital-library/types';
import { authenticateToken, requireAdmin, AuthenticatedRequest } from '../middleware/auth';
import { PrismaClient } from '@prisma/client';
import { hasCompletedPurchase } from '../utils/purchaseAccess';

const prisma = new PrismaClient();
const router = Router();

// GET Admin Dashboard Analytics
router.get('/dashboard', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const totalUsers = await prisma.user.count();
    const totalBooks = await prisma.book.count();
    const totalSales = await prisma.purchase.count();
    
    const revenueAgg = await prisma.purchase.aggregate({
      _sum: { amount: true }
    });
    const totalRevenue = revenueAgg._sum.amount || 0;
    
    const totalVisitorRecords = await prisma.visitorRecord.count();

    const books = await prisma.book.findMany({ select: { category: true } });
    const categoryMap: Record<string, number> = {};
    books.forEach((b) => {
      categoryMap[b.category] = (categoryMap[b.category] || 0) + 1;
    });

    const categoryDistribution = Object.keys(categoryMap).map((cat) => ({
      category: cat,
      count: categoryMap[cat],
    }));

    // Calculate real revenue chart data from purchases for the last 6 months
    const purchases = await prisma.purchase.findMany({
      select: { amount: true, createdAt: true },
      where: { status: 'COMPLETED' }, // Only completed if you have status, or all if no status enum. Let's fetch all for safety if we just care about gross.
    });

    // Group by month
    const monthlyRevenue: Record<string, number> = {};
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    // Pre-fill last 6 months with 0
    const today = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = `${months[d.getMonth()]} ${d.getFullYear()}`;
      monthlyRevenue[key] = 0;
    }

    purchases.forEach(p => {
      const date = new Date(p.createdAt);
      const key = `${months[date.getMonth()]} ${date.getFullYear()}`;
      if (monthlyRevenue[key] !== undefined) {
        monthlyRevenue[key] += p.amount;
      }
    });

    const revenueChart = Object.keys(monthlyRevenue).map(date => ({
      date,
      revenue: Math.round(monthlyRevenue[date])
    }));

    const stats: DashboardStats = {
      totalUsers,
      totalBooks,
      totalSales,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalVisitorRecords,
      revenueChart,
      categoryDistribution,
      visitorTrends: [],
    };

    return res.json(stats);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to load dashboard', details: err.message });
  }
});

// GET All Users with Purchase Counts & Active Manual Book Accesses
router.get('/users', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        purchases: true,
        bookAccesses: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          include: {
            book: { select: { id: true, title: true } },
          },
        },
      }
    });

    const userList = users.map((u) => {
      const { passwordHash, bookAccesses, ...safeUser } = u;
      return {
        ...safeUser,
        purchaseCount: u.purchases.length,
        totalSpent: u.purchases.reduce((sum, p) => sum + p.amount, 0),
        manualBookAccesses: bookAccesses.map((a) => ({
          id: a.id,
          bookId: a.bookId,
          bookTitle: a.book?.title || 'Book',
          adminId: a.adminId,
          createdAt: a.createdAt,
        })),
      };
    });

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.json(userList);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to fetch users', details: err.message });
  }
});

// PUT Block / Unblock User
router.put('/users/:id/block', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { isBlocked: !user.isBlocked },
    });

    const { passwordHash: _ph1, ...safeUpdatedUser } = updatedUser;
    return res.json({ message: `User ${updatedUser.name} is now ${updatedUser.isBlocked ? 'blocked' : 'unblocked'}`, user: safeUpdatedUser });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to update user', details: err.message });
  }
});

// DELETE User
router.delete('/users/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const deleted = await prisma.user.delete({ where: { id: user.id } });
    const { passwordHash: _ph2, ...safeDeleted } = deleted;
    return res.json({ message: 'User account deleted', user: safeDeleted });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to delete user', details: err.message });
  }
});

// Shared validation helper for manual book access operations
async function validateBookAccessRequest(req: AuthenticatedRequest, res: Response) {
  const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
  const bookId = typeof req.body?.bookId === 'string' ? req.body.bookId.trim() : '';
  const requestedAdminId = typeof req.body?.adminId === 'string' ? req.body.adminId.trim() : '';

  if (!userId || !bookId) {
    res.status(400).json({ error: 'userId and bookId are required' });
    return null;
  }

  const authenticatedAdminId = req.user?.id || '';
  if (!authenticatedAdminId || (requestedAdminId && requestedAdminId !== authenticatedAdminId)) {
    res.status(403).json({ error: 'Unauthorized admin identity' });
    return null;
  }

  const effectiveAdminId = requestedAdminId || authenticatedAdminId;
  const adminRecord = await prisma.user.findUnique({ where: { id: effectiveAdminId } });
  if (!adminRecord || adminRecord.role !== 'ADMIN') {
    res.status(403).json({ error: 'Administrative privileges required' });
    return null;
  }

  const [targetUser, targetBook] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.book.findUnique({ where: { id: bookId } }),
  ]);

  if (!targetUser) {
    res.status(404).json({ error: 'User not found' });
    return null;
  }
  if (!targetBook) {
    res.status(404).json({ error: 'Book not found' });
    return null;
  }

  return { effectiveAdminId, targetUser, targetBook };
}

// POST Grant Manual Book Access to a User
router.post('/grant-book-access', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = await validateBookAccessRequest(req, res);
    if (!validated) return;
    const { effectiveAdminId, targetUser, targetBook } = validated;

    const alreadyHasAccess = await hasCompletedPurchase(
      prisma,
      { id: targetUser.id, email: targetUser.email },
      targetBook.id
    );
    if (alreadyHasAccess) {
      return res.status(409).json({ error: 'User already has access to this book' });
    }

    const existingRow = await prisma.bookAccess.findUnique({
      where: { userId_bookId: { userId: targetUser.id, bookId: targetBook.id } },
    });

    const access = await prisma.$transaction(async (tx) => {
      const saved = existingRow
        ? await tx.bookAccess.update({
            where: { id: existingRow.id },
            data: {
              isActive: true,
              adminId: effectiveAdminId,
              revokedByAdminId: null,
              revokedAt: null,
              createdAt: new Date(),
            },
            include: { book: { select: { id: true, title: true } } },
          })
        : await tx.bookAccess.create({
            data: {
              userId: targetUser.id,
              bookId: targetBook.id,
              adminId: effectiveAdminId,
              isActive: true,
            },
            include: { book: { select: { id: true, title: true } } },
          });

      await tx.bookAccessAudit.create({
        data: {
          userId: targetUser.id,
          bookId: targetBook.id,
          adminId: effectiveAdminId,
          action: 'GRANTED',
        },
      });

      return saved;
    });

    console.log(
      `[BOOK_ACCESS_AUDIT] GRANTED userId=${targetUser.id} bookId=${targetBook.id} adminId=${effectiveAdminId} at=${new Date().toISOString()}`
    );

    return res.status(201).json({
      message: `Access to "${targetBook.title}" granted to ${targetUser.name}`,
      access,
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return res.status(409).json({ error: 'User already has access to this book' });
    }
    return res.status(500).json({ error: 'Failed to grant book access', details: err.message });
  }
});

// POST Revoke Manually Granted Book Access (Does NOT affect Razorpay purchases)
router.post('/revoke-book-access', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = await validateBookAccessRequest(req, res);
    if (!validated) return;
    const { effectiveAdminId, targetUser, targetBook } = validated;

    const existingAccess = await prisma.bookAccess.findFirst({
      where: {
        userId: targetUser.id,
        bookId: targetBook.id,
        isActive: true,
      },
    });

    if (!existingAccess) {
      return res.status(404).json({ error: 'No active manually granted access found for this user and book' });
    }

    const revokedAt = new Date();
    const updatedAccess = await prisma.$transaction(async (tx) => {
      const updated = await tx.bookAccess.update({
        where: { id: existingAccess.id },
        data: {
          isActive: false,
          revokedByAdminId: effectiveAdminId,
          revokedAt,
        },
        include: { book: { select: { id: true, title: true } } },
      });

      await tx.bookAccessAudit.create({
        data: {
          userId: targetUser.id,
          bookId: targetBook.id,
          adminId: effectiveAdminId,
          action: 'REVOKED',
        },
      });

      return updated;
    });

    console.log(
      `[BOOK_ACCESS_AUDIT] REVOKED userId=${targetUser.id} bookId=${targetBook.id} adminId=${effectiveAdminId} at=${revokedAt.toISOString()}`
    );

    return res.json({
      message: `Manual access to "${targetBook.title}" removed for ${targetUser.name}`,
      access: updatedAccess,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to remove book access', details: err.message });
  }
});

// GET All Purchase Orders
router.get('/orders', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const orders = await prisma.purchase.findMany({
      orderBy: { createdAt: 'desc' },
      include: { user: true, book: true }
    });
    
    // Format to match what the admin panel expects
    const formattedOrders = orders.map(o => ({
      ...o,
      userName: o.user.name,
      userEmail: o.user.email,
      bookTitle: o.book.title,
    }));
    
    return res.json(formattedOrders);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to fetch orders', details: err.message });
  }
});

export default router;
