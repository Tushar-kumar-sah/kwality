import { PrismaClient } from "@prisma/client";
import { INITIAL_DB } from "../src/data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Kwality Supabase PostgreSQL database...");

  for (const b of INITIAL_DB.branches) {
    await prisma.branch.upsert({
      where: { id: b.id },
      update: b,
      create: b,
    });
  }

  for (const m of INITIAL_DB.menuItems) {
    await prisma.menuItem.upsert({
      where: { id: m.id },
      update: {
        name: m.name,
        description: m.description,
        price: m.price,
        category: m.category,
        section: m.section,
        isVegetarian: m.isVegetarian,
        supportsSpiceLevel: m.supportsSpiceLevel,
        popular: Boolean(m.popular),
        special: Boolean(m.special),
        image: m.image,
        variations: m.variations ?? undefined,
        addons: m.addons ?? undefined,
        availableBranches: m.availableBranches,
      },
      create: {
        id: m.id,
        name: m.name,
        description: m.description,
        price: m.price,
        category: m.category,
        section: m.section,
        isVegetarian: m.isVegetarian,
        supportsSpiceLevel: m.supportsSpiceLevel,
        popular: Boolean(m.popular),
        special: Boolean(m.special),
        image: m.image,
        variations: m.variations ?? undefined,
        addons: m.addons ?? undefined,
        availableBranches: m.availableBranches,
      },
    });
  }

  for (const d of INITIAL_DB.drivers) {
    await prisma.driver.upsert({
      where: { id: d.id },
      update: d,
      create: d,
    });
  }

  for (const c of INITIAL_DB.customers) {
    await prisma.customer.upsert({
      where: { id: c.id },
      update: c,
      create: c,
    });
  }

  for (const cpn of INITIAL_DB.coupons) {
    await prisma.coupon.upsert({
      where: { id: cpn.id },
      update: cpn,
      create: cpn,
    });
  }

  for (const cat of INITIAL_DB.cateringEnquiries) {
    await prisma.cateringEnquiry.upsert({
      where: { id: cat.id },
      update: {
        customerName: cat.customerName,
        email: cat.email,
        phone: cat.phone,
        eventType: cat.eventType,
        eventDate: cat.eventDate,
        guestCount: cat.guestCount,
        branchId: cat.branchId,
        notes: cat.notes,
        status: cat.status,
      },
      create: {
        id: cat.id,
        customerName: cat.customerName,
        email: cat.email,
        phone: cat.phone,
        eventType: cat.eventType,
        eventDate: cat.eventDate,
        guestCount: cat.guestCount,
        branchId: cat.branchId,
        notes: cat.notes,
        status: cat.status,
        createdAt: new Date(cat.createdAt),
      },
    });
  }

  for (const s of INITIAL_DB.staff) {
    await prisma.staffMember.upsert({
      where: { id: s.id },
      update: s,
      create: s,
    });
  }

  for (const o of INITIAL_DB.orders) {
    const existing = await prisma.order.findUnique({ where: { id: o.id } });
    if (!existing) {
      await prisma.order.create({
        data: {
          id: o.id,
          orderNumber: o.orderNumber,
          branchId: o.branchId,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          customerEmail: o.customerEmail,
          orderType: o.orderType,
          deliveryAddress: o.deliveryAddress,
          scheduledTime: o.scheduledTime,
          subtotal: o.subtotal,
          tax: o.tax,
          deliveryFee: o.deliveryFee,
          discount: o.discount,
          total: o.total,
          couponCode: o.couponCode,
          paymentStatus: o.paymentStatus,
          paymentIntentId: o.paymentIntentId,
          status: o.status,
          driverId: o.driverId,
          driverName: o.driverName,
          notes: o.notes,
          createdAt: new Date(o.createdAt),
          items: {
            create: o.items.map((item) => ({
              menuItemId: item.menuItemId,
              name: item.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              variation: item.variation,
              addons: item.addons ?? [],
              spiceLevel: item.spiceLevel,
              specialInstructions: item.specialInstructions,
            })),
          },
        },
      });
    }
  }

  console.log("Seeding complete!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
