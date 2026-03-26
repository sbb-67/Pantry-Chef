import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { profileTable } from "@workspace/db/schema";

const router: IRouter = Router();

router.get("/profile", async (req, res) => {
  const rows = await db.select().from(profileTable);
  if (rows.length === 0) {
    const [created] = await db
      .insert(profileTable)
      .values({ dailyCalorieGoal: 2000, mealsPerDay: 3 })
      .returning();
    res.json(formatProfile(created));
    return;
  }
  res.json(formatProfile(rows[0]));
});

router.put("/profile", async (req, res) => {
  const { dailyCalorieGoal, mealsPerDay } = req.body;
  const rows = await db.select().from(profileTable);

  let result;
  if (rows.length === 0) {
    const [created] = await db
      .insert(profileTable)
      .values({ dailyCalorieGoal, mealsPerDay })
      .returning();
    result = created;
  } else {
    const [updated] = await db
      .update(profileTable)
      .set({ dailyCalorieGoal, mealsPerDay, updatedAt: new Date() })
      .returning();
    result = updated;
  }
  res.json(formatProfile(result));
});

function formatProfile(p: any) {
  return {
    id: p.id,
    dailyCalorieGoal: p.dailyCalorieGoal,
    mealsPerDay: p.mealsPerDay,
    updatedAt: p.updatedAt?.toISOString?.() ?? p.updatedAt,
  };
}

export default router;
